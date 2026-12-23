import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { captureNativeSnapshot } from "../worker/native-backup-snapshot";
import { isEmptyNativeDestination } from "../worker/native-backup-destination";
import { restoreInitialNativeRecords, restoreSelectedNativeRecords } from "../worker/native-backup-initial-restore";
import { login } from "./helpers";
import { NATIVE_SNAPSHOT_TABLES } from "../shared/native-backup-snapshot";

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
  it("preserves original history on a second restore without reviving old operations", async () => {
    const {snapshot} = await source();
    const b = await login("native-history-destination"), c = await login("native-history-second");
    const original = {id:"old-import",format:"asia84-portable-v1",file_sha256:"a".repeat(64),counts:'{ "bodies": 1 }',created_at:1796083200123,manifest_sha256:null};
    snapshot.tables.imports.push(original);
    snapshot.tables.body_measurements[0]!.import_id=original.id;
    snapshot.tables.legacy_blobs.push({id:"old-blob",import_id:original.id,key:"legacy",value:'{ "settings": {} }'});
    snapshot.tables.audit_log.push({action:"historical",created_at:1796083200123});
    await restoreInitialNativeRecords(env.DB,b.userId,snapshot);
    const restored = await captureNativeSnapshot(env.DB,b.userId);
    expect(restored.tables.audit_log.map(row=>row.action)).toEqual(["backup.native.restore"]);
    expect(restored.tables.imports.every(row=>row.format==="metele-native-provenance-v1")).toBe(true);
    expect(restored.tables.imports.find(row=>row.id===restored.tables.body_measurements[0]!.import_id)).toBeDefined();
    const evidence = restored.tables.legacy_blobs.filter(row=>String(row.key).startsWith("native-history-v1:")).map(row=>JSON.parse(String(row.value)));
    expect(evidence).toContainEqual({version:"metele-native-history-v1",kind:"evidence",record:{table:"imports",position:0,original}});
    expect(await (await b.api(`/api/import/${original.file_sha256}`)).json()).toEqual({receipt:null});
    await restoreInitialNativeRecords(env.DB,c.userId,restored);
    const again=await captureNativeSnapshot(env.DB,c.userId);
    for (const row of restored.tables.legacy_blobs) expect(again.tables.legacy_blobs.some(candidate=>candidate.key===row.key&&candidate.value===row.value)).toBe(true);
    expect(again.tables.audit_log.map(row=>row.action)).toEqual(["backup.native.restore"]);
    expect(again.tables.workout_receipts).toHaveLength(0);
    expect(again.tables.coach_proposals).toHaveLength(0);
  });
  it("rejects opaque credential fields before saving records",async()=>{
    const {snapshot}=await source();
    const b=await login("native-unsafe-history");
    snapshot.tables.workout_sessions[0]!.extra='{"apiKey":"synthetic-test"}';
    await expect(restoreInitialNativeRecords(env.DB,b.userId,snapshot)).rejects.toThrow("claves de acceso");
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

const imageUrl = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
async function withPhotos() {
  const {a} = await source();
  for (const view of ["Frente","Perfil"]) {
    expect((await a.api("/api/photos",{method:"POST",body:JSON.stringify({kind:"progress",date:"2026-12-01",view,exerciseName:null,dataUrl:imageUrl})})).status).toBe(200);
  }
  const snapshot = await captureNativeSnapshot(env.DB,a.userId);
  const bytes = Uint8Array.from(atob(imageUrl.split(",")[1]!), c=>c.charCodeAt(0));
  return {a,snapshot,bytes,photoInput:{bucket:env.PHOTOS,bytes:new Map(snapshot.tables.photos.map(row=>[String(row.id),bytes.slice()]))}};
}

describe("native restore records and photos together", () => {
  it("restores two separate photo rows with identical image bytes and destination-only access", async () => {
    const {a,snapshot,bytes,photoInput} = await withPhotos();
    const b = await login("native-photo-destination");
    expect(await restoreInitialNativeRecords(env.DB,b.userId,snapshot,photoInput)).toEqual({records:8,profile:true});
    const after = await captureNativeSnapshot(env.DB,b.userId);
    expect(after.tables.photos).toHaveLength(2);
    expect(after.tables.workout_sets[0]!.kg).toBe(12.75);
    for (const photo of after.tables.photos) {
      const original = snapshot.tables.photos.find(row=>row.view===photo.view)!;
      expect(photo.id).not.toBe(original.id);
      expect(photo).toEqual({...original,id:photo.id});
      const response = await b.api(`/api/photos/${photo.id}`);
      expect(response.status).toBe(200);
      expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
      expect((await a.api(`/api/photos/${photo.id}`)).status).toBe(404);
    }
    expect(await captureNativeSnapshot(env.DB,a.userId)).toEqual(snapshot);
  });
  it("rejects corrupt or missing photo bytes before making any records or objects visible", async () => {
    const {snapshot,photoInput} = await withPhotos();
    const b = await login("native-photo-corrupt");
    const last = String(snapshot.tables.photos[1]!.id);
    const changed = photoInput.bytes.get(last)!;
    changed[changed.length-1] = changed[changed.length-1]! ^ 1;
    await expect(restoreInitialNativeRecords(env.DB,b.userId,snapshot,photoInput)).rejects.toThrow();
    expect(await isEmptyNativeDestination(env.DB,b.userId)).toBe(true);
    expect((await env.PHOTOS.list({prefix:`u/${b.userId}/`})).objects).toHaveLength(0);
    photoInput.bytes.delete(last);
    await expect(restoreInitialNativeRecords(env.DB,b.userId,snapshot,photoInput)).rejects.toThrow();
    expect(await isEmptyNativeDestination(env.DB,b.userId)).toBe(true);
  });
  it("does not stage photos for a destination that is already populated", async () => {
    const {snapshot,photoInput} = await withPhotos();
    const b = await login("native-photo-populated");
    await env.DB.prepare("INSERT INTO body_measurements (id,user_id,date,weight) VALUES (?,?,?,?)").bind(crypto.randomUUID(),b.userId,"2026-12-02",99).run();
    const before = await captureNativeSnapshot(env.DB,b.userId);
    await expect(restoreInitialNativeRecords(env.DB,b.userId,snapshot,photoInput)).rejects.toThrow();
    expect(await captureNativeSnapshot(env.DB,b.userId)).toEqual(before);
    expect((await env.PHOTOS.list({prefix:`u/${b.userId}/`})).objects).toHaveLength(0);
  });
});

describe("native restore grouped inserts",()=>{
  it("restores more than the old 200 row ceiling in one guarded batch",async()=>{
    const {snapshot}=await source();
    const sample=snapshot.tables.body_measurements[0]!;
    snapshot.tables.body_measurements=Array.from({length:250},(_,i)=>({...sample,id:`body-${i}`,date:new Date(Date.UTC(2025,0,i+1)).toISOString().slice(0,10),weight:70+i/100}));
    const b=await login("native-grouped-records");
    const result=await restoreInitialNativeRecords(env.DB,b.userId,snapshot);
    expect(result.records).toBe(255);
    const restored=await captureNativeSnapshot(env.DB,b.userId);
    const values=(rows:typeof snapshot.tables.body_measurements)=>rows.map(({id,...row})=>row).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
    expect(values(restored.tables.body_measurements)).toEqual(values(snapshot.tables.body_measurements));
    expect(restored.tables.workout_sets).toHaveLength(1);
  });
  it("rejects an oversized row collection before writing anything",async()=>{
    const {snapshot}=await source();
    const sample=snapshot.tables.body_measurements[0]!;
    snapshot.tables.body_measurements=Array.from({length:2001},(_,i)=>({...sample,id:`body-${i}`,date:new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10)}));
    const b=await login("native-oversized-records");
    await expect(restoreInitialNativeRecords(env.DB,b.userId,snapshot)).rejects.toThrow("límite");
    expect(await isEmptyNativeDestination(env.DB,b.userId)).toBe(true);
  });
});


describe("native restore explicitly selected groups into a populated account",()=>{
  it("adds selected records and complete workout children without replacing existing values or preferences",async()=>{
    const {a,snapshot}=await source();
    const b=await login("native-selected-destination");
    await env.DB.prepare("UPDATE users SET preferred_name=? WHERE id=?").bind("Conservar",b.userId).run();
    await env.DB.prepare("INSERT INTO body_measurements (id,user_id,date,weight) VALUES (?,?,?,?)").bind(crypto.randomUUID(),b.userId,"2026-12-01",99).run();
    const reviewed=await captureNativeSnapshot(env.DB,b.userId);
    const incoming=JSON.parse(JSON.stringify(snapshot)) as typeof snapshot;
    const newBody={...incoming.tables.body_measurements[0]!,id:"new-body",date:"2026-12-02"};
    incoming.tables.body_measurements.push(newBody);
    const selection=[{table:"body_measurements",sourceId:"new-body"},{table:"workout_sessions",sourceId:String(incoming.tables.workout_sessions[0]!.id)}] as const;
    const result=await restoreSelectedNativeRecords(env.DB,b.userId,incoming,reviewed,selection);
    expect(result.records).toBe(3);
    expect(result.profile).toBe(false);
    expect(result.selectedGroups).toBe(2);
    expect(result.retained).toContainEqual(expect.objectContaining({table:"body_measurements",state:"conflict"}));
    const after=await captureNativeSnapshot(env.DB,b.userId);
    expect(after.tables.users).toEqual(reviewed.tables.users);
    expect(after.tables.body_measurements.find(row=>row.date==="2026-12-01")).toEqual(reviewed.tables.body_measurements[0]);
    const restored=after.tables.body_measurements.find(row=>row.date==="2026-12-02")!;
    expect(restored).toEqual({...newBody,id:restored.id});
    expect(after.tables.workout_sets).toHaveLength(1);
    expect(after.tables.workout_sets[0]!.session_id).toBe(after.tables.workout_sessions[0]!.id);
    expect(after.tables.workout_sets[0]!.kg).toBe(12.75);
    expect(after.tables.routines).toHaveLength(0);
    expect(after.tables.audit_log.map(row=>row.action)).toEqual(["backup.native.merge"]);
    expect(await captureNativeSnapshot(env.DB,a.userId)).toEqual(snapshot);
    await expect(restoreSelectedNativeRecords(env.DB,b.userId,incoming,reviewed,selection)).rejects.toThrow("cuenta cambió");
    expect(await captureNativeSnapshot(env.DB,b.userId)).toEqual(after);
  });
  it("rejects selection of a conflicting record without changing the destination",async()=>{
    const {snapshot}=await source();
    const b=await login("native-selected-conflict");
    await env.DB.prepare("INSERT INTO body_measurements (id,user_id,date,weight) VALUES (?,?,?,?)").bind(crypto.randomUUID(),b.userId,"2026-12-01",99).run();
    const reviewed=await captureNativeSnapshot(env.DB,b.userId);
    await expect(restoreSelectedNativeRecords(env.DB,b.userId,snapshot,reviewed,[{table:"body_measurements",sourceId:String(snapshot.tables.body_measurements[0]!.id)}])).rejects.toThrow("selección");
    expect(await captureNativeSnapshot(env.DB,b.userId)).toEqual(reviewed);
  });
  it("adds only an explicitly selected photo to a populated account",async()=>{
    const {snapshot,bytes}=await withPhotos();
    const b=await login("native-selected-photo");
    await env.DB.prepare("UPDATE users SET preferred_name=? WHERE id=?").bind("Conservar",b.userId).run();
    const reviewed=await captureNativeSnapshot(env.DB,b.userId);
    const selected=snapshot.tables.photos[0]!;
    const result=await restoreSelectedNativeRecords(env.DB,b.userId,snapshot,reviewed,[{table:"photos",sourceId:String(selected.id)}],{bucket:env.PHOTOS,bytes:new Map([[String(selected.id),bytes]])});
    expect(result.records).toBe(1);
    const after=await captureNativeSnapshot(env.DB,b.userId);
    expect(after.tables.users).toEqual(reviewed.tables.users);
    expect(after.tables.photos).toHaveLength(1);
    const photo=after.tables.photos[0]!;
    expect(photo).toEqual({...selected,id:photo.id});
    const response=await b.api(`/api/photos/${photo.id}`);
    expect(response.status).toBe(200);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
  });
});


describe("native restoration commit confirmation",()=>{
  it("returns the same initial restore confirmation after a lost response without repeating any writes",async()=>{
    const {snapshot}=await source();
    const b=await login("native-receipt-initial"),c=await login("native-receipt-other");
    const operation=crypto.randomUUID();
    const first=await restoreInitialNativeRecords(env.DB,b.userId,snapshot,undefined,operation);
    const after=await captureNativeSnapshot(env.DB,b.userId);
    expect(await restoreInitialNativeRecords(env.DB,b.userId,snapshot,undefined,operation)).toEqual(first);
    expect(await captureNativeSnapshot(env.DB,b.userId)).toEqual(after);
    expect(after.tables.audit_log.filter(row=>row.action==="backup.native.receipt")).toHaveLength(1);
    const changed=JSON.parse(JSON.stringify(snapshot)) as typeof snapshot;
    changed.tables.body_measurements[0]!.weight=99;
    await expect(restoreInitialNativeRecords(env.DB,b.userId,changed,undefined,operation)).rejects.toThrow("otra recuperación");
    expect(await captureNativeSnapshot(env.DB,b.userId)).toEqual(after);
    expect(await restoreInitialNativeRecords(env.DB,c.userId,snapshot,undefined,operation)).toEqual(first);
  });
  it("returns the original selected restore confirmation and rejects reuse for a different selection",async()=>{
    const {snapshot}=await source();
    const b=await login("native-receipt-selected");
    await env.DB.prepare("UPDATE users SET preferred_name=? WHERE id=?").bind("Conservar",b.userId).run();
    const reviewed=await captureNativeSnapshot(env.DB,b.userId);
    const selected=[{table:"body_measurements",sourceId:String(snapshot.tables.body_measurements[0]!.id)}] as const;
    const op=crypto.randomUUID();
    const first=await restoreSelectedNativeRecords(env.DB,b.userId,snapshot,reviewed,selected,undefined,op);
    const after=await captureNativeSnapshot(env.DB,b.userId);
    expect(await restoreSelectedNativeRecords(env.DB,b.userId,snapshot,reviewed,selected,undefined,op)).toEqual(first);
    await expect(restoreSelectedNativeRecords(env.DB,b.userId,snapshot,reviewed,[{table:"workout_sessions",sourceId:String(snapshot.tables.workout_sessions[0]!.id)}],undefined,op)).rejects.toThrow("otra recuperación");
    expect(await captureNativeSnapshot(env.DB,b.userId)).toEqual(after);
  });
  it("never acknowledges an unsuccessful restore",async()=>{
    const {snapshot}=await source();
    const b=await login("native-receipt-failure");
    await env.DB.prepare("UPDATE users SET preferred_name=? WHERE id=?").bind("Conservar",b.userId).run();
    const before=await captureNativeSnapshot(env.DB,b.userId);
    const op=crypto.randomUUID();
    for(let i=0;i<2;i++) await expect(restoreInitialNativeRecords(env.DB,b.userId,snapshot,undefined,op)).rejects.toThrow("cuenta ya contiene");
    expect(await captureNativeSnapshot(env.DB,b.userId)).toEqual(before);
  });
});


describe("explicit historical archive in a populated account",()=>{
  it("archives original history even when its referenced active records were not selected",async()=>{
    const {snapshot}=await source();
    const b=await login("native-selected-history");
    await env.DB.prepare("UPDATE users SET preferred_name=? WHERE id=?").bind("Conservar",b.userId).run();
    const reviewed=await captureNativeSnapshot(env.DB,b.userId);
    const original={id:"old-import",format:"asia84-portable-v1",file_sha256:"a".repeat(64),manifest_sha256:null,counts:"{}",created_at:1796083200123};
    snapshot.tables.imports.push(original);
    snapshot.tables.legacy_blobs.push({id:"old-blob",import_id:original.id,key:"legacy",value:'{"settings":{}}'});
    const receipt={id:"old-receipt",operation_id:"historical-operation",session_id:String(snapshot.tables.workout_sessions[0]!.id),payload_hash:"b".repeat(64),created_at:1796083200123};
    snapshot.tables.workout_receipts.push(receipt);
    const operation=crypto.randomUUID();
    const chosen=[{table:"body_measurements",sourceId:String(snapshot.tables.body_measurements[0]!.id)}] as const;
    const result=await restoreSelectedNativeRecords(env.DB,b.userId,snapshot,reviewed,chosen,undefined,operation,true);
    expect(result.records).toBe(1);
    expect(result.historyArchived?.workout_receipts).toBe(1);
    expect(result.historyPending.workout_receipts).toBe(0);
    const after=await captureNativeSnapshot(env.DB,b.userId);
    expect(after.tables.users).toEqual(reviewed.tables.users);
    expect(after.tables.workout_sessions).toHaveLength(0);
    expect(after.tables.workout_receipts).toHaveLength(0);
    expect(after.tables.legacy_blobs.find(row=>row.key==="legacy")?.value).toBe(snapshot.tables.legacy_blobs[0]!.value);
    const evidence=after.tables.legacy_blobs.filter(row=>String(row.key).startsWith("native-history-v1:evidence:")).map(row=>JSON.parse(String(row.value)));
    expect(evidence).toContainEqual({version:"metele-native-history-v1",kind:"evidence",record:{table:"workout_receipts",position:0,original:receipt}});
    expect(await restoreSelectedNativeRecords(env.DB,b.userId,snapshot,reviewed,chosen,undefined,operation,true)).toEqual(result);
    expect(await captureNativeSnapshot(env.DB,b.userId)).toEqual(after);
    await expect(restoreSelectedNativeRecords(env.DB,b.userId,snapshot,reviewed,chosen,undefined,operation,false)).rejects.toThrow("otra recuperación");
  });
  it("allows explicit history-only recovery without importing active records or resetting the profile",async()=>{
    const {snapshot}=await source();
    const b=await login("native-history-only");
    snapshot.tables.audit_log.push({action:"historical",created_at:1796083200123});
    await env.DB.prepare("UPDATE users SET preferred_name=? WHERE id=?").bind("Conservar",b.userId).run();
    const reviewed=await captureNativeSnapshot(env.DB,b.userId);
    await expect(restoreSelectedNativeRecords(env.DB,b.userId,snapshot,reviewed,[],undefined,undefined,false)).rejects.toThrow("selección");
    const result=await restoreSelectedNativeRecords(env.DB,b.userId,snapshot,reviewed,[],undefined,crypto.randomUUID(),true);
    expect(result.records).toBe(0);
    expect(result.profile).toBe(false);
    expect(result.historyArchived?.audit_log).toBe(1);
    const after=await captureNativeSnapshot(env.DB,b.userId);
    expect(after.tables.users).toEqual(reviewed.tables.users);
    expect(after.tables.body_measurements).toEqual([]);
    expect(after.tables.workout_sessions).toEqual([]);
    expect(after.tables.audit_log.some(row=>row.action==="historical")).toBe(false);
    expect(after.tables.legacy_blobs.some(row=>String(row.value).includes('"action":"historical"'))).toBe(true);
  });
});


describe("exact historical collection deduplication",()=>{
  it("blocks archiving the same historical collection in a separate operation while allowing new active records",async()=>{
    const {snapshot}=await source();
    const b=await login("native-history-dedup");
    snapshot.tables.audit_log.push({action:"historical",created_at:1796083200123},{action:"historical",created_at:1796083200123});
    const reviewed=await captureNativeSnapshot(env.DB,b.userId);
    await restoreSelectedNativeRecords(env.DB,b.userId,snapshot,reviewed,[],undefined,crypto.randomUUID(),true);
    const after=await captureNativeSnapshot(env.DB,b.userId);
    const evidence=after.tables.legacy_blobs.filter(row=>String(row.key).startsWith("native-history-v1:evidence:"));
    expect(evidence).toHaveLength(2);
    const selection=[{table:"body_measurements",sourceId:String(snapshot.tables.body_measurements[0]!.id)}] as const;
    await expect(restoreSelectedNativeRecords(env.DB,b.userId,snapshot,after,selection,undefined,crypto.randomUUID(),true)).rejects.toThrow("historial ya está archivado");
    expect(await captureNativeSnapshot(env.DB,b.userId)).toEqual(after);
    const added=await restoreSelectedNativeRecords(env.DB,b.userId,snapshot,after,selection,undefined,crypto.randomUUID(),false);
    expect(added.records).toBe(1);
    expect((await captureNativeSnapshot(env.DB,b.userId)).tables.legacy_blobs).toEqual(after.tables.legacy_blobs);
  });
  it("recognizes a collection archived during initial restore, but does not confuse different destination accounts",async()=>{
    const {snapshot}=await source();
    snapshot.tables.audit_log.push({action:"historical",created_at:1796083200123});
    const b=await login("native-history-dedup-initial"),c=await login("native-history-dedup-other");
    await restoreInitialNativeRecords(env.DB,b.userId,snapshot);
    const after=await captureNativeSnapshot(env.DB,b.userId);
    await expect(restoreSelectedNativeRecords(env.DB,b.userId,snapshot,after,[],undefined,crypto.randomUUID(),true)).rejects.toThrow("historial ya está archivado");
    expect(await captureNativeSnapshot(env.DB,b.userId)).toEqual(after);
    const other=await captureNativeSnapshot(env.DB,c.userId);
    expect((await restoreSelectedNativeRecords(env.DB,c.userId,snapshot,other,[],undefined,crypto.randomUUID(),true)).historyArchived?.audit_log).toBe(1);
  });
});


describe("partially overlapping historical collections",()=>{
  it("blocks ambiguous overlap instead of silently discarding or duplicating historical events",async()=>{
    const {snapshot}=await source();
    const b=await login("native-history-overlap");
    snapshot.tables.audit_log.push({action:"historical",created_at:1796083200123});
    const reviewed=await captureNativeSnapshot(env.DB,b.userId);
    await restoreSelectedNativeRecords(env.DB,b.userId,snapshot,reviewed,[],undefined,crypto.randomUUID(),true);
    const after=await captureNativeSnapshot(env.DB,b.userId);
    const expanded=JSON.parse(JSON.stringify(snapshot)) as typeof snapshot;
    expanded.tables.audit_log.push({action:"new-history",created_at:1796083200124});
    await expect(restoreSelectedNativeRecords(env.DB,b.userId,expanded,after,[],undefined,crypto.randomUUID(),true)).rejects.toThrow("Parte del historial coincide");
    expect(await captureNativeSnapshot(env.DB,b.userId)).toEqual(after);
    const added=await restoreSelectedNativeRecords(env.DB,b.userId,expanded,after,[{table:"body_measurements",sourceId:String(expanded.tables.body_measurements[0]!.id)}],undefined,crypto.randomUUID(),false);
    expect(added.historyPending.audit_log).toBe(2);
    expect((await captureNativeSnapshot(env.DB,b.userId)).tables.legacy_blobs).toEqual(after.tables.legacy_blobs);
  });
  it("allows a different collection without detected overlap",async()=>{
    const {snapshot}=await source();
    const b=await login("native-history-disjoint");
    snapshot.tables.audit_log.push({action:"historical",created_at:1796083200123});
    await restoreSelectedNativeRecords(env.DB,b.userId,snapshot,await captureNativeSnapshot(env.DB,b.userId),[],undefined,crypto.randomUUID(),true);
    const after=await captureNativeSnapshot(env.DB,b.userId);
    snapshot.tables.audit_log=[{action:"different",created_at:1796083200124}];
    const result=await restoreSelectedNativeRecords(env.DB,b.userId,snapshot,after,[],undefined,crypto.randomUUID(),true);
    expect(result.historyArchived?.audit_log).toBe(1);
    expect((await captureNativeSnapshot(env.DB,b.userId)).tables.legacy_blobs.filter(row=>String(row.key).startsWith("native-history-v1:evidence:"))).toHaveLength(2);
  });
});

it("restores linked exercise ids in the internal writer without retaining source ids or joining homonyms",async()=>{
  const {a}=await source(), b=await login("native-linked-destination");
  const first=crypto.randomUUID(),second=crypto.randomUUID();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO exercises(id,user_id,name) VALUES(?,?,?),(?,?,?)").bind(first,a.userId,"Sentadilla",second,a.userId,"Sentadilla"),
    env.DB.prepare("UPDATE workout_sets SET exercise_id=? WHERE user_id=?").bind(first,a.userId),
    env.DB.prepare("UPDATE routine_items SET exercise_id=? WHERE user_id=?").bind(second,a.userId),
  ]);
  const snapshot=await captureNativeSnapshot(env.DB,a.userId);
  const restored=await restoreInitialNativeRecords(env.DB,b.userId,snapshot);
  expect(restored.records).toBe(8);
  const result=await captureNativeSnapshot(env.DB,b.userId),ids=new Set(result.tables.exercises.map(e=>e.id));
  expect(ids.size).toBe(2);
  expect(ids.has(first)||ids.has(second)).toBe(false);
  expect(ids.has(result.tables.workout_sets[0]!.exercise_id)).toBe(true);
  expect(ids.has(result.tables.routine_items[0]!.exercise_id)).toBe(true);
  expect(result.tables.workout_sets[0]!.exercise_id).not.toBe(result.tables.routine_items[0]!.exercise_id);
  expect(await captureNativeSnapshot(env.DB,a.userId)).toEqual(snapshot);
});

