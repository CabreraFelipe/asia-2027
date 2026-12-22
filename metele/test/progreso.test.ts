import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { decryptBackup, sha256Hex } from "../shared/backup-crypto";
import { mapFullPayload } from "../shared/legacy-map";
import { monday } from "../shared/progreso";
import type { InicioToday } from "../shared/inicio";
import full from "../tools/backup-fixtures/out/full.json";
import manifest from "../tools/backup-fixtures/out/manifest.json";
import { login } from "./helpers";
import { captureNativeSnapshot } from "../worker/native-backup-snapshot";
import { restoreInitialNativeRecords } from "../worker/native-backup-initial-restore";

type Summary = {
  weights: { date: string; weight: number; avg: number }[];
  baselineKg: number | null;
  heightM: number | null;
  bmi: number | null;
  primaryGoal: { title: string; targetKg: number | null; deadline: string } | null;
  projection: { status: string; message: string } | null;
  adherence: { week: string; yes: number; rated: number; pct: number }[];
  training: { week: string; sessions: number; volume: number }[];
  prs: { exercise: string; kg: number; reps: number; e1rm: number; date: string }[];
  loadPrs: { exercise: string; kg: number; reps: number; date: string }[];
};
type Goal = { id: string; title: string; status: string; isPrimary: boolean; closedOn: string | null; result: string | null };
const json = (body: unknown) => ({ body: JSON.stringify(body) });

