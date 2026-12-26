import { measuredReferenceKey, type MeasuredReference, type MeasuredReferenceResponse } from "../shared/gym-measured-reference";
import { describe, expect, it } from "vitest";
import { env } from "cloudflare:test";
import { db } from "../worker/session";
import { exercises, workoutReceipts, workoutSessions, workoutSets } from "../worker/db/schema";
import { decryptBackup, sha256Hex } from "../shared/backup-crypto";
import { SESSION_NOTES_KEY, isRecordedEffectiveSet, type RoutineInput, type SessionInput } from "../shared/gym";
import { mapFullPayload } from "../shared/legacy-map";
import full from "../tools/backup-fixtures/out/full.json";
import manifest from "../tools/backup-fixtures/out/manifest.json";
import { login } from "./helpers";
import { captureNativeSnapshot } from "../worker/native-backup-snapshot";
import { restoreInitialNativeRecords, restoreSelectedNativeRecords } from "../worker/native-backup-initial-restore";
import type { ExerciseMeasurement } from "../shared/gym-measurements";
import type { MeasuredPerformanceDetail, MeasuredPerformanceOption } from "../shared/gym-performance";
import { ROUTINE_ORIGIN_KEY } from "../shared/gym-routine-origin";

type Api = Awaited<ReturnType<typeof login>>["api"];
type Routine = { id: string; name: string; source: string; archived: boolean; items: RoutineInput["items"] };
const json = (b: unknown) => ({ body: JSON.stringify(b) });
const post = (api: Api, path: string, b?: unknown) => api(path, { method: "POST", ...(b === undefined ? {} : json(b)) });
const put = (api: Api, path: string, b: unknown) => api(path, { method: "PUT", ...json(b) });

const routine: RoutineInput = {
  name: "Empuje casero",
  cardio: "20 min caminata",
  items: [
    { exerciseName: "Press banca con barra", sets: 3, reps: "6–8", restSec: 150, group: null, note: "Controlá la bajada." },
    { exerciseName: "Fondos", sets: 2, reps: "8–12", restSec: 90, group: "A", note: null },
  ],
};

const session: SessionInput = {
  date: "2026-12-10",
  name: "Empuje casero",
  durationSec: 3120,
  cardio: "15 min bici",
  sets: [
    { exerciseName: "Press banca con barra", exerciseOrder: 0, setOrder: 0, kg: 40, reps: 8, rir: null, done: true, kind: "warmup" },
    { exerciseName: "Press banca con barra", exerciseOrder: 0, setOrder: 1, kg: 70, reps: 8, rir: 2, done: true, kind: "effective" },
    { exerciseName: "Press banca con barra", exerciseOrder: 0, setOrder: 2, kg: 70, reps: 7, rir: 1, done: true, kind: "effective" },
    { exerciseName: "Fondos", exerciseOrder: 1, setOrder: 0, kg: 0, reps: 12, rir: 3, done: true, kind: "effective" },
    { exerciseName: "Fondos", exerciseOrder: 1, setOrder: 1, kg: null, reps: null, rir: null, done: false, kind: "effective" },
  ],
};

describe("gym routines", () => {
  it("a new account starts with no routines: nobody gets someone else's plan", async () => {
    const { api } = await login("gym");
    expect((await (await api("/api/gym/routines")).json<{ routines: Routine[] }>()).routines).toEqual([]);
  });

  it("imported V10.6 originals are read-only but can be duplicated", async () => {
    const { api } = await login("gym");
    const text = JSON.stringify(full);
    const mapped = mapFullPayload(await decryptBackup(text, manifest.fixtures.full.passphrase));
    expect((await post(api, "/api/import", { format: "asia84-portable-v1", fileSha256: await sha256Hex(text), ...mapped.request })).status).toBe(200);
    const { routines } = await (await api("/api/gym/routines")).json<{ routines: Routine[] }>();
    const originals = routines.filter((r) => r.source === "original");
    expect(originals.map((r) => r.name)).toHaveLength(4);
    expect(originals[0]!.items[0]).toMatchObject({ exerciseName: "Press banca con barra", sets: 4, reps: "5–8" });
    const o = originals[0]!;


    const edit = await put(api, `/api/gym/routines/${o.id}`, routine);
    expect(edit.status).toBe(403);
    expect((await edit.json<{ error: string }>()).error).toMatch(/originales/);
    expect((await post(api, `/api/gym/routines/${o.id}/archive`)).status).toBe(403);

    const dup = await post(api, `/api/gym/routines/${o.id}/duplicate`);
    expect(dup.status).toBe(201);
    const copy = await (await api(`/api/gym/routines/${(await dup.json<{ id: string }>()).id}`)).json<Routine>();
    expect(copy).toMatchObject({ name: `${o.name} (copia)`, source: "app" });
    expect(copy.items).toEqual(o.items);
  });

  it("creates, edits and archives a custom routine", async () => {
    const { api } = await login("gym");
    const res = await post(api, "/api/gym/routines", routine);
    expect(res.status).toBe(201);
    const { id } = await res.json<{ id: string }>();
    expect(await (await api(`/api/gym/routines/${id}`)).json()).toMatchObject({ ...routine, source: "app", archived: false });

    const edited = { ...routine, name: "Empuje v2", items: [routine.items[1]!] };
    expect((await put(api, `/api/gym/routines/${id}`, edited)).status).toBe(200);
    expect(await (await api(`/api/gym/routines/${id}`)).json()).toMatchObject(edited);

    expect((await post(api, `/api/gym/routines/${id}/archive`)).status).toBe(200);
    const { routines } = await (await api("/api/gym/routines")).json<{ routines: Routine[] }>();
    expect(routines.some((r) => r.id === id)).toBe(false);
    expect(routines).toHaveLength(0);
  });

  it("rejects invalid routines with a Spanish message", async () => {
    const { api } = await login("gym");
    const res = await post(api, "/api/gym/routines", { ...routine, items: [] });
    expect(res.status).toBe(400);
    expect((await res.json<{ error: string }>()).error).toMatch(/Agregá al menos un ejercicio/);
    const big = await post(api, "/api/gym/routines", { ...routine, items: [{ ...routine.items[0]!, sets: 99 }] });
    expect((await big.json<{ error: string }>()).error).toMatch(/^Revisá los datos: .*(grande|mayor)/i);
  });

  it("stores a 60-item routine (more than 100 bound params) in one go", async () => {
    const { api } = await login("gym");
    const items = Array.from({ length: 60 }, (_, i) => ({ ...routine.items[0]!, exerciseName: `Ejercicio ${i}` }));
    const { id } = await (await post(api, "/api/gym/routines", { ...routine, items })).json<{ id: string }>();
    expect((await (await api(`/api/gym/routines/${id}`)).json<Routine>()).items.map((i) => i.exerciseName)).toEqual(items.map((i) => i.exerciseName));
  });
});

