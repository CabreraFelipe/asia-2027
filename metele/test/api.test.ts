import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { fullImportRequest, type FullImportRequest } from "../shared/import-schema";
import { app } from "../worker/index";
import { captureNativeSnapshot } from "../worker/native-backup-snapshot";
import { mapFullPayload } from "../shared/legacy-map";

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

  it("reports all preserved keys and omitted children without replacing their values", async () => {
    const api = await login("report");
    const b = await login("report");
    const make = (value: number, hash: string): FullImportRequest => {
      const mapped = mapFullPayload({
        legacy: {
          body: { "2026-11-20": { weight: value } },
          diet: { "2026-11-20": { intakeKcal: value * 20, foods52: [{ name: "Arroz", kcal: value }] } },
          work: { "2026-11-20_0": { ex: { Sentadilla: [{ kg: value, reps: 8, done: true }] } } },
          journal96: { "2026-11-20": String(value) },
          settings: {
            profile100: { displayName: String(value) },
            favorites52: [{ name: String(value) }], recipes52: [{ name: String(value) }],
            goals101: { items: [{ id: "g", title: String(value) }] },
            nutrition103: { plans: [{ id: "p", name: String(value) }] },
          },
        },
        gym: { library: [{ id: "ex", name: String(value) }],
          routines: [{ id: "r", name: String(value), entries: [{ exerciseId: "ex", sets: 3 }] }],
          sessions: [{ id: "s", date: "2026-11-20", entries: [{ name: "Press", series: [{ kg: value, reps: 6, done: true }] }] }],
        },
      });
      return { format: "asia84-portable-v1", fileSha256: sha(hash), ...mapped.request };
    };
    const send = async (client: typeof api, req: FullImportRequest) => {
      const res = await client("/api/import", { method: "POST", body: JSON.stringify(req) });
      expect(res.status).toBe(200);
      return res.json<{ already: boolean; counts: Record<string, number> }>();
    };
    const original = make(80, "a");
    const first = await send(api, original);
    expect(first.counts).toMatchObject({ bodyDays: 1, dietDays: 1, foodEntries: 1, workoutSessions: 1, gymSessions: 1, workoutSets: 2, routines: 5, exercises: 1, favorites: 1, recipes: 1, journalEntries: 1, goals: 1, nutritionPlans: 1, settings: 1 });
    const { userId } = await (await api("/api/me")).json<{ userId: string }>();
    const tables = ["body_measurements", "daily_logs", "food_entries", "workout_sessions", "workout_sets", "routines", "routine_items", "exercises", "saved_foods", "journal_entries", "goals", "nutrition_plans", "user_settings"];
    const snapshot = async () => Promise.all(tables.map(async (table) =>
      (await env.DB.prepare(`SELECT * FROM ${table} WHERE user_id = ? ORDER BY rowid`).bind(userId).all()).results));
    const before = await snapshot();
    const changed = make(90, "b");
    const second = await send(api, changed);
    expect(second.counts).toMatchObject({
      bodyDays: 0, skippedBodyDays: 1, skippedDietDays: 1, skippedFoodEntries: 1, skippedClassicSessions: 1,
      skippedGymSessions: 1, skippedWorkouts: 2, skippedWorkoutSets: 2, skippedRoutines: 5,
      skippedRoutineItems: original.routines.reduce((n, r) => n + r.items.length, 0), skippedExercises: 1,
      skippedSavedFoods: 2, skippedFavorites: 1, skippedRecipes: 1, skippedJournalEntries: 1, skippedGoals: 1,
      skippedNutritionPlans: 1, skippedSettings: 1, settings: 0, legacyBlobs: changed.blobs.length, skippedLegacyBlobs: 0,
    });
    expect(second.counts).toMatchObject({
      conflictBodyDays: 1, conflictDietDays: 1, conflictClassicSessions: 1, conflictGymSessions: 1,
      conflictFavorites: 1, conflictRecipes: 1, conflictJournalEntries: 1, conflictExercises: 1,
      conflictGoals: 1, conflictNutritionPlans: 1, conflictSettings: 1, matchedRoutines: 4, conflictRoutines: 1,
    });
    expect(await snapshot()).toEqual(before);
    expect(await send(api, changed)).toEqual({ already: true, counts: second.counts });
    const equivalent = { ...original, fileSha256: sha("e") };
    const same = await send(api, equivalent);
    expect(same.counts).toMatchObject({
      matchedBodyDays: 1, matchedDietDays: 1, matchedClassicSessions: 1, matchedGymSessions: 1,
      matchedRoutines: 5, matchedFavorites: 1, matchedRecipes: 1, matchedJournalEntries: 1,
      matchedExercises: 1, matchedGoals: 1, matchedNutritionPlans: 1, matchedSettings: 1,
    });
    expect(await snapshot()).toEqual(before);
    expect((await send(b, changed)).counts).toMatchObject({ bodyDays: 1, settings: 1, skippedBodyDays: 0, skippedSettings: 0 });
    expect(await (await api("/api/history")).json()).toMatchObject({ bodies: [{ date: "2026-11-20", weight: 80 }] });
    expect(await (await b("/api/history")).json()).toMatchObject({ bodies: [{ date: "2026-11-20", weight: 90 }] });
    const partial = sample(sha("c"));
    partial.bodies = [partial.bodies[1]!];
    partial.workouts = [];
    expect((await send(api, partial)).counts).toMatchObject({ bodyDays: 1, skippedBodyDays: 0, workoutSessions: 0, skippedWorkoutSets: 0, skippedSettings: 1 });
    const oldCounts = { bodyDays: 1, skippedWorkouts: 2 };
    await env.DB.prepare("UPDATE imports SET counts = ? WHERE user_id = ? AND file_sha256 = ?").bind(JSON.stringify(oldCounts), userId, original.fileSha256).run();
    expect(await send(api, original)).toEqual({ already: true, counts: oldCounts });
  });

  it("rejects impossible calendar dates without changing existing history", async () => {
    const api = await login("dates");
    const original = sample(sha("1"));
    expect((await api("/api/import", { method: "POST", body: JSON.stringify(original) })).status).toBe(200);
    const before = await (await api("/api/history")).json();
    const invalid = sample(sha("2"));
    invalid.bodies[0]!.date = "2026-02-30";
    expect((await api("/api/import", { method: "POST", body: JSON.stringify(invalid) })).status).toBe(400);
    expect(await (await api("/api/history")).json()).toEqual(before);
    const invalidWorkout = sample(sha("3"));
    invalidWorkout.workouts[0]!.date = "2026-13-01";
    expect((await api("/api/import", { method: "POST", body: JSON.stringify(invalidWorkout) })).status).toBe(400);
    const corrected = sample(sha("2"));
    corrected.bodies[0]!.date = "2024-02-29";
    expect((await api("/api/import", { method: "POST", body: JSON.stringify(corrected) })).status).toBe(200);
    expect(await (await api("/api/history")).json()).toMatchObject({
      bodies: [{ date: "2026-11-21", weight: 80.1 }, { date: "2026-11-20", weight: 80.4 }, { date: "2024-02-29", weight: 80.4 }],
    });
  });

  it("rejects impossible photo dates before storing a photo", async () => {
    const api = await login("photo-dates");
    const photo = { kind: "progress", date: "2025-02-29", view: "Frente", exerciseName: null, dataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=" };
    expect((await api("/api/photos", { method: "POST", body: JSON.stringify(photo) })).status).toBe(400);
    expect(await (await api("/api/photos")).json()).toEqual({ photos: [] });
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

describe("import duplicate keys and concurrent distinct files", () => {
  it("rejects repeated constrained keys before storing any records", async () => {
    const api = await login("duplicate");
    const input = sample(sha("1"));
    input.bodies.push({ ...input.bodies[0]!, weight: 99 });
    input.workouts.push({ ...input.workouts[0]! });
    input.blobs = [{ key: "legacy", value: "{}" }, { key: "legacy", value: "{}" }];
    const result = fullImportRequest.safeParse(input);
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues.map((i) => i.path)).toEqual([["bodies", 2], ["workouts", 1], ["blobs", 1]]);
    const res = await api("/api/import", { method: "POST", body: JSON.stringify(input) });
    expect(res.status).toBe(400);
    expect(await (await api("/api/history")).json()).toEqual({ bodies: [], workouts: [] });
    expect(await (await api(`/api/import/${input.fileSha256}`)).json()).toEqual({ receipt: null });
    expect((await api("/api/import", { method: "POST", body: JSON.stringify(sample(input.fileSha256)) })).status).toBe(200);
  });

  it("concurrent distinct files preserve the winning overlapping rows and add each disjoint row", async () => {
    const api = await login("distinct-race");
    const a = sample(sha("2"));
    const b = sample(sha("3"));
    b.bodies[0]!.weight = 91;
    b.bodies[1] = { ...b.bodies[1]!, date: "2026-11-22", weight: 92 };
    b.workouts[0]!.sets[1]!.kg = 95;
    const send = (req: FullImportRequest) => api("/api/import", { method: "POST", body: JSON.stringify(req) });
    const results = await Promise.all([send(a), send(b)]);
    expect(results.map((r) => r.status)).toEqual([200, 200]);
    const [ra, rb] = await Promise.all(results.map((r) => r.json<{ already: boolean; counts: Record<string, number> }>()));
    expect([ra!.already, rb!.already]).toEqual([false, false]);
    expect(ra!.counts.bodyDays! + rb!.counts.bodyDays!).toBe(3);
    expect(ra!.counts.workoutSets! + rb!.counts.workoutSets!).toBe(2);
    expect(ra!.counts.skippedBodyDays! + rb!.counts.skippedBodyDays!).toBe(1);
    expect(ra!.counts.conflictBodyDays! + rb!.counts.conflictBodyDays!).toBe(1);
    const h = await (await api("/api/history")).json<{ bodies: { date: string; weight: number }[]; workouts: { sets: { kg: number }[] }[] }>();
    expect(h.bodies).toHaveLength(3);
    expect(h.workouts).toHaveLength(1);
    expect(h.workouts[0]!.sets).toHaveLength(2);
    const aWon = ra!.counts.workoutSessions === 1;
    expect(h.bodies.find((r) => r.date === "2026-11-20")?.weight).toBe(aWon ? 80.4 : 91);
    expect(h.workouts[0]!.sets[1]!.kg).toBe(aWon ? 80 : 95);
    expect(h.bodies.find((r) => r.date === "2026-11-21")?.weight).toBe(80.1);
    expect(h.bodies.find((r) => r.date === "2026-11-22")?.weight).toBe(92);
    expect(await (await send(a)).json()).toEqual({ already: true, counts: ra!.counts });
    expect(await (await send(b)).json()).toEqual({ already: true, counts: rb!.counts });
  });
});

describe("manifest database guard (049B persistence)", () => {
  const seed = async () => {
    const api = await login("manifest-guard");
    const { userId } = await (await api("/api/me")).json<{ userId: string }>();
    return { api, userId };
  };
  const reserve = (userId: string, file: string, slots: string[]) =>
    env.DB.prepare("INSERT INTO import_manifests (user_id,file_sha256,records_sha256,manifest_sha256,photo_identities) VALUES (?,?,?,?,?)")
      .bind(userId, file, sha("b"), sha("c"), JSON.stringify(slots)).run();
  const receipt = (userId: string, file: string, manifest: string | null) =>
    env.DB.prepare("INSERT INTO imports (id,user_id,format,file_sha256,counts,manifest_sha256) VALUES (?,?,?,?,?,?)")
      .bind(crypto.randomUUID(), userId, "asia84-portable-v1", file, "{}", manifest).run();

  it("leaves historical receipts unchanged and prevents retrospective reservation", async () => {
    const { userId } = await seed();
    await receipt(userId, sha("a"), null);
    await expect(reserve(userId, sha("a"), [])).rejects.toThrow(/import_manifest_reservation_conflict/);
    const row = await env.DB.prepare("SELECT manifest_sha256 FROM imports WHERE user_id=? AND file_sha256=?").bind(userId, sha("a")).first<{ manifest_sha256: string | null }>();
    expect(row?.manifest_sha256).toBeNull();
  });

  it("requires a matching reservation even for a backup without photos", async () => {
    const { userId } = await seed();
    await expect(receipt(userId, sha("a"), sha("c"))).rejects.toThrow(/import_manifest_receipt_conflict/);
    await reserve(userId, sha("a"), []);
    await expect(receipt(userId, sha("a"), null)).rejects.toThrow(/import_manifest_receipt_conflict/);
    await expect(receipt(userId, sha("a"), sha("d"))).rejects.toThrow(/import_manifest_receipt_conflict/);
    await receipt(userId, sha("a"), sha("c"));
    await expect(env.DB.prepare("UPDATE import_manifests SET records_sha256=? WHERE user_id=? AND file_sha256=?").bind(sha("e"), userId, sha("a")).run()).rejects.toThrow(/import_manifest_immutable/);
  });

  it("rejects incompatible historical attempts, wrong slot identities and incomplete receipts", async () => {
    const { userId } = await seed();
    const file = sha("a");
    const attempt = (total: number) => env.DB.prepare("INSERT INTO import_photo_attempts VALUES (?,?,?)").bind(userId, file, total).run();
    await attempt(2);
    await expect(reserve(userId, file, [sha("d")])).rejects.toThrow(/import_manifest_reservation_conflict/);
    await reserve(userId, file, [sha("d"), sha("e")]);
    await expect(receipt(userId, file, sha("c"))).rejects.toThrow(/import_manifest_receipt_conflict/);
    const slot = (identity: string) => env.DB.prepare("INSERT INTO import_photo_progress (user_id,file_sha256,total,position,identity_sha256) VALUES (?,?,?,?,?)").bind(userId,file,2,0,identity).run();
    await expect(slot(sha("f"))).rejects.toThrow(/import_manifest_photo_identity_conflict/);
    await slot(sha("d"));
    await expect(receipt(userId, file, sha("c"))).rejects.toThrow(/import_manifest_receipt_conflict/);
  });

  it("rejects malformed identities and keeps reservation scopes independent", async () => {
    const a = await seed(), b = await seed();
    await expect(reserve(a.userId, sha("a"), ["invalid"])).rejects.toThrow(/import_manifest_reservation_conflict/);
    await reserve(a.userId, sha("a"), [sha("d")]);
    await reserve(b.userId, sha("a"), []);
    await receipt(b.userId, sha("a"), sha("c"));
    await expect(receipt(a.userId, sha("a"), sha("c"))).rejects.toThrow(/import_manifest_receipt_conflict/);
  });
});

describe("native backup snapshot (internal, no export endpoint)", () => {
  it("captures scoped values, raw provenance and profile without authentication fields or storage paths", async () => {
    const a = await login("snapshot-a"), b = await login("snapshot-b");
    const { userId: aId } = await (await a("/api/me")).json<{ userId: string }>();
    const { userId: bId } = await (await b("/api/me")).json<{ userId: string }>();
    const input = sample(sha("a"));
    input.blobs = [{ key: "legacy", value: '{ "preserve": 0, "absent": null }' }];
    expect((await a("/api/import", { method: "POST", body: JSON.stringify(input) })).status).toBe(200);
    expect((await b("/api/import", { method: "POST", body: JSON.stringify(sample(sha("b"))) })).status).toBe(200);
    await env.DB.prepare("UPDATE users SET preferred_name=?,preferred_steps_goal=? WHERE id=?").bind("Mi perfil",12345,aId).run();
    await env.DB.prepare("UPDATE body_measurements SET health_observed_at=? WHERE user_id=? AND date=?").bind(1797280000123,aId,"2026-11-20").run();
    const snapshot = await captureNativeSnapshot(env.DB, aId);
    expect(Object.keys(snapshot.tables)).toHaveLength(24);
    expect(snapshot.tables.users).toEqual([{ preferred_name: "Mi perfil", preferred_steps_goal: 12345, avatar_id: null, avatar_photo: null }]);
    expect(snapshot.tables).not.toHaveProperty("sessions");
    expect(snapshot.tables).not.toHaveProperty("health_tokens");
    expect(snapshot.tables.imports).toHaveLength(1);
    expect(snapshot.tables.imports[0]?.file_sha256).toBe(sha("a"));
    expect(snapshot.tables.body_measurements).toHaveLength(2);
    expect(snapshot.tables.body_measurements.find((r) => r.date === "2026-11-20")).toMatchObject({ weight: 80.4, health_observed_at: 1797280000123, fat_mass: null });
    expect(snapshot.tables.legacy_blobs[0]?.value).toBe(input.blobs[0]!.value);
    expect(snapshot.tables.workout_sets).toHaveLength(2);
    expect(snapshot.tables.workout_sets.every((r) => r.session_id === snapshot.tables.workout_sessions[0]?.id)).toBe(true);
    expect(snapshot.tables.audit_log.every((r) => !Object.hasOwn(r, "detail") && !Object.hasOwn(r, "user_id"))).toBe(true);
    expect((await captureNativeSnapshot(env.DB, bId)).tables.imports[0]?.file_sha256).toBe(sha("b"));
    expect(await captureNativeSnapshot(env.DB, aId)).toEqual(snapshot);
  });

  it("rejects a globally valid foreign key pointing outside the captured account", async () => {
    const a = await login("snapshot-invalid-a"), b = await login("snapshot-invalid-b");
    const { userId: aId } = await (await a("/api/me")).json<{ userId: string }>();
    const { userId: bId } = await (await b("/api/me")).json<{ userId: string }>();
    expect((await b("/api/import", { method: "POST", body: JSON.stringify(sample(sha("b"))) })).status).toBe(200);
    const other = await env.DB.prepare("SELECT id FROM imports WHERE user_id=?").bind(bId).first<{ id: string }>();
    await env.DB.prepare("INSERT INTO body_measurements (id,user_id,date,weight,import_id) VALUES (?,?,?,?,?)").bind(crypto.randomUUID(),aId,"2026-12-01",80,other!.id).run();
    await expect(captureNativeSnapshot(env.DB, aId)).rejects.toThrow("Referencia de importación fuera de la cuenta.");
    expect((await captureNativeSnapshot(env.DB, bId)).tables.body_measurements).toHaveLength(2);
  });
});

describe("native backup snapshot transport", () => {
  const path = "/api/backup/native/snapshot";
  it("requires authenticated account and explicit expected-account guard", async () => {
    expect((await app.request(`${ORIGIN}${path}`, {}, env)).status).toBe(401);
    const a = await login("backup-transport-a"), b = await login("backup-transport-b");
    const { userId: aId } = await (await a("/api/me")).json<{ userId: string }>();
    const { userId: bId } = await (await b("/api/me")).json<{ userId: string }>();
    expect((await a(path)).status).toBe(409);
    expect((await a(path, { headers: { "x-metele-account": bId } })).status).toBe(409);
    const result = await a(path + "?userId=" + encodeURIComponent(bId), { headers: { "x-metele-account": aId } });
    expect(result.status).toBe(200);
    expect(result.headers.get("cache-control")).toBe("no-store");
    expect(await result.json()).toEqual(await captureNativeSnapshot(env.DB, aId));
    await a("/api/auth/logout", { method: "POST" });
    expect((await a(path, { headers: { "x-metele-account": aId } })).status).toBe(401);
  });

  it("returns only the signed-in account and does not write or export credentials", async () => {
    const a = await login("backup-transport-values-a"), b = await login("backup-transport-values-b");
    const { userId: aId } = await (await a("/api/me")).json<{ userId: string }>();
    expect((await a("/api/import", { method: "POST", body: JSON.stringify(sample(sha("a"))) })).status).toBe(200);
    expect((await b("/api/import", { method: "POST", body: JSON.stringify(sample(sha("b"))) })).status).toBe(200);
    const before = await captureNativeSnapshot(env.DB, aId);
    const r = await a(path, { headers: { "x-metele-account": aId } });
    expect(r.status).toBe(200);
    const text = await r.text();
    expect(JSON.parse(text)).toEqual(before);
    expect(text).not.toContain(sha("b"));
    expect(JSON.parse(text).tables).not.toHaveProperty("sessions");
    expect(JSON.parse(text).tables).not.toHaveProperty("health_tokens");
    expect(await captureNativeSnapshot(env.DB, aId)).toEqual(before);
  });
});