describe("progreso", () => {
  it("summarises the imported full fixture", async () => {
    const f = manifest.fixtures.full;
    const text = JSON.stringify(full);
    const mapped = mapFullPayload(await decryptBackup(text, f.passphrase));
    const { api } = await login("p");
    const imp = await api("/api/import", { method: "POST", ...json({ format: "asia84-portable-v1", fileSha256: await sha256Hex(text), ...mapped.request }) });
    expect(imp.status).toBe(200);

    const res = await api("/api/progreso/summary?today=2026-12-20");
    expect(res.status).toBe(200);
    const s = await res.json<Summary>();
    expect(s.weights).toHaveLength(f.counts.weights);
    expect(s.weights.map((w) => w.date)).toEqual([...s.weights.map((w) => w.date)].sort());
    expect(s).toMatchObject({ baselineKg: 86.4, heightM: 1.78, primaryGoal: { title: "Asia 2027", targetKg: null, deadline: "2027-03-08" } });
    expect(s.bmi).toBeCloseTo(s.weights.at(-1)!.weight / 1.78 ** 2, 1);
    expect(s.projection).toBeNull();

    // Direct recomputation from the fixture's diet days.
    const byWeek = new Map<string, { yes: number; rated: number }>();
    for (const d of mapped.request.dailyLogs) {
      if (!d.adherence || d.adherence === "vacation") continue;
      const w = byWeek.get(monday(d.date)) ?? { yes: 0, rated: 0 };
      w.rated++;
      if (d.adherence === "yes") w.yes++;
      byWeek.set(monday(d.date), w);
    }
    expect(s.adherence).toEqual([...byWeek].sort(([a], [b]) => a.localeCompare(b)).map(([week, w]) => ({ week, ...w, pct: Math.round((w.yes / w.rated) * 100) })));
    expect(s.training.length).toBeGreaterThan(0);
    expect(s.prs.length).toBeGreaterThan(0);
    expect(s.prs.map((p) => p.e1rm)).toEqual([...s.prs.map((p) => p.e1rm)].sort((a, b) => b - a));

    expect((await api("/api/progreso/summary?today=ayer")).status).toBe(400);
  }, 60_000);

  it("separates actual load from eligible estimates, keeps raw comparison and scopes marks by account", async () => {
    const a = await login("marks-a"), b = await login("marks-b");
    const row = (kg: number, reps: number, setOrder = 0, kind: "effective" | "warmup" = "effective", done = true) =>
      ({ exerciseName: "Sentadilla", exerciseOrder: 0, setOrder, kg, reps, rir: null, done, kind });
    const save = (api: typeof a.api, date: string, sets: ReturnType<typeof row>[]) =>
      api("/api/gym/sessions", { method: "POST", ...json({ date, name: "Sesión sintética", durationSec: 60, cardio: null, sets }) });
    expect((await save(a.api, "2026-12-07", [row(100.04, 1)])).status).toBe(201);
    expect((await save(a.api, "2026-12-08", [row(100.01, 1)])).status).toBe(201);
    expect((await save(a.api, "2026-12-09", [row(150, 12), row(250, 2, 1, "warmup"), row(300, 2, 2, "effective", false)])).status).toBe(201);
    expect((await save(b.api, "2026-12-09", [row(300, 1)])).status).toBe(201);
    const data = await (await a.api("/api/progreso/summary?today=2026-12-20")).json<Summary>();
    expect(data.prs).toEqual([{ exercise: "Sentadilla", kg: 100.04, reps: 1, e1rm: 100, date: "2026-12-07" }]);
    expect(data.loadPrs).toEqual([{ exercise: "Sentadilla", kg: 150, reps: 12, date: "2026-12-09" }]);
    expect(data.training).toEqual([{ week: "2026-12-07", sessions: 3, volume: 2000 }]);
    const other = await (await b.api("/api/progreso/summary?today=2026-12-20")).json<Summary>();
    expect(other.loadPrs).toEqual([{ exercise: "Sentadilla", kg: 300, reps: 1, date: "2026-12-09" }]);
    expect(other.prs).toEqual([{ exercise: "Sentadilla", kg: 300, reps: 1, e1rm: 300, date: "2026-12-09" }]);
  });

  it("creates, edits and closes goals; primary is unique and first", async () => {
    const { api } = await login("p");
    const base = { title: "Bajar a 75", kind: "Peso corporal", target: "75 kg", startDate: "2026-12-01", deadline: "2027-02-01" };
    const a = await api("/api/progreso/goals", { method: "POST", ...json({ ...base, isPrimary: true }) });
    expect(a.status).toBe(201);
    const { id: first } = await a.json<{ id: string }>();
    const { id: second } = await (await api("/api/progreso/goals", { method: "POST", ...json({ ...base, title: "Dominadas", kind: "Fuerza", isPrimary: true }) })).json<{ id: string }>();
    expect((await api("/api/progreso/goals", { method: "POST", ...json({ ...base, status: "Cerrada", closedOn: "2026-12-02" }) })).status).toBe(400);
    const bad = await api("/api/progreso/goals", { method: "POST", ...json({ ...base, deadline: "2026-11-01" }) });
    expect(await bad.json()).toEqual({ error: "La fecha objetivo no puede ser anterior al inicio." });

    let list = (await (await api("/api/progreso/goals")).json<{ goals: Goal[] }>()).goals;
    expect(list.map((g) => [g.id, g.isPrimary])).toEqual([[second, true], [first, false]]);

    expect((await api(`/api/progreso/goals/${first}`, { method: "PUT", ...json({ ...base, title: "Bajar a 74", isPrimary: true }) })).status).toBe(200);
    expect((await api(`/api/progreso/goals/${second}`, { method: "PUT", ...json({ ...base, title: "Dominadas", kind: "Fuerza", status: "Alcanzada", closedOn: "2026-12-10", result: "8 limpias" }) })).status).toBe(200);
    list = (await (await api("/api/progreso/goals")).json<{ goals: Goal[] }>()).goals;
    expect(list[0]).toMatchObject({ id: first, title: "Bajar a 74", isPrimary: true });
    expect(list[1]).toMatchObject({ id: second, status: "Alcanzada", closedOn: "2026-12-10", result: "8 limpias", isPrimary: false });

    // A closed goal is history.
    expect((await api(`/api/progreso/goals/${second}`, { method: "PUT", ...json({ ...base, title: "Otra" }) })).status).toBe(409);
    const s = await (await api("/api/progreso/summary?today=2026-12-20")).json<Summary>();
    expect(s.primaryGoal).toMatchObject({ title: "Bajar a 74", targetKg: null });
    expect(s.projection).toBeNull();
  });

  it("preserves existing primary goals during imports and resolves old conflicts only by explicit choice", async () => {
    const a = await login("goal-import-a"), b = await login("goal-import-b"), c = await login("goal-import-c");
    type Api = typeof a.api;
    const list = async (api: Api) => (await (await api("/api/progreso/goals")).json<{ goals: Goal[] }>()).goals;
    const check = async (api: Api, title: string | null) => {
      const s = await (await api("/api/progreso/summary?today=2026-12-15")).json<Summary>();
      const h = await (await api("/api/inicio/today?date=2026-12-15")).json<InicioToday>();
      expect(s.primaryGoal?.title ?? null).toBe(title);
      expect(h.goal?.title ?? null).toBe(title);
      if (!title) expect(s.projection).toBeNull();
    };
    const goal = (id: string, status = "Activa") => ({ id, title: id, kind: "Otro", status, start: "2026-12-01", ...(status === "Cerrada" ? { closedOn: "2026-12-10", result: "Historial" } : {}) });
    const mapped = (items: ReturnType<typeof goal>[], primary: string) => mapFullPayload({ legacy: { body: {}, diet: {}, work: {}, settings: { goals101: { items, primary } } } }).request;
    const send = async (api: Api, request: ReturnType<typeof mapped>, tag: string) => {
      const res = await api("/api/import", { method: "POST", ...json({ format: "asia84-portable-v1", fileSha256: await sha256Hex(tag), ...request }) });
      expect(res.status).toBe(200);
    };
    await send(a.api, mapped([goal("Primera")], "Primera"), "a1");
    const first = (await list(a.api))[0]!;
    await check(a.api, "Primera");
    await send(a.api, mapped([goal("Segunda")], "Segunda"), "a2");
    await send(a.api, mapped([goal("Segunda")], "Segunda"), "a2");
    expect((await list(a.api)).find((g) => g.id === first.id)).toEqual(first);
    expect((await list(a.api)).find((g) => g.title === "Segunda")?.isPrimary).toBe(false);
    await check(a.api, "Primera");
    const ambiguous = mapped([goal("Primera"), goal("Segunda"), goal("Cerrada", "Cerrada")], "Primera");
    const conflict = { ...ambiguous, goals: ambiguous.goals.map((g) => ({ ...g, isPrimary: true })) };
    await send(b.api, conflict, "b1");
    expect(await list(b.api)).toHaveLength(3);
    expect((await list(b.api)).every((g) => !g.isPrimary)).toBe(true);
    expect((await list(b.api)).find((g) => g.title === "Cerrada")).toMatchObject({ status: "Cerrada", result: "Historial" });
    await check(b.api, null);
    await send(c.api, mapped([goal("Cerrada", "Cerrada")], "Cerrada"), "c1");
    await check(c.api, null);
    await send(c.api, mapped([goal("Primera")], "Primera"), "c2");
    await check(c.api, "Primera");
    // Reproduce flags created by an old importer, not by the new route.
    await env.DB.prepare("UPDATE goals SET is_primary=1 WHERE user_id=?").bind(a.userId).run();
    await check(a.api, null);
    const before = await list(a.api);
    await send(a.api, mapped([goal("Tercera")], "Tercera"), "a3");
    expect((await list(a.api)).filter((g) => g.title !== "Tercera")).toEqual(before);
    expect((await list(a.api)).find((g) => g.title === "Tercera")?.isPrimary).toBe(false);
    await check(a.api, null);
    const select = { title: "Primera", kind: "Otro", startDate: "2026-12-01", isPrimary: true };
    expect((await b.api(`/api/progreso/goals/${first.id}`, { method: "PUT", ...json(select) })).status).toBe(404);
    expect((await a.api(`/api/progreso/goals/${first.id}`, { method: "PUT", ...json(select) })).status).toBe(200);
    expect((await list(a.api)).filter((g) => g.isPrimary).map((g) => g.id)).toEqual([first.id]);
    await check(a.api, "Primera");
    await check(b.api, null);
    await check(c.api, "Primera");
  });

  it("keeps every user's data apart", async () => {
    const a = await login("p");
    const b = await login("p");
    await env.DB.prepare("INSERT INTO body_measurements (id, user_id, date, weight) VALUES (?, ?, '2026-12-01', 80)").bind(crypto.randomUUID(), a.userId).run();
    const { id } = await (await a.api("/api/progreso/goals", { method: "POST", ...json({ title: "Mía", kind: "Otro", startDate: "2026-12-01", isPrimary: true }) })).json<{ id: string }>();
    expect((await (await a.api("/api/progreso/summary")).json<Summary>()).weights).toHaveLength(1);

    const sb = await (await b.api("/api/progreso/summary")).json<Summary>();
    expect(sb).toMatchObject({ weights: [], primaryGoal: null, adherence: [], training: [], prs: [] });
    expect(await (await b.api("/api/progreso/goals")).json()).toEqual({ goals: [] });
    expect((await b.api(`/api/progreso/goals/${id}`, { method: "PUT", ...json({ title: "Robada", kind: "Otro", startDate: "2026-12-01" }) })).status).toBe(404);
    expect((await (await a.api("/api/progreso/goals")).json<{ goals: Goal[] }>()).goals[0]).toMatchObject({ title: "Mía" });
  });
});

