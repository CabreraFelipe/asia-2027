import { env } from "cloudflare:test";
import { describe,expect,it } from "vitest";
import { ACCOUNT_HEADER } from "../shared/account";
import { encodeNativeRestoreRequest,decodeNativeRestoreRequest,nativeRestoreRequestBudget,NativeRestoreBudgetError,type RestoreRequest } from "../shared/native-backup-restore-request";
import { NATIVE_SNAPSHOT_TABLES,SnapshotError,type SnapshotRow } from "../shared/native-backup-snapshot";
import { captureNativeSnapshot } from "../worker/native-backup-snapshot";
import { nativeReviewedProjections,checkNativeRestoreRows } from "../shared/native-backup-write-budget";
import { login } from "./helpers";

const png=Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="),c=>c.charCodeAt(0));
function row(table:string,fields:SnapshotRow):SnapshotRow{
  const spec=NATIVE_SNAPSHOT_TABLES.find(s=>s.table===table)!;
  return {...Object.fromEntries(spec.columns.map(key=>[key,null])),...fields};
}
async function fixture(){
  const account=await login("native-request");
  const reviewed=await captureNativeSnapshot(env.DB,account.userId);
  const source=structuredClone(reviewed);
  const id=crypto.randomUUID();
  source.tables.body_measurements.push(row("body_measurements",{id,date:"2026-12-02",weight:81,created_at:1796083200123}));
  const r:RestoreRequest={version:"metele-native-restore-request-v1",operationId:crypto.randomUUID(),source,reviewed,selection:[{table:"body_measurements",sourceId:id}],includeHistory:false};
  return {account,r};
}
async function withPhotos(r:RestoreRequest){
  const sha256=[...new Uint8Array(await crypto.subtle.digest("SHA-256",png))].map(b=>b.toString(16).padStart(2,"0")).join("");
  const p=row("photos",{id:"a",date:"2026-12-01",view:"Frente",kind:"progress",bytes:png.length,sha256,content_type:"image/png",created_at:1796083200123});
  r.source.tables.photos.push(p,{...p,id:"b",view:"Perfil"});
  r.selection=[...r.selection,{table:"photos",sourceId:"b"}];
  return new Map([["b",png]]);
}
describe("native selected restore transport",()=>{
  it("round trips only the selected photo and rejects missing, extra or changed bytes",async()=>{
    const {r}=await fixture(),bytes=await withPhotos(r);
    const blob=await encodeNativeRestoreRequest(r,bytes);
    const result=await decodeNativeRestoreRequest(blob);
    expect(result.request).toEqual(r);expect(result.bytes).toEqual(bytes);
    const corrupt=png.slice();corrupt[corrupt.length-1]=corrupt[corrupt.length-1]!^1;
    for(const bad of [new Map(),new Map([["a",png],["b",png]]),new Map([["b",corrupt]])])await expect(encodeNativeRestoreRequest(r,bad)).rejects.toThrow(SnapshotError);
    await expect(decodeNativeRestoreRequest(blob.slice(0,-1))).rejects.toThrow(SnapshotError);
    await expect(decodeNativeRestoreRequest(new Blob([blob,new Uint8Array([0])]))).rejects.toThrow(SnapshotError);
    await expect(decodeNativeRestoreRequest(new Blob([blob.slice(0,-1),corrupt.slice(-1)]))).rejects.toThrow(SnapshotError);
  });
  it("measures the exact request before photo reads and blocks oversized selections",async()=>{
    const {r}=await fixture(),bytes=await withPhotos(r);
    const budget=nativeRestoreRequestBudget(r);
    expect(budget.totalBytes).toBe((await encodeNativeRestoreRequest(r,bytes)).size);
    expect(budget.photoCount).toBe(1);
    const original=r.source.tables.photos[0]!;
    r.source.tables.photos=[];
    r.selection=r.selection.filter(item=>item.table!=="photos");
    for(let i=0;i<4;i++){
      const id=crypto.randomUUID();
      r.source.tables.photos.push({...original,id,view:"Frente",date:"2026-12-0"+(i+1),bytes:4*1024*1024});
      r.selection=[...r.selection,{table:"photos",sourceId:id}];
    }
    expect(()=>nativeRestoreRequestBudget(r)).toThrow(NativeRestoreBudgetError);
    expect(()=>nativeRestoreRequestBudget(r)).toThrow("16 MiB");
    await expect(encodeNativeRestoreRequest(r,new Map())).rejects.toThrow("16 MiB");
    r.selection=r.selection.filter(item=>item.table!=="photos");
    expect(nativeRestoreRequestBudget(r).photoCount).toBe(0);
  });
  it("rejects known database limits before encoding a recovery",async()=>{
    const {r}=await fixture();
    expect(()=>checkNativeRestoreRows(2000)).not.toThrow();
    expect(()=>checkNativeRestoreRows(2001)).toThrow(NativeRestoreBudgetError);
    const large=structuredClone(r);
    const sample=large.source.tables.body_measurements[0]!;
    large.source.tables.body_measurements=Array.from({length:2001},(_,i)=>({...sample,id:"body-"+i,date:new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10)}));
    large.selection=large.source.tables.body_measurements.map(item=>({table:"body_measurements",sourceId:String(item.id)}));
    expect(()=>nativeRestoreRequestBudget(large)).toThrow("límite de 2.000 registros");
    await expect(encodeNativeRestoreRequest(large,new Map())).rejects.toThrow(NativeRestoreBudgetError);
    large.selection=large.selection.slice(0,1);
    expect(()=>nativeRestoreRequestBudget(large)).not.toThrow();
    expect(nativeReviewedProjections(r.reviewed)).toHaveLength(NATIVE_SNAPSHOT_TABLES.length);
    r.reviewed.tables.journal_entries.push(row("journal_entries",{id:"long",date:"2026-11-30",text:"a".repeat(1024*1024)}));
    expect(()=>nativeReviewedProjections(r.reviewed)).toThrow("límite de revisión");
    expect(()=>nativeRestoreRequestBudget(r)).toThrow("límite de revisión");
    await expect(encodeNativeRestoreRequest(r,new Map())).rejects.toThrow(NativeRestoreBudgetError);
  });
  it("rejects extra identity or phrase fields and a non-new selection",async()=>{
    const {r}=await fixture();
    for(const extra of [{userId:"other"},{phrase:"secret"}])await expect(encodeNativeRestoreRequest({...r,...extra},new Map())).rejects.toThrow(SnapshotError);
    await expect(encodeNativeRestoreRequest({...r,selection:[{table:"users",sourceId:"profile"}]},new Map())).rejects.toThrow(SnapshotError);
  });
  it("commits only selected data for the authenticated account and retries the exact attempt",async()=>{
    const {account,r}=await fixture(),bytes=await withPhotos(r);
    const blob=await encodeNativeRestoreRequest(r,bytes);
    const send=()=>account.api("/api/backup/native/restore",{method:"POST",headers:{[ACCOUNT_HEADER]:account.userId,"content-type":"application/octet-stream"},body:blob});
    const first=await send();expect(first.status).toBe(200);
    expect(await first.json()).toMatchObject({records:2,selectedGroups:2});
    const after=await captureNativeSnapshot(env.DB,account.userId);
    expect(after.tables.body_measurements).toHaveLength(1);
    expect(after.tables.body_measurements[0]!.weight).toBe(81);
    expect(after.tables.photos).toHaveLength(1);
    expect(after.tables.photos[0]!.view).toBe("Perfil");
    const retry=await send();expect(retry.status).toBe(200);
    expect(await captureNativeSnapshot(env.DB,account.userId)).toEqual(after);
  });
  it("rejects stale account header, absent header and changed reviewed state",async()=>{
    const {account,r}=await fixture(),other=await login("native-other");
    const blob=await encodeNativeRestoreRequest(r,new Map());
    const send=(id?:string)=>account.api("/api/backup/native/restore",{method:"POST",headers:{"content-type":"application/octet-stream",...(id?{[ACCOUNT_HEADER]:id}:{})},body:blob});
    expect((await send(other.userId)).status).toBe(409);expect((await send()).status).toBe(409);
    expect(await captureNativeSnapshot(env.DB,account.userId)).toEqual(r.reviewed);
    await env.DB.prepare("UPDATE users SET preferred_name=? WHERE id=?").bind("Cambio",account.userId).run();
    const before=await captureNativeSnapshot(env.DB,account.userId);
    const stale=await send(account.userId);
    expect(stale.status).toBe(409);
    expect(await stale.json()).toMatchObject({code:"restore_review_stale"});
    expect(await captureNativeSnapshot(env.DB,account.userId)).toEqual(before);
    expect((await captureNativeSnapshot(env.DB,other.userId)).tables.body_measurements).toHaveLength(0);
  });
});