it("retains the pre-081 native restore receipt hash for unlinked data and v2 retries",async()=>{
  const {snapshot}=await source(), b=await login("native-pre-081-receipt"), operation=crypto.randomUUID();
  const result=await restoreInitialNativeRecords(env.DB,b.userId,snapshot,undefined,operation);
  const oldSignature=JSON.stringify(NATIVE_SNAPSHOT_TABLES.map(spec=>snapshot.tables[spec.table].map(row=>spec.columns.filter(key=>key!=="measurement"&&key!=="tracking"&&!((spec.table==="workout_sets"||spec.table==="routine_items")&&key==="exercise_id")&&!(spec.table==="goals"&&key==="target_weight_kg")).map(key=>row[key]))));
  const oldHash=[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(["empty",oldSignature]))))].map(x=>x.toString(16).padStart(2,"0")).join("");
  const receipt=await env.DB.prepare("SELECT detail FROM audit_log WHERE user_id=? AND action='backup.native.receipt'").bind(b.userId).first<{detail:string}>();
  expect(JSON.parse(receipt!.detail).requestHash).toBe(oldHash);
  const v2={version:"metele-native-snapshot-v2",tables:{...snapshot.tables,workout_sets:snapshot.tables.workout_sets.map(({exercise_id,measurement,...r})=>r),routine_items:snapshot.tables.routine_items.map(({exercise_id,tracking,...r})=>r)}};
  const before=await captureNativeSnapshot(env.DB,b.userId);
  expect(await restoreInitialNativeRecords(env.DB,b.userId,v2,undefined,operation)).toEqual(result);
  expect(await captureNativeSnapshot(env.DB,b.userId)).toEqual(before);
});