describe("gym sessions", () => {
  it("finishes a session and reads it back with the exact sets", async () => {
    const { api } = await login("gym");
    const res = await post(api, "/api/gym/sessions", session);
    expect(res.status).toBe(201);
    const { id } = await res.json<{ id: string }>();
    const { sets, cardio, ...rest } = session;
    expect(await (await api(`/api/gym/sessions/${id}`)).json()).toEqual({ id, source: "app", cardio, sets, revision: "initial", ...rest });
    const list = await (await api("/api/gym/sessions")).json<{ sessions: { id: string; sets: unknown[] }[]; more: boolean }>();
    expect(list.more).toBe(false);
    expect(list.sessions[0]).toMatchObject({ id, sets });
  });

  it("edits and deletes an app session", async () => {
    const { api } = await login("gym");
    const { id } = await (await post(api, "/api/gym/sessions", session)).json<{ id: string }>();
    const edited = { ...session, name: "Otra", cardio: null, sets: session.sets.slice(1, 2) };
    expect((await api(`/api/gym/sessions/${id}`, { method: "PUT", headers: { "If-Match": '"initial"' }, ...json(edited) })).status).toBe(200);
    expect(await (await api(`/api/gym/sessions/${id}`)).json()).toMatchObject({ name: "Otra", cardio: null, sets: edited.sets });
    const { revision } = await (await api(`/api/gym/sessions/${id}`)).json<{ revision: string }>();
    expect((await api(`/api/gym/sessions/${id}`, { method: "DELETE", headers: { "If-Match": `"${revision}"` } })).status).toBe(200);
    expect((await api(`/api/gym/sessions/${id}`)).status).toBe(404);
  });

  it("'la vez pasada' returns the latest session's sets for each exercise", async () => {
    const { api } = await login("gym");
    expect((await post(api, "/api/gym/sessions", { ...session, date: "2026-12-01", sets: session.sets.map((s) => ({ ...s, kg: s.kg === null ? null : Math.max(0, s.kg - 5) })) })).status).toBe(201);
    expect((await post(api, "/api/gym/sessions", session)).status).toBe(201);
    // Later sessions with skipped sets or only an approximation of the exercise do not count.
    expect((await post(api, "/api/gym/sessions", { ...session, date: "2026-12-11", sets: [{ ...session.sets[3]!, done: false }] })).status).toBe(201);
    expect((await post(api, "/api/gym/sessions", { ...session, date: "2026-12-12", cardio: "10 min bici", sets: [session.sets[0]!] })).status).toBe(201);
    const q = new URLSearchParams([["exercise", "Press banca con barra"], ["exercise", "Fondos"], ["exercise", "Nunca hecho"]]);
    const { last } = await (await api(`/api/gym/last?${q}`)).json<{ last: Record<string, { date: string; sets: { kg: number | null }[] } | null> }>();
    expect(last["Press banca con barra"]).toMatchObject({ date: "2026-12-10", sessionName: "Empuje casero" });
    expect(last["Press banca con barra"]!.sets.map((s) => s.kg)).toEqual([40, 70, 70]);
    expect(last.Fondos!.date).toBe("2026-12-10");
    expect(last["Nunca hecho"]).toBeNull();
    expect((await api("/api/gym/last")).status).toBe(400);
  });

  it("imported sessions are read-only and feed 'la vez pasada'", async () => {
    const { api } = await login("gym");
    const f = manifest.fixtures.full;
    const text = JSON.stringify(full);
    const mapped = mapFullPayload(await decryptBackup(text, f.passphrase));
    const imp = await post(api, "/api/import", { format: "asia84-portable-v1", fileSha256: await sha256Hex(text), ...mapped.request });
    expect(imp.status).toBe(200);

    // Expected: newest imported session with a valid completed effective set of this exercise.
    const withDone = mapped.request.workouts.filter((w) => w.sets.some(isRecordedEffectiveSet));
    const name = withDone[0]!.sets.find((s) => isRecordedEffectiveSet(s))!.exerciseName;
    const latest = withDone.filter((w) => w.sets.some((s) => isRecordedEffectiveSet(s) && s.exerciseName === name)).toSorted((a, b) => b.date.localeCompare(a.date))[0]!;
    // The fixture has a single session on that day, so the pick is unambiguous.
    expect(withDone.filter((w) => w.date === latest.date && w.sets.some((s) => isRecordedEffectiveSet(s) && s.exerciseName === name))).toHaveLength(1);

    const { last } = await (await api(`/api/gym/last?exercise=${encodeURIComponent(name)}`)).json<{ last: Record<string, { date: string; sets: unknown[] }> }>();
    expect(last[name]!.date).toBe(latest.date);
    expect(last[name]!.sets).toEqual(latest.sets.filter((s) => s.exerciseName === name).toSorted((a, b) => a.setOrder - b.setOrder)
      .map(({ kg, reps, rir, done, kind }) => ({ kg, reps, rir, done, kind })));

    const { sessions } = await (await api("/api/gym/sessions")).json<{ sessions: { id: string; source: string }[] }>();
    const imported = sessions.find((s) => s.source !== "app")!;
    const edit = await put(api, `/api/gym/sessions/${imported.id}`, session);
    expect(edit.status).toBe(403);
    expect((await edit.json<{ error: string }>()).error).toMatch(/importadas/);
    expect((await api(`/api/gym/sessions/${imported.id}`, { method: "DELETE" })).status).toBe(403);

    // The import brought the exercise library.
    const { exercises } = await (await api("/api/gym/exercises")).json<{ exercises: { name: string; own: boolean }[] }>();
    expect(exercises.length).toBe(mapped.request.exercises.length);
    expect(exercises.every((e) => !e.own)).toBe(true);
  }, 60_000);
});

describe("gym privacy", () => {
  it("user B cannot see or change user A's routines or sessions", async () => {
    const a = await login("gymA");
    const b = await login("gymB");
    const { id: routineId } = await (await post(a.api, "/api/gym/routines", routine)).json<{ id: string }>();
    const { id: sessionId } = await (await post(a.api, "/api/gym/sessions", session)).json<{ id: string }>();
    await post(a.api, "/api/gym/exercises", { name: "Secreto de A", technique: null, video: null, muscles: null });

    expect((await b.api(`/api/gym/routines/${routineId}`)).status).toBe(404);
    expect((await put(b.api, `/api/gym/routines/${routineId}`, routine)).status).toBe(404);
    expect((await post(b.api, `/api/gym/routines/${routineId}/archive`)).status).toBe(404);
    expect((await post(b.api, `/api/gym/routines/${routineId}/duplicate`)).status).toBe(404);
    expect((await b.api(`/api/gym/sessions/${sessionId}`)).status).toBe(404);
    expect((await put(b.api, `/api/gym/sessions/${sessionId}`, session)).status).toBe(404);
    expect((await b.api(`/api/gym/sessions/${sessionId}`, { method: "DELETE" })).status).toBe(404);

    const routines = (await (await b.api("/api/gym/routines")).json<{ routines: Routine[] }>()).routines;
    expect(routines.some((r) => r.id === routineId)).toBe(false);
    expect((await (await b.api("/api/gym/sessions")).json<{ sessions: unknown[] }>()).sessions).toEqual([]);
    expect((await (await b.api("/api/gym/exercises")).json<{ exercises: unknown[] }>()).exercises).toEqual([]);
    expect((await (await b.api("/api/gym/last?exercise=Fondos")).json<{ last: Record<string, unknown> }>()).last.Fondos).toBeNull();

    // A's data is untouched.
    expect((await a.api(`/api/gym/sessions/${sessionId}`)).status).toBe(200);
    expect((await (await a.api(`/api/gym/routines/${routineId}`)).json<Routine>()).name).toBe(routine.name);
  });

  it("requires a session", async () => {
    const { app } = await import("../worker/index");
    const { env } = await import("cloudflare:test");
    expect((await app.request("http://localhost/api/gym/routines", {}, env)).status).toBe(401);
  });
});


describe("workout save receipts", () => {
  it("replays the same operation after a lost response without duplicating sets", async () => {
    const { api } = await login("receipt");
    const data = { ...session, operationId: crypto.randomUUID() };
    const first = await post(api, "/api/gym/sessions", data);
    expect(first.status).toBe(201);
    const { id } = await first.json<{ id: string }>();
    const retry = await post(api, "/api/gym/sessions", data);
    expect(retry.status).toBe(200);
    expect(await retry.json()).toEqual({ id });
    const list = await (await api("/api/gym/sessions")).json<{ sessions: unknown[] }>();
    expect(list.sessions).toHaveLength(1);
    expect(list.sessions[0]).toMatchObject({ id, sets: session.sets });
    expect((await post(api, "/api/gym/sessions", { ...data, name: "Distinto" })).status).toBe(409);
    expect((await api(`/api/gym/sessions/${id}`, { method: "DELETE", headers: { "If-Match": '"initial"' } })).status).toBe(200);
    expect((await post(api, "/api/gym/sessions", data)).status).toBe(410);
    expect(await (await api("/api/gym/sessions")).json()).toMatchObject({ sessions: [] });
  });
  it("serializes concurrent retries and scopes the same operation to each account", async () => {
    const a = await login("receipt-a"), b = await login("receipt-b");
    const data = { ...session, operationId: crypto.randomUUID() };
    const results = await Promise.all([post(a.api, "/api/gym/sessions", data), post(a.api, "/api/gym/sessions", data)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 201]);
    const ids = await Promise.all(results.map((r) => r.json<{ id: string }>()));
    expect(ids[0]).toEqual(ids[1]);
    const other = await post(b.api, "/api/gym/sessions", data);
    expect(other.status).toBe(201);
    expect((await other.json<{ id: string }>()).id).not.toBe(ids[0]!.id);
  });
});