it("restores linked records through the public path with fresh destination ids and safe retries",async()=>{
  const {account,r}=await fixture();
  r.source.tables.exercises.push(row("exercises",{id:"e1",name:"Sentadilla"}));
  r.source.tables.workout_sessions.push(row("workout_sessions",{id:"s1",date:"2026-12-03",source:"app",created_at:1796083200123,revision:"initial"}));
  r.source.tables.workout_sets.push(row("workout_sets",{id:"set1",session_id:"s1",exercise_name:"Sentadilla",exercise_id:"e1",exercise_order:0,set_order:0,done:1,kind:"effective",kg:12.5,reps:8}));
  r.selection=[...r.selection,{table:"exercises",sourceId:"e1"},{table:"workout_sessions",sourceId:"s1"}];
  const blob=await encodeNativeRestoreRequest(r,new Map());
  const result=await account.api("/api/backup/native/restore",{method:"POST",headers:{[ACCOUNT_HEADER]:account.userId,"content-type":"application/octet-stream"},body:blob});
  expect(result.status).toBe(200);
  const restored=await captureNativeSnapshot(env.DB,account.userId);
  const catalog=restored.tables.exercises[0]!,set=restored.tables.workout_sets[0]!;
  expect(catalog.id).not.toBe("e1");expect(set.exercise_id).toBe(catalog.id);
  const saved=await (await account.api("/api/gym/sessions/"+set.session_id)).json<{sets:{exerciseId?:string}[]}>();
  expect(saved.sets[0]!.exerciseId).toBe(catalog.id);
  const retry=await account.api("/api/backup/native/restore",{method:"POST",headers:{[ACCOUNT_HEADER]:account.userId,"content-type":"application/octet-stream"},body:blob});
  expect(retry.status).toBe(200);
  expect(await captureNativeSnapshot(env.DB,account.userId)).toEqual(restored);
});

