import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import type { FullImportRequest } from "../shared/import-schema";
import { app } from "../worker/index";

const ORIGIN = "http://localhost";

let n = 0;
async function login(name: string) {
  const email = `${name}-${++n}@test.example`;
  const res = await app.request(`${ORIGIN}/api/auth/dev`, { method: "POST", headers: { Origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify({ email }) }, env);
  expect(res.status).toBe(200);
  const cookie = res.headers.get("set-cookie")!.split(";")[0]!;
  return (path: string, init: RequestInit = {}) =>
    app.request(`${ORIGIN}${path}`, { ...init, headers: { cookie, Origin: ORIGIN, "content-type": "application/json", ...init.headers } }, env);
}

const sha = (c: string) => c.repeat(64);
const sample = (fileSha256: string): FullImportRequest => ({
  format: "asia84-portable-v1",
  fileSha256,
  bodies: [
    { date: "2026-11-20", weight: 80.4, fat: 20, fatMass: null, muscle: null, skeletal: null, visceral: 8, water: null, protein: null, bmr: null, waist: 90, hip: null, chest: null, arm: null, thigh: null, bmi: null, bone: null, bodyAge: null, bodyScore: null },
    { date: "2026-11-21", weight: 80.1, fat: null, fatMass: null, muscle: null, skeletal: null, visceral: null, water: null, protein: null, bmr: null, waist: null, hip: null, chest: null, arm: null, thigh: null, bmi: null, bone: null, bodyAge: null, bodyScore: null },
  ],
  workouts: [
    {
      legacyKey: "2026-11-20_0", date: "2026-11-20", name: null, source: "classic", durationSec: 3600,
      sets: [
        { exerciseName: "Sentadilla", exerciseOrder: 0, setOrder: 0, kg: 40, reps: 10, rir: null, done: true, kind: "warmup" },
        { exerciseName: "Sentadilla", exerciseOrder: 0, setOrder: 1, kg: 80, reps: 8, rir: 2, done: true, kind: "effective" },
      ],
    },
  ],
  dailyLogs: [], routines: [], exercises: [], savedFoods: [], goals: [], nutritionPlans: [], journal: [], blobs: [],
  settings: { displayName: null, personalContext: null, motivation: null, heightM: null, baselineKg: null, stepsGoal: null, kcalTarget: null, proteinTarget: null },
});

describe("auth", () => {
  it("rejects anonymous reads", async () => {
    expect((await app.request(`${ORIGIN}/api/history`, {}, env)).status).toBe(401);
  });
  it("rejects writes from another origin", async () => {
    const api = await login("a");
    const res = await api("/api/import", { method: "POST", headers: { Origin: "https://evil.example" }, body: JSON.stringify(sample(sha("a"))) });
    expect(res.status).toBe(403);
  });
  it("logout ends the session", async () => {
    const api = await login("a");
    await api("/api/auth/logout", { method: "POST" });
    expect((await api("/api/history")).status).toBe(401);
  });
});

describe("import", () => {
  it("writes rows and is idempotent per file", async () => {
    const api = await login("a");
    const first = await (await api("/api/import", { method: "POST", body: JSON.stringify(sample(sha("b"))) })).json<{ already: boolean; counts: Record<string, number> }>();
    expect(first).toMatchObject({ already: false, counts: { bodyDays: 2, workoutSessions: 1, workoutSets: 2 } });
    const again = await (await api("/api/import", { method: "POST", body: JSON.stringify(sample(sha("b"))) })).json<{ already: boolean }>();
    expect(again.already).toBe(true);
    const h = await (await api("/api/history")).json<{ bodies: unknown[]; workouts: { sets: unknown[] }[] }>();
    expect(h.bodies).toHaveLength(2);
    expect(h.workouts).toHaveLength(1);
    expect(h.workouts[0]!.sets).toHaveLength(2);
  });

  it("a different file never duplicates existing days or sessions", async () => {
    const api = await login("a");
    await api("/api/import", { method: "POST", body: JSON.stringify(sample(sha("c"))) });
    const r = await (await api("/api/import", { method: "POST", body: JSON.stringify(sample(sha("d"))) })).json<{ counts: Record<string, number> }>();
    expect(r.counts).toMatchObject({ bodyDays: 0, workoutSessions: 0, skippedBodyDays: 2, skippedWorkouts: 1 });
  });

  it("rejects malformed payloads without writing", async () => {
    const api = await login("a");
    const bad = { ...sample(sha("e")), bodies: [{ date: "ayer", weight: 5 }] };
    expect((await api("/api/import", { method: "POST", body: JSON.stringify(bad) })).status).toBe(400);
    expect((await (await api("/api/history")).json<{ bodies: unknown[] }>()).bodies).toHaveLength(0);
  });
});

describe("isolation", () => {
  it("account B never sees account A's data", async () => {
    const a = await login("a");
    const b = await login("b");
    await a("/api/import", { method: "POST", body: JSON.stringify(sample(sha("f"))) });
    const hb = await (await b("/api/history")).json<{ bodies: unknown[]; workouts: unknown[] }>();
    expect(hb).toEqual({ bodies: [], workouts: [] });
    // Same file imported by B is B's own import, not a duplicate of A's.
    const rb = await (await b("/api/import", { method: "POST", body: JSON.stringify(sample(sha("f"))) })).json<{ already: boolean }>();
    expect(rb.already).toBe(false);
  });
});