describe("workout edit revisions", () => {
  it("rejects stale edits and deletes without changing the newer data", async () => {
    const { api } = await login("revision");
    const { id } = await (await post(api, "/api/gym/sessions", session)).json<{ id: string }>();
    const path = `/api/gym/sessions/${id}`;
    const before = await (await api(path)).json<{ revision: string }>();
    const headers = { "If-Match": `"${before.revision}"` };
    expect((await put(api, path, session)).status).toBe(428);
    expect((await api(path, { method: "DELETE" })).status).toBe(428);
    const a = { ...session, name: "Cambio A", sets: session.sets.slice(0, 1) };
    const b = { ...session, name: "Cambio B", sets: session.sets.slice(1) };
    const results = await Promise.all([api(path, { method: "PUT", headers, ...json(a) }), api(path, { method: "PUT", headers, ...json(b) })]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const winner = results[0]!.status === 200 ? a : b;
    const after = await (await api(path)).json<{ revision: string }>();
    expect(after).toMatchObject(winner);
    expect(after.revision).not.toBe(before.revision);
    expect((await api(path, { method: "DELETE", headers })).status).toBe(409);
    expect(await (await api(path)).json()).toEqual(after);
  });
});

describe("completion of new workouts", () => {
  it("rejects empty or invalid evidence without a receipt and accepts bodyweight or cardio", async () => {
    const { api } = await login("completion");
    const empty = { ...session, cardio: null, sets: [] };
    const effective = session.sets[3]!;
    const operationId = crypto.randomUUID();
    const bad = [
      empty,
      { ...empty, cardio: "  " },
      { ...empty, sets: [session.sets[0]!] },
      { ...empty, sets: [{ ...effective, done: false }] },
      { ...empty, sets: [{ ...effective, kg: null }] },
      { ...empty, sets: [{ ...effective, reps: 0 }] },
    ];
    for (const payload of bad) {
      const result = await post(api, "/api/gym/sessions", { ...payload, operationId });
      expect(result.status).toBe(422);
      expect(await result.json()).toMatchObject({ code: "workout_completion_required" });
    }
    expect((await post(api, "/api/gym/sessions", empty)).status).toBe(422);
    expect(await (await api("/api/gym/sessions")).json()).toMatchObject({ sessions: [] });
    expect((await post(api, "/api/gym/sessions", { ...empty, operationId, sets: [effective] })).status).toBe(201);
    expect((await post(api, "/api/gym/sessions", { ...empty, cardio: "15 min caminata" })).status).toBe(201);
    const result = await (await api("/api/gym/sessions")).json<{ sessions: unknown[] }>();
    expect(result.sessions).toHaveLength(2);
  });

  it("replays a legacy empty workout receipt before checking current completion rules", async () => {
    const { api, userId } = await login("legacy-empty-receipt");
    const data = { date: "2026-12-10", name: "Sesión anterior", durationSec: 60, cardio: null, sets: [] };
    const operationId = crypto.randomUUID(), id = crypto.randomUUID();
    const d = db(env);
    await d.batch([
      d.insert(workoutSessions).values({ id, userId, date: data.date, name: data.name, durationSec: data.durationSec, source: "app" }),
      d.insert(workoutReceipts).values({ id: crypto.randomUUID(), userId, operationId, sessionId: id, payloadHash: await sha256Hex(JSON.stringify(data)) }),
    ]);
    const replay = await post(api, "/api/gym/sessions", { ...data, operationId });
    expect(replay.status).toBe(200);
    expect(await replay.json()).toEqual({ id });
    expect((await post(api, "/api/gym/sessions", { ...data, operationId, name: "Cambiado" })).status).toBe(409);
    expect((await api(`/api/gym/sessions/${id}`, { method: "DELETE", headers: { "If-Match": '"initial"' } })).status).toBe(200);
    expect((await post(api, "/api/gym/sessions", { ...data, operationId })).status).toBe(410);
    expect(await (await api("/api/gym/sessions")).json()).toMatchObject({ sessions: [] });
  });
});

describe("integrity of every marked row on new saves", () => {
  it("rejects incomplete completed sets even with other valid activity and creates nothing until corrected", async () => {
    const { api } = await login("complete-rows");
    const valid = session.sets[1]!;
    const badEffective = { ...valid, setOrder: 2, reps: 0 };
    const badWarmup = { ...session.sets[0]!, kg: null };
    const operationId = crypto.randomUUID();
    for (const payload of [
      { ...session, cardio: null, sets: [valid, badEffective] },
      { ...session, sets: [badWarmup] },
      { ...session, sets: [badWarmup, valid] },
    ]) {
      const r = await post(api, "/api/gym/sessions", { ...payload, operationId });
      expect(r.status).toBe(422);
      expect(await r.json()).toMatchObject({ code: "workout_completion_required" });
    }
    expect(await (await api("/api/gym/sessions")).json()).toMatchObject({ sessions: [] });
    const sets = [valid, { ...badEffective, done: false }];
    const result = await post(api, "/api/gym/sessions", { ...session, cardio: null, sets, operationId });
    expect(result.status).toBe(201);
    const { id } = await result.json<{ id: string }>();
    expect(await (await api(`/api/gym/sessions/${id}`)).json()).toMatchObject({ sets });
  });

  it("replays a pre-existing receipt containing a formerly permitted incomplete row", async () => {
    const { api, userId } = await login("legacy-mixed-receipt");
    const valid = session.sets[1]!;
    const sets = [valid, { ...valid, setOrder: 2, reps: null }];
    const data = { date: "2026-12-10", name: "Registro anterior", durationSec: 60, cardio: null, sets };
    const operationId = crypto.randomUUID(), id = crypto.randomUUID();
    const d = db(env);
    await d.batch([
      d.insert(workoutSessions).values({ id, userId, date: data.date, name: data.name, durationSec: data.durationSec, source: "app" }),
      d.insert(workoutSets).values(sets.map((set) => ({ ...set, id: crypto.randomUUID(), userId, sessionId: id }))),
      d.insert(workoutReceipts).values({ id: crypto.randomUUID(), userId, operationId, sessionId: id, payloadHash: await sha256Hex(JSON.stringify(data)) }),
    ]);
    const replay = await post(api, "/api/gym/sessions", { ...data, operationId });
    expect(replay.status).toBe(200);
    expect(await replay.json()).toEqual({ id });
    expect(await (await api(`/api/gym/sessions/${id}`)).json()).toMatchObject({ sets });
    expect((await post(api, "/api/gym/sessions", { ...data, operationId, name: "Modificado" })).status).toBe(409);
  });
});

describe("catalog identity",()=>{
  const addExercise=async(api:Api,technique:string)=>{
    const response=await post(api,"/api/gym/exercises",{name:"Remo",technique,video:null,muscles:["Espalda"]});
    expect(response.status).toBe(201);
    return (await response.json<{id:string}>()).id;
  };
  it("preserves explicit routine links through read, duplicate and edit and rejects old or foreign writers",async()=>{
    const a=await login("catalog-routine-a"),b=await login("catalog-routine-b");
    const first=await addExercise(a.api,"Polea"),second=await addExercise(a.api,"Mancuerna"),foreign=await addExercise(b.api,"Ajeno");
    const item={...routine.items[0]!,exerciseName:"Remo",exerciseId:first};
    const payload={...routine,items:[item,{...item,exerciseId:second},{...item,exerciseId:null}]};
    expect((await post(a.api,"/api/gym/routines",{...routine,items:[{...item,exerciseId:foreign}]})).status).toBe(422);
    const created=await post(a.api,"/api/gym/routines",payload);expect(created.status).toBe(201);
    const {id}=await created.json<{id:string}>(),path=`/api/gym/routines/${id}`;
    const saved=async()=>(await (await a.api(path)).json<Routine>());
    expect((await saved()).items.map(i=>i.exerciseId??null)).toEqual([first,second,null]);
    const old=await put(a.api,path,{...payload,items:[{...item,exerciseId:undefined}]});
    expect(old.status).toBe(409);expect(await old.json()).toMatchObject({code:"exercise_links_refresh"});
    expect((await saved()).items.map(i=>i.exerciseId??null)).toEqual([first,second,null]);
    const duplicate=await post(a.api,path+"/duplicate");expect(duplicate.status).toBe(201);
    const copy=await (await a.api("/api/gym/routines/"+(await duplicate.json<{id:string}>()).id)).json<Routine>();
    expect(copy.items.map(i=>i.exerciseId??null)).toEqual([first,second,null]);
    expect((await put(a.api,path,{...payload,items:[{...item,exerciseId:second},{...item,exerciseId:null}]})).status).toBe(200);
    expect((await saved()).items.map(i=>i.exerciseId??null)).toEqual([second,null]);
  });

  it("isolates linked workout history, receipts, edits and foreign ids even for identical exercise names",async()=>{
    const a=await login("catalog-session-a"),b=await login("catalog-session-b");
    const first=await addExercise(a.api,"Polea"),second=await addExercise(a.api,"Mancuerna"),foreign=await addExercise(b.api,"Ajeno");
    const make=(id:string|null,kg:number,date:string)=>({...session,date,cardio:null,sets:[{...session.sets[1]!,exerciseName:"Remo",exerciseId:id,kg,setOrder:0}]});
    const data={...make(first,40,"2026-12-09"),operationId:crypto.randomUUID()};
    const res=await post(a.api,"/api/gym/sessions",data);expect(res.status).toBe(201);
    const {id}=await res.json<{id:string}>(),path=`/api/gym/sessions/${id}`;
    const retry=await post(a.api,"/api/gym/sessions",data);expect(retry.status).toBe(200);expect(await retry.json()).toEqual({id});
    expect((await post(a.api,"/api/gym/sessions",make(second,65,"2026-12-10"))).status).toBe(201);
    expect((await post(a.api,"/api/gym/sessions",make(null,90,"2026-12-11"))).status).toBe(201);
    expect((await post(a.api,"/api/gym/sessions",make(foreign,100,"2026-12-12"))).status).toBe(422);
    const mixed={...data,operationId:crypto.randomUUID(),sets:[...data.sets,{...data.sets[0]!,exerciseId:second,setOrder:1}]};
    expect((await post(a.api,"/api/gym/sessions",mixed)).status).toBe(422);
    const q=new URLSearchParams([["exercise","Remo"],["exerciseId",first],["exerciseId",second],["exerciseId",foreign]]);
    const last=await (await a.api(`/api/gym/last?${q}`)).json<{last:Record<string,{sets:{kg:number}[]}>,lastById:Record<string,{sets:{kg:number}[]}|null>}>();
    expect(last.last.Remo!.sets[0]!.kg).toBe(90);
    expect(last.lastById[first]!.sets[0]!.kg).toBe(40);expect(last.lastById[second]!.sets[0]!.kg).toBe(65);expect(last.lastById[foreign]).toBeNull();
    expect(await (await b.api("/api/gym/last?exerciseId="+first)).json()).toMatchObject({lastById:{[first]:null}});
    const before=await (await a.api(path)).json<{revision:string;sets:SessionInput["sets"]}>();
    const edit=(payload:SessionInput)=>a.api(path,{method:"PUT",headers:{"If-Match":`"${before.revision}"`},...json(payload)});
    const old=await edit({...make(first,50,"2026-12-09"),sets:[{...data.sets[0]!,exerciseId:undefined}]});
    expect(old.status).toBe(409);expect(await old.json()).toMatchObject({code:"exercise_links_refresh"});
    expect(await (await a.api(path)).json()).toEqual(before);
    const many={...make(first,42,"2026-12-09"),sets:Array.from({length:12},(_,i)=>({...data.sets[0]!,setOrder:i,kg:42}))};
    expect((await edit(many)).status).toBe(200);
    const after=await (await a.api(path)).json<{sets:SessionInput["sets"]}>();
    expect(after.sets).toHaveLength(12);expect(after.sets.every(s=>s.exerciseId===first)).toBe(true);
    const marks=await (await a.api("/api/progreso/summary?today=2026-12-12")).json<{loadPrs:{exercise:string;exerciseId?:string;kg:number}[]}>();
    expect(marks.loadPrs.filter(p=>p.exercise==="Remo").map(p=>[p.exerciseId??null,p.kg])).toEqual([[null,90],[second,65],[first,42]]);
  });
});


describe("fresh linked load records", () => {
  const exercise = async (api: Api, technique: string) => {
    const r = await post(api, "/api/gym/exercises", { name: "Remo", technique, video: null, muscles: ["Espalda"] });
    expect(r.status).toBe(201);
    return (await r.json<{ id: string }>()).id;
  };
  const utcDay = (offset = 0) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
  const row = (exerciseId: string | null, kg: number, exerciseOrder = 0) => ({ ...session.sets[1]!, exerciseName: "Remo", exerciseId, kg, exerciseOrder, setOrder: 0 });
  const payload = (date: string, sets: SessionInput["sets"]) => ({ ...session, date, cardio: null, sets, operationId: crypto.randomUUID() });
  const endpoint = (day: string) => `/api/gym/sessions?recordDay=${day}`;
  const save = async (api: Api, path: string, data: ReturnType<typeof payload>) => {
    const r = await post(api, path, data);
    expect(r.status).toBe(201);
    return r.json<{ id: string; loadRecords?: { exerciseId: string; kg: number; previousKg: number; reps: number }[] }>();
  };

  it("compares the complete account-scoped history by identity, excludes warmups and unfinished sets, and emits only once", async () => {
    const a = await login("new-record-a"), b = await login("new-record-b");
    const first = await exercise(a.api, "Polea"), second = await exercise(a.api, "Mancuerna"), foreign = await exercise(b.api, "Ajeno");
    const today = utcDay(), earlier = utcDay(-2);
    await save(a.api, "/api/gym/sessions", payload(earlier, [
      row(first, 42.005), { ...row(first, 200), setOrder: 1, kind: "warmup" as const },
      { ...row(first, 300), setOrder: 2, done: false }, row(null, 100, 1),
      row(second, 80, 2),
    ]));
    await save(b.api, "/api/gym/sessions", payload(earlier, [row(foreign, 500)]));
    const newId = await exercise(a.api, "Otro");
    const data = payload(today, [row(first, 42.006), row(first, 43, 1), row(second, 80, 2), row(newId, 35, 3), row(null, 150, 4)]);
    const result = await save(a.api, endpoint(today), data);
    expect(result.loadRecords).toEqual([{ exerciseId: first, exerciseName: "Remo", kg: 43, reps: 8, previousKg: 42.005 }]);
    const replay = await post(a.api, endpoint(today), data);
    expect(replay.status).toBe(200); expect(await replay.json()).toEqual({ id: result.id });
    const tie = await save(a.api, endpoint(today), payload(today, [row(first, 43)]));
    expect(tie.loadRecords).toBeUndefined();
    const precise = await save(a.api, endpoint(today), payload(today, [row(first, 43.001)]));
    expect(precise.loadRecords).toMatchObject([{ exerciseId: first, previousKg: 43, kg: 43.001 }]);
    const otherAccount = await post(b.api, endpoint(today), payload(today, [row(first, 1000)]));
    expect(otherAccount.status).toBe(422);
  });

  it("does not emit for retroactive dates, old clients, first marks, edits, or dates preceding a later recorded session", async () => {
    const { api } = await login("record-retroactive"), first = await exercise(api, "Polea"), second = await exercise(api, "Mancuerna");
    const today = utcDay(), before = utcDay(-3), future = utcDay(3);
    expect((await save(api, endpoint(today), payload(today, [row(first, 20)]))).loadRecords).toBeUndefined();
    expect((await save(api, endpoint(before), payload(before, [row(first, 30)]))).loadRecords).toBeUndefined();
    expect((await save(api, "/api/gym/sessions", payload(today, [row(first, 35)]))).loadRecords).toBeUndefined();
    expect((await save(api, endpoint(today), payload(today, [row(second, 40)]))).loadRecords).toBeUndefined();
    const futureSaved = await save(api, "/api/gym/sessions", payload(future, [row(second, 41)]));
    expect((await save(api, endpoint(today), payload(today, [row(second, 80)]))).loadRecords).toBeUndefined();
    const path = `/api/gym/sessions/${futureSaved.id}`;
    const stored = await (await api(path)).json<{ revision: string }>();
    const edit = await api(path, { method: "PUT", headers: { "If-Match": `"${stored.revision}"` }, ...json({ ...session, date: today, cardio: null, sets: [row(second, 100)] }) });
    expect(edit.status).toBe(200);
    expect(await edit.json()).not.toHaveProperty("loadRecords");
    expect((await save(api, endpoint(today), payload(today, [row(second, 99)]))).loadRecords).toBeUndefined();
  });

  it("emits at most one result for concurrent identical operations and keeps the higher committed baseline", async () => {
    const { api } = await login("record-concurrent"), first = await exercise(api, "Polea"), today = utcDay();
    await save(api, "/api/gym/sessions", payload(utcDay(-2), [row(first, 50)]));
    const data = payload(today, [row(first, 60)]);
    const results = await Promise.all([post(api, endpoint(today), data), post(api, endpoint(today), data)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 201]);
    const bodies = await Promise.all(results.map((r) => r.json<{ id: string; loadRecords?: unknown[] }>()));
    expect(bodies[0]!.id).toBe(bodies[1]!.id);
    expect(bodies.filter((b) => b.loadRecords?.length)).toHaveLength(1);
    expect((await save(api, endpoint(today), payload(today, [row(first, 55)]))).loadRecords).toBeUndefined();
    // Different receipts with equal higher load: both workouts save, only one breaks the same record.
    const independent = await Promise.all([
      post(api, endpoint(today), payload(today, [row(first, 65)])),
      post(api, endpoint(today), payload(today, [row(first, 65)])),
    ]);
    expect(independent.map((r) => r.status)).toEqual([201, 201]);
    const saved = await Promise.all(independent.map((r) => r.json<{ id: string; loadRecords?: unknown[] }>()));
    expect(saved[0]!.id).not.toBe(saved[1]!.id);
    expect(saved.filter((b) => b.loadRecords?.length)).toHaveLength(1);
  });
});

describe("linked exercise guide", () => {
  it("reads exactly the requested exercise and never exposes another account's or a missing exercise", async () => {
    const a = await login("guide-a"), b = await login("guide-b");
    const body = { name: "Remo", technique: "Técnica sintética de polea", video: "https://example.invalid/polea", muscles: ["Espalda"] };
    const first = await post(a.api, "/api/gym/exercises", body);
    expect(first.status).toBe(201);
    const { id } = await first.json<{ id: string }>();
    const other = await post(a.api, "/api/gym/exercises", { ...body, technique: "Técnica sintética de mancuerna" });
    expect(other.status).toBe(201);
    const otherId = (await other.json<{ id: string }>()).id;
    const found = await a.api(`/api/gym/exercises/${id}`);
    expect(found.status).toBe(200);
    expect(await found.json()).toEqual({ id, ...body, own: true, photoIds: [] });
    expect(await (await a.api(`/api/gym/exercises/${otherId}`)).json()).toMatchObject({ id: otherId, technique: "Técnica sintética de mancuerna" });
    const foreign = await b.api(`/api/gym/exercises/${id}`);
    const missing = await b.api(`/api/gym/exercises/${crypto.randomUUID()}`);
    expect(foreign.status).toBe(404); expect(missing.status).toBe(404); expect(await foreign.json()).toEqual(await missing.json());
    expect((await post(a.api, "/api/gym/exercises", { ...body, video: "javascript:alert(1)" })).status).toBe(400);
    expect((await post(a.api, "/api/gym/exercises", { ...body, video: "https://user:pass@example.invalid" })).status).toBe(400);
  });
});

describe("private imported exercise photos", () => {
  const px = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
  it("matches only imported, unambiguous names in the same account; never uses progress photos or external references", async () => {
    const a = await login("exercise-photos-a"), b = await login("exercise-photos-b");
    const name = "Press de pecho";
    const insert = async (userId: string, value: string, legacyRef: string | null) => {
      const id = crypto.randomUUID();
      await db(env).insert(exercises).values({ id, userId, legacyRef, name: value, technique: null, video: null, muscles: ["Pecho"], imageRef: "https://example.invalid/no-photo.jpg" });
      return id;
    };
    const id = await insert(a.userId, name, "legacy-photo-press");
    const foreign = await insert(b.userId, name, "legacy-photo-press");
    const upload = async (api: Api, kind: "exercise" | "progress", exerciseName: string, view: string | null = null) => {
      const res = await post(api, "/api/photos", { kind, date: kind === "progress" ? "2026-12-10" : null, view, exerciseName, dataUrl: px });
      expect(res.status).toBe(200);
      return (await res.json<{ id: string }>()).id;
    };
    const first = await upload(a.api, "exercise", name);
    const second = await upload(a.api, "exercise", name, "Otra");
    await upload(a.api, "progress", name);
    await upload(a.api, "exercise", "Otro ejercicio");
    const other = await upload(b.api, "exercise", name);
    const read = async (api: Api, exerciseId: string) => (await (await api(`/api/gym/exercises/${exerciseId}`)).json<{ photoIds: string[] }>()).photoIds;
    expect((await read(a.api, id)).sort()).toEqual([first, second].sort());
    expect(await read(b.api, foreign)).toEqual([other]);
    expect((await b.api(`/api/photos/${first}`)).status).toBe(404);
    expect((await a.api(`/api/gym/exercises/${foreign}`)).status).toBe(404);
    const custom = await insert(a.userId, "Prèss de pecho", null);
    expect(await read(a.api, id)).toEqual([]);
    expect(await read(a.api, custom)).toEqual([]);
    const customOnly = await insert(a.userId, "Otro ejercicio", null);
    expect(await read(a.api, customOnly)).toEqual([]);
  });
});

describe("session exercise notes", () => {
  const noted = [{ exerciseOrder: 0, text: "Ajusté el banco" }, { exerciseOrder: 1, text: "Sin apuro" }];
  it("stores notes per position, preserves receipts, and never exposes them to another account", async () => {
    const a = await login("notes-a"), b = await login("notes-b");
    const operationId = crypto.randomUUID();
    const payload = { ...session, exerciseNotes: noted, operationId };
    const created = await post(a.api, "/api/gym/sessions", payload);
    expect(created.status).toBe(201);
    const { id } = await created.json<{ id: string }>();
    const path = `/api/gym/sessions/${id}`;
    expect(await (await a.api(path)).json()).toMatchObject({ exerciseNotes: noted, cardio: session.cardio, sets: session.sets });
    expect((await (await a.api("/api/gym/sessions")).json<{ sessions: { exerciseNotes?: unknown }[] }>()).sessions[0]?.exerciseNotes).toEqual(noted);
    const replay = await post(a.api, "/api/gym/sessions", payload);
    expect(replay.status).toBe(200);
    expect(await replay.json()).toEqual({ id });
    expect((await post(a.api, "/api/gym/sessions", { ...payload, exerciseNotes: [{ exerciseOrder: 0, text: "Otra nota" }] })).status).toBe(409);
    expect((await b.api(path)).status).toBe(404);
    expect((await (await b.api("/api/gym/sessions")).json<{ sessions: unknown[] }>()).sessions).toEqual([]);
  });
  it("rejects orphaned, duplicate, oversized and ambiguous notes, and notes alone never qualify as a workout", async () => {
    const { api } = await login("notes-invalid");
    for (const exerciseNotes of [[{ exerciseOrder: 99, text: "No existe" }], [{ exerciseOrder: 1, text: "a" }, { exerciseOrder: 1, text: "b" }]]) {
      const result = await post(api, "/api/gym/sessions", { ...session, exerciseNotes });
      expect(result.status).toBe(422);
      expect(await result.json()).toMatchObject({ code: "exercise_notes_invalid" });
    }
    for (const exerciseNotes of [[{ exerciseOrder: 0, text: " " }], [{ exerciseOrder: 0, text: "x".repeat(501) }]]) {
      expect((await post(api, "/api/gym/sessions", { ...session, exerciseNotes })).status).toBe(400);
    }
    const mixed = session.sets.map((s, i) => i === 1 ? { ...s, exerciseName: "Otro ejercicio" } : s);
    expect((await post(api, "/api/gym/sessions", { ...session, sets: mixed, exerciseNotes: [noted[0]] })).status).toBe(422);
    const onlyNotes = { ...session, cardio: null, sets: session.sets.map(s => ({ ...s, done: false })), exerciseNotes: noted };
    expect((await post(api, "/api/gym/sessions", onlyNotes)).status).toBe(422);
  });
  it("protects existing notes from old editors and stale writes; preserves unrelated JSON and allows explicit removal", async () => {
    const { api, userId } = await login("notes-edit");
    const created = await post(api, "/api/gym/sessions", { ...session, exerciseNotes: noted });
    expect(created.status).toBe(201);
    const { id } = await created.json<{ id: string }>();
    const path = `/api/gym/sessions/${id}`;
    await env.DB.prepare("UPDATE workout_sessions SET extra=? WHERE id=? AND user_id=?").bind(JSON.stringify({ cardio: session.cardio, [SESSION_NOTES_KEY]: noted, retained: { x: 1 } }), id, userId).run();
    const before = await (await api(path)).json<{ revision: string }>();
    const edit = (payload: unknown, revision = before.revision) => api(path, { method: "PUT", headers: { "If-Match": `"${revision}"` }, ...json(payload) });
    const old = await edit(session);
    expect(old.status).toBe(409);
    expect(await old.json()).toMatchObject({ code: "exercise_notes_refresh" });
    expect(await (await api(path)).json()).toMatchObject({ revision: before.revision, exerciseNotes: noted });
    const changedNotes = [{ exerciseOrder: 1, text: "Editada" }];
    const changed = await edit({ ...session, cardio: null, exerciseNotes: changedNotes });
    expect(changed.status).toBe(200);
    expect((await edit({ ...session, exerciseNotes: [] })).status).toBe(409);
    const current = await (await api(path)).json<{ revision: string }>();
    expect(current).toMatchObject({ cardio: null, exerciseNotes: changedNotes });
    expect((await edit({ ...session, exerciseNotes: [] }, current.revision)).status).toBe(200);
    expect(await (await api(path)).json()).not.toHaveProperty("exerciseNotes");
    const raw = await env.DB.prepare("SELECT extra FROM workout_sessions WHERE id=? AND user_id=?").bind(id, userId).first<{ extra: string }>();
    expect(JSON.parse(raw!.extra)).toEqual({ retained: { x: 1 }, cardio: session.cardio });
  });
  it("round trips notes through the existing native snapshot and restore without a schema change", async () => {
    const a = await login("notes-backup-source"), b = await login("notes-backup-target");
    const saved = await post(a.api, "/api/gym/sessions", { ...session, exerciseNotes: noted });
    expect(saved.status).toBe(201);
    const { id } = await saved.json<{ id: string }>();
    const snapshot = await captureNativeSnapshot(env.DB, a.userId);
    const extra = snapshot.tables.workout_sessions.find(row => row.id === id)?.extra;
    expect(typeof extra).toBe("string");
    expect(JSON.parse(String(extra))).toMatchObject({ [SESSION_NOTES_KEY]: noted });
    await restoreInitialNativeRecords(env.DB, b.userId, snapshot);
    const restored = (await (await b.api("/api/gym/sessions")).json<{ sessions: { exerciseNotes?: unknown; sets: unknown }[] }>()).sessions;
    expect(restored).toHaveLength(1);
    expect(restored[0]?.exerciseNotes).toEqual(noted);
    expect(restored[0]?.sets).toEqual(session.sets);
    expect((await (await a.api(`/api/gym/sessions/${id}`)).json())).toMatchObject({ exerciseNotes: noted });
  });
});


describe("routine origin of an app workout", () => {
  it("keeps an exact owned origin across homonyms, archive, receipt retries and history edits", async () => {
    const a = await login("routine-origin-a"), b = await login("routine-origin-b");
    const first = (await (await post(a.api, "/api/gym/routines", routine)).json<{ id: string }>()).id;
    const second = (await (await post(a.api, "/api/gym/routines", routine)).json<{ id: string }>()).id;
    const foreign = (await (await post(b.api, "/api/gym/routines", routine)).json<{ id: string }>()).id;
    expect(first).not.toBe(second);
    expect((await post(a.api, `/api/gym/routines/${first}/archive`)).status).toBe(200);
    const operationId = crypto.randomUUID();
    const original = { ...session, name: "Sesión con otro nombre", routineId: first, operationId };
    const wrong = await post(a.api, "/api/gym/sessions", { ...original, routineId: foreign });
    expect(wrong.status).toBe(422);
    expect(await wrong.json()).toMatchObject({ code: "workout_routine_invalid" });
    expect((await (await a.api("/api/gym/sessions")).json<{ sessions: unknown[] }>()).sessions).toEqual([]);
    const created = await post(a.api, "/api/gym/sessions", original);
    expect(created.status).toBe(201);
    const { id } = await created.json<{ id: string }>();
    const replay = await post(a.api, "/api/gym/sessions", original);
    expect(replay.status).toBe(200);
    expect(await replay.json()).toEqual({ id });
    expect((await post(a.api, "/api/gym/sessions", { ...original, routineId: second })).status).toBe(409);
    const path = `/api/gym/sessions/${id}`;
    const before = await (await a.api(path)).json<{ revision: string; routineId?: string }>();
    expect(before.routineId).toBe(first);
    expect((await a.api(path, { method: "PUT", headers: { "If-Match": `"${before.revision}"` }, ...json({ ...session, name: "Renombrada", routineId: second }) })).status).toBe(200);
    expect(await (await a.api(path)).json()).toMatchObject({ name: "Renombrada", routineId: first });
    expect((await (await a.api("/api/gym/sessions")).json<{ sessions: { routineId?: string }[] }>()).sessions[0]?.routineId).toBe(first);
    expect((await b.api(path)).status).toBe(404);
    // Old clients keep the original receipt format and never infer an origin from a name.
    const older = await post(a.api, "/api/gym/sessions", { ...session, operationId: crypto.randomUUID() });
    expect(older.status).toBe(201);
    const oldId = (await older.json<{ id: string }>()).id;
    expect(await (await a.api(`/api/gym/sessions/${oldId}`)).json()).not.toHaveProperty("routineId");
  });

  it("remaps linked workouts with the correct fresh routine on full native recovery", async () => {
    const a = await login("origin-full-source"), b = await login("origin-full-target");
    const first = (await (await post(a.api, "/api/gym/routines", routine)).json<{ id: string }>()).id;
    const second = (await (await post(a.api, "/api/gym/routines", routine)).json<{ id: string }>()).id;
    const saved = await post(a.api, "/api/gym/sessions", { ...session, routineId: second, exerciseNotes: [{ exerciseOrder: 0, text: "Prueba de nota" }] });
    expect(saved.status).toBe(201);
    const originalId = (await saved.json<{ id: string }>()).id;
    const snapshot = await captureNativeSnapshot(env.DB, a.userId);
    expect(JSON.parse(String(snapshot.tables.workout_sessions[0]?.extra))).toMatchObject({ [ROUTINE_ORIGIN_KEY]: second });
    await restoreInitialNativeRecords(env.DB, b.userId, snapshot);
    const targetRoutines = (await (await b.api("/api/gym/routines")).json<{ routines: Routine[] }>()).routines;
    expect(targetRoutines).toHaveLength(2);
    expect(targetRoutines.every(r => r.id !== first && r.id !== second)).toBe(true);
    const target = (await (await b.api("/api/gym/sessions")).json<{ sessions: { routineId?: string; exerciseNotes?: unknown }[] }>()).sessions;
    expect(target).toHaveLength(1);
    expect(target[0]?.routineId).toBe(targetRoutines[1]?.id);
    expect(target[0]?.exerciseNotes).toEqual([{ exerciseOrder: 0, text: "Prueba de nota" }]);
    expect(await (await a.api(`/api/gym/sessions/${originalId}`)).json()).toMatchObject({ routineId: second });
  });

  it("recovers only a chosen session against an exact existing routine without duplicating its items", async () => {
    const a = await login("origin-merge-source"), b = await login("origin-merge-target");
    const src = (await (await post(a.api, "/api/gym/routines", routine)).json<{ id: string }>()).id;
    const dst = (await (await post(b.api, "/api/gym/routines", routine)).json<{ id: string }>()).id;
    // Synthetic shared legacy identity: exact routine contents and unique key.
    await env.DB.prepare("UPDATE routines SET legacy_ref=? WHERE id=? AND user_id=?").bind("exact-origin-fixture", src, a.userId).run();
    await env.DB.prepare("UPDATE routines SET legacy_ref=? WHERE id=? AND user_id=?").bind("exact-origin-fixture", dst, b.userId).run();
    const saved = await post(a.api, "/api/gym/sessions", { ...session, routineId: src });
    expect(saved.status).toBe(201);
    const { id } = await saved.json<{ id: string }>();
    const source = await captureNativeSnapshot(env.DB, a.userId);
    const current = await captureNativeSnapshot(env.DB, b.userId);
    await restoreSelectedNativeRecords(env.DB, b.userId, source, current, [{ table: "workout_sessions", sourceId: id }]);
    const routinesAfter = (await (await b.api("/api/gym/routines")).json<{ routines: Routine[] }>()).routines;
    expect(routinesAfter).toHaveLength(1);
    expect(routinesAfter[0]).toMatchObject({ id: dst, items: routine.items });
    const restored = (await (await b.api("/api/gym/sessions")).json<{ sessions: { routineId?: string }[] }>()).sessions;
    expect(restored).toHaveLength(1);
    expect(restored[0]?.routineId).toBe(dst);
  });
});

describe("Metele exercise library", () => {
  it("adds a reference only on request, idempotently and separately by account", async () => {
    const a = await login("gym");
    const b = await login("gym");
    const path = "/api/gym/exercises/library/bench-barbell";
    expect((await (await a.api("/api/gym/exercises")).json<{ exercises: unknown[] }>()).exercises).toEqual([]);
    expect((await post(a.api, "/api/gym/exercises/library/unknown")).status).toBe(404);
    const results = await Promise.all([post(a.api, path), post(a.api, path)]);
    expect(results.map(r => r.status).sort()).toEqual([200, 201]);
    const [first, second] = await Promise.all(results.map(r => r.json<{ id: string; name: string }>()));
    expect(first).toEqual(second);
    expect(first!.name).toBe("Press banca con barra");
    expect((await (await a.api("/api/gym/exercises")).json<{ exercises: unknown[] }>()).exercises).toHaveLength(1);
    expect((await (await b.api("/api/gym/exercises")).json<{ exercises: unknown[] }>()).exercises).toEqual([]);
    expect((await b.api(`/api/gym/exercises/${first!.id}`)).status).toBe(404);
    const other = await (await post(b.api, path)).json<{ id: string }>();
    expect(other.id).not.toBe(first!.id);
    expect((await (await a.api("/api/gym/routines")).json<{ routines: unknown[] }>()).routines).toEqual([]);
  });

  it("reuses a matching existing exercise without overwriting private fields", async () => {
    const { api } = await login("gym");
    const data = { name: "Press de banca con barra", technique: "Mi técnica", video: "https://example.invalid/press", muscles: ["Pecho"] };
    const { id } = await (await post(api, "/api/gym/exercises", data)).json<{ id: string }>();
    const res = await post(api, "/api/gym/exercises/library/bench-barbell");
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ id, ...data });
    expect((await (await api("/api/gym/exercises")).json<{ exercises: unknown[] }>()).exercises).toHaveLength(1);
  });
});

