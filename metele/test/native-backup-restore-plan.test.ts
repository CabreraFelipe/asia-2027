import { ROUTINE_ORIGIN_KEY } from "../shared/gym-routine-origin";
import { describe, expect, it } from "vitest";
import { NATIVE_SNAPSHOT_TABLES, NATIVE_SNAPSHOT_VERSION, SnapshotError, type NativeSnapshot, type SnapshotRow } from "../shared/native-backup-snapshot";
import { planNativeRestore } from "../shared/native-backup-restore-plan";

function row(table: keyof NativeSnapshot["tables"], fields: SnapshotRow = {}): SnapshotRow {
  const spec = NATIVE_SNAPSHOT_TABLES.find((item) => item.table === table)!;
  return { ...Object.fromEntries(spec.columns.map((key) => [key, null])), ...fields };
}

function fixture(): NativeSnapshot {
  const tables: NativeSnapshot["tables"] = {
    audit_log: [],
    body_measurements: [],
    coach_proposals: [],
    daily_logs: [],
    exercises: [],
    food_entries: [],
    goals: [],
    health_daily: [],
    imports: [],
    journal_entries: [],
    legacy_blobs: [],
    nutrition_plans: [],
    photos: [],
    routine_items: [],
    routines: [],
    saved_foods: [],
    user_settings: [],
    users: [],
    workout_sessions: [],
    workout_sets: [],
    workout_receipts: [],
    import_photo_attempts: [],
    import_photo_progress: [],
    import_manifests: [],
  };
  tables.users.push(row("users", { preferred_name: "Prueba" }));
  tables.workout_sessions.push(row("workout_sessions", { id: "s1", duration_sec: 0, extra: '{"test": 1.25}' }));
  tables.workout_sets.push(row("workout_sets", { id: "set1", session_id: "s1", kg: 12.75, rir: null }));
  return { version: NATIVE_SNAPSHOT_VERSION, tables };
}


describe("native restore logical plan", () => {
  it("remaps each record and its references without changing the source or decimal/null values", () => {
    const s = fixture();
    s.tables.imports.push(row("imports", { id: "old-import" }));
    s.tables.workout_sessions[0]!.import_id = "old-import";
    s.tables.legacy_blobs.push(row("legacy_blobs", { id: "blob", import_id: "old-import", key: "legacy", value: '{ "exact": null }' }));
    s.tables.routines.push(row("routines", { id: "routine", archived: 1 }));
    s.tables.routine_items.push(row("routine_items", { id: "item", routine_id: "routine", sets: 3 }));
    const before = JSON.stringify(s);
    const p = planNativeRestore(s);
    expect(p.records.workout_sessions[0]!.id).not.toBe("s1");
    expect(p.records.workout_sets[0]).toMatchObject({ session_id: p.records.workout_sessions[0]!.id, kg: 12.75, rir: null });
    expect(p.records.workout_sessions[0]!.extra).toBe(s.tables.workout_sessions[0]!.extra);
    expect(p.records.workout_sessions[0]!.import_id).toBe(p.provenance.imports[0]!.id);
    expect(p.provenance.legacy_blobs[0]).toMatchObject({ import_id: p.provenance.imports[0]!.id, value: '{ "exact": null }' });
    expect(p.records.routine_items[0]!.routine_id).toBe(p.records.routines[0]!.id);
    expect(p.records.routines[0]!.archived).toBe(1);
    expect(JSON.stringify(s)).toBe(before);
  });

  it("keeps historical receipts and coach proposals separate, not executable records", () => {
    const s = fixture();
    s.tables.coach_proposals.push(row("coach_proposals", { id: "proposal", status: "pending" }));
    s.tables.workout_receipts.push(row("workout_receipts", { id: "receipt", session_id: "deleted" }));
    const p = planNativeRestore(s);
    expect(p.records).not.toHaveProperty("coach_proposals");
    expect(p.records).not.toHaveProperty("workout_receipts");
    expect(p.history.coach_proposals).toEqual(s.tables.coach_proposals);
    expect(p.history.workout_receipts).toEqual(s.tables.workout_receipts);
    expect(p.profile).toEqual(s.tables.users[0]);
    expect(p.profile).not.toHaveProperty("email");
  });

  it("assigns separate IDs to distinct photo records even when bytes are identical", () => {
    const s = fixture();
    s.tables.photos.push(row("photos", { id: "photo-a", sha256: "a".repeat(64) }), row("photos", { id: "photo-b", sha256: "a".repeat(64) }));
    const p = planNativeRestore(s);
    expect(p.photoLinks.map(x => x.sourceId)).toEqual(["photo-a", "photo-b"]);
    expect(new Set(p.photoLinks.map(x => x.destinationId)).size).toBe(2);
    expect(p.records.photos.map(x => x.id)).toEqual(p.photoLinks.map(x => x.destinationId));
    expect(p.records.photos.every(x => x.sha256 === "a".repeat(64))).toBe(true);
  });

  it("rejects invalid source IDs, reused allocated IDs and dangling links", () => {
    const s = fixture();
    expect(() => planNativeRestore(s, () => "s1")).toThrow(SnapshotError);
    expect(() => planNativeRestore(s, () => "same-id")).toThrow(SnapshotError);
    s.tables.workout_sessions[0]!.id = 1;
    s.tables.workout_sets[0]!.session_id = 1;
    expect(() => planNativeRestore(s)).toThrow(SnapshotError);
    s.tables.workout_sets[0]!.session_id = "missing";
    expect(() => planNativeRestore(s)).toThrow(SnapshotError);
  });
});

