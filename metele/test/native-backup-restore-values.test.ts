import { describe, expect, it } from "vitest";
import { NATIVE_SNAPSHOT_TABLES, NATIVE_SNAPSHOT_VERSION, SnapshotError, type NativeSnapshot, type SnapshotRow } from "../shared/native-backup-snapshot";
import { validateNativeRestoreValues } from "../shared/native-backup-restore-values";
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
  tables.workout_sessions.push(row("workout_sessions", { id: "s1", date: "2026-12-01", source: "app", revision: "initial", created_at: 1796083200123, duration_sec: 0, extra: '{"test": 1.25}' }));
  tables.workout_sets.push(row("workout_sets", { id: "set1", session_id: "s1", exercise_name: "Sentadilla", exercise_order: 0, set_order: 0, done: 1, kind: "effective", kg: 12.75, rir: null }));
  return { version: NATIVE_SNAPSHOT_VERSION, tables };
}



describe("native restore storage compatibility", () => {
  it("retains original numeric precision, null, integer timestamps and raw JSON", () => {
    const s = fixture();
    s.tables.workout_sessions[0]!.extra = '{ "duration": 0, "note": null }';
    s.tables.workout_sets[0]!.kg = 12.75;
    s.tables.workout_sets[0]!.rir = null;
    expect(validateNativeRestoreValues(s)).toEqual(s);
  });
  it("rejects text instead of numeric values, invalid booleans, missing required data and malformed JSON", () => {
    for (const [key,value] of [["kg","12.75"],["done",2],["reps",1.5],["exercise_name",null]] as const) {
      const s = fixture();
      s.tables.workout_sets[0]![key] = value;
      expect(() => validateNativeRestoreValues(s)).toThrow(SnapshotError);
    }
    const s = fixture();
    s.tables.workout_sessions[0]!.extra = "{bad json";
    expect(() => validateNativeRestoreValues(s)).toThrow(SnapshotError);
  });
  it("rejects conflicting natural keys while allowing multiple nullable legacy keys", () => {
    const s = fixture();
    s.tables.workout_sessions.push({ ...s.tables.workout_sessions[0]!, id: "s2" });
    expect(validateNativeRestoreValues(s)).toEqual(s);
    for (const row of s.tables.workout_sessions) row.legacy_key = "same";
    expect(() => validateNativeRestoreValues(s)).toThrow(SnapshotError);
    const t = fixture();
    t.tables.body_measurements.push(row("body_measurements", { id: "a", date: "2026-12-01", weight: 80, created_at: 1796083200123 }), row("body_measurements", { id: "b", date: "2026-12-01", weight: 81, created_at: 1796083200123 }));
    expect(() => validateNativeRestoreValues(t)).toThrow(SnapshotError);
  });
  it("rejects invalid or duplicate photo identities but preserves distinct views", () => {
    const s = fixture();
    const p = row("photos", { id: "p1", date: "2026-12-01", view: "Frente", kind: "progress", bytes: 4, sha256: "a".repeat(64), content_type: "image/png", created_at: 1796083200123 });
    s.tables.photos.push(p, { ...p, id: "p2", view: "Perfil" });
    expect(validateNativeRestoreValues(s)).toEqual(s);
    s.tables.photos[1]!.view = "Frente";
    expect(() => validateNativeRestoreValues(s)).toThrow(SnapshotError);
    s.tables.photos[1]!.view = "Perfil";
    s.tables.photos[1]!.sha256 = "invalid";
    expect(() => validateNativeRestoreValues(s)).toThrow(SnapshotError);
  });
});
