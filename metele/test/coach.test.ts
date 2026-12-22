import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { clampProposal, COACH_LIMITS } from "../shared/meta";
import { login } from "./helpers";
import { coachDay, shiftCoachDay } from "../shared/coach-context";
import { quotaDay, quotaRemaining, reserveAttempt } from "../worker/coach/quota";
import { applyVersion, proposalVersion } from "../worker/coach/version";
import { captureNativeSnapshot } from "../worker/native-backup-snapshot";
import { restoreInitialNativeRecords } from "../worker/native-backup-initial-restore";

type Fake = { calls: unknown[]; reply: unknown; beforeReply?: () => Promise<void> };
const fakeAI = (reply: unknown): Fake & { e: typeof env } => {
  const f: Fake = { calls: [], reply };
  const AI = { run: async (_model: string, input: unknown) => { f.calls.push(input); await f.beforeReply?.(); return { response: f.reply }; } };
  return Object.assign(f, { e: { ...env, AI } as unknown as typeof env });
};
const profile = { sex: "m", birthYear: 1996, heightM: 1.78, activity: "moderate", goalDirection: "lose" };

const granted = { profile: true, weight: true, nutrition: true, activity: true };
const denied = { profile: false, weight: false, nutrition: false, activity: false };
async function setConsent(api: Awaited<ReturnType<typeof login>>["api"], permissions = granted) {
  const state = await (await api("/api/coach")).json<{ consent: { revision: string | null } }>();
  return api("/api/coach/consent", { method: "PUT", body: JSON.stringify({ expectedRevision: state.consent.revision, permissions }) });
}

async function seedEvidence(userId: string) {
  const today=coachDay();
  await env.DB.batch([
    ...[-10,-2].map(offset=>env.DB.prepare("INSERT INTO body_measurements (id,user_id,date,weight) VALUES (?,?,?,?)").bind(crypto.randomUUID(),userId,shiftCoachDay(today,offset),80)),
    ...Array.from({length:7},(_,i)=>env.DB.prepare("INSERT INTO daily_logs (id,user_id,date,intake_kcal,protein_g,adherence,extra) VALUES (?,?,?,?,?,?,?)").bind(crypto.randomUUID(),userId,shiftCoachDay(today,-i-1),2100,150,"yes",null)),
  ]);
}

async function ready(reply: unknown, authorize = true, evidence = true) {
  const ai = fakeAI(reply);
  const { api, userId } = await login("coach", ai.e);
  expect((await api("/api/coach/profile", { method: "PUT", body: JSON.stringify(profile) })).status).toBe(200);
  expect((await api(`/api/salud/body/${coachDay()}`, { method: "PUT", body: JSON.stringify({ weight: 80 }) })).status).toBe(200);
  if (evidence) await seedEvidence(userId);
  if (authorize) expect((await setConsent(api)).status).toBe(200);
  return { api, ai, userId };
}
type State = { base: { calories: number; protein: number } | null; target: { calories: number; protein: number; source: string } | null; pending: { id: string; kcal: number; protein: number; adjusted: boolean } | null; reviewsLeft: number; canUndo: boolean };

describe("target from the person's profile", () => {
  it("no profile, no target; with profile and a weigh-in, Dieta and Inicio show the computed one", async () => {
    const { api } = await login("coach");
    expect((await (await api("/api/coach")).json<State>()).target).toBeNull();
    expect((await api("/api/coach/profile", { method: "PUT", body: JSON.stringify({ ...profile, birthYear: 2020 }) })).status).toBe(400);
    await api("/api/coach/profile", { method: "PUT", body: JSON.stringify(profile) });
    await api(`/api/salud/body/${coachDay()}`, { method: "PUT", body: JSON.stringify({ weight: 80 }) });
    const s = await (await api("/api/coach")).json<State>();
    expect(s.target).toMatchObject({ calories: s.base!.calories, protein: s.base!.protein, source: "profile" });
    const day = await (await api(`/api/dieta/day/${coachDay()}`)).json<{ target: { source: string } }>();
    expect(day.target.source).toBe("profile");
  });
});

describe("deterministic proposal bounds", () => {
  const bounds = { kcalMin: 1503, kcalMax: 1707, proteinMin: 112, proteinMax: 128 };

  it("does not round below a non-multiple lower limit", () => {
    expect(clampProposal({ kcal: 1503, protein: 112 }, bounds)).toEqual({ kcal: 1503, protein: 112, adjusted: false });
  });

  it("does not round above a non-multiple upper limit", () => {
    expect(clampProposal({ kcal: 2000, protein: 160 }, bounds)).toEqual({ kcal: 1707, protein: 128, adjusted: true });
  });

  it("preserves ordinary rounding and the energy-based protein ceiling", () => {
    expect(clampProposal({ kcal: 1604, protein: 123 }, bounds)).toEqual({ kcal: 1600, protein: 125, adjusted: true });
    expect(clampProposal({ kcal: 1503, protein: 200 }, { ...bounds, proteinMax: 200 })?.protein).toBe(131);
  });
});

describe("adult-only Coach", () => {
  it("rejects a minor profile and preserves an older imported profile and its saved target", async () => {
    const { api, ai, userId } = await ready({ kcal: 2000, protein: 150, reason: "No debería llamarse nunca." });
    const year = new Date().getUTCFullYear();
    expect((await api("/api/coach/profile", { method: "PUT", body: JSON.stringify({ ...profile, birthYear: year - 17 }) })).status).toBe(400);
    await env.DB.prepare("update user_settings set birth_year = ?, kcal_target = 1900, protein_target = 130 where user_id = ?").bind(year - 17, userId).run();
    const state = await (await api("/api/coach")).json<State & { adultEligible: boolean }>();
    expect(state.adultEligible).toBe(false);
    expect(state.base).toBeNull();
    expect(state.target).toMatchObject({ calories: 1900, protein: 130 });
    expect((await api("/api/coach/review", { method: "POST" })).status).toBe(403);
    expect(ai.calls).toHaveLength(0);
    expect((await api("/api/dieta/day/" + coachDay())).status).toBe(200);
  });

  it("does not apply an earlier proposal after age becomes uncertain; it can still be dismissed", async () => {
    const { api, ai } = await ready({ kcal: 2100, protein: 150, reason: "Propuesta de prueba para un perfil adulto." });
    const p = await (await api("/api/coach/review", { method: "POST" })).json<{ id: string }>();
    const year = new Date().getUTCFullYear();
    expect((await api("/api/coach/profile", { method: "PUT", body: JSON.stringify({ ...profile, birthYear: year - 18 }) })).status).toBe(200);
    const state = await (await api("/api/coach")).json<State & { adultEligible: boolean }>();
    expect(state.adultEligible).toBe(false);
    expect(state.base).toBeNull();
    expect((await api(`/api/coach/proposals/${p.id}/apply`, { method: "POST" })).status).toBe(403);
    expect((await api("/api/coach/review", { method: "POST" })).status).toBe(403);
    expect(ai.calls).toHaveLength(1);
    expect((await api(`/api/coach/proposals/${p.id}/dismiss`, { method: "POST" })).status).toBe(200);
    expect((await (await api("/api/coach")).json<State>()).target).toBeNull();
  });
});

