import { describe, expect, it } from "vitest";
import { env } from "cloudflare:test";
import { GYM_PLAN_KEY, type GymPlan, type GymToday, type PlanAssignment } from "../shared/gym-plan";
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

const monday = "2026-12-21", tuesday = "2026-12-22", wednesday = "2026-12-23";
const workout = (routineId: string, day: string, planAssignment?: PlanAssignment, operationId = crypto.randomUUID()) => ({
  routineId, date: day, name: "Entrenamiento de prueba", durationSec: 300, cardio: null,
  sets: [{ exerciseName: "Sentadilla", exerciseOrder: 0, setOrder: 0, kg: 42, reps: 8, rir: 2, done: true, kind: "effective" }],
  operationId, ...(planAssignment ? { planAssignment } : {}),
});
const saveWorkout = (api: Api, data: unknown) => api("/api/gym/sessions", { method: "POST", body: JSON.stringify(data) });
const statusPlan = async (api: Api, day = monday) => (await (await get(api, day)).json<{ plan: GymPlan; today: GymToday }>());
const assignment = async (api: Api, day = monday): Promise<PlanAssignment> => {
  const { today } = await statusPlan(api, day);
  if (today.status !== "ready") throw new Error("Expected ready assignment");
  return today.assignment;
};
const history = async (api: Api) => (await (await api("/api/gym/sessions")).json<{ sessions: { id: string; routineId?: string }[] }>()).sessions;