describe("exercise performance", () => {
  it("keeps linked identities and unlinked names separate, aggregates actual effective sets and isolates accounts", async () => {
    const a=await login("performance"),b=await login("performance");
    const name="Curl de bíceps con mancuernas";
    const add=async()=> (await (await post(a.api,"/api/gym/exercises",{name,technique:null,video:null,muscles:["Bíceps"]})).json<{id:string}>()).id;
    const id=await add(),other=await add();
    const row=(exerciseId:string|null,kg:number,reps:number,order=0)=>({exerciseName:name,exerciseId,exerciseOrder:order,setOrder:0,kg,reps,rir:null,done:true,kind:"effective" as const});
    const save=async(date:string,sets:SessionInput["sets"])=>{expect((await post(a.api,"/api/gym/sessions",{date,name:"Rendimiento",durationSec:60,cardio:null,sets})).status).toBe(201);};
    await save("2026-12-10",[row(id,12,8),{...row(id,50,8),setOrder:1,kind:"warmup"},{...row(id,90,9),setOrder:2,done:false},row(other,30,6,1),row(null,40,7,2)]);
    await save("2026-12-10",[row(id,15,6)]);
    await save("2026-12-11",[row(id,18,5)]);
    const list=await (await a.api("/api/gym/performance?q=biceps")).json<{options:{exerciseId:string|null;maxKg:number}[]}>();
    expect(list.options).toHaveLength(3);
    expect(list.options.find(x=>x.exerciseId===id)?.maxKg).toBe(18);
    expect(list.options.find(x=>x.exerciseId===other)?.maxKg).toBe(30);
    expect(list.options.find(x=>x.exerciseId===null)?.maxKg).toBe(40);
    const detail=await (await a.api(`/api/gym/performance/detail?exerciseId=${id}`)).json();
    expect(detail).toEqual({name,maxKg:18,days:2,history:[{date:"2026-12-11",maxKg:18,reps:5,sets:1},{date:"2026-12-10",maxKg:15,reps:14,sets:2}]});
    expect(await (await b.api(`/api/gym/performance/detail?exerciseId=${id}`)).json()).toEqual({name:null,maxKg:null,days:0,history:[]});
    expect(await (await b.api("/api/gym/performance")).json()).toEqual({options:[],more:false});
    expect((await a.api(`/api/gym/performance/detail?exerciseId=${id}&exercise=${encodeURIComponent(name)}`)).status).toBe(400);
  });
});

