import { describe, expect, it } from "vitest";
import { NATIVE_SNAPSHOT_TABLES, NATIVE_SNAPSHOT_VERSION, SnapshotError, type NativeSnapshot, type SnapshotRow } from "../shared/native-backup-snapshot";
import { checkNativeOpaqueData } from "../shared/native-backup-opaque-data";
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




describe("native backup opaque data safety", () => {
  it("preserves accepted historical raw JSON without rewriting values", () => {
    const s=fixture();
    s.tables.legacy_blobs.push(row("legacy_blobs",{key:"legacy",value:'{ "settings": {"coachKcal50": 2500}, "note": "entrenamiento" }'}));
    const before=JSON.stringify(s);
    expect(()=>checkNativeOpaqueData(s)).not.toThrow();
    expect(JSON.stringify(s)).toBe(before);
  });
  it("rejects credential keys and explicit secret-like values without exposing them", () => {
    for (const value of ['{"settings":{"apiKey":"synthetic-test"}}','{"nested":{"password":"synthetic-test"}}','{"note":"Bearer synthetic-test"}','{"__proto__":{"x":1}}']) {
      const s=fixture();
      s.tables.legacy_blobs.push(row("legacy_blobs",{key:"legacy",value}));
      expect(()=>checkNativeOpaqueData(s)).toThrow(SnapshotError);
      expect(()=>checkNativeOpaqueData(s)).not.toThrow("synthetic-test");
    }
  });
  it("checks serialized coach history, rejects malformed JSON and bounded nesting", () => {
    const s=fixture();
    s.tables.legacy_blobs.push(row("legacy_blobs",{key:"coach844",value:JSON.stringify({"asia-coach-v50":JSON.stringify({messages:[],accessToken:"synthetic-test"})})}));
    expect(()=>checkNativeOpaqueData(s)).toThrow(SnapshotError);
    s.tables.legacy_blobs[0]!.value="{broken";
    expect(()=>checkNativeOpaqueData(s)).toThrow(SnapshotError);
    s.tables.legacy_blobs[0]!.value="[".repeat(26)+"null"+"]".repeat(26);
    expect(()=>checkNativeOpaqueData(s)).toThrow(SnapshotError);
  });
  it("checks opaque extras and preferences outside the original legacy blob", () => {
    const s=fixture();
    s.tables.workout_sessions[0]!.extra='{"credential":"synthetic-test"}';
    expect(()=>checkNativeOpaqueData(s)).toThrow(SnapshotError);
    s.tables.workout_sessions[0]!.extra='{"duration":0}';
    s.tables.user_settings.push(row("user_settings",{prefs:'{"api_key":"synthetic-test"}'}));
    expect(()=>checkNativeOpaqueData(s)).toThrow(SnapshotError);
  });
});
