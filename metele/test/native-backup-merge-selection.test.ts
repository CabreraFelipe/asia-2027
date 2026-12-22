import { ROUTINE_ORIGIN_KEY } from "../shared/gym-routine-origin";
import { describe, expect, it } from "vitest";
import { NATIVE_SNAPSHOT_TABLES, NATIVE_SNAPSHOT_VERSION, type NativeSnapshot, type SnapshotRow } from "../shared/native-backup-snapshot";
import { selectNativeMerge } from "../shared/native-backup-merge-selection";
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

describe("native merge selection",()=>{
  it("selects only new rows and keeps a conflicting measurement and profile out of the write plan",()=>{
    const a=fixture(),b=fixture();
    a.tables.body_measurements.push(measurement("a","2026-12-01",80),measurement("b","2026-12-02",81));
    b.tables.body_measurements.push(measurement("x","2026-12-01",99));
    b.tables.users[0]!.preferred_name="Otro";
    const before=JSON.stringify([a,b]);
    const result=selectNativeMerge(a,b,[{table:"body_measurements",sourceId:"b"}]);
    expect(result.selectedSnapshot.tables.body_measurements).toEqual([a.tables.body_measurements[1]]);
    expect(result.profileSelected).toBe(false);
    expect(result.retained).toContainEqual(expect.objectContaining({table:"body_measurements",sourceId:"a",state:"conflict"}));
    expect(result.retained).toContainEqual(expect.objectContaining({table:"users",state:"conflict"}));
    expect(JSON.stringify([a,b])).toBe(before);
  });
  it("includes all workout children and referenced import provenance, but reports historical rows separately",()=>{
    const a=fixture(),b=fixture();
    b.tables.workout_sessions=[];b.tables.workout_sets=[];
    a.tables.imports.push(row("imports",{id:"imp",format:"asia84-portable-v1",file_sha256:"a".repeat(64),counts:"{}",created_at:1796083200123}));
    a.tables.workout_sessions[0]!.import_id="imp";
    a.tables.workout_sets.push({...a.tables.workout_sets[0]!,id:"set2",set_order:1});
    a.tables.audit_log.push(row("audit_log",{action:"history",created_at:1796083200123}));
    const result=selectNativeMerge(a,b,[{table:"workout_sessions",sourceId:"s1"}]);
    expect(result.selectedSnapshot.tables.workout_sets).toEqual(a.tables.workout_sets);
    expect(result.selectedSnapshot.tables.imports).toEqual(a.tables.imports);
    expect(result.historyCounts.audit_log).toBe(1);
    expect(result.selectedSnapshot.tables.audit_log).toEqual([]);
  });
  it("rejects matching, duplicate, missing and conflicting selections",()=>{
    const a=fixture(),b=fixture();
    a.tables.body_measurements.push(measurement("new","2026-12-02",81),measurement("conflict","2026-12-01",80));
    b.tables.body_measurements.push(measurement("other","2026-12-01",99));
    for(const selection of [
      [{table:"workout_sessions",sourceId:"s1"}] as const,
      [{table:"body_measurements",sourceId:"conflict"}] as const,
      [{table:"body_measurements",sourceId:"missing"}] as const,
      [{table:"body_measurements",sourceId:"new"},{table:"body_measurements",sourceId:"new"}] as const,
    ]) expect(()=>selectNativeMerge(a,b,selection)).toThrow("selección");
  });
  it("prevents a new primary goal from displacing the current primary goal",()=>{
    const a=fixture(),b=fixture();
    const goal=row("goals",{id:"new",legacy_ref:"new-goal",title:"Nueva",status:"active",is_primary:1,created_at:1796083200123});
    a.tables.goals.push(goal);
    b.tables.goals.push({...goal,id:"old",legacy_ref:"old-goal"});
    expect(()=>selectNativeMerge(a,b,[{table:"goals",sourceId:"new"}])).toThrow("selección");
  });
});