it("reuses only a verified existing catalog exercise in a selected recovery, without duplicating it",async()=>{
  const {account,r}=await fixture();
  const destId=crypto.randomUUID();
  await env.DB.prepare("INSERT INTO exercises(id,user_id,legacy_ref,name,technique) VALUES (?,?,?,?,?)").bind(destId,account.userId,"legacy-remo","Remo","Polea").run();
  r.reviewed=await captureNativeSnapshot(env.DB,account.userId);
  const original={...r.reviewed.tables.exercises[0]!,id:"source-exercise"};
  r.source.tables.exercises.push(original);
  r.source.tables.workout_sessions.push(row("workout_sessions",{id:"s1",date:"2026-12-03",source:"app",created_at:1796083200123,revision:"initial"}));
  r.source.tables.workout_sets.push(row("workout_sets",{id:"set1",session_id:"s1",exercise_name:"Remo",exercise_id:original.id,exercise_order:0,set_order:0,done:1,kind:"effective",kg:42,reps:8}));
  r.selection=[...r.selection,{table:"workout_sessions",sourceId:"s1"}];
  const altered=structuredClone(r);altered.source.tables.exercises[0]!.technique="Mancuerna";
  await expect(encodeNativeRestoreRequest(altered,new Map())).rejects.toThrow("incluí también sus ejercicios");
  const blob=await encodeNativeRestoreRequest(r,new Map());
  const result=await account.api("/api/backup/native/restore",{method:"POST",headers:{[ACCOUNT_HEADER]:account.userId,"content-type":"application/octet-stream"},body:blob});
  expect(result.status).toBe(200);
  expect(await result.json()).toMatchObject({records:3});
  const restored=await captureNativeSnapshot(env.DB,account.userId);
  expect(restored.tables.exercises).toEqual(r.reviewed.tables.exercises);
  expect(restored.tables.workout_sets[0]!.exercise_id).toBe(destId);
});
