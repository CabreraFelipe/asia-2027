import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { isEmptyNativeDestination, nativeRestoreEmptyGuard } from "../worker/native-backup-destination";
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


describe("native restore atomic empty-account guard", () => {
  const write = (userId: string, date: string) => env.DB.prepare("INSERT INTO body_measurements (id,user_id,date,weight) VALUES (?,?,?,?)")
    .bind(crypto.randomUUID(), userId, date, 80.25);
  const count = async (userId: string) => (await env.DB.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE user_id=? AND action='backup.native.restore'").bind(userId).first<{ n: number }>())!.n;
  it("commits the guard event only with successful data writes", async () => {
    const a = await login("native-atomic");
    await env.DB.batch([nativeRestoreEmptyGuard(env.DB,a.userId), write(a.userId,"2026-12-01")]);
    expect(await count(a.userId)).toBe(1);
    expect(await isEmptyNativeDestination(env.DB,a.userId)).toBe(false);
  });
  it("blocks a change after preflight and leaves existing data untouched", async () => {
    const a = await login("native-race"), b = await login("native-race-other");
    expect(await isEmptyNativeDestination(env.DB,a.userId)).toBe(true);
    await write(a.userId,"2026-12-01").run();
    await expect(env.DB.batch([nativeRestoreEmptyGuard(env.DB,a.userId), write(a.userId,"2026-12-02")])).rejects.toThrow();
    const rows = await env.DB.prepare("SELECT date,weight FROM body_measurements WHERE user_id=?").bind(a.userId).all();
    expect(rows.results).toEqual([{date:"2026-12-01",weight:80.25}]);
    expect(await count(a.userId)).toBe(0);
    expect(await isEmptyNativeDestination(env.DB,b.userId)).toBe(true);
  });
  it("rolls back the guard and earlier inserts when a later write fails", async () => {
    const a = await login("native-rollback");
    await expect(env.DB.batch([nativeRestoreEmptyGuard(env.DB,a.userId),write(a.userId,"2026-12-01"),write(a.userId,"2026-12-01")])).rejects.toThrow();
    expect(await count(a.userId)).toBe(0);
    expect(await isEmptyNativeDestination(env.DB,a.userId)).toBe(true);
  });
});