describe("sport-specific measurements", () => {
  const tracked: RoutineInput = { name: "Velocidad", cardio: null, items: [{ ...routine.items[0]!, exerciseName: "Sprint 20 m", reps: "20 m", tracking: "time-distance" }] };
  const sprint: SessionInput = { ...session, name: "Velocidad", cardio: null, sets: [
    { exerciseName: "Sprint 20 m", exerciseOrder: 0, setOrder: 0, kg: null, reps: null, rir: null, done: true, kind: "effective", measurement: { mode: "time-distance", seconds: 3.42, meters: 20 } },
  ] };
  it("saves, edits and restores measured sessions without changing strength records", async () => {
    const a = await login("sport-source"), b = await login("sport-target");
    const routineResponse = await post(a.api, "/api/gym/routines", tracked);
    expect(routineResponse.status).toBe(201);
    const { id: routineId } = await routineResponse.json<{ id: string }>();
    expect(await (await a.api(`/api/gym/routines/${routineId}`)).json()).toMatchObject(tracked);
    const oldRoutine = { ...tracked, items: tracked.items.map(({ tracking, ...row }) => row) };
    expect((await put(a.api, `/api/gym/routines/${routineId}`, oldRoutine)).status).toBe(409);
    expect((await post(a.api, "/api/gym/sessions", { ...session, routineId })).status).toBe(409);
    const operationId = crypto.randomUUID();
    const created = await post(a.api, "/api/gym/sessions", { ...sprint, routineId, operationId });
    expect(created.status).toBe(201);
    const { id } = await created.json<{ id: string }>();
    expect((await post(a.api, "/api/gym/sessions", { ...sprint, routineId, operationId })).status).toBe(200);
    const path = `/api/gym/sessions/${id}`;
    expect(await (await a.api(path)).json()).toMatchObject({ ...sprint, routineId });
    const oldEdit = await a.api(path, { method: "PUT", headers: { "If-Match": '"initial"' }, ...json({ ...sprint, sets: sprint.sets.map(({ measurement, ...row }) => row) }) });
    expect(oldEdit.status).toBe(409);
    expect(await oldEdit.json()).toMatchObject({ code: "exercise_measurements_refresh" });
    const edited = { ...sprint, sets: [{ ...sprint.sets[0]!, measurement: { mode: "time-distance", seconds: 3.21, meters: 20 } }] };
    expect((await a.api(path,{ method:"PUT", headers:{"If-Match":'"initial"'}, ...json(edited) })).status).toBe(200);
    expect(await (await a.api(path)).json()).toMatchObject(edited);
    expect((await post(a.api, "/api/gym/sessions", session)).status).toBe(201);
    const last = await (await a.api("/api/gym/last?exercise=Sprint%2020%20m")).json();
    expect(last).toEqual({ last: { "Sprint 20 m": null } });
    const snapshot = await captureNativeSnapshot(env.DB, a.userId);
    await restoreInitialNativeRecords(env.DB, b.userId, snapshot);
    const restored = await captureNativeSnapshot(env.DB, b.userId);
    expect(restored.tables.routine_items).toEqual(expect.arrayContaining([expect.objectContaining({tracking:"time-distance"})]));
    expect(restored.tables.workout_sets.filter(row=>row.measurement!==null)).toHaveLength(1);
    expect(JSON.parse(String(restored.tables.workout_sets.find(row=>row.measurement!==null)?.measurement))).toEqual(edited.sets[0]!.measurement);
    const measuredPath="/api/gym/performance/measured/detail?exercise=Sprint%2020%20m&mode=time-distance";
    expect(await (await b.api(measuredPath)).json()).toMatchObject({records:1,history:[{measurement:edited.sets[0]!.measurement}]});
    expect((await a.api(path,{method:"DELETE",headers:{"If-Match":`"${(await (await a.api(path)).json<{revision:string}>()).revision}"`}})).status).toBe(200);
    expect(await (await a.api(measuredPath)).json()).toEqual({name:null,mode:"time-distance",records:0,history:[]});
    expect(await (await b.api(measuredPath)).json()).toMatchObject({records:1});
  });

  it("rejects incompatible values and modes without accepting an incomplete completed set", async () => {
    const { api } = await login("sport-invalid");
    const base = sprint.sets[0]!;
    const badSets = [
      [{ ...base, kg: 5 }],
      [{ ...base, measurement: { mode: "time-distance", seconds: null, meters: 20 } }],
      [{ ...base, measurement: { mode: "attempts-successes", attempts: 3, successes: 4 } }],
      [base, { ...base, setOrder: 1, measurement: { mode: "seconds", seconds: 20 } }],
      [base, { ...base, setOrder: 1, measurement: null }],
      [base, { ...base }],
    ];
    for (const sets of badSets) expect((await post(api, "/api/gym/sessions", { ...sprint, sets })).status).toBe(422);
    expect((await post(api, "/api/gym/sessions", { ...sprint, sets: [{ ...base, measurement: { mode: "attempts-successes", attempts: 3, successes: 0 } }] })).status).toBe(201);
  });
});

