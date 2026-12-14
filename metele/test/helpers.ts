import { env } from "cloudflare:test";
import { app } from "../worker/index";

export const ORIGIN = "http://localhost";
let n = 0;

// Storage is shared across tests in a run: every call creates a brand-new account.
// `e` swaps bindings for one account (e.g. a fake AI); storage is still the shared test database.
export async function login(prefix = "u", e: typeof env = env) {
  const email = `${prefix}-${++n}-${crypto.randomUUID().slice(0, 8)}@test.example`;
  const res = await app.request(`${ORIGIN}/api/auth/dev`, { method: "POST", headers: { Origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify({ email }) }, e);
  if (res.status !== 200) throw new Error(`login failed: ${res.status}`);
  const cookie = res.headers.get("set-cookie")!.split(";")[0]!;
  const api = (path: string, init: RequestInit = {}) =>
    app.request(`${ORIGIN}${path}`, { ...init, headers: { cookie, Origin: ORIGIN, "content-type": "application/json", ...init.headers } }, e);
  const userId = (await (await api("/api/me")).json<{ userId: string }>()).userId;
  return { api, email, userId };
}