it("uses only an explicitly entered optional weight goal, protects old clients and isolates accounts",async()=>{
  const a=await login("structured-weight"),b=await login("structured-weight-other");
  const body={title:"Peso de prueba",kind:"Peso corporal",target:"Bajar 10 kg",startDate:"2026-12-01",isPrimary:true};
  const post=(data:unknown)=>a.api("/api/progreso/goals",{method:"POST",...json(data)});
  expect((await post({...body,targetWeightKg:74.5})).status).toBe(422);
  expect((await a.api("/api/coach/profile",{method:"PUT",...json({sex:"m",birthYear:1990,heightM:1.78,activity:"moderate",goalDirection:"lose"})})).status).toBe(200);
  expect((await post({...body,targetWeightKg:40})).status).toBe(422);
  expect((await post({...body,targetWeightKg:74.55})).status).toBe(400);
  expect((await post({...body,kind:"Fuerza",targetWeightKg:74.5})).status).toBe(400);
  const created=await post({...body,targetWeightKg:74.5});
  expect(created.status).toBe(201);
  const {id}=await created.json<{id:string}>();
  const read=async(api:typeof a.api)=> (await (await api("/api/coach")).json<{weightGoal:unknown}>()).weightGoal;
  expect(await read(a.api)).toMatchObject({kg:74.5,unit:"kg",status:"Activa",deadline:null});
  expect(await read(b.api)).toBeNull();
  const summary=await (await a.api("/api/progreso/summary")).json<Summary&{weightGoal:unknown}>();
  expect(summary.weightGoal).toEqual(await read(a.api));
  expect(summary.projection).toBeNull();
  expect((await a.api(`/api/progreso/goals/${id}`,{method:"PUT",...json({...body,title:"Editada"})})).status).toBe(200);
  expect(await read(a.api)).toMatchObject({kg:74.5,title:"Editada"});
  expect((await a.api(`/api/progreso/goals/${id}`,{method:"PUT",...json({...body,status:"Pausada"})})).status).toBe(200);
  expect(await read(a.api)).toMatchObject({kg:74.5,status:"Pausada",active:false});
  expect((await b.api(`/api/progreso/goals/${id}`,{method:"PUT",...json({...body,targetWeightKg:80})})).status).toBe(404);
  expect((await a.api(`/api/progreso/goals/${id}`,{method:"PUT",...json({...body,targetWeightKg:null})})).status).toBe(200);
  expect(await read(a.api)).toMatchObject({kg:null});
});