describe("measured exercise performance",()=>{
  const path="/api/gym/performance/measured";
  const previous=async(api:Api,references:MeasuredReference[],day="2026-12-26")=>{
    const response=await post(api,"/api/gym/last/measured",{day,references});
    expect(response.status).toBe(200);
    const {results}=await response.json<MeasuredReferenceResponse>();
    return new Map(results.map(({reference,workout})=>[measuredReferenceKey(reference),workout]));
  };
  const row=(exerciseName:string,measurement:ExerciseMeasurement,exerciseOrder:number,exerciseId:string|null=null):SessionInput["sets"][number]=>({
    exerciseName,exerciseId,exerciseOrder,setOrder:0,kg:null,reps:null,rir:null,done:true,kind:"effective",measurement,
  });
  const save=async(api:Api,date:string,sets:SessionInput["sets"])=>{
    const response=await post(api,"/api/gym/sessions",{date,name:"Mediciones",durationSec:90,cardio:null,sets});
    expect(response.status).toBe(201);
    return (await response.json<{id:string}>()).id;
  };
  const detail=async(api:Api,identity:string,mode:string)=>{
    const r=await api(`${path}/detail?${identity}&mode=${mode}`);
    expect(r.status).toBe(200);
    return r.json<MeasuredPerformanceDetail>();
  };
  const options=async(api:Api,q="")=>{
    const r=await api(`${path}?q=${encodeURIComponent(q)}`);
    expect(r.status).toBe(200);
    return r.json<{options:MeasuredPerformanceOption[];more:boolean}>();
  };
  it("returns six explicit modes, complete individual pairs and zero successes, in date and set order",async()=>{
    const {api}=await login("measured-modes");
    const values:ExerciseMeasurement[]=[
      {mode:"time-distance",seconds:3.42,meters:20},
      {mode:"seconds",seconds:40},
      {mode:"load-distance",kg:0,meters:12},
      {mode:"jump-height",cm:45},
      {mode:"jump-distance",cm:184},
      {mode:"attempts-successes",attempts:5,successes:0},
    ];
    const name="Práctica medida";
    const first=values.map((m,i)=>row(name,m,i));
    await save(api,"2026-12-10",first);
    const newer=row(name,{mode:"time-distance",seconds:6.8,meters:40},0);
    await save(api,"2026-12-11",[newer,{...newer,setOrder:1,measurement:{mode:"time-distance",seconds:3.2,meters:20}},{...newer,setOrder:2,kind:"warmup"},{...newer,setOrder:3,done:false,measurement:{mode:"time-distance",seconds:null,meters:20}}]);
    const listed=await options(api,"practica");
    expect(listed.more).toBe(false);
    expect(listed.options).toHaveLength(6);
    for(const m of values){
      const data=await detail(api,`exercise=${encodeURIComponent(name)}`,m.mode);
      expect(data.name).toBe(name);
      expect(data.mode).toBe(m.mode);
      expect(data.records).toBe(m.mode==="time-distance"?3:1);
      expect(data.history.at(-1)?.measurement).toEqual(m);
      if(m.mode==="time-distance")expect(data.history.map(x=>x.measurement)).toEqual([{mode:"time-distance",seconds:3.2,meters:20},newer.measurement,m]);
      expect(listed.options.find(x=>x.mode===m.mode)?.records).toBe(data.records);
    }
    expect(await (await api("/api/gym/performance")).json()).toEqual({options:[],more:false});
    const refs=values.map(m=>({name,mode:m.mode}));
    const last=await previous(api,[...refs,refs[0]!]);
    expect(last.size).toBe(6);
    for(const m of values){
      const workout=last.get(measuredReferenceKey({name,mode:m.mode}));
      expect(workout?.total).toBe(m.mode==="time-distance"?2:1);
      expect(workout?.date).toBe(m.mode==="time-distance"?"2026-12-11":"2026-12-10");
      expect(workout?.measurements).toEqual(m.mode==="time-distance"?[{mode:"time-distance",seconds:3.2,meters:20},newer.measurement]:[m]);
    }
  });
  it("keeps homonyms, linked ids, modes, and strength separate and isolates both session and set ownership",async()=>{
    const a=await login("measured-person-a"),b=await login("measured-person-b");
    const name="Salto";
    const add=async(technique:string)=> (await (await post(a.api,"/api/gym/exercises",{name,technique,video:null,muscles:[]})).json<{id:string}>()).id;
    const id=await add("Técnica A"),other=await add("Técnica B");
    const m=(cm:number):ExerciseMeasurement=>({mode:"jump-height",cm});
    const aSession=await save(a.api,"2026-12-13",[row(name,m(42),0,id),row(name,m(52),1,other),row(name,m(62),2),row(name,{mode:"jump-distance",cm:180},3,id),{...session.sets[1]!,exerciseName:name,exerciseId:id,exerciseOrder:4,measurement:null}]);
    const bSession=await save(b.api,"2026-12-14",[row(name,m(99),0)]);
    // Simulate inconsistent historical rows; neither a foreign parent nor a
    // foreign child nor a foreign catalog join may disclose another account.
    const d=db(env);
    await d.batch([
      d.insert(workoutSets).values({...row(name,m(88),20,id),id:crypto.randomUUID(),userId:a.userId,sessionId:bSession}),
      d.insert(workoutSets).values({...row(name,m(77),20),id:crypto.randomUUID(),userId:b.userId,sessionId:aSession}),
    ]);
    await expect(env.DB.prepare("INSERT INTO workout_sets (id,user_id,session_id,exercise_name,exercise_id,exercise_order,set_order,kg,reps,rir,done,kind,measurement) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),b.userId,bSession,name,id,21,0,null,null,null,1,"effective",JSON.stringify(m(66))).run()).rejects.toThrow(/exercise reference outside account/);
    const list=await options(a.api,name);
    expect(list.options).toHaveLength(4);
    expect(list.options.find(x=>x.exerciseId===id&&x.mode==="jump-height")).toMatchObject({technique:"Técnica A",records:1});
    expect((await detail(a.api,`exerciseId=${id}`,"jump-height")).history.map(x=>x.measurement)).toEqual([m(42)]);
    expect((await detail(a.api,`exerciseId=${other}`,"jump-height")).history.map(x=>x.measurement)).toEqual([m(52)]);
    expect((await detail(a.api,"exercise=Salto","jump-height")).history.map(x=>x.measurement)).toEqual([m(62)]);
    expect((await detail(a.api,`exerciseId=${id}`,"jump-distance")).history.map(x=>x.measurement)).toEqual([{mode:"jump-distance",cm:180}]);
    expect(await detail(b.api,`exerciseId=${id}`,"jump-height")).toEqual({name:null,mode:"jump-height",records:0,history:[]});
    expect((await options(b.api)).options).toHaveLength(1);
    expect((await detail(b.api,"exercise=Salto","jump-height")).history.map(x=>x.measurement)).toEqual([m(99)]);
    const refs:MeasuredReference[]=[{exerciseId:id,mode:"jump-height"},{exerciseId:other,mode:"jump-height"},{name,mode:"jump-height"},{exerciseId:id,mode:"jump-distance"}];
    const lastA=await previous(a.api,refs),lastB=await previous(b.api,refs);
    expect(lastA.get(measuredReferenceKey(refs[0]!))?.measurements).toEqual([m(42)]);
    expect(lastA.get(measuredReferenceKey(refs[1]!))?.measurements).toEqual([m(52)]);
    expect(lastA.get(measuredReferenceKey(refs[2]!))?.measurements).toEqual([m(62)]);
    expect(lastA.get(measuredReferenceKey(refs[3]!))?.measurements).toEqual([{mode:"jump-distance",cm:180}]);
    for(const ref of [refs[0]!,refs[1]!,refs[3]!])expect(lastB.get(measuredReferenceKey(ref))).toBeNull();
    expect(lastB.get(measuredReferenceKey(refs[2]!))?.measurements).toEqual([m(99)]);
    expect(await (await a.api(`/api/gym/performance/detail?exerciseId=${id}`)).json()).toMatchObject({maxKg:70,history:[{sets:1,reps:8}]});
    for(const query of ["mode=jump-height","exercise=Salto","exercise=Salto&mode=strength",`exercise=Salto&exerciseId=${id}&mode=jump-height`])expect((await a.api(`${path}/detail?${query}`)).status).toBe(400);
    expect((await a.api(`${path}?q=${"a".repeat(201)}`)).status).toBe(400);
  });
  it("ignores malformed JSON and invalid, incomplete, mixed, warmup and unfinished rows",async()=>{
    const a=await login("measured-ineligible");
    const name="Plancha";
    const id=await save(a.api,"2026-12-10",[row(name,{mode:"seconds",seconds:12},0)]);
    const invalid=[
      "{", "null", "[]", '{"mode":"seconds","seconds":"40"}', '{"mode":"seconds","seconds":null}', '{"mode":"seconds","seconds":0}',
      '{"mode":"seconds","seconds":86401}', '{"mode":"seconds","seconds":50,"other":1}', '{"mode":"attempts-successes","attempts":3,"successes":4}',
      '{"mode":"attempts-successes","attempts":3.5,"successes":1}', '{"mode":"jump-height","cm":-1}', '{"mode":"unknown","seconds":5}',
    ];
    const sql="INSERT INTO workout_sets (id,user_id,session_id,exercise_name,exercise_order,set_order,kg,reps,rir,done,kind,measurement) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)";
    await env.DB.batch([
      ...invalid.map((raw,i)=>env.DB.prepare(sql).bind(crypto.randomUUID(),a.userId,id,name,i+1,0,null,null,null,1,"effective",raw)),
      ...[[1,null,null,1,"effective"],[null,2,null,1,"effective"],[null,null,1,1,"effective"],[null,null,null,1,"warmup"],[null,null,null,0,"effective"]].map(([kg,reps,rir,done,kind],i)=>env.DB.prepare(sql).bind(crypto.randomUUID(),a.userId,id,name,i+30,0,kg,reps,rir,done,kind,'{"mode":"seconds","seconds":45}')),
    ]);
    expect((await options(a.api)).options).toMatchObject([{name,mode:"seconds",records:1}]);
    expect(await detail(a.api,"exercise=Plancha","seconds")).toMatchObject({records:1,history:[{measurement:{mode:"seconds",seconds:12}}]});
    const last=await previous(a.api,[{name,mode:"seconds"},{name,mode:"attempts-successes"}]);
    expect(last.get(measuredReferenceKey({name,mode:"seconds"}))).toMatchObject({total:1,measurements:[{mode:"seconds",seconds:12}]});
    expect(last.get(measuredReferenceKey({name,mode:"attempts-successes"}))).toBeNull();
  });
  it("bounds result size without hiding the total or losing the latest measurement", async()=>{
    const a=await login("measured-limits");
    const name="Tiempo largo";
    const records=Array.from({length:101},(_,i)=>({...row(name,{mode:"seconds",seconds:i+1},0),setOrder:i}));
    const others=Array.from({length:50},(_,i)=>row(`Prueba ${i}`,{mode:"seconds",seconds:3},i+1));
    await save(a.api,"2026-12-10",[...records,...others]);
    const list=await options(a.api);
    expect(list.options).toHaveLength(50);
    expect(list.more).toBe(true);
    expect((await options(a.api,"tiempo largo")).options).toMatchObject([{records:101}]);
    const data=await detail(a.api,"exercise=Tiempo%20largo","seconds");
    expect(data.records).toBe(101);
    expect(data.history).toHaveLength(100);
    expect(data.history[0]?.measurement).toEqual({mode:"seconds",seconds:101});
    expect(data.history.at(-1)?.measurement).toEqual({mode:"seconds",seconds:2});
    const refs:MeasuredReference[]=[{name,mode:"seconds"},...others.map(s=>({name:s.exerciseName,mode:"seconds" as const})),...Array.from({length:9},(_,i)=>({name:`Sin historia ${i}`,mode:"seconds" as const}))];
    const last=await previous(a.api,refs);
    expect(last.size).toBe(60);
    const previousWorkout=last.get(measuredReferenceKey(refs[0]!));
    expect(previousWorkout?.total).toBe(101);
    expect(previousWorkout?.measurements).toEqual(Array.from({length:12},(_,i)=>({mode:"seconds",seconds:101-i})));
    expect(last.get(measuredReferenceKey(refs.at(-1)!))).toBeNull();
  });
  it("uses the last eligible session on or before the draft day, not a future or warmup-only session",async()=>{
    const a=await login("measured-last-day");
    const name="Sprint";
    const ref={name,mode:"time-distance"} as const;
    const base=row(name,{mode:"time-distance",seconds:5,meters:20},0);
    const first=await save(a.api,"2026-12-10",[base]);
    const next=await save(a.api,"2026-12-11",[{...base,measurement:{mode:"time-distance",seconds:4,meters:20}}]);
    const sameDay=await save(a.api,"2026-12-11",[{...base,measurement:{mode:"time-distance",seconds:3,meters:20}}]);
    // Make the intra-day ordering deterministic even if both saves happened in one millisecond.
    await env.DB.batch([
      env.DB.prepare("UPDATE workout_sessions SET created_at=? WHERE id=?").bind(1000,next),
      env.DB.prepare("UPDATE workout_sessions SET created_at=? WHERE id=?").bind(2000,sameDay),
    ]);
    await save(a.api,"2026-12-12",[{...base,kind:"warmup"},row(name,{mode:"seconds",seconds:60},1)]);
    await save(a.api,"2026-12-13",[{...base,measurement:{mode:"time-distance",seconds:1,meters:20}}]);
    expect((await previous(a.api,[ref],"2026-12-09")).get(measuredReferenceKey(ref))).toBeNull();
    expect((await previous(a.api,[ref],"2026-12-10")).get(measuredReferenceKey(ref))).toMatchObject({sessionId:first,measurements:[base.measurement]});
    expect((await previous(a.api,[ref],"2026-12-12")).get(measuredReferenceKey(ref))).toMatchObject({sessionId:sameDay,date:"2026-12-11",total:1,measurements:[{mode:"time-distance",seconds:3,meters:20}]});
    expect((await previous(a.api,[ref],"2026-12-13")).get(measuredReferenceKey(ref))?.measurements).toEqual([{mode:"time-distance",seconds:1,meters:20}]);
    expect((await a.api("/api/gym/performance")).status).toBe(200);
  });
  it("rejects invalid dates, missing, oversized and ambiguous requests without mutating workouts",async()=>{
    const a=await login("measured-last-invalid");
    const ref={name:"Sprint",mode:"seconds"};
    for(const data of [
      {day:"2026-02-30",references:[ref]},
      {day:"2026-12-26",references:[]},
      {day:"2026-12-26",references:Array.from({length:61},()=>ref)},
      {day:"2026-12-26",references:[{...ref,exerciseId:"id"}]},
      {day:"2026-12-26",references:[{...ref,mode:"strength"}]},
      {day:"2026-12-26",references:[{...ref,name:" "}]},
      {day:"2026-12-26",references:[{...ref,name:"x".repeat(201)}]},
    ])expect((await post(a.api,"/api/gym/last/measured",data)).status).toBe(400);
    expect(await (await a.api("/api/gym/sessions")).json()).toMatchObject({sessions:[]});
  });
});
