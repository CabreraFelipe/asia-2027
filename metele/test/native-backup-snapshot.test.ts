import { describe, expect, it } from "vitest";
import { NATIVE_SNAPSHOT_TABLES, NATIVE_SNAPSHOT_VERSION, SnapshotError, validateNativeSnapshot, type NativeSnapshot, type SnapshotRow } from "../shared/native-backup-snapshot";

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

describe("native snapshot structure", () => {
  it("preserves exact values, text, null and zero without normalization", () => {
    const input = fixture();
    expect(validateNativeSnapshot(JSON.parse(JSON.stringify(input)))).toEqual(input);
  });
  it("rejects unknown version, tables and fields rather than silently stripping them", () => {
    const input = fixture();
    expect(() => validateNativeSnapshot({ ...input, version: "other" })).toThrow(SnapshotError);
    expect(() => validateNativeSnapshot({ ...input, tables: { ...input.tables, sessions: [] } })).toThrow(SnapshotError);
    input.tables.users[0]!.email = "fake@example.invalid";
    expect(() => validateNativeSnapshot(input)).toThrow(SnapshotError);
  });
  it("rejects missing fields, non-scalar values and excessive rows", () => {
    const input = fixture();
    delete input.tables.workout_sets[0]!.rir;
    expect(() => validateNativeSnapshot(input)).toThrow(SnapshotError);
    const other = fixture();
    expect(() => validateNativeSnapshot({ ...other, tables: { ...other.tables, workout_sets: [{ ...other.tables.workout_sets[0], kg: [] }] } })).toThrow(SnapshotError);
    other.tables.audit_log = Array.from({ length: 20001 }, () => row("audit_log"));
    expect(() => validateNativeSnapshot(other)).toThrow(SnapshotError);
  });
  it("rejects duplicate identities, dangling links and multiple profiles", () => {
    const input = fixture();
    input.tables.workout_sets.push({ ...input.tables.workout_sets[0]! });
    expect(() => validateNativeSnapshot(input)).toThrow(SnapshotError);
    const orphan = fixture();
    orphan.tables.workout_sets[0]!.session_id = "missing";
    expect(() => validateNativeSnapshot(orphan)).toThrow(SnapshotError);
    const other = fixture();
    other.tables.users.push(row("users"));
    expect(() => validateNativeSnapshot(other)).toThrow(SnapshotError);
  });
});

it("accepts only the exact old goal schema, not missing current columns or extra v1 fields",()=>{
  const s=fixture();
  s.tables.goals.push(row("goals",{id:"g",title:"Prueba",target:"74 kg",kind:"Peso corporal"}));
  const before=JSON.stringify(s);
  expect(()=>validateNativeSnapshot({...s,version:"metele-native-snapshot-v1"})).toThrow(SnapshotError);
  const old={version:"metele-native-snapshot-v1",tables:{...s.tables,goals:s.tables.goals.map(g=>Object.fromEntries(Object.entries(g).filter(([k])=>k!=="target_weight_kg"))),workout_sets:s.tables.workout_sets.map(({exercise_id,measurement,...r})=>r),routine_items:s.tables.routine_items.map(({exercise_id,tracking,...r})=>r)}};
  expect(validateNativeSnapshot(old)).toEqual(s);
  expect(JSON.stringify(s)).toBe(before);
  expect(()=>validateNativeSnapshot({...old,version:NATIVE_SNAPSHOT_VERSION})).toThrow(SnapshotError);
  delete old.tables.goals[0]!.title;
  expect(()=>validateNativeSnapshot(old)).toThrow(SnapshotError);
});

it("normalizes exact v2 snapshots without associating legacy names and rejects forged v3 links",()=>{
  const s=fixture();
  s.tables.exercises.push(row("exercises",{id:"e1",name:"Sentadilla"}),row("exercises",{id:"e2",name:"Sentadilla"}));
  s.tables.workout_sets[0]!.exercise_name="Sentadilla";
  s.tables.routines.push(row("routines",{id:"r1"}));
  s.tables.routine_items.push(row("routine_items",{id:"i1",routine_id:"r1",exercise_name:"Sentadilla"}));
  const old={version:"metele-native-snapshot-v2",tables:{...s.tables,workout_sets:s.tables.workout_sets.map(({exercise_id,measurement,...r})=>r),routine_items:s.tables.routine_items.map(({exercise_id,tracking,...r})=>r)}};
  expect(validateNativeSnapshot(old)).toEqual(s);
  expect(()=>validateNativeSnapshot({...s,version:"metele-native-snapshot-v2"})).toThrow(SnapshotError);
  expect(()=>validateNativeSnapshot({...old,version:NATIVE_SNAPSHOT_VERSION})).toThrow(SnapshotError);
  s.tables.workout_sets[0]!.exercise_id="e1";s.tables.routine_items[0]!.exercise_id="e2";
  expect(validateNativeSnapshot(s)).toEqual(s);
  const bad=structuredClone(s);bad.tables.workout_sets[0]!.exercise_id="not-in-archive";
  expect(()=>validateNativeSnapshot(bad)).toThrow("Ejercicio vinculado");
  const wrong=structuredClone(s);wrong.tables.routine_items[0]!.exercise_id=42;
  expect(()=>validateNativeSnapshot(wrong)).toThrow("Ejercicio vinculado");
});

it("rejects mixed linked exercise groups before restore",()=>{
  const s=fixture();
  s.tables.exercises.push(row("exercises",{id:"e1",name:"Remo"}),row("exercises",{id:"e2",name:"Remo"}));
  s.tables.workout_sets[0]!.exercise_id="e1";s.tables.workout_sets[0]!.exercise_name="Remo";
  s.tables.workout_sets.push({...s.tables.workout_sets[0]!,id:"set2",exercise_id:"e2"});
  expect(()=>validateNativeSnapshot(s)).toThrow("ejercicio vinculado distinto");
  s.tables.workout_sets[1]!.exercise_id=null;
  expect(()=>validateNativeSnapshot(s)).toThrow("ejercicio vinculado distinto");
});

it("upgrades v3 without losing links and validates v4 measurements", () => {
  const s = fixture();
  s.tables.exercises.push(row("exercises", { id: "e1", name: "Sprint" }));
  const set = s.tables.workout_sets[0]!;
  set.exercise_id = "e1";
  const v3 = { version: "metele-native-snapshot-v3", tables: { ...s.tables, workout_sets: s.tables.workout_sets.map(({ measurement, ...r }) => r), routine_items: s.tables.routine_items.map(({ tracking, ...r }) => r) } };
  expect(validateNativeSnapshot(v3)).toEqual(s);
  set.kg = null;
  set.done = 1;
  set.measurement = JSON.stringify({ mode: "time-distance", seconds: 3.2, meters: 20 });
  expect(validateNativeSnapshot(s)).toEqual(s);
  set.measurement = JSON.stringify({ mode: "time-distance", seconds: null, meters: 20 });
  expect(() => validateNativeSnapshot(s)).toThrow(SnapshotError);
  set.measurement = JSON.stringify({ mode: "time-distance", seconds: 3.2, meters: 20, arbitrary: "x" });
  expect(() => validateNativeSnapshot(s)).toThrow(SnapshotError);
});
