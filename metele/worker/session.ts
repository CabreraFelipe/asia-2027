import { and, eq, gt } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { sessions, users } from "./db/schema";

export const COOKIE = "__Host-metele_session";
const TTL_MS = 60 * 24 * 60 * 60 * 1000; // 60 days, renewed on use; the owner asked to stay signed in.

export type AppEnv = { Bindings: Env; Variables: { userId: string } };

export const db = (env: Env) => drizzle(env.DB);

async function hash(token: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function startSession(c: Context<AppEnv>, userId: string) {
  const token = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
  await db(c.env).insert(sessions).values({ tokenHash: await hash(token), userId, expiresAt: new Date(Date.now() + TTL_MS) });
  setCookie(c, COOKIE, token, { path: "/", httpOnly: true, secure: true, sameSite: "Lax", maxAge: TTL_MS / 1000 });
}

export async function endSession(c: Context<AppEnv>) {
  const token = getCookie(c, COOKIE);
  if (token) await db(c.env).delete(sessions).where(eq(sessions.tokenHash, await hash(token)));
  deleteCookie(c, COOKIE, { path: "/", secure: true });
}

export async function upsertUser(env: Env, email: string, name: string | null, googleSub: string | null) {
  const d = db(env);
  const lower = email.toLowerCase();
  const found = await d.select().from(users).where(eq(users.email, lower)).get();
  if (found) {
    if (googleSub && !found.googleSub) await d.update(users).set({ googleSub }).where(eq(users.id, found.id));
    return found.id;
  }
  const id = crypto.randomUUID();
  await d.insert(users).values({ id, email: lower, name, googleSub });
  return id;
}

export function emailAllowed(env: Env, email: string) {
  const list = env.ALLOWED_EMAILS.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  return list.length === 0 ? env.DEV_LOGIN === "true" : list.includes(email.toLowerCase());
}

export const requireUser = createMiddleware<AppEnv>(async (c, next) => {
  const token = getCookie(c, COOKIE);
  if (!token) return c.json({ error: "No iniciaste sesión." }, 401);
  const row = await db(c.env)
    .select({ userId: sessions.userId })
    .from(sessions)
    .where(and(eq(sessions.tokenHash, await hash(token)), gt(sessions.expiresAt, new Date())))
    .get();
  if (!row) return c.json({ error: "Tu sesión venció. Volvé a entrar." }, 401);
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
