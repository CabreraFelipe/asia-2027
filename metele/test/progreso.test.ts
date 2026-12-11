import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { decryptBackup, sha256Hex } from "../shared/backup-crypto";
import { mapFullPayload } from "../shared/legacy-map";
import { monday } from "../shared/progreso";
import full from "../tools/backup-fixtures/out/full.json";
import manifest from "../tools/backup-fixtures/out/manifest.json";
import { login } from "./helpers";

type Summary = {
  weights: { date: string; weight: number; avg: number }[];
  baselineKg: number | null;
  heightM: number | null;
  bmi: number | null;
  primaryGoal: { title: string; targetKg: number | null; deadline: string } | null;
  projection: { status: string; message: string } | null;
  adherence: { week: string; yes: number; rated: number; pct: number }[];
  training: { week: string; sessions: number; volume: number }[];
  prs: { exercise: string; e1rm: number }[];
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
    expect(s).toMatchObject({ baselineKg: 86.4, heightM: 1.78, primaryGoal: { title: "Asia 2027", targetKg: 72, deadline: "2027-03-08" } });
    expect(s.bmi).toBeCloseTo(s.weights.at(-1)!.weight / 1.78 ** 2, 1);
    expect(s.projection?.status).toMatch(/reached|notReached|wrongWay|unsteady|atGoal/);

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
    expect(s.primaryGoal).toMatchObject({ title: "Bajar a 74", targetKg: 75 });
    expect(s.projection?.status).toBe("insufficient");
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
