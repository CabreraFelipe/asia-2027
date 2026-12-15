import { and, eq, gt } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { Context } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { sessions, users } from "./db/schema";
import { ACCOUNT_HEADER } from "../shared/account";

export const COOKIE = "__Host-metele_session";
const TTL_MS = 60 * 24 * 60 * 60 * 1000;
const RENEW_BELOW_MS = TTL_MS / 2; // Renew at most once per 30 days, on verified /me.
const ABSOLUTE_TTL_MS = 365 * 24 * 60 * 60 * 1000;

export type AppEnv = { Bindings: Env; Variables: { userId: string } };

export const db = (env: Env) => drizzle(env.DB);

async function hash(token: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function startSession(c: Context<AppEnv>, userId: string) {
  const token = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const d = db(c.env);
  const previous = getCookie(c, COOKIE);
  const insert = d.insert(sessions).values({ tokenHash: await hash(token), userId, expiresAt: new Date(Date.now() + TTL_MS) });
  // Replacing the cookie revokes the old browser session, not sessions on other devices.
  if (previous) await d.batch([insert, d.delete(sessions).where(eq(sessions.tokenHash, await hash(previous)))]);
  else await insert;
  sessionCookie(c, token);
}

function sessionCookie(c: Context<AppEnv>, token: string) {
  setCookie(c, COOKIE, token, { path: "/", httpOnly: true, secure: true, sameSite: "Lax", maxAge: ABSOLUTE_TTL_MS / 1000 });
}

export async function endSession(c: Context<AppEnv>) {
  const token = getCookie(c, COOKIE);
  if (token) await db(c.env).delete(sessions).where(eq(sessions.tokenHash, await hash(token)));
  // The revoked token has no authority. A delayed cookie deletion could erase a newer login.
  // Only successful sign-in writes this cookie; logout always revokes it server-side.
}

export async function upsertUser(env: Env, email: string, name: string | null, googleSub: string | null) {
  const d = db(env);
  const lower = email.toLowerCase();
  // Unique email and Google subject constraints decide concurrent first logins.
  await d.insert(users).values({ id: crypto.randomUUID(), email: lower, name, googleSub }).onConflictDoNothing();
  let found = await d.select().from(users).where(eq(users.email, lower)).get();
  if (!found) return null;
  if (googleSub && !found.googleSub) {
    // Attach a Google account only once. OR IGNORE also refuses a subject already linked elsewhere.
    await env.DB.prepare("UPDATE OR IGNORE users SET google_sub = ? WHERE id = ? AND google_sub IS NULL").bind(googleSub, found.id).run();
    found = await d.select().from(users).where(eq(users.id, found.id)).get();
  }
  if (!found || (googleSub && found.googleSub !== googleSub)) return null;
  return found.id;
}

// "*" opens sign-up to any verified Google email; an empty list lets nobody in (outside DEV_LOGIN).
export function emailAllowed(env: Env, email: string) {
  if (typeof env.ALLOWED_EMAILS !== "string") return false;
  const list = env.ALLOWED_EMAILS.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (list.includes("*")) return true;
  return list.length === 0 ? env.DEV_LOGIN === "true" : list.includes(email.toLowerCase());
}

export const requireUser = createMiddleware<AppEnv>(async (c, next) => {
  const token = getCookie(c, COOKIE);
  if (!token) return c.json({ error: "No iniciaste sesión.", code: "session_expired" }, 401);
  const tokenHash = await hash(token);
  const d = db(c.env);
  const row = await d
    .select({ userId: sessions.userId, email: users.email, expiresAt: sessions.expiresAt, createdAt: sessions.createdAt })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, new Date())))
    .get();
  if (!row || row.createdAt.getTime() + ABSOLUTE_TTL_MS <= Date.now()) return c.json({ error: "Tu sesión venció. Volvé a entrar.", code: "session_expired" }, 401);
  // Removing someone from ALLOWED_EMAILS cuts them off at once, not when the session expires.
  if (!emailAllowed(c.env, row.email)) return c.json({ error: "Tu invitación a metele. ya no está activa.", code: "session_revoked" }, 401);
  // Reject stale UI requests without using this header as authentication.
  const expectedAccount = c.req.header(ACCOUNT_HEADER);
  if (expectedAccount !== undefined && expectedAccount !== row.userId) return c.json({ error: "La cuenta cambió. Volvé a abrir metele.", code: "account_changed" }, 409);
  if (c.req.method === "GET" && new URL(c.req.url).pathname === "/api/me" && row.expiresAt.getTime() - Date.now() < RENEW_BELOW_MS) {
    const now = Date.now();
    const until = Math.min(now + TTL_MS, row.createdAt.getTime() + ABSOLUTE_TTL_MS);
    if (until > row.expiresAt.getTime()) {
      await d.update(sessions).set({ expiresAt: new Date(until) })
        .where(and(eq(sessions.tokenHash, tokenHash), eq(sessions.expiresAt, row.expiresAt), gt(sessions.expiresAt, new Date(now))));
    }
    // No Set-Cookie: a delayed response must never overwrite a later login.
    // Never insert or revive a deleted/expired session.
  }
  c.set("userId", row.userId);
  await next();
});

// Cookie is SameSite=Lax; on top of that every cookie-authenticated write must come from our own origin.
// /api/ingest/* is called by devices (Health Auto Export) with a bearer token and no cookie.
export const sameOrigin = createMiddleware<AppEnv>(async (c, next) => {
  if (c.req.method !== "GET" && c.req.method !== "HEAD" && !new URL(c.req.url).pathname.startsWith("/api/ingest/")) {
    const origin = c.req.header("Origin");
    if (!origin || origin !== new URL(c.req.url).origin) return c.json({ error: "Origen no permitido." }, 403);
  }
  await next();
});
