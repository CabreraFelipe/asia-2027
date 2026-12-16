import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { isEmptyNativeDestination } from "../worker/native-backup-destination";
import { login } from "./helpers";

describe("native restore empty-account preflight", () => {
  it("allows a fresh authenticated account without treating its login as user data", async () => {
    const a = await login("native-empty");
    expect(await isEmptyNativeDestination(env.DB, a.userId)).toBe(true);
    expect(await isEmptyNativeDestination(env.DB, crypto.randomUUID())).toBe(false);
  });

  it("blocks a populated account without affecting another account", async () => {
    const a = await login("native-populated"), b = await login("native-other");
    await env.DB.prepare("INSERT INTO body_measurements (id,user_id,date,weight) VALUES (?,?,?,?)")
      .bind(crypto.randomUUID(), a.userId, "2026-12-01", 80.25).run();
    expect(await isEmptyNativeDestination(env.DB, a.userId)).toBe(false);
    expect(await isEmptyNativeDestination(env.DB, b.userId)).toBe(true);
  });

  it("does not treat saved preferences or settings as empty", async () => {
    const a = await login("native-profile"), b = await login("native-settings");
    await env.DB.prepare("UPDATE users SET preferred_steps_goal=? WHERE id=?").bind(8000,a.userId).run();
    await env.DB.prepare("INSERT INTO user_settings (user_id) VALUES (?)").bind(b.userId).run();
    expect(await isEmptyNativeDestination(env.DB, a.userId)).toBe(false);
    expect(await isEmptyNativeDestination(env.DB, b.userId)).toBe(false);
  });

  it("does not overwrite account history or active health connections", async () => {
    const a = await login("native-history"), b = await login("native-health");
    await env.DB.prepare("INSERT INTO audit_log (user_id,action) VALUES (?,?)").bind(a.userId,"test.history").run();
    await env.DB.prepare("INSERT INTO health_tokens (user_id,token_hash) VALUES (?,?)").bind(b.userId,crypto.randomUUID()).run();
    expect(await isEmptyNativeDestination(env.DB, a.userId)).toBe(false);
    expect(await isEmptyNativeDestination(env.DB, b.userId)).toBe(false);
  });
});