it("does not substitute an unselected active nutrition plan and reuses only an exact matched plan",()=>{
  const a=fixture(),b=fixture();
  const plan=row("nutrition_plans",{id:"chosen",legacy_ref:"chosen-key",name:"Plan elegido",calories:2400,protein:150,fat:60});
  a.tables.nutrition_plans.push(plan);
  a.tables.user_settings.push(row("user_settings",{prefs:'{"targetSource":"plan","dietaPlanId":"chosen","other":7}'}));
  const settings=[{table:"user_settings",sourceId:"settings"}] as const;
  expect(()=>selectNativeMerge(a,b,settings)).toThrow("incluí también el plan");
  const selected=selectNativeMerge(a,b,[...settings,{table:"nutrition_plans",sourceId:"chosen"}]);
  expect(selected.selectedSnapshot.tables.nutrition_plans[0]?.id).toBe("chosen");
  b.tables.nutrition_plans.push({...plan,id:"existing"});
  const matched=selectNativeMerge(a,b,settings);
  expect(JSON.parse(String(matched.selectedSnapshot.tables.user_settings[0]?.prefs))).toEqual({targetSource:"plan",dietaPlanId:"existing",other:7});
  expect(matched.selectedSnapshot.tables.nutrition_plans).toHaveLength(0);
  expect(JSON.parse(String(a.tables.user_settings[0]?.prefs)).dietaPlanId).toBe("chosen");
});

it("requires the exact selected catalog dependency and never silently unlinks a workout",()=>{
  const a=fixture(), b=fixture();
  b.tables.workout_sessions=[];b.tables.workout_sets=[];
  a.tables.exercises.push(row("exercises",{id:"e1",name:"Sentadilla"}));
  a.tables.workout_sets[0]!.exercise_id="e1";
  const workout={table:"workout_sessions",sourceId:"s1"} as const;
  expect(()=>selectNativeMerge(a,b,[workout])).toThrow("incluí también sus ejercicios");
  const result=selectNativeMerge(a,b,[workout,{table:"exercises",sourceId:"e1"}]);
  expect(result.selectedSnapshot.tables.workout_sets[0]!.exercise_id).toBe("e1");
  expect(result.selectedSnapshot.tables.exercises).toEqual(a.tables.exercises);
});

it("does not join two exercises only because they share a name",()=>{
  const a=fixture(),b=fixture();
  b.tables.workout_sessions=[];b.tables.workout_sets=[];
  a.tables.exercises.push(row("exercises",{id:"source",name:"Remo"}));
  b.tables.exercises.push(row("exercises",{id:"dest",name:"Remo"}));
  a.tables.workout_sets[0]!.exercise_id="source";
  expect(()=>selectNativeMerge(a,b,[{table:"workout_sessions",sourceId:"s1"}])).toThrow("incluí también sus ejercicios");
});


it("requires the exact workout origin and does not substitute a routine with the same name", () => {
  const a = fixture(), b = fixture();
  b.tables.workout_sessions = []; b.tables.workout_sets = [];
  const linked = row("routines", { id: "origin", name: "Mismo nombre", source: "app", archived: 0, position: 4 });
  a.tables.routines.push(linked);
  a.tables.workout_sessions[0]!.extra = JSON.stringify({ [ROUTINE_ORIGIN_KEY]: "origin", test: 1 });
  const session = { table: "workout_sessions", sourceId: "s1" } as const;
  expect(() => selectNativeMerge(a, b, [session])).toThrow("incluí también la rutina");
  const all = selectNativeMerge(a, b, [session, { table: "routines", sourceId: "origin" }]);
  expect(all.selectedSnapshot.tables.routines).toEqual([linked]);
  b.tables.routines.push({ ...linked, id: "other" });
  expect(() => selectNativeMerge(a, b, [session])).toThrow("incluí también la rutina");
});

it("refuses a corrupt or dangling app origin without changing legacy opaque extras", () => {
  const a = fixture(), b = fixture();
  b.tables.workout_sessions = []; b.tables.workout_sets = [];
  a.tables.workout_sessions[0]!.extra = JSON.stringify({ [ROUTINE_ORIGIN_KEY]: "unknown", untouched: 9 });
  expect(() => selectNativeMerge(a, b, [{ table: "workout_sessions", sourceId: "s1" }])).toThrow("rutina válida");
  a.tables.workout_sessions[0]!.source = "classic";
  const selected = selectNativeMerge(a, b, [{ table: "workout_sessions", sourceId: "s1" }]);
  expect(selected.selectedSnapshot.tables.workout_sessions[0]?.extra).toBe(a.tables.workout_sessions[0]?.extra);
});
