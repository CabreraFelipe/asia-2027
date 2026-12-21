import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { upsertUser } from "../worker/session";
import { app } from "../worker/index";
import { login, ORIGIN } from "./helpers";

describe("access follows the invite list", () => {
  it("removing an email from ALLOWED_EMAILS cuts the live session and the Health token at once", async () => {
    const { api, email } = await login("revoke");
    const { token } = await (await api("/api/salud/token", { method: "POST" })).json<{ token: string }>();
    const listed = { ...env, ALLOWED_EMAILS: `${email}, otro@test.example` };
    const dropped = { ...env, ALLOWED_EMAILS: "otro@test.example" };
    const ingest = (e: typeof env) =>
      app.request(`${ORIGIN}/api/ingest/health`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ data: { metrics: [] } }) }, e);
    expect((await ingest(listed)).status).toBe(200);
    expect((await ingest(dropped)).status).toBe(401);
  });

  it("a session is refused once its email leaves the list", async () => {
    const res = await app.request(`${ORIGIN}/api/auth/dev`, { method: "POST", headers: { Origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify({ email: "kept@test.example" }) }, env);
    const cookie = res.headers.get("set-cookie")!.split(";")[0]!;
    const me = (list: string) => app.request(`${ORIGIN}/api/me`, { headers: { cookie } }, { ...env, ALLOWED_EMAILS: list });
    expect((await me("kept@test.example")).status).toBe(200);
    expect((await me("someone-else@test.example")).status).toBe(401);
  });

  it("another Google account with the same email is refused", async () => {
    const first = await upsertUser(env, "same@test.example", null, "sub-A");
    expect(await upsertUser(env, "SAME@test.example", null, "sub-A")).toBe(first);
    expect(await upsertUser(env, "same@test.example", null, "sub-B")).toBeNull();
  });
});

describe("open sign-up", () => {
  it('"*" lets any email in; an empty list still lets nobody in outside dev', async () => {
    const { emailAllowed } = await import("../worker/session");
    const base = { ...env, DEV_LOGIN: "false" };
    expect(emailAllowed({ ...base, ALLOWED_EMAILS: "*" }, "anyone@test.example")).toBe(true);
    expect(emailAllowed({ ...base, ALLOWED_EMAILS: "" }, "anyone@test.example")).toBe(false);
    expect(emailAllowed({ ...base, ALLOWED_EMAILS: "a@test.example" }, "b@test.example")).toBe(false);
  });
});


describe("expected account guard", () => {
  it("rejects stale account requests and never writes into the active account", async () => {
    const a = await login("guard-a");
    const b = await login("guard-b");
    const headers = { "x-metele-account": a.userId };
    expect((await b.api("/api/gym/routines", { headers })).status).toBe(409);
    const session = { date: "2026-12-10", name: "Sintética A", durationSec: 60, cardio: "5 min caminata", sets: [] };
    expect((await b.api("/api/gym/sessions", { method: "POST", headers, body: JSON.stringify(session) })).status).toBe(409);
    expect((await b.api("/api/auth/logout", { method: "POST", headers })).status).toBe(409);
    expect((await b.api("/api/me")).status).toBe(200);
    expect(await (await b.api("/api/gym/sessions")).json()).toMatchObject({ sessions: [] });
    expect((await a.api("/api/gym/sessions", { method: "POST", headers, body: JSON.stringify(session) })).status).toBe(201);
  });
});