describe("planned workout commit", () => {
  it("advances only on the exact planned session; replay, editing and extra manual sessions do not move it", async () => {
    const { api,userId } = await login("gym-plan-commit");
    const a = await routine(api, "A"), b = await routine(api, "B");
    expect((await put(api, { expectedRevision: null, config: config([a, b]) })).status).toBe(200);
    // Monday went untrained; on Tuesday the first routine is still due.
    const token = await assignment(api, tuesday);
    expect(token.routineId).toBe(a);
    expect((await saveWorkout(api, workout(a, monday))).status).toBe(201);
    expect((await assignment(api, tuesday))).toEqual(token);
    await env.DB.prepare("UPDATE user_settings SET prefs=json_set(prefs,'$.other',7,'$.targetSource','manual') WHERE user_id=?").bind(userId).run();
    const payload = workout(a, tuesday, token);
    const saved = await saveWorkout(api, payload);
    expect(saved.status).toBe(201);
    const { id } = await saved.json<{ id: string }>();
    const done = await statusPlan(api, tuesday);
    expect(done.today).toEqual({ status: "done" });
    expect(done.plan).toMatchObject({ cursor: 1, lastDoneDay: tuesday });
    expect(done.plan.revision).not.toBe(token.revision);
    const prefs=await env.DB.prepare("SELECT prefs FROM user_settings WHERE user_id=?").bind(userId).first<string>("prefs");
    expect(JSON.parse(prefs!)).toMatchObject({other:7,targetSource:"manual",[GYM_PLAN_KEY]:done.plan});
    expect((await assignment(api, wednesday)).routineId).toBe(b);
    const replay = await saveWorkout(api, payload);
    expect(replay.status).toBe(200);
    expect(await replay.json()).toEqual({ id });
    expect((await saveWorkout(api, { ...payload, planAssignment: { ...token, cursor: 1 } })).status).toBe(409);
    const duplicate = await saveWorkout(api, workout(a, tuesday, token));
    expect(duplicate.status).toBe(422);
    expect(await duplicate.json()).toMatchObject({ code: "workout_plan_changed" });
    expect((await put(api, { expectedRevision: token.revision, config: config([a,b]) })).status).toBe(409);
    const sessionPath="/api/gym/sessions/"+id;
    const current=await (await api(sessionPath)).json<{revision:string}>();
    expect((await api(sessionPath,{method:"PUT",headers:{"If-Match":'"'+current.revision+'"'},body:JSON.stringify({...payload,name:"Editado"})})).status).toBe(200);
    expect((await saveWorkout(api, workout(b, wednesday))).status).toBe(201);
    expect(await statusPlan(api, tuesday)).toEqual(done);
    expect(await history(api)).toHaveLength(3);
  });

  it("honors weekdays and leaves a missed Monday alone in calendar mode", async () => {
    const { api } = await login("gym-plan-calendar");
    const a = await routine(api, "A"), b = await routine(api, "B");
    expect((await put(api, { expectedRevision: null, config: { mode:"days", days:[a,b,null,a,null,null,null] } })).status).toBe(200);
    const token = await assignment(api, tuesday);
    expect(token.routineId).toBe(b);
    expect((await saveWorkout(api, workout(b, tuesday, token))).status).toBe(201);
    expect((await statusPlan(api, tuesday)).today).toEqual({ status:"done" });
    expect((await statusPlan(api, wednesday)).today).toEqual({ status:"rest" });
    expect((await assignment(api, "2026-12-24")).routineId).toBe(a);
  });

  it("rejects missing receipts, mismatched date/routine, another account, archive and incomplete sets without advancing", async () => {
    const owner = await login("gym-plan-bad"), other = await login("gym-plan-bad");
    const a = await routine(owner.api, "A"), b = await routine(owner.api, "B"), foreign = await routine(other.api, "C");
    expect((await put(owner.api, { expectedRevision:null, config:config([a,b]) })).status).toBe(200);
    expect((await put(other.api, { expectedRevision:null, config:config([foreign]) })).status).toBe(200);
    const token = await assignment(owner.api);
    const payload = workout(a, monday, token);
    for (const invalid of [
      { ...payload, operationId: undefined },
      { ...payload, routineId: b },
      { ...payload, date: tuesday },
      { ...payload, sets: [] },
    ]) expect((await saveWorkout(owner.api, invalid)).status).toBe(422);
    expect((await saveWorkout(other.api, workout(foreign, monday, token))).status).toBe(422);
    expect(await assignment(owner.api)).toEqual(token);
    expect(await history(owner.api)).toEqual([]);
    expect(await history(other.api)).toEqual([]);
    expect((await owner.api("/api/gym/routines/"+a+"/archive", { method:"POST" })).status).toBe(200);
    expect((await saveWorkout(owner.api,payload)).status).toBe(422);
    expect(await history(owner.api)).toEqual([]);
    expect((await statusPlan(owner.api)).today).toEqual({ status:"review",routineId:a });
    // The person can keep the log explicitly without advancing the archived assignment.
    expect((await saveWorkout(owner.api, workout(a,monday))).status).toBe(201);
    expect((await statusPlan(owner.api)).today).toEqual({ status:"review",routineId:a });
  });

  it("commits a concurrent retry of the same operation once", async () => {
    const { api } = await login("gym-plan-concurrent");
    const a = await routine(api,"A"), b = await routine(api,"B");
    expect((await put(api,{expectedRevision:null,config:config([a,b])})).status).toBe(200);
    const payload=workout(a,monday,await assignment(api));
    const results=await Promise.all([saveWorkout(api,payload), saveWorkout(api,payload)]);
    expect(results.map(r=>r.status).sort()).toEqual([200,201]);
    const ids=await Promise.all(results.map(r=>r.json<{id:string}>()));
    expect(ids[0]!.id).toBe(ids[1]!.id);
    expect(await history(api)).toHaveLength(1);
    expect((await statusPlan(api)).plan).toMatchObject({cursor:1,lastDoneDay:monday});
  });

  it("rejects a second independent save for the same assignment instead of advancing twice", async () => {
    const { api } = await login("gym-plan-two-devices");
    const a=await routine(api,"A"), b=await routine(api,"B");
    expect((await put(api,{expectedRevision:null,config:config([a,b])})).status).toBe(200);
    const token=await assignment(api);
    const results=await Promise.all([saveWorkout(api,workout(a,monday,token)),saveWorkout(api,workout(a,monday,token))]);
    expect(results.map(r=>r.status).sort()).toEqual([201,422]);
    expect(await history(api)).toHaveLength(1);
    expect((await statusPlan(api)).plan).toMatchObject({cursor:1,lastDoneDay:monday});
  });

  it("does not advance after a failed database batch, and exact retry succeeds after recovery", async () => {
    const { api,userId } = await login("gym-plan-rollback");
    const a=await routine(api,"A"), b=await routine(api,"B");
    expect((await put(api,{expectedRevision:null,config:config([a,b])})).status).toBe(200);
    const token=await assignment(api);
    const payload=workout(a,monday,token);
    await env.DB.prepare("CREATE TRIGGER test_fail_planned_set BEFORE INSERT ON workout_sets WHEN NEW.exercise_name='Sentadilla' BEGIN SELECT RAISE(ABORT,'synthetic set failure'); END").run();
    try {
      expect((await saveWorkout(api,payload)).status).toBe(500);
      expect(await assignment(api)).toEqual(token);
      expect(await history(api)).toEqual([]);
      expect(await env.DB.prepare("SELECT COUNT(*) AS n FROM workout_receipts WHERE user_id=?").bind(userId).first<number>("n")).toBe(0);
    } finally {
      await env.DB.prepare("DROP TRIGGER test_fail_planned_set").run();
    }
    expect((await saveWorkout(api,payload)).status).toBe(201);
    expect((await statusPlan(api)).plan).toMatchObject({cursor:1});
  });
});

it("keeps today's completion when editing the plan and explicitly choosing the next starting routine",async()=>{
  const {api}=await login("gym-plan-edit-completed");
  const a=await routine(api,"A"), b=await routine(api,"B");
  expect((await put(api,{expectedRevision:null,config:config([a,b])})).status).toBe(200);
  expect((await saveWorkout(api,workout(a,monday,await assignment(api)))).status).toBe(201);
  const before=await statusPlan(api,monday);
  expect((await put(api,{expectedRevision:before.plan.revision,config:config([b,a],0)})).status).toBe(200);
  const edited=await statusPlan(api,monday);
  expect(edited.today).toEqual({status:"done"});
  expect(edited.plan).toMatchObject({cursor:0,lastDoneDay:monday,routineIds:[b,a]});
  expect((await assignment(api,tuesday)).routineId).toBe(b);
});