describe("infeasible recommendations", () => {
  it("does not call AI or modify a saved target when the allowed interval is empty", async () => {
    const { api, ai, userId } = await ready({ kcal: 2000, protein: 150, reason: "No debería llamarse nunca." });
    await env.DB.prepare("update user_settings set kcal_target = 1000, protein_target = 80 where user_id = ?").bind(userId).run();
    const before = (await (await api("/api/coach")).json<State>()).target;
    expect(before).toMatchObject({ calories: 1000, protein: 80 });
    expect((await api("/api/coach/review", { method: "POST" })).status).toBe(422);
    expect(ai.calls).toHaveLength(0);
    expect((await (await api("/api/coach")).json<State>()).target).toEqual(before);
  });
  it("blocks applying a proposal whose numerical bounds no longer hold", async () => {
    const { api, userId } = await ready({ kcal: 2100, protein: 150, reason: "Propuesta de prueba para un perfil adulto." });
    const p = await (await api("/api/coach/review", { method: "POST" })).json<{ id: string }>();
    await env.DB.prepare("update user_settings set kcal_target = 3500, protein_target = 160 where user_id = ?").bind(userId).run();
    const before = (await (await api("/api/coach")).json<State>()).target;
    expect((await api(`/api/coach/proposals/${p.id}/apply`, { method: "POST" })).status).toBe(409);
    expect((await (await api("/api/coach")).json<State>()).target).toEqual(before);
  });
});

describe("Coach permissions", () => {
  it("defaults to denial, preserves local calculation and requires explicit permission before AI", async () => {
    const { api, ai } = await ready({ kcal: 2100, protein: 150, reason: "Revisión sintética." }, false);
    const state = await (await api("/api/coach")).json<State & { consent: { revision: string | null; permissions: typeof denied } }>();
    expect(state.consent).toEqual({ revision: null, permissions: denied });
    expect(state.base).not.toBeNull();
    expect((await api("/api/coach/review", { method: "POST" })).status).toBe(403);
    expect(ai.calls).toHaveLength(0);
    expect((await setConsent(api, { ...denied, profile: true })).status).toBe(200);
    expect((await api("/api/coach/review", { method: "POST" })).status).toBe(403);
    expect(ai.calls).toHaveLength(0);
  });
  it("blocks unauthorized nutrition and omits unauthorized activity fields from the actual AI request", async () => {
    const { api, ai } = await ready({ kcal: 2100, protein: 150, reason: "Revisión sintética." }, false);
    expect((await setConsent(api, { ...denied, profile: true, weight: true })).status).toBe(200);
    expect((await api("/api/coach/review", { method: "POST" })).status).toBe(403);
    expect(ai.calls).toHaveLength(0);
    expect((await setConsent(api, { ...denied, profile: true, weight: true, nutrition: true })).status).toBe(200);
    expect((await api("/api/coach/review", { method: "POST" })).status).toBe(201);
    const input = ai.calls[0] as { messages: { role: string; content: string }[] };
    const facts = JSON.parse(input.messages.find(m => m.role === "user")!.content);
    expect(facts.ultimas_4_semanas).toHaveProperty("pesajes");
    for (const key of ["pasos_14_dias","pasos_promedio_14_dias"]) expect(facts.ultimas_4_semanas).not.toHaveProperty(key);
  });
  it("revocation invalidates pending proposals and stale settings cannot grant access again", async () => {
    const { api, ai } = await ready({ kcal: 2100, protein: 150, reason: "Revisión sintética." });
    const old = await (await api("/api/coach")).json<{ consent: { revision: string } }>();
    const proposal = await (await api("/api/coach/review", { method: "POST" })).json<{ id: string }>();
    const before = (await (await api("/api/coach")).json<State>()).target;
    expect((await setConsent(api, denied)).status).toBe(200);
    expect((await api("/api/coach/consent", { method: "PUT", body: JSON.stringify({ expectedRevision: old.consent.revision, permissions: granted }) })).status).toBe(409);
    expect((await api(`/api/coach/proposals/${proposal.id}/apply`, { method: "POST" })).status).toBe(404);
    expect((await api("/api/coach/review", { method: "POST" })).status).toBe(403);
    expect(ai.calls).toHaveLength(1);
    expect((await (await api("/api/coach")).json<State>()).target).toEqual(before);
  });
  it("does not persist an AI response after permissions are revoked during the call", async () => {
    const { api, ai, userId } = await ready({ kcal: 2100, protein: 150, reason: "Revisión sintética." });
    const before = (await (await api("/api/coach")).json<State>()).target;
    ai.beforeReply = async () => {
      expect((await setConsent(api, denied)).status).toBe(200);
    };
    expect((await api("/api/coach/review", { method: "POST" })).status).toBe(409);
    expect(ai.calls).toHaveLength(1);
    const state = await (await api("/api/coach")).json<State>();
    expect(state.pending).toBeNull();
    expect(state.target).toEqual(before);
    expect(await env.DB.prepare("SELECT count(*) AS n FROM coach_proposals WHERE user_id=?").bind(userId).first<number>("n")).toBe(0);
  });
  it("keeps consent isolated between accounts", async () => {
    const a = await ready({ kcal: 2100, protein: 150, reason: "Revisión sintética." });
    const b = await ready({ kcal: 2100, protein: 150, reason: "Revisión sintética." }, false);
    const stateA = await (await a.api("/api/coach")).json<{ consent: { revision: string } }>();
    expect((await b.api("/api/coach/consent", { method: "PUT", body: JSON.stringify({ expectedRevision: stateA.consent.revision, permissions: denied }) })).status).toBe(409);
    expect((await b.api("/api/coach/review", { method: "POST" })).status).toBe(403);
    expect(b.ai.calls).toHaveLength(0);
    expect((await a.api("/api/coach/review", { method: "POST" })).status).toBe(201);
    expect(a.ai.calls).toHaveLength(1);
  });
  it("does not export or restore active permissions; a restored account must consent itself", async () => {
    const { userId } = await ready({ kcal: 2100, protein: 150, reason: "Revisión sintética." });
    const snap = await captureNativeSnapshot(env.DB,userId);
    expect(snap.tables).not.toHaveProperty("coach_consent");
    const dest = await login("consent-restore");
    await restoreInitialNativeRecords(env.DB,dest.userId,snap);
    expect((await (await dest.api("/api/coach")).json<{ consent: { permissions: typeof denied } }>()).consent.permissions).toEqual(denied);
  });
});