it("preserves structured weight and legacy text through native restore without reviving authorization",async()=>{
  const a=await login("weight-snapshot-source");
  expect((await a.api("/api/coach/profile",{method:"PUT",...json({sex:"m",birthYear:1990,heightM:1.78,activity:"moderate",goalDirection:"lose"})})).status).toBe(200);
  expect((await a.api("/api/progreso/goals",{method:"POST",...json({title:"Peso final",kind:"Peso corporal",target:"Mi texto original",targetWeightKg:74.5,startDate:"2026-12-01",isPrimary:true})})).status).toBe(201);
  const s=await captureNativeSnapshot(env.DB,a.userId);
  expect(s.tables.goals[0]).toMatchObject({target:"Mi texto original",target_weight_kg:74.5});
  const b=await login("weight-snapshot-dest");
  await restoreInitialNativeRecords(env.DB,b.userId,s);
  const restored=await captureNativeSnapshot(env.DB,b.userId);
  expect(restored.tables.goals[0]).toMatchObject({target:"Mi texto original",target_weight_kg:74.5});
  expect(restored.tables.goals[0]!.id).not.toBe(s.tables.goals[0]!.id);
  const old={version:"metele-native-snapshot-v1",tables:{...s.tables,goals:s.tables.goals.map(g=>Object.fromEntries(Object.entries(g).filter(([k])=>k!=="target_weight_kg")))}};
  const c=await login("weight-v1-dest");
  await restoreInitialNativeRecords(env.DB,c.userId,old);
  expect((await captureNativeSnapshot(env.DB,c.userId)).tables.goals[0]).toMatchObject({target:"Mi texto original",target_weight_kg:null});
});
