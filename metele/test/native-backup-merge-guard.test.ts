import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { login } from "./helpers";
import { captureNativeSnapshot } from "../worker/native-backup-snapshot";
import { nativeRestoreUnchangedGuard } from "../worker/native-backup-merge-guard";

const insert=(id:string,date:string,weight:number)=>env.DB.prepare("INSERT INTO body_measurements (id,user_id,date,weight) VALUES (?,?,?,?)").bind(crypto.randomUUID(),id,date,weight);
const count=async(id:string)=>(await env.DB.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE user_id=? AND action='backup.native.merge'").bind(id).first<{n:number}>())!.n;
describe("native merge unchanged destination guard",()=>{
  it("permits the exact reviewed state and ignores changes in a different account",async()=>{
    const a=await login("merge-guard-a"),b=await login("merge-guard-b");
    await insert(a.userId,"2026-12-01",80.25).run();
    const s=await captureNativeSnapshot(env.DB,a.userId);
    await insert(b.userId,"2026-12-01",99).run();
    await env.DB.batch([nativeRestoreUnchangedGuard(env.DB,a.userId,s),insert(a.userId,"2026-12-02",81)]);
    expect(await count(a.userId)).toBe(1);
    expect((await captureNativeSnapshot(env.DB,a.userId)).tables.body_measurements).toHaveLength(2);
    expect((await captureNativeSnapshot(env.DB,b.userId)).tables.body_measurements).toHaveLength(1);
  });
  it("rolls back all writes when a reviewed value changes",async()=>{
    const a=await login("merge-guard-changed");
    await insert(a.userId,"2026-12-01",80.25).run();
    const s=await captureNativeSnapshot(env.DB,a.userId);
    await env.DB.prepare("UPDATE body_measurements SET weight=? WHERE user_id=?").bind(85,a.userId).run();
    const after=await captureNativeSnapshot(env.DB,a.userId);
    await expect(env.DB.batch([nativeRestoreUnchangedGuard(env.DB,a.userId,s),insert(a.userId,"2026-12-02",81)])).rejects.toThrow(/NOT NULL constraint failed: audit_log.action/i);
    expect(await captureNativeSnapshot(env.DB,a.userId)).toEqual(after);
    expect(await count(a.userId)).toBe(0);
  });
  it("detects added, deleted and repeated historical rows",async()=>{
    const a=await login("merge-guard-history");
    const put=()=>env.DB.prepare("INSERT INTO audit_log (user_id,action,created_at) VALUES (?,?,?)").bind(a.userId,"history",1796083200123).run();
    await put(); await put();
    const s=await captureNativeSnapshot(env.DB,a.userId);
    await put();
    await expect(env.DB.batch([nativeRestoreUnchangedGuard(env.DB,a.userId,s),insert(a.userId,"2026-12-02",81)])).rejects.toThrow(/NOT NULL constraint failed: audit_log.action/i);
    await env.DB.prepare("DELETE FROM audit_log WHERE id=(SELECT MIN(id) FROM audit_log WHERE user_id=?)").bind(a.userId).run();
    // Identical projected multiplicity and content, even if physical IDs differ.
    await env.DB.batch([nativeRestoreUnchangedGuard(env.DB,a.userId,s),insert(a.userId,"2026-12-02",81)]);
    expect(await count(a.userId)).toBe(1);
  });
  it("does not leave a success event when a later insert fails",async()=>{
    const a=await login("merge-guard-failure");
    const s=await captureNativeSnapshot(env.DB,a.userId);
    await expect(env.DB.batch([nativeRestoreUnchangedGuard(env.DB,a.userId,s),insert(a.userId,"2026-12-02",81),insert(a.userId,"2026-12-02",82)])).rejects.toThrow(/UNIQUE constraint failed: body_measurements.user_id, body_measurements.date/i);
    expect(await captureNativeSnapshot(env.DB,a.userId)).toEqual(s);
  });
});
