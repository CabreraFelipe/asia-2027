import { describe, expect, it } from "vitest";
import { env } from "cloudflare:test";
import { GYM_PLAN_KEY, type GymPlan } from "../shared/gym-plan";
import { login } from "./helpers";
import { captureNativeSnapshot } from "../worker/native-backup-snapshot";
import { restoreInitialNativeRecords, restoreSelectedNativeRecords } from "../worker/native-backup-initial-restore";

type Api = Awaited<ReturnType<typeof login>>["api"];
const config = (routineIds: string[], startIndex = 0) => ({ mode: "order", routineIds, startIndex });
const put = (api: Api, body: unknown) => api("/api/gym/plan", { method: "PUT", body: JSON.stringify(body) });
const get = (api: Api, day = "2026-12-21") => api("/api/gym/plan?day=" + day);
async function routine(api: Api, name: string) {
  const r = await api("/api/gym/routines", { method: "POST", body: JSON.stringify({name, cardio:null, items:[{exerciseName:"Sentadilla",sets:3,reps:"8",restSec:90,group:null,note:null}]}) });
  expect(r.status).toBe(201);
  return (await r.json<{id:string}>()).id;
}
describe("account gym plan", () => {
  it("defaults to setup and permits fixed weekday or ordered planning without consuming steps", async () => {
    const { api } = await login("gym-plan");
    expect(await (await get(api)).json()).toEqual({plan:null,today:{status:"setup"}});
    expect((await get(api,"2026-02-30")).status).toBe(400);
    const a=await routine(api,"A"), b=await routine(api,"B");
    const res=await put(api,{expectedRevision:null,config:{mode:"days",days:[a,b,null,null,null,null,null]}});
    expect(res.status).toBe(200);
    const {plan}=await res.json<{plan:GymPlan}>();
    expect(await (await get(api,"2026-12-22")).json()).toMatchObject({today:{status:"ready",assignment:{routineId:b}}});
    expect(await (await get(api,"2026-12-23")).json()).toMatchObject({today:{status:"rest"}});
    expect((await put(api,{expectedRevision:null,config:config([a,b])})).status).toBe(409);
    expect((await put(api,{expectedRevision:plan.revision,config:config([a,b])})).status).toBe(200);
    for (const day of ["2026-12-21","2026-12-22","2027-01-01"]) expect(await (await get(api,day)).json()).toMatchObject({today:{status:"ready",assignment:{routineId:a,cursor:0}}});
  });
  it("isolates accounts, rejects archive/foreign IDs, and does not jump an archived step", async () => {
    const owner=await login("gym-plan"), other=await login("gym-plan");
    const a=await routine(owner.api,"A"), b=await routine(owner.api,"B"), c=await routine(other.api,"C");
    expect((await put(owner.api,{expectedRevision:null,config:config([a,c])})).status).toBe(422);
    expect((await put(other.api,{expectedRevision:null,config:config([a])})).status).toBe(422);
    expect((await put(owner.api,{expectedRevision:null,config:config([a,b])})).status).toBe(200);
    expect(await (await get(other.api)).json()).toEqual({plan:null,today:{status:"setup"}});
    expect((await owner.api("/api/gym/routines/"+a+"/archive",{method:"POST"})).status).toBe(200);
    expect(await (await get(owner.api)).json()).toMatchObject({today:{status:"review",routineId:a}});
    const {plan}=await (await get(owner.api)).json<{plan:GymPlan}>();
    expect((await put(owner.api,{expectedRevision:plan.revision,config:config([a,b])})).status).toBe(422);
  });
  it("preserves other settings and rejects stale concurrent configuration writes", async () => {
    const {api,userId}=await login("gym-plan"), a=await routine(api,"A");
    await env.DB.prepare("INSERT INTO user_settings(user_id,prefs) VALUES (?,?) ON CONFLICT(user_id) DO UPDATE SET prefs=excluded.prefs").bind(userId,'{"other":7,"targetSource":"manual"}').run();
    const results=await Promise.all([put(api,{expectedRevision:null,config:config([a])}),put(api,{expectedRevision:null,config:config([a])})]);
    expect(results.map(r=>r.status).sort()).toEqual([200,409]);
    const {plan}=await (await get(api)).json<{plan:GymPlan}>();
    const read=()=>env.DB.prepare("SELECT prefs FROM user_settings WHERE user_id=?").bind(userId).first<string>("prefs");
    expect(JSON.parse((await read())!)).toMatchObject({other:7,targetSource:"manual",[GYM_PLAN_KEY]:plan});
    expect((await put(api,{expectedRevision:plan.revision,config:null})).status).toBe(200);
    expect(JSON.parse((await read())!)).toEqual({other:7,targetSource:"manual"});
  });
});

it("restores the exact planned routines to fresh IDs, including a new revision", async () => {
  const source=await login("gym-plan-source"), target=await login("gym-plan-target");
  const a=await routine(source.api,"A"), b=await routine(source.api,"B");
  const {plan}=await (await put(source.api,{expectedRevision:null,config:config([b,a],1)})).json<{plan:GymPlan}>();
  const snapshot=await captureNativeSnapshot(env.DB,source.userId);
  await restoreInitialNativeRecords(env.DB,target.userId,snapshot);
  const targetRoutines=(await (await target.api("/api/gym/routines")).json<{routines:{id:string;name:string}[]}>()).routines;
  const targets=Object.fromEntries(targetRoutines.map(r=>[r.name,r.id]));
  expect(targets.A).not.toBe(a);
  expect(targets.B).not.toBe(b);
  const result=await (await get(target.api)).json<{plan:GymPlan;today:unknown}>();
  expect(result.plan).toMatchObject({routineIds:[targets.B,targets.A],cursor:1});
  expect(result.plan.revision).not.toBe(plan.revision);
  expect(result.today).toMatchObject({status:"ready",assignment:{routineId:targets.A}});
});
it("requires chosen routines or verified matches for selected restore of settings", async () => {
  const source=await login("gym-plan-merge-source"), target=await login("gym-plan-merge-target");
  const a=await routine(source.api,"A"), b=await routine(target.api,"A");
  expect((await put(source.api,{expectedRevision:null,config:config([a])})).status).toBe(200);
  const selection=[{table:"user_settings",sourceId:"settings"}] as const;
  const initial=await captureNativeSnapshot(env.DB,source.userId);
  const current=await captureNativeSnapshot(env.DB,target.userId);
  await expect(restoreSelectedNativeRecords(env.DB,target.userId,initial,current,[...selection])).rejects.toThrow("incluí también las rutinas");
  await env.DB.prepare("UPDATE routines SET legacy_ref=? WHERE id IN (?,?)").bind("same-plan-fixture",a,b).run();
  await restoreSelectedNativeRecords(env.DB,target.userId,await captureNativeSnapshot(env.DB,source.userId),await captureNativeSnapshot(env.DB,target.userId),[...selection]);
  expect(await (await get(target.api)).json()).toMatchObject({plan:{routineIds:[b]},today:{status:"ready",assignment:{routineId:b}}});
  const after=await (await target.api("/api/gym/routines")).json<{routines:{id:string;items:unknown[]}[]}>();
  expect(after.routines).toHaveLength(1);
  expect(after.routines[0]?.items).toHaveLength(1);
});