describe("Coach context evidence", () => {
  it("does not call AI when data are insufficient, including today and future records", async () => {
    const {api,ai,userId}=await ready({kcal:2100,protein:150,reason:"Revisión sintética."},true,false);
    const today=coachDay();
    await env.DB.batch([0,1,2].map(offset=>env.DB.prepare("INSERT INTO daily_logs (id,user_id,date,intake_kcal,protein_g,extra) VALUES (?,?,?,?,?,?)").bind(crypto.randomUUID(),userId,shiftCoachDay(today,offset),2100,150,'{"intakeComplete":true}')));
    expect((await api("/api/coach/review",{method:"POST"})).status).toBe(422);
    expect(ai.calls).toHaveLength(0);
  });
  it("uses canonical declared totals, not food subtotals, and synced steps instead of adding manual steps", async () => {
    const {api,ai,userId}=await ready({kcal:2100,protein:150,reason:"Revisión sintética."});
    const date=shiftCoachDay(coachDay(),-1);
    await env.DB.batch([
      env.DB.prepare("INSERT INTO food_entries (id,user_id,date,position,name,kcal,protein) VALUES (?,?,?,?,?,?,?)").bind(crypto.randomUUID(),userId,date,0,"Prueba",500,30),
      env.DB.prepare("UPDATE daily_logs SET steps=8000 WHERE user_id=? AND date=?").bind(userId,date),
      env.DB.prepare("INSERT INTO health_daily (id,user_id,date,metric,value,unit,source,updated_at) VALUES (?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),userId,date,"step_count",0,"pasos","test",Date.now()),
    ]);
    expect((await api("/api/coach/review",{method:"POST"})).status).toBe(201);
    const input=ai.calls[0] as {messages:{role:string;content:string}[]};
    const facts=JSON.parse(input.messages.find(m=>m.role==="user")!.content).ultimas_4_semanas;
    expect(facts.comido_por_dia.find((x:{date:string})=>x.date===date)).toMatchObject({kcal:2100,protein:150,fuente_kcal:"declared"});
    expect(facts.pasos_14_dias).toContainEqual({date,value:0,source:"health"});
  });
  it("uses edits and deletions on closed days immediately without any confirmation", async () => {
    const {api,ai,userId}=await ready({kcal:2100,protein:150,reason:"Revisión sintética."});
    const date=shiftCoachDay(coachDay(),-1);
    // Use actual Dieta mutations on a previous day with no declared totals.
    await env.DB.prepare("DELETE FROM daily_logs WHERE user_id=? AND date=?").bind(userId,date).run();
    const food={name:"Prueba",basis:"1 porción",kcal:2000,protein:150};
    const add=await api(`/api/dieta/day/${date}/foods`,{method:"POST",body:JSON.stringify(food)});
    expect(add.status).toBe(201);
    const {food:created}=await add.json<{food:{id:string}}>();
    expect((await api("/api/coach/review",{method:"POST"})).status).toBe(201);
    const facts=()=>JSON.parse((ai.calls.at(-1) as {messages:{role:string;content:string}[]}).messages.find(m=>m.role==="user")!.content).ultimas_4_semanas;
    expect(facts().comido_por_dia.find((x:{date:string})=>x.date===date)).toMatchObject({kcal:2000,protein:150,fuente_kcal:"foods"});
    expect((await api(`/api/dieta/foods/${created.id}`,{method:"PUT",body:JSON.stringify({...food,kcal:2200})})).status).toBe(200);
    expect((await api("/api/coach/review",{method:"POST"})).status).toBe(201);
    expect(facts().comido_por_dia.find((x:{date:string})=>x.date===date)).toMatchObject({kcal:2200});
    expect((await api(`/api/dieta/foods/${created.id}`,{method:"DELETE"})).status).toBe(200);
    expect((await api("/api/coach/review",{method:"POST"})).status).toBe(422);
    expect(ai.calls).toHaveLength(2);
    expect(await env.DB.prepare("SELECT count(*) AS n FROM daily_logs WHERE user_id=? AND date=?").bind(userId,date).first<number>("n")).toBe(0);
  });
});

// Synthetic operational counters, without real AI calls or thousands of API requests.
async function seedAttempts(userId:string,day:string,count:number) {
  if (count<=0) return;
  await env.DB.prepare("WITH RECURSIVE seq(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM seq WHERE n<?) INSERT INTO coach_attempts (id,user_id,day,request_key,state,created_at) SELECT lower(hex(randomblob(16))),?,?,lower(hex(randomblob(16))),'finished',0 FROM seq").bind(count,userId,day).run();
}

describe("Coach attempt quota",()=>{
  it("reserves only the three remaining attempts atomically under concurrent requests",async()=>{
    const {api,ai,userId}=await ready({kcal:2100,protein:150,reason:"Revisión sintética."});
    await seedAttempts(userId,quotaDay(),COACH_LIMITS.perUserPerDay-3);
    const responses=await Promise.all(Array.from({length:6},()=>api("/api/coach/review",{method:"POST",headers:{"x-metele-coach-request":crypto.randomUUID()}})));
    expect(responses.filter(r=>r.status===201 || r.status===409)).toHaveLength(3);
    expect(responses.some(r=>r.status===201)).toBe(true);
    expect(responses.filter(r=>r.status===429)).toHaveLength(3);
    expect(ai.calls).toHaveLength(3);
    expect((await (await api("/api/coach")).json<State>()).reviewsLeft).toBe(0);
  });
  it("never repeats AI for the same request key, including after a lost response",async()=>{
    const {api,ai,userId}=await ready({kcal:2100,protein:150,reason:"Revisión sintética."});
    const headers={"x-metele-coach-request":crypto.randomUUID()};
    const responses=await Promise.all([api("/api/coach/review",{method:"POST",headers}),api("/api/coach/review",{method:"POST",headers})]);
    expect(responses.map(r=>r.status).sort()).toEqual([201,409]);
    expect((await api("/api/coach/review",{method:"POST",headers})).status).toBe(409);
    expect(ai.calls).toHaveLength(1);
    expect(await quotaRemaining(env.DB,userId)).toBe(COACH_LIMITS.perUserPerDay-1);
    const snapshot=await captureNativeSnapshot(env.DB,userId);
    expect(snapshot.tables).not.toHaveProperty("coach_attempts");
    expect(snapshot.tables).not.toHaveProperty("coach_daily_usage");
  });
  it("does not count restored historical proposals or double count new ones, and resets at the UTC boundary",async()=>{
    const {api,userId}=await ready({kcal:2100,protein:150,reason:"Revisión sintética."});
    const day=quotaDay();
    await env.DB.prepare("INSERT INTO coach_proposals (id,user_id,day,kcal,protein,reason,adjusted,status) VALUES (?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),userId,day,2100,150,"Antigua",0,"dismissed").run();
    expect(await quotaRemaining(env.DB,userId,day)).toBe(COACH_LIMITS.perUserPerDay);
    expect((await api("/api/coach/review",{method:"POST"})).status).toBe(201);
    expect(await quotaRemaining(env.DB,userId,day)).toBe(COACH_LIMITS.perUserPerDay-1);
    expect(await quotaRemaining(env.DB,userId,shiftCoachDay(day,1))).toBe(COACH_LIMITS.perUserPerDay);
    expect(quotaDay(new Date("2026-12-17T23:59:59Z"))).toBe("2026-12-17");
    expect(quotaDay(new Date("2026-12-18T00:00:00Z"))).toBe("2026-12-18");
  });
  it("enforces the global cap across users on an isolated synthetic day",async()=>{
    const a=await ready({},true,false), b=await ready({},true,false);
    const day="2099-01-01";
    const rev=async(api:typeof a.api)=>(await (await api("/api/coach")).json<{consent:{revision:string}}>()).consent.revision;
    // Fill the shared daily quota and delete a synthetic account; past
    // aggregate consumption remains but the personal rows disappear.
    const removed=await login("quota-deleted");
    await seedAttempts(removed.userId,day,1);
    await env.DB.prepare("DELETE FROM users WHERE id=?").bind(removed.userId).run();
    expect(await env.DB.prepare("SELECT count(*) AS n FROM coach_attempts WHERE user_id=?").bind(removed.userId).first<number>("n")).toBe(0);
    for(let remaining=COACH_LIMITS.allUsersPerDay-2;remaining>0;remaining-=COACH_LIMITS.perUserPerDay) {
      const other=await login("quota-other");
      await seedAttempts(other.userId,day,Math.min(remaining,COACH_LIMITS.perUserPerDay));
    }
    const [ra,rb]=await Promise.all([rev(a.api),rev(b.api)]);
    const reservations=await Promise.all([reserveAttempt(env.DB,a.userId,crypto.randomUUID(),ra,day),reserveAttempt(env.DB,b.userId,crypto.randomUUID(),rb,day)]);
    expect(reservations.filter(Boolean)).toHaveLength(1);
    expect(await quotaRemaining(env.DB,a.userId,day)).toBe(0);
    expect(await quotaRemaining(env.DB,b.userId,day)).toBe(0);
  });
});

describe("AI coach", () => {
  it("proposes, the person approves, and it can be undone", async () => {
    const { api, ai } = await ready({ kcal: 2100, protein: 160, reason: "Bajaste 0,3 kg por semana cumpliendo: subo un poco." });
    const before = (await (await api("/api/coach")).json<State>()).target!;
    const res = await api("/api/coach/review", { method: "POST" });
    expect(res.status).toBe(201);
    const p = await res.json<{ id: string; kcal: number; protein: number; adjusted: boolean }>();
    expect(ai.calls).toHaveLength(1);
    expect(JSON.stringify(ai.calls[0])).toContain("limites");

    // Nothing changes until the person approves.
    expect((await (await api("/api/coach")).json<State>()).target).toEqual(before);
    expect((await api(`/api/coach/proposals/${p.id}/apply`, { method: "POST" })).status).toBe(200);
    const after = await (await api("/api/coach")).json<State>();
    expect(after.target).toMatchObject({ calories: p.kcal, protein: p.protein, source: "settings" });

    expect((await api(`/api/coach/proposals/${p.id}/undo`, { method: "POST" })).status).toBe(200);
    expect((await (await api("/api/coach")).json<State>()).target).toEqual(before);
  });

  it("reads the OpenAI-style answer production returns", async () => {
    const ai = fakeAI(null);
    ai.e = { ...env, AI: { run: async () => ({ choices: [{ message: { content: JSON.stringify({ kcal: 2050, protein: 155, reason: "Vas bien: ajusto un poco hacia tu objetivo." }) } }] }) } } as unknown as typeof env;
    const { api, userId } = await login("coach", ai.e);
    await api("/api/coach/profile", { method: "PUT", body: JSON.stringify(profile) });
    await api(`/api/salud/body/${coachDay()}`, { method: "PUT", body: JSON.stringify({ weight: 80 }) });
    await seedEvidence(userId);
    expect((await setConsent(api)).status).toBe(200);
    const res = await api("/api/coach/review", { method: "POST" });
    expect(res.status).toBe(201);
    const reply=await res.json<{reason:string}>();
    expect(reply.reason).toContain("7/28");
    expect(reply.reason).not.toContain("Vas bien");
  });

  it("numbers outside the bounds are pulled back in by code", async () => {
    const { api } = await ready({ kcal: 900, protein: 400, reason: "Propuesta exagerada para probar los límites." });
    const p = await (await api("/api/coach/review", { method: "POST" })).json<{ kcal: number; protein: number; adjusted: boolean }>();
    expect(p.adjusted).toBe(true);
    expect(p.kcal).toBeGreaterThanOrEqual(1500);
    expect(p.protein).toBeLessThanOrEqual(Math.round(80 * 2.4));
  });

  it("a malformed AI answer stores no proposal but consumes one reserved attempt", async () => {
    const { api } = await ready({ kcal: "mucho" });
    expect((await api("/api/coach/review", { method: "POST" })).status).toBe(502);
    expect((await (await api("/api/coach")).json<State>()).reviewsLeft).toBe(COACH_LIMITS.perUserPerDay-1);
  });

  it(`allows more than the former three reviews and stops at ${COACH_LIMITS.perUserPerDay} per day`, async () => {
    const { api, ai, userId } = await ready(JSON.stringify({ kcal: 2000, protein: 150, reason: "Mantengo la meta: faltan datos de comidas." }));
    for (let i = 0; i < 5; i++) expect((await api("/api/coach/review", { method: "POST" })).status).toBe(201);
    expect(await quotaRemaining(env.DB,userId)).toBe(COACH_LIMITS.perUserPerDay-5);
    await seedAttempts(userId,quotaDay(),COACH_LIMITS.perUserPerDay-6);
    expect((await api("/api/coach/review", { method: "POST" })).status).toBe(201);
    expect((await api("/api/coach/review", { method: "POST" })).status).toBe(429);
    expect(ai.calls).toHaveLength(6);
  });

  it("needs a profile and a weigh-in first, and never touches another person's proposal", async () => {
    const lone = fakeAI({ kcal: 2000, protein: 150, reason: "No debería llamarse nunca." });
    const { api } = await login("coach", lone.e);
    expect((await api("/api/coach/review", { method: "POST" })).status).toBe(400);
    expect(lone.calls).toHaveLength(0);

    const { api: owner } = await ready({ kcal: 2000, protein: 150, reason: "Mantengo la meta vigente por ahora." });
    const p = await (await owner("/api/coach/review", { method: "POST" })).json<{ id: string }>();
    expect((await api(`/api/coach/proposals/${p.id}/apply`, { method: "POST" })).status).toBe(404);
  });
});

describe("versioned proposal transitions",()=>{
  const reply={kcal:2100,protein:150,reason:"Revisión sintética."};
  const post={method:"POST"};
  it("does not overwrite a changed target even when its new value remains within bounds",async()=>{
    const {api,userId}=await ready(reply);
    const p=await (await api("/api/coach/review",post)).json<{id:string}>();
    await env.DB.prepare("UPDATE user_settings SET kcal_target=2200,protein_target=150 WHERE user_id=?").bind(userId).run();
    const before=(await (await api("/api/coach")).json<State>()).target;
    expect((await api(`/api/coach/proposals/${p.id}/apply`,post)).status).toBe(409);
    expect((await (await api("/api/coach")).json<State>()).target).toEqual(before);
  });
  it("makes simultaneous apply and undo retries safe, preserving the actual prior source",async()=>{
    const {api,userId}=await ready(reply);
    await env.DB.prepare("UPDATE user_settings SET prefs=? WHERE user_id=?").bind('{"targetSource":"plan","other":7}',userId).run();
    const p=await (await api("/api/coach/review",post)).json<{id:string}>();
    const apply=`/api/coach/proposals/${p.id}/apply`,undo=`/api/coach/proposals/${p.id}/undo`;
    expect((await Promise.all([api(apply,post),api(apply,post)])).map(r=>r.status)).toEqual([200,200]);
    expect((await api("/api/coach/undo",post)).status).toBe(409);
    expect((await Promise.all([api(undo,post),api(undo,post)])).map(r=>r.status)).toEqual([200,200]);
    expect(JSON.parse((await env.DB.prepare("SELECT prefs FROM user_settings WHERE user_id=?").bind(userId).first<string>("prefs"))!)).toEqual({targetSource:"plan",other:7});
  });
  it("refuses undo after a later manual edit even if the numbers return to their original values",async()=>{
    const {api,userId}=await ready(reply);
    const p=await (await api("/api/coach/review",post)).json<{id:string;kcal:number;protein:number}>();
    expect((await api(`/api/coach/proposals/${p.id}/apply`,post)).status).toBe(200);
    await env.DB.prepare("UPDATE user_settings SET kcal_target=? WHERE user_id=?").bind(p.kcal+25,userId).run();
    await env.DB.prepare("UPDATE user_settings SET kcal_target=? WHERE user_id=?").bind(p.kcal,userId).run();
    expect((await (await api("/api/coach")).json<State>()).canUndo).toBe(false);
    expect((await api(`/api/coach/proposals/${p.id}/undo`,post)).status).toBe(409);
  });
  it("does not publish a response when a closed day changed during the AI call",async()=>{
    const {api,ai,userId}=await ready(reply);
    ai.beforeReply=async()=>{await env.DB.prepare("UPDATE daily_logs SET intake_kcal=2200 WHERE user_id=?").bind(userId).run();};
    expect((await api("/api/coach/review",post)).status).toBe(409);
    expect((await (await api("/api/coach")).json<State>()).pending).toBeNull();
  });
  it("keeps the newer review when an older response arrives last",async()=>{
    const {api,ai}=await ready(reply);
    let release!:()=>void,entered!:()=>void;
    const wait=new Promise<void>(r=>{release=r;});
    const started=new Promise<void>(r=>{entered=r;});
    ai.beforeReply=async()=>{if(ai.calls.length===1){entered();await wait;}};
    const older=api("/api/coach/review",post);
    await started;
    const newer=await api("/api/coach/review",post);
    release();
    expect(newer.status).toBe(201);
    expect((await older).status).toBe(409);
    const p=await newer.json<{id:string}>();
    expect((await (await api("/api/coach")).json<State>()).pending?.id).toBe(p.id);
  });
  it("keeps legacy history inert and excludes operational authorization from backups",async()=>{
    const {api,userId}=await ready(reply);
    const id=crypto.randomUUID();
    await env.DB.prepare("INSERT INTO coach_proposals(id,user_id,day,kcal,protein,reason,adjusted,status) VALUES (?,?,?,?,?,?,?,?)").bind(id,userId,quotaDay(),2100,150,"Anterior",0,"pending").run();
    expect((await api(`/api/coach/proposals/${id}/apply`,post)).status).toBe(409);
    expect((await api(`/api/coach/proposals/${id}/dismiss`,post)).status).toBe(200);
    const p=await (await api("/api/coach/review",post)).json<{id:string}>();
    const other=await login("version-isolation");
    expect((await other.api(`/api/coach/proposals/${p.id}/apply`,post)).status).toBe(404);
    expect((await other.api(`/api/coach/proposals/${p.id}/undo`,post)).status).toBe(404);
    const snap=await captureNativeSnapshot(env.DB,userId);
    expect(snap.tables).not.toHaveProperty("coach_context_revisions");
    expect(snap.tables).not.toHaveProperty("coach_proposal_versions");
  });
});

describe("atomic freshness gate",()=>{
  it("rejects the actual write if the account changes after the preflight read",async()=>{
    const {api,userId}=await ready({kcal:2100,protein:150,reason:"Revisión sintética."});
    const p=await (await api("/api/coach/review",{method:"POST"})).json<{id:string;kcal:number;protein:number}>();
    const version=await proposalVersion(env.DB,userId,p.id);
    expect(version).not.toBeNull();
    await env.DB.prepare("UPDATE user_settings SET kcal_target=2200,protein_target=150 WHERE user_id=?").bind(userId).run();
    expect(await applyVersion(env.DB,userId,p.id,version!,{kcal:null,protein:null,prefs:null},{kcal:p.kcal,protein:p.protein,prefs:{targetSource:"coach"}})).toBe(false);
    expect(await env.DB.prepare("SELECT kcal_target FROM user_settings WHERE user_id=?").bind(userId).first<number>("kcal_target")).toBe(2200);
    expect(await env.DB.prepare("SELECT status FROM coach_proposals WHERE id=?").bind(p.id).first<string>("status")).toBe("pending");
  });
  it("rejects approval with a stale tab's account header without writing either account",async()=>{
    const a=await ready({kcal:2100,protein:150,reason:"Revisión sintética."});
    const b=await ready({kcal:2100,protein:150,reason:"Revisión sintética."});
    const p=await (await a.api("/api/coach/review",{method:"POST"})).json<{id:string}>();
    const before=(await (await b.api("/api/coach")).json<State>()).target;
    const res=await b.api(`/api/coach/proposals/${p.id}/apply`,{method:"POST",headers:{"x-metele-account":a.userId}});
    expect(res.status).toBe(409);
    expect((await (await b.api("/api/coach")).json<State>()).target).toEqual(before);
    expect((await (await a.api("/api/coach")).json<State>()).pending?.id).toBe(p.id);
  });
});

describe("proposal source and restore boundaries",()=>{
  it("refuses an old proposal after editing a closed food day through the Dieta API",async()=>{
    const {api}=await ready({kcal:2100,protein:150,reason:"Revisión sintética."});
    const p=await (await api("/api/coach/review",{method:"POST"})).json<{id:string}>();
    const date=shiftCoachDay(coachDay(),-1);
    expect((await api(`/api/dieta/day/${date}/foods`,{method:"POST",body:JSON.stringify({name:"Prueba",basis:"1 porción",kcal:100,protein:10})})).status).toBe(201);
    expect((await api(`/api/coach/proposals/${p.id}/apply`,{method:"POST"})).status).toBe(409);
  });
  it("never exports the authority to undo an accepted adjustment to another account",async()=>{
    const {api,userId}=await ready({kcal:2100,protein:150,reason:"Revisión sintética."});
    const p=await (await api("/api/coach/review",{method:"POST"})).json<{id:string}>();
    expect((await api(`/api/coach/proposals/${p.id}/apply`,{method:"POST"})).status).toBe(200);
    const snap=await captureNativeSnapshot(env.DB,userId);
    const dest=await login("version-restore");
    await restoreInitialNativeRecords(env.DB,dest.userId,snap);
    const restored=await (await dest.api("/api/coach")).json<State>();
    expect(restored.canUndo).toBe(false);
    expect(restored.pending).toBeNull();
    expect(await env.DB.prepare("SELECT count(*) AS n FROM coach_proposal_versions WHERE user_id=?").bind(dest.userId).first<number>("n")).toBe(0);
    expect((await dest.api(`/api/coach/proposals/${p.id}/undo`,{method:"POST"})).status).toBe(404);
  });
});

describe("explicit nutritional target origin",()=>{
  it("keeps legacy numbers, preserves plans, selects manual and calculated, and agrees across all screens",async()=>{
    const {api,userId}=await ready({kcal:2100,protein:150,reason:"Prueba."});
    const day=coachDay();
    const read=async(origin:string,calories?:number)=>{
      const c=(await (await api("/api/coach")).json<{target:Record<string,unknown>}>()).target;
      const d=(await (await api(`/api/dieta/day/${day}`)).json<{target:Record<string,unknown>}>()).target;
      const h=(await (await api(`/api/inicio/today?date=${day}`)).json<{nutrition:{target:Record<string,unknown>}}>()).nutrition.target;
      expect(c.origin).toBe(origin);
      if(calories!==undefined)expect(c.calories).toBe(calories);
      expect(d).toEqual(c);
      expect(h).toMatchObject({origin,calories:c.calories,protein:c.protein,source:c.source,planName:c.planName});
      return c;
    };
    await env.DB.prepare("UPDATE user_settings SET kcal_target=2300,protein_target=140,prefs=? WHERE user_id=?").bind('{"other":7}',userId).run();
    await read("legacy",2300);
    const plan=await (await api("/api/dieta/plans",{method:"POST",body:JSON.stringify({name:"Plan A",calories:2400,protein:150,fat:60})})).json<{id:string}>();
    await read("plan",2400);
    const choose=(body:unknown)=>api("/api/coach/target",{method:"PUT",body:JSON.stringify(body)});
    expect((await choose({origin:"manual",calories:2200,protein:155})).status).toBe(200);
    await read("manual",2200);
    let plans=await (await api("/api/dieta/plans")).json<{activeId:string|null;plans:{id:string}[]}>();
    expect(plans.activeId).toBeNull();
    expect(plans.plans.map(p=>p.id)).toContain(plan.id);
    expect((await choose({origin:"coach",calories:1900,protein:120})).status).toBe(400);
    expect((await choose({origin:"manual",calories:1000,protein:400})).status).toBe(400);
    expect((await choose({origin:"calculated"})).status).toBe(200);
    const calculated=await read("calculated");
    await env.DB.prepare("INSERT INTO body_measurements(id,user_id,date,weight) VALUES(?,?,?,?)").bind(crypto.randomUUID(),userId,shiftCoachDay(day,5),100).run();
    expect(await read("calculated")).toEqual(calculated);
    expect(await env.DB.prepare("SELECT kcal_target FROM user_settings WHERE user_id=?").bind(userId).first<number>("kcal_target")).toBe(2200);
    expect((await api(`/api/dieta/plans/${plan.id}/activate`,{method:"POST"})).status).toBe(200);
    await read("plan",2400);
    plans=await (await api("/api/dieta/plans")).json();
    expect(plans.activeId).toBe(plan.id);
    expect(JSON.parse((await env.DB.prepare("SELECT prefs FROM user_settings WHERE user_id=?").bind(userId).first<string>("prefs"))!).other).toBe(7);
  });
  it("manual selection invalidates pending Coach proposal and a later Coach undo restores manual origin",async()=>{
    const {api}=await ready({kcal:2200,protein:150,reason:"Revisión sintética de la meta."});
    const choose=()=>api("/api/coach/target",{method:"PUT",body:JSON.stringify({origin:"manual",calories:2200,protein:150})});
    const review=await api("/api/coach/review",{method:"POST"});
    expect(review.status).toBe(201);
    const first=await review.json<{id:string}>();
    expect(first.id).toBeTruthy();
    expect((await choose()).status).toBe(200);
    expect((await api(`/api/coach/proposals/${first.id}/apply`,{method:"POST"})).status).toBe(409);
    const nextReview=await api("/api/coach/review",{method:"POST"});
    expect(nextReview.status).toBe(201);
    const next=await nextReview.json<{id:string}>();
    expect(next.id).toBeTruthy();
    expect((await api(`/api/coach/proposals/${next.id}/apply`,{method:"POST"})).status).toBe(200);
    expect((await (await api("/api/coach")).json<State>()).target).toMatchObject({origin:"coach"});
    expect((await api(`/api/coach/proposals/${next.id}/undo`,{method:"POST"})).status).toBe(200);
    expect((await (await api("/api/coach")).json<State>()).target).toMatchObject({origin:"manual",calories:2200,protein:150});
  });
  it("unavailable calculation leaves existing manual target untouched, account isolation",async()=>{
    const a=await login("manual-a"),b=await login("manual-b");
    expect((await a.api("/api/coach/target",{method:"PUT",body:JSON.stringify({origin:"manual",calories:2100,protein:150})})).status).toBe(200);
    expect((await a.api("/api/coach/target",{method:"PUT",body:JSON.stringify({origin:"calculated"})})).status).toBe(422);
    expect((await (await a.api("/api/coach")).json<State>()).target).toMatchObject({origin:"manual",calories:2100});
    expect((await (await b.api("/api/coach")).json<State>()).target).toBeNull();
  });
});

describe("review experience and explicit edited approval",()=>{
  it("does not display invented provider claims and retains real coverage",async()=>{
    const {api}=await ready({kcal:900,protein:400,reason:"Bajaste 99 kg, cumpliste todo y necesitás 900 kcal."});
    const response=await api("/api/coach/review",{method:"POST"});
    expect(response.status).toBe(201);
    const p=await response.json<{reason:string;adjusted:boolean;id:string}>();
    expect(p.adjusted).toBe(true);
    expect(p.reason).not.toMatch(/99 kg|900 kcal|cumpliste todo/);
    expect(p.reason).toContain("7/28");
    const state=await (await api("/api/coach")).json<{pending:{reason:string;comparison:{evidence:{intakeDays:number;weightDays:number}}}}>();
    expect(state.pending.reason).not.toContain("99 kg");
    expect(state.pending.comparison.evidence).toMatchObject({intakeDays:7,weightDays:2});
  });
  it("applies exact edited integers without AI, rejects invalid values and mismatched retries, and undoes",async()=>{
    const {api,ai,userId}=await ready({kcal:2100,protein:150,reason:"Revisión sintética de prueba."});
    const before=(await (await api("/api/coach")).json<State>()).target;
    const p=await (await api("/api/coach/review",{method:"POST"})).json<{id:string;kcal:number;protein:number}>();
    const path=`/api/coach/proposals/${p.id}/apply`;
    const apply=(body:unknown)=>api(path,{method:"POST",body:JSON.stringify(body)});
    expect((await apply({kcal:1,protein:150})).status).toBe(422);
    expect((await apply({kcal:p.kcal,protein:150.5})).status).toBe(400);
    expect((await (await api("/api/coach")).json<State>()).target).toEqual(before);
    const next={kcal:p.kcal+1,protein:p.protein};
    expect((await apply(next)).status).toBe(200);
    expect((await apply(next)).status).toBe(200);
    expect((await apply({kcal:p.kcal,protein:p.protein})).status).toBe(409);
    expect(ai.calls).toHaveLength(1);
    expect((await (await api("/api/coach")).json<State>()).target).toMatchObject({calories:next.kcal,protein:next.protein});
    const saved=await env.DB.prepare("SELECT kcal,protein,reason FROM coach_proposals WHERE id=? AND user_id=?").bind(p.id,userId).first<{kcal:number;protein:number;reason:string}>();
    expect(saved).toMatchObject(next);
    expect(saved?.reason).toContain("Así queda con los números que elegiste.");
    expect((await api(`/api/coach/proposals/${p.id}/undo`,{method:"POST"})).status).toBe(200);
    expect((await (await api("/api/coach")).json<State>()).target).toEqual(before);
  });
});

describe("shared Coach operational events",()=>{
  it("records proposal, explicit approval and undo once, without storing prompts or exporting authority",async()=>{
    const {api,ai,userId}=await ready({kcal:2100,protein:150,reason:"Texto privado del proveedor."});
    const p=await (await api("/api/coach/review",{method:"POST"})).json<{id:string;kcal:number;protein:number}>();
    const path=`/api/coach/proposals/${p.id}`;
    const apply=()=>api(path+"/apply",{method:"POST",body:JSON.stringify({kcal:p.kcal,protein:p.protein})});
    expect((await apply()).status).toBe(200);expect((await apply()).status).toBe(200);
    expect((await api(path+"/undo",{method:"POST"})).status).toBe(200);
    expect((await api(path+"/undo",{method:"POST"})).status).toBe(200);
    const rows=await env.DB.prepare("SELECT * FROM coach_events WHERE user_id=? ORDER BY rowid").bind(userId).all<{event:string;actor:string;domain:string;created_at:number}>();
    expect(rows.results.map(x=>[x.event,x.actor,x.domain])).toEqual([["proposed","system","nutrition"],["applied","account","nutrition"],["undone","account","nutrition"]]);
    expect(rows.results.every(x=>x.created_at>0)).toBe(true);
    expect(JSON.stringify(rows)).not.toContain("Texto privado");
    expect(ai.calls).toHaveLength(1);
    expect((await captureNativeSnapshot(env.DB,userId)).tables).not.toHaveProperty("coach_events");
    await env.DB.prepare("DELETE FROM users WHERE id=?").bind(userId).run();
    expect(await env.DB.prepare("SELECT count(*) AS n FROM coach_events WHERE user_id=?").bind(userId).first("n")).toBe(0);
  });
  it("distinguishes account dismissal from superseded proposals and isolates accounts",async()=>{
    const a=await ready({kcal:2100,protein:150,reason:"Revisión sintética."});
    const b=await ready({kcal:2100,protein:150,reason:"Revisión sintética."});
    const review=async()=>await (await a.api("/api/coach/review",{method:"POST"})).json<{id:string}>();
    const p=await review(),q=await review();
    const path=`/api/coach/proposals/${q.id}/dismiss`;
    expect((await b.api(path,{method:"POST"})).status).toBe(404);
    expect((await a.api(path,{method:"POST"})).status).toBe(200);
    expect((await a.api(path,{method:"POST"})).status).toBe(200);
    const rows=await env.DB.prepare("SELECT proposal_id,event,actor FROM coach_events WHERE user_id=? AND event='dismissed' ORDER BY rowid").bind(a.userId).all();
    expect(rows.results).toEqual([{proposal_id:p.id,event:"dismissed",actor:"system"},{proposal_id:q.id,event:"dismissed",actor:"account"}]);
    expect(await env.DB.prepare("SELECT count(*) AS n FROM coach_events WHERE user_id=?").bind(b.userId).first("n")).toBe(0);
  });
});

describe("B04 integrated acceptance",()=>{
  it("preserves manual goals and blocks AI when the latest imported weight is outside the canonical range",async()=>{
    const {api,ai,userId}=await ready({kcal:2200,protein:150,reason:"Revisión sintética."});
    expect((await api("/api/coach/target",{method:"PUT",body:JSON.stringify({origin:"manual",calories:2200,protein:150})})).status).toBe(200);
    await env.DB.prepare("INSERT INTO body_measurements(id,user_id,date,weight) VALUES(?,?,?,?) ON CONFLICT(user_id,date) DO UPDATE SET weight=excluded.weight").bind(crypto.randomUUID(),userId,coachDay(),301).run();
    const state=await (await api("/api/coach")).json<State>();
    expect(state.base).toBeNull();
    expect(state.target).toMatchObject({origin:"manual",calories:2200,protein:150});
    expect((await api("/api/coach/review",{method:"POST"})).status).toBe(422);
    expect(ai.calls).toHaveLength(0);
    expect((await (await api("/api/coach")).json<State>()).target).toEqual(state.target);
  });
  it("follows consent, dismissal, edited approval, cross-screen agreement, undo and revocation without additional AI",async()=>{
    const {api,ai,userId}=await ready({kcal:2200,protein:150,reason:"Revisión sintética."},false);
    const post={method:"POST"};
    const state=async()=>await (await api("/api/coach")).json<State>();
    const choose=await api("/api/coach/target",{method:"PUT",body:JSON.stringify({origin:"manual",calories:2200,protein:150})});
    expect(choose.status).toBe(200);
    const before=(await state()).target;
    expect((await api("/api/coach/review",post)).status).toBe(403);
    expect(ai.calls).toHaveLength(0);
    expect((await setConsent(api,{...granted,activity:false})).status).toBe(200);
    const review=async()=>{const r=await api("/api/coach/review",post);expect(r.status).toBe(201);return r.json<{id:string;kcal:number;protein:number}>();};
    const rejected=await review();
    expect((await api(`/api/coach/proposals/${rejected.id}/dismiss`,post)).status).toBe(200);
    expect((await state()).target).toEqual(before);
    const p=await review();
    expect((await state()).target).toEqual(before);
    const numbers={kcal:p.kcal+1,protein:p.protein};
    expect((await api(`/api/coach/proposals/${p.id}/apply`,{method:"POST",body:JSON.stringify(numbers)})).status).toBe(200);
    const applied=(await state()).target;
    expect(applied).toMatchObject({origin:"coach",calories:numbers.kcal,protein:numbers.protein});
    const day=coachDay();
    expect((await (await api(`/api/dieta/day/${day}`)).json<{target:unknown}>()).target).toEqual(applied);
    expect((await (await api(`/api/inicio/today?date=${day}`)).json<{nutrition:{target:unknown}}>()).nutrition.target).toMatchObject({origin:"coach",calories:numbers.kcal,protein:numbers.protein});
    expect((await api(`/api/coach/proposals/${p.id}/undo`,post)).status).toBe(200);
    expect((await state()).target).toEqual(before);
    expect((await setConsent(api,denied)).status).toBe(200);
    expect((await api("/api/coach/review",post)).status).toBe(403);
    expect(ai.calls).toHaveLength(2);
    expect((await state()).reviewsLeft).toBe(COACH_LIMITS.perUserPerDay-2);
    const events=await env.DB.prepare("SELECT event,actor FROM coach_events WHERE user_id=? ORDER BY rowid").bind(userId).all();
    expect(events.results).toEqual([{event:"proposed",actor:"system"},{event:"dismissed",actor:"account"},{event:"proposed",actor:"system"},{event:"applied",actor:"account"},{event:"undone",actor:"account"}]);
    const snapshot=await captureNativeSnapshot(env.DB,userId);
    expect(snapshot.tables.coach_proposals).toHaveLength(2);
    expect(snapshot.tables).not.toHaveProperty("coach_events");
    expect(snapshot.tables).not.toHaveProperty("coach_consent");
  });
});

it("preserves a newly configured gym plan when undoing a Coach adjustment that started before it", async () => {
  const {api}=await ready({kcal:2100,protein:150,reason:"Revisión sintética."});
  const r=await api("/api/gym/routines",{method:"POST",body:JSON.stringify({name:"Gym",cardio:null,items:[{exerciseName:"Remo",sets:3,reps:"8",restSec:90,group:null,note:null}]})});
  expect(r.status).toBe(201);
  const {id:routineId}=await r.json<{id:string}>();
  const proposal=await api("/api/coach/review",{method:"POST"});
  expect(proposal.status).toBe(201);
  const {id}=await proposal.json<{id:string}>();
  expect((await api("/api/coach/proposals/"+id+"/apply",{method:"POST"})).status).toBe(200);
  const saved=await api("/api/gym/plan",{method:"PUT",body:JSON.stringify({expectedRevision:null,config:{mode:"order",routineIds:[routineId],startIndex:0}})});
  expect(saved.status).toBe(200);
  const {plan}=await saved.json<{plan:unknown}>();
  expect((await api("/api/coach/proposals/"+id+"/undo",{method:"POST"})).status).toBe(200);
  expect(await (await api("/api/gym/plan?day=2026-12-21")).json()).toMatchObject({plan});
});
