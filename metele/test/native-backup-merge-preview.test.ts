import { ROUTINE_ORIGIN_KEY } from "../shared/gym-routine-origin";
import { describe, expect, it } from "vitest";
import { NATIVE_SNAPSHOT_TABLES, NATIVE_SNAPSHOT_VERSION, type NativeSnapshot, type SnapshotRow } from "../shared/native-backup-snapshot";
import { previewNativeMerge } from "../shared/native-backup-merge-preview";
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




const measurement=(id:string,date:string,weight:number)=>row("body_measurements",{id,date,weight,created_at:1796083200123});
describe("native merge preview",()=>{
  it("distinguishes existing, changed and missing natural keys without modifying either snapshot",()=>{
    const a=fixture(), b=fixture();
    a.tables.body_measurements.push(measurement("a","2026-12-01",80),measurement("b","2026-12-02",81),measurement("c","2026-12-03",82));
    b.tables.body_measurements.push(measurement("x","2026-12-01",80),measurement("y","2026-12-02",99));
    const before=JSON.stringify([a,b]);
    expect(previewNativeMerge(a,b).decisions.filter(d=>d.table==="body_measurements").map(d=>d.state)).toEqual(["matched","conflict","new"]);
    expect(JSON.stringify([a,b])).toBe(before);
  });
  it("compares workout child multiplicity and requires review for unkeyed cross-account records",()=>{
    const a=fixture(), b=fixture();
    b.tables.workout_sets[0]!.kg=99;
    expect(previewNativeMerge(a,b).decisions.find(d=>d.table==="workout_sessions")?.state).toBe("conflict");
    b.tables.workout_sessions[0]!.id="different";
    b.tables.workout_sets[0]!.session_id="different";
    expect(previewNativeMerge(a,b).decisions.find(d=>d.table==="workout_sessions")?.state).toBe("review");
    b.tables.workout_sessions[0]!.legacy_key="shared";
    a.tables.workout_sessions[0]!.legacy_key="shared";
    b.tables.workout_sets[0]!.kg=12.75;
    expect(previewNativeMerge(a,b).decisions.find(d=>d.table==="workout_sessions")?.state).toBe("matched");
    b.tables.workout_sets.push({...b.tables.workout_sets[0]!,id:"second"});
    expect(previewNativeMerge(a,b).decisions.find(d=>d.table==="workout_sessions")?.state).toBe("conflict");
  });
  it("does not treat an identity collision as a match",()=>{
    const a=fixture(),b=fixture();
    a.tables.body_measurements.push(measurement("same","2026-12-01",80));
    b.tables.body_measurements.push(measurement("same","2026-12-02",80),measurement("other","2026-12-01",80));
    expect(previewNativeMerge(a,b).decisions.find(d=>d.table==="body_measurements")?.state).toBe("conflict");
  });
  it("compares food groups without losing multiplicity and detects existing profile differences",()=>{
    const a=fixture(),b=fixture();
    const food=row("food_entries",{id:"f1",date:"2026-12-01",position:0,name:"Arroz",kcal:100});
    a.tables.food_entries.push(food); b.tables.food_entries.push({...food,id:"f2"});
    b.tables.users[0]!.preferred_name="Otro";
    expect(previewNativeMerge(a,b).decisions.find(d=>d.table==="food_entries")?.state).toBe("matched");
    expect(previewNativeMerge(a,b).decisions.find(d=>d.table==="users")?.state).toBe("conflict");
    b.tables.food_entries.push({...food,id:"f3"});
    expect(previewNativeMerge(a,b).decisions.find(d=>d.table==="food_entries")?.state).toBe("conflict");
  });
});

it("compares linked workout children only after the exact catalog entry is verified",()=>{
  const a=fixture(),b=fixture();
  a.tables.exercises.push(row("exercises",{id:"source-id",legacy_ref:"same-legacy",name:"Remo",technique:"Polea"}));
  b.tables.exercises.push(row("exercises",{id:"destination-id",legacy_ref:"same-legacy",name:"Remo",technique:"Polea"}));
  a.tables.workout_sets[0]!.exercise_id="source-id";a.tables.workout_sets[0]!.exercise_name="Remo";
  b.tables.workout_sets[0]!.exercise_id="destination-id";b.tables.workout_sets[0]!.exercise_name="Remo";
  expect(previewNativeMerge(a,b).decisions.find(d=>d.table==="workout_sessions")?.state).toBe("matched");
  b.tables.exercises[0]!.technique="Mancuerna";
  expect(previewNativeMerge(a,b).decisions.find(d=>d.table==="workout_sessions")?.state).toBe("conflict");
});


it("compares linked sessions only with the verified remapped routine origin", () => {
  const a = fixture(), b = fixture();
  const linked = row("routines", { id: "source-routine", legacy_ref: "stable-key", name: "Rutina", source: "app", archived: 0, position: 4 });
  a.tables.routines.push(linked);
  b.tables.routines.push({ ...linked, id: "dest-routine" });
  a.tables.workout_sessions[0]!.extra = JSON.stringify({ test: 1, [ROUTINE_ORIGIN_KEY]: "source-routine" });
  b.tables.workout_sessions[0]!.extra = JSON.stringify({ test: 1, [ROUTINE_ORIGIN_KEY]: "dest-routine" });
  expect(previewNativeMerge(a, b).decisions.find(d => d.table === "workout_sessions")?.state).toBe("matched");
  b.tables.routines[0]!.name = "Otra rutina";
  expect(previewNativeMerge(a, b).decisions.find(d => d.table === "workout_sessions")?.state).toBe("conflict");
});
