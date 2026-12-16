import { describe, expect, it } from "vitest";
import { NATIVE_SNAPSHOT_TABLES, NATIVE_SNAPSHOT_VERSION, SnapshotError, type NativeSnapshot, type SnapshotRow } from "../shared/native-backup-snapshot";
import { planNativeRestore } from "../shared/native-backup-restore-plan";
import { prepareNativeProvenance, NATIVE_PROVENANCE_FORMAT } from "../shared/native-backup-provenance";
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




function historical() {
  const s = fixture();
  s.tables.imports.push(row("imports",{id:"import-old",format:"asia84-portable-v1",file_sha256:"a".repeat(64),counts:'{ "bodies": 5 }',manifest_sha256:"b".repeat(64),created_at:1796083200123}));
  s.tables.workout_sessions[0]!.import_id="import-old";
  s.tables.legacy_blobs.push(row("legacy_blobs",{id:"legacy-old",import_id:"import-old",key:"legacy",value:'{ "original": null }'}));
  s.tables.coach_proposals.push(row("coach_proposals",{id:"coach-old",status:"pending"}));
  s.tables.workout_receipts.push(row("workout_receipts",{id:"receipt-old",session_id:"s1",operation_id:"old-operation"}));
  return s;
}
describe("native restore historical provenance",()=>{
  it("creates a new inert anchor without adopting the old receipt or manifest hash",async()=>{
    const s=historical(), p=planNativeRestore(s);
    const result=await prepareNativeProvenance(s,p);
    expect(result.anchors).toHaveLength(1);
    expect(result.anchors[0]).toMatchObject({id:p.provenance.imports[0]!.id,format:NATIVE_PROVENANCE_FORMAT,counts:"{}",manifest_sha256:null});
    expect(result.anchors[0]!.file_sha256).toMatch(/^native:[0-9a-f]{64}$/);
    expect(result.anchors[0]!.file_sha256).not.toBe(s.tables.imports[0]!.file_sha256);
    expect(p.records.workout_sessions[0]!.import_id).toBe(result.anchors[0]!.id);
    expect(p.provenance.legacy_blobs[0]!.import_id).toBe(result.anchors[0]!.id);
    expect(result.evidence.find(x=>x.table==="imports")?.original).toEqual(s.tables.imports[0]);
  });
  it("preserves original historical references and maps source IDs to new records",async()=>{
    const s=historical(), p=planNativeRestore(s);
    const result=await prepareNativeProvenance(s,p);
    expect(result.evidence.find(x=>x.table==="coach_proposals")?.original).toEqual(s.tables.coach_proposals[0]);
    expect(result.evidence.find(x=>x.table==="workout_receipts")?.original).toEqual(s.tables.workout_receipts[0]);
    expect(result.links).toContainEqual({table:"workout_sessions",sourceId:"s1",destinationId:p.records.workout_sessions[0]!.id});
    expect(result.anchors).toHaveLength(1);
  });
  it("rejects modified provenance before preparing anchors",async()=>{
    const s=historical(), p=planNativeRestore(s);
    p.provenance.imports[0]!.counts="{}";
    await expect(prepareNativeProvenance(s,p)).rejects.toThrow(SnapshotError);
  });
});
