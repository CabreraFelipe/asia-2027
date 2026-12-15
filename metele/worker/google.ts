import { createRemoteJWKSet, jwtVerify } from "jose";
import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { type AppEnv, emailAllowed, startSession, upsertUser } from "./session";

const JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const FLOW = "__Host-metele_oauth";
const rand = () => [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
const b64url = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const redirectUri = (c: Context<AppEnv>) => `${new URL(c.req.url).origin}/api/auth/google/callback`;

export async function googleStart(c: Context<AppEnv>) {
  if (!c.env.GOOGLE_CLIENT_ID) return c.json({ error: "Ingreso con Google no configurado." }, 503);
  const state = rand(), nonce = rand(), verifier = rand();
  const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  setCookie(c, FLOW, JSON.stringify({ state, nonce, verifier, issuedAt: Date.now() }), { path: "/", httpOnly: true, secure: true, sameSite: "Lax", maxAge: 600 });
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.search = new URLSearchParams({
    client_id: c.env.GOOGLE_CLIENT_ID, redirect_uri: redirectUri(c), response_type: "code", scope: "openid email profile",
    state, nonce, code_challenge: challenge, code_challenge_method: "S256", prompt: "select_account",
  }).toString();
  return c.redirect(u.toString());
}

export async function googleCallback(c: Context<AppEnv>) {
  // Only fixed codes in the URL: free text there would let anyone put their words on our login page.
  const fail = (code: "flujo" | "google" | "email" | "invitacion" | "cuenta") => c.redirect(`/entrar?error=${code}`);
  const flow = (() => { try { return JSON.parse(getCookie(c, FLOW) ?? ""); } catch { return null; } })();
  deleteCookie(c, FLOW, { path: "/", secure: true });
  const code = c.req.query("code");
  if (!flow || !code || typeof flow.state !== "string" || typeof flow.nonce !== "string" || typeof flow.verifier !== "string" || !Number.isFinite(flow.issuedAt) || Date.now() - flow.issuedAt > 600_000 || flow.issuedAt > Date.now() || c.req.query("state") !== flow.state) return fail("flujo");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code, client_id: c.env.GOOGLE_CLIENT_ID, client_secret: c.env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri(c), grant_type: "authorization_code", code_verifier: flow.verifier,
    }),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  if (!res?.ok) return fail("google");
  const tokens = await res.json().catch(() => null) as { id_token?: unknown } | null;
  const id_token = tokens?.id_token;
  if (typeof id_token !== "string" || !id_token) return fail("google");
  const verified = await jwtVerify(id_token, JWKS, { issuer: ["https://accounts.google.com", "accounts.google.com"], audience: c.env.GOOGLE_CLIENT_ID, requiredClaims: ["sub", "exp", "iat"] }).catch(() => null);
  if (!verified) return fail("google");
  const { payload } = verified;
  const email = typeof payload.email === "string" ? payload.email : "";
  if (payload.nonce !== flow.nonce || payload.email_verified !== true || !email || typeof payload.sub !== "string" || !payload.sub) return fail("email");
  if (!emailAllowed(c.env, email)) return fail("invitacion");
  const userId = await upsertUser(c.env, email, typeof payload.name === "string" ? payload.name : null, payload.sub);
  if (!userId) return fail("cuenta");
  await startSession(c, userId);
  return c.redirect("/");
}