describe("persistent browser sessions", () => {
  const day = 86_400_000;
  it("renews a valid near-expiry session, but never an expired or revoked one", async () => {
    const { api, userId } = await login("renew");
    const { db } = await import("../worker/session");
    const { sessions } = await import("../worker/db/schema");
    const { eq } = await import("drizzle-orm");
    const d = db(env);
    const expires = async () => (await d.select().from(sessions).where(eq(sessions.userId, userId)).get())!.expiresAt.getTime();
    await d.update(sessions).set({ expiresAt: new Date(Date.now() + day) }).where(eq(sessions.userId, userId));
    const renewed = await api("/api/me");
    expect(renewed.status).toBe(200);
    expect(renewed.headers.get("set-cookie")).toBeNull();
    expect(renewed.headers.get("cache-control")).toBe("no-store");
    expect(await expires()).toBeGreaterThan(Date.now() + 59 * day);
    expect((await api("/api/me")).headers.get("set-cookie")).toBeNull();
    await d.update(sessions).set({ expiresAt: new Date(Date.now() - day) }).where(eq(sessions.userId, userId));
    const expired = await api("/api/me");
    expect(expired.status).toBe(401);
    expect(expired.headers.get("set-cookie")).toBeNull();
    expect(await expires()).toBeLessThan(Date.now());
  });
  it("switching accounts revokes only the replaced browser cookie", async () => {
    const sign = (email: string, cookie?: string) => app.request(`${ORIGIN}/api/auth/dev`, {
      method: "POST", headers: { Origin: ORIGIN, "content-type": "application/json", ...(cookie ? { cookie } : {}) }, body: JSON.stringify({ email }),
    }, env);
    const email = `switch-${crypto.randomUUID()}@test.example`;
    const first = (await sign(email)).headers.get("set-cookie")!.split(";")[0]!;
    const otherDevice = (await sign(email)).headers.get("set-cookie")!.split(";")[0]!;
    const second = (await sign(`new-${email}`, first)).headers.get("set-cookie")!.split(";")[0]!;
    const me = (cookie: string) => app.request(`${ORIGIN}/api/me`, { headers: { cookie } }, env);
    expect((await me(first)).status).toBe(401);
    expect((await me(otherDevice)).status).toBe(200);
    expect((await me(second)).status).toBe(200);
  });
  it("renewal and logout responses cannot overwrite a newer browser cookie", async () => {
    const sign = (email: string, cookie?: string) => app.request(`${ORIGIN}/api/auth/dev`, {
      method: "POST", headers: { Origin: ORIGIN, "content-type": "application/json", ...(cookie ? { cookie } : {}) }, body: JSON.stringify({ email }),
    }, env);
    const first = await sign(`late-a-${crypto.randomUUID()}@test.example`);
    expect(first.headers.get("set-cookie")).toContain("Max-Age=31536000");
    expect(first.headers.get("set-cookie")).toContain("HttpOnly");
    expect(first.headers.get("set-cookie")).toContain("Secure");
    const cookie = first.headers.get("set-cookie")!.split(";")[0]!;
    const me = (value: string) => app.request(`${ORIGIN}/api/me`, { headers: { cookie: value } }, env);
    const { userId } = await (await me(cookie)).json<{ userId: string }>();
    await env.DB.prepare("UPDATE sessions SET expires_at = ? WHERE user_id = ?").bind(Date.now() + day, userId).run();
    const oldRenewal = await me(cookie);
    const oldLogout = await app.request(`${ORIGIN}/api/auth/logout`, { method: "POST", headers: { Origin: ORIGIN, cookie } }, env);
    expect(oldRenewal.status).toBe(200);
    expect(oldLogout.status).toBe(200);
    const second = await sign(`late-b-${crypto.randomUUID()}@test.example`, cookie);
    const newCookie = second.headers.get("set-cookie")!.split(";")[0]!;
    expect(oldRenewal.headers.get("set-cookie")).toBeNull();
    expect(oldLogout.headers.get("set-cookie")).toBeNull();
    expect((await me(cookie)).status).toBe(401);
    expect((await me(newCookie)).status).toBe(200);
    expect((await (await me(newCookie)).json<{ userId: string }>()).userId).not.toBe(userId);
  });
  it("caps server renewal at the absolute session lifetime", async () => {
    const { api, userId } = await login("absolute");
    const created = Date.now() - 364 * day;
    await env.DB.prepare("UPDATE sessions SET created_at = ?, expires_at = ? WHERE user_id = ?").bind(created, Date.now() + day / 2, userId).run();
    expect((await api("/api/me")).status).toBe(200);
    const row = await env.DB.prepare("SELECT expires_at FROM sessions WHERE user_id = ?").bind(userId).first<{ expires_at: number }>();
    expect(row?.expires_at).toBe(created + 365 * day);
    await env.DB.prepare("UPDATE sessions SET created_at = ?, expires_at = ? WHERE user_id = ?").bind(Date.now() - 366 * day, Date.now() + day, userId).run();
    expect((await api("/api/me")).status).toBe(401);
  });
  it("missing invitation configuration fails closed", async () => {
    const { emailAllowed } = await import("../worker/session");
    expect(emailAllowed({ ...env, ALLOWED_EMAILS: undefined } as unknown as typeof env, "any@test.example")).toBe(false);
  });
  it("concurrent first logins converge on one user, and a different Google subject cannot take over", async () => {
    const email = `race-${crypto.randomUUID()}@test.example`;
    const sub = crypto.randomUUID();
    const ids = await Promise.all([upsertUser(env, email, null, sub), upsertUser(env, email, null, sub)]);
    expect(ids[0]).not.toBeNull();
    expect(ids[0]).toBe(ids[1]);
    expect(await upsertUser(env, email, null, "other-" + sub)).toBeNull();
    expect(await upsertUser(env, "other-" + email, null, sub)).toBeNull();
  });
  it("incomplete Google callbacks are rejected without contacting Google", async () => {
    const res = await app.request(`${ORIGIN}/api/auth/google/callback?code=fake&state=fake`, {}, env);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/entrar?error=flujo");
    expect(res.headers.get("cache-control")).toBe("no-store");
  });
});


describe("account guard across all private modules", () => {
  it("rejects stale account reads and writes before any private route runs", async () => {
    const a = await login("all-guard-a"), b = await login("all-guard-b");
    const headers = { "x-metele-account": a.userId };
    for (const path of ["/api/inicio/today?date=2026-12-14", "/api/dieta/day/2026-12-14", "/api/dieta/saved", "/api/coach", "/api/salud/body", "/api/salud/token", "/api/progreso/summary?today=2026-12-14", "/api/progreso/goals", "/api/history", "/api/photos"]) {
      const res = await b.api(path, { headers });
      expect(res.status, path).toBe(409);
      expect(await res.json()).toMatchObject({ code: "account_changed" });
    }
    for (const [path, method] of [
      ["/api/dieta/day/2026-12-14/foods", "POST"], ["/api/coach/profile", "PUT"],
      ["/api/salud/body/2026-12-14", "PUT"], ["/api/salud/token", "POST"],
      ["/api/progreso/goals", "POST"], ["/api/import", "POST"], ["/api/photos", "POST"],
    ] as const) {
      const res = await b.api(path, { method, headers, body: "{}" });
      expect(res.status, path).toBe(409);
      expect(await res.json()).toMatchObject({ code: "account_changed" });
    }
    expect((await b.api("/api/history")).status).toBe(200);
    expect(await (await b.api("/api/history")).json()).toEqual({ bodies: [], workouts: [] });
  });
});
