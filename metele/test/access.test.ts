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
    const session = { date: "2026-12-10", name: "Sintética A", durationSec: 60, cardio: null, sets: [] };
    expect((await b.api("/api/gym/sessions", { method: "POST", headers, body: JSON.stringify(session) })).status).toBe(409);
    expect((await b.api("/api/auth/logout", { method: "POST", headers })).status).toBe(409);
    expect((await b.api("/api/me")).status).toBe(200);
    expect(await (await b.api("/api/gym/sessions")).json()).toMatchObject({ sessions: [] });
    expect((await a.api("/api/gym/sessions", { method: "POST", headers, body: JSON.stringify(session) })).status).toBe(201);
  });
});
