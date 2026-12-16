import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { captureNativeSnapshot } from "../worker/native-backup-snapshot";
import { isEmptyNativeDestination } from "../worker/native-backup-destination";
import { restoreInitialNativeRecords } from "../worker/native-backup-initial-restore";
import { login } from "./helpers";

async function source() {
  const a = await login("native-records-source");
  const sessionId = crypto.randomUUID(), routineId = crypto.randomUUID();
  await env.DB.batch([
    env.DB.prepare("UPDATE users SET preferred_name=?,preferred_steps_goal=? WHERE id=?").bind("Nombre de prueba",8500,a.userId),
    env.DB.prepare("INSERT INTO user_settings (user_id,baseline_kg,prefs) VALUES (?,?,?)").bind(a.userId,80.25,'{ "test": null }'),
    env.DB.prepare("INSERT INTO body_measurements (id,user_id,date,weight,health_observed_at,created_at) VALUES (?,?,?,?,?,?)").bind(crypto.randomUUID(),a.userId,"2026-12-01",80.25,1796083200123,1796083200124),
    env.DB.prepare("INSERT INTO workout_sessions (id,user_id,date,name,source,extra,created_at,revision) VALUES (?,?,?,?,?,?,?,?)").bind(sessionId,a.userId,"2026-12-01","Prueba","app",'{ "duration": 0 }',1796083200123,"initial"),
    env.DB.prepare("INSERT INTO workout_sets (id,user_id,session_id,exercise_name,exercise_order,set_order,kg,reps,done,kind) VALUES (?,?,?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),a.userId,sessionId,"Sentadilla",0,0,12.75,8,1,"effective"),
    env.DB.prepare("INSERT INTO routines (id,user_id,name,source,position,archived) VALUES (?,?,?,?,?,?)").bind(routineId,a.userId,"Rutina","app",0,1),
    env.DB.prepare("INSERT INTO routine_items (id,user_id,routine_id,position,exercise_name,sets) VALUES (?,?,?,?,?,?)").bind(crypto.randomUUID(),a.userId,routineId,0,"Sentadilla",3),
  ]);
  return { a, snapshot: await captureNativeSnapshot(env.DB,a.userId) };
}

describe("initial internal native record restore", () => {
  it("writes exact values and remapped relations into a separate empty account", async () => {
    const { a, snapshot } = await source();
    const b = await login("native-records-destination");
    expect(await restoreInitialNativeRecords(env.DB,b.userId,snapshot)).toEqual({records:6,profile:true});
    const restored = await captureNativeSnapshot(env.DB,b.userId);
    expect(restored.tables.users).toEqual(snapshot.tables.users);
    expect(restored.tables.user_settings).toEqual(snapshot.tables.user_settings);
    const old = snapshot.tables.body_measurements[0]!, current = restored.tables.body_measurements[0]!;
    expect(current.id).not.toBe(old.id);
    expect(current).toEqual({...old,id:current.id});
    const os = snapshot.tables.workout_sessions[0]!, ns = restored.tables.workout_sessions[0]!;
    expect(ns.id).not.toBe(os.id);
    expect(ns).toEqual({...os,id:ns.id});
    const set = restored.tables.workout_sets[0]!;
    expect(set).toEqual({...snapshot.tables.workout_sets[0]!,id:set.id,session_id:ns.id});
    const routine = restored.tables.routines[0]!, item = restored.tables.routine_items[0]!;
    expect(routine).toEqual({...snapshot.tables.routines[0]!,id:routine.id});
    expect(item).toEqual({...snapshot.tables.routine_items[0]!,id:item.id,routine_id:routine.id});
    expect(await captureNativeSnapshot(env.DB,a.userId)).toEqual(snapshot);
    expect((await b.api("/api/me")).status).toBe(200);
    expect(restored.tables.audit_log.map(row=>row.action)).toEqual(["backup.native.restore"]);
  });
  it("rejects unsupported history before writing anything", async () => {
    const { snapshot } = await source();
    const b = await login("native-history-unsupported");
    snapshot.tables.audit_log.push({action:"historical",created_at:1796083200123});
    await expect(restoreInitialNativeRecords(env.DB,b.userId,snapshot)).rejects.toThrow("todavía no admite");
    expect(await isEmptyNativeDestination(env.DB,b.userId)).toBe(true);
  });
  it("rejects a populated destination and never overwrites its data", async () => {
    const {snapshot} = await source();
    const b = await login("native-populated-destination");
    await env.DB.prepare("INSERT INTO body_measurements (id,user_id,date,weight) VALUES (?,?,?,?)")
      .bind(crypto.randomUUID(),b.userId,"2026-12-02",99).run();
    const before = await captureNativeSnapshot(env.DB,b.userId);
    await expect(restoreInitialNativeRecords(env.DB,b.userId,snapshot)).rejects.toThrow();
    expect(await captureNativeSnapshot(env.DB,b.userId)).toEqual(before);
  });
  it("rejects invalid record values before the first write", async () => {
    const {snapshot} = await source();
    const b = await login("native-invalid-restore");
    snapshot.tables.workout_sets[0]!.kg = "12.75";
    await expect(restoreInitialNativeRecords(env.DB,b.userId,snapshot)).rejects.toThrow("valor no válido");
    expect(await isEmptyNativeDestination(env.DB,b.userId)).toBe(true);
  });
});