it("remaps explicit exercise ids even when two catalog entries share a name",()=>{
  const s=fixture();
  s.tables.exercises.push(row("exercises",{id:"e1",name:"Remo"}),row("exercises",{id:"e2",name:"Remo"}));
  s.tables.workout_sets[0]!.exercise_id="e1";
  s.tables.routines.push(row("routines",{id:"r1"}));
  s.tables.routine_items.push(row("routine_items",{id:"i1",routine_id:"r1",exercise_name:"Remo",exercise_id:"e2"}));
  const before=JSON.stringify(s), plan=planNativeRestore(s);
  expect(plan.records.workout_sets[0]!.exercise_id).toBe(plan.records.exercises[0]!.id);
  expect(plan.records.routine_items[0]!.exercise_id).toBe(plan.records.exercises[1]!.id);
  expect(plan.records.exercises[0]!.id).not.toBe(plan.records.exercises[1]!.id);
  expect(plan.records.exercises[0]!.id).not.toBe("e1");
  expect(JSON.stringify(s)).toBe(before);
});


it("remaps only versioned app routine origin while preserving other extra fields", () => {
  const source = fixture();
  source.tables.routines.push(row("routines", { id: "r1" }));
  source.tables.workout_sessions[0]!.source = "app";
  source.tables.workout_sessions[0]!.extra = JSON.stringify({ retained: { n: 1.25 }, [ROUTINE_ORIGIN_KEY]: "r1" });
  const plan = planNativeRestore(source);
  expect(JSON.parse(String(plan.records.workout_sessions[0]!.extra))).toEqual({ retained: { n: 1.25 }, [ROUTINE_ORIGIN_KEY]: plan.records.routines[0]!.id });
  expect(JSON.parse(String(source.tables.workout_sessions[0]!.extra))[ROUTINE_ORIGIN_KEY]).toBe("r1");
  const match = planNativeRestore(source, undefined, new Map(), new Map([["r1", "verified-destination"]]));
  expect(match.records.routines).toEqual([]);
  expect(JSON.parse(String(match.records.workout_sessions[0]!.extra))[ROUTINE_ORIGIN_KEY]).toBe("verified-destination");
  source.tables.routine_items.push(row("routine_items", { id: "item", routine_id: "r1" }));
  expect(() => planNativeRestore(source, undefined, new Map(), new Map([["r1", "verified-destination"]]))).toThrow("identidades");
});
