import { planRoutineIds, snapshotGymPlan } from "./gym-plan";
import { snapshotRoutineOrigin } from "./gym-routine-origin";
import { previewNativeMerge } from "./native-backup-merge-preview";
import { checkNativeOpaqueData } from "./native-backup-opaque-data";
import { validateNativeRestoreValues } from "./native-backup-restore-values";
import { NATIVE_SNAPSHOT_TABLES, SnapshotError, type NativeSnapshot, type SnapshotRow } from "./native-backup-snapshot";

type Decision = ReturnType<typeof previewNativeMerge>["decisions"][number];
type Selection = Pick<Decision,"table"|"sourceId">;
const selectionKey=(table:string,id:string)=>JSON.stringify([table,id]);
const invalid=()=>new SnapshotError("La selección cambió o incluye registros que requieren revisión.");
const ARCHIVED=["imports","legacy_blobs","audit_log","coach_proposals","workout_receipts","import_photo_attempts","import_photo_progress","import_manifests"] as const;

// Internal plan only. A subsequent writer must persist the selected rows and
// separately account for the historical evidence, with explicit confirmation.
// No conflict, match or review item is eligible for insertion in this plan.
export function selectNativeMerge(input:unknown,current:unknown,selection:readonly Selection[],includeHistory=false) {
  const source=validateNativeRestoreValues(JSON.parse(JSON.stringify(validateNativeRestoreValues(input))));
  const destination=validateNativeRestoreValues(current);
  checkNativeOpaqueData(source);
  const preview=previewNativeMerge(source,destination);
  const available=new Map(preview.decisions.map(d=>[selectionKey(d.table,d.sourceId),d]));
  if(typeof includeHistory!=="boolean"||!Array.isArray(selection)||(!selection.length&&(!includeHistory||!ARCHIVED.some(table=>source.tables[table].length)))||selection.length>preview.decisions.length) throw invalid();
  const chosen=new Set<string>();
  for(const item of selection) {
    if(!item||typeof item.table!=="string"||typeof item.sourceId!=="string") throw invalid();
    const key=selectionKey(item.table,item.sourceId);
    if(chosen.has(key)||available.get(key)?.state!=="new") throw invalid();
    chosen.add(key);
  }
  const has=(table:string,id:unknown)=>chosen.has(selectionKey(table,String(id)));
  // Do not introduce a second primary goal by silently changing the account's
  // priorities. Multiple primary goals in the incoming selection also block.
  const primary=source.tables.goals.filter(row=>has("goals",row.id)&&row.is_primary===1);
  if(primary.length>1||(primary.length&&destination.tables.goals.some(row=>row.is_primary===1))) throw invalid();
  const tables=Object.fromEntries(NATIVE_SNAPSHOT_TABLES.map(s=>[s.table,[] as SnapshotRow[]])) as NativeSnapshot["tables"];
  for(const decision of preview.decisions) {
    if(!has(decision.table,decision.sourceId)) continue;
    if(decision.table==="users"||decision.table==="user_settings") {
      tables[decision.table]=source.tables[decision.table].map(row=>({...row}));
    } else if(decision.table==="food_entries") {
      tables.food_entries.push(...source.tables.food_entries.filter(row=>row.date===decision.sourceId).map(row=>({...row})));
    } else {
      const row=source.tables[decision.table].find(row=>row.id===decision.sourceId);
      if(!row) throw invalid();
      tables[decision.table].push({...row});
    }
  }
  // If settings refer to a specific plan, restore that exact plan or use
  // its verified match. Never silently substitute a different active plan.
  for(const settings of tables.user_settings) {
    if(typeof settings.prefs!=="string") continue;
    const prefs:unknown=JSON.parse(settings.prefs);
    if(!prefs||typeof prefs!=="object"||Array.isArray(prefs)||!("dietaPlanId" in prefs)||typeof prefs.dietaPlanId!=="string") continue;
    const planId=prefs.dietaPlanId;
    if(!source.tables.nutrition_plans.some(row=>row.id===planId)||has("nutrition_plans",planId)) continue;
    const match=available.get(selectionKey("nutrition_plans",planId));
    if(match?.state==="matched"&&match.destinationId) {
      settings.prefs=JSON.stringify({...prefs,dietaPlanId:match.destinationId});
      continue;
    }
    const choice="targetSource" in prefs?prefs.targetSource:null;
    if(choice!=="calculated"&&choice!=="manual"&&!(choice==="coach"&&settings.kcal_target!==null&&settings.protein_target!==null)) {
      throw new SnapshotError("Para recuperar la meta de este plan, incluí también el plan de nutrición elegido.");
    }
  }
  const sessionIds=new Set(tables.workout_sessions.map(row=>row.id)),routineIds=new Set(tables.routines.map(row=>row.id)),dates=new Set(tables.daily_logs.map(row=>row.date));
  tables.workout_sets=source.tables.workout_sets.filter(row=>sessionIds.has(row.session_id)).map(row=>({...row}));
  tables.routine_items=source.tables.routine_items.filter(row=>routineIds.has(row.routine_id)).map(row=>({...row}));
  // A session's origin must be newly selected or an exact verified match.
  // A matched routine is a placeholder only; never copy its items or modify it.
  const routineMatches = new Map<string, string>();
  const includeRoutine = (origin: string, message: string) => {
    if (routineIds.has(origin)) return;
    const match = available.get(selectionKey("routines", origin));
    const original = source.tables.routines.find(row => row.id === origin);
    if (!original || match?.state !== "matched" || !match.destinationId) throw new SnapshotError(message);
    routineMatches.set(origin, match.destinationId);
    routineIds.add(origin);
    tables.routines.push({ ...original, import_id: null });
  };
  for (const session of tables.workout_sessions) {
    const origin = snapshotRoutineOrigin(session);
    if (typeof origin === "string") includeRoutine(origin, "Para recuperar ese entrenamiento, incluí también la rutina que usaste.");
  }
  for (const settings of tables.user_settings) {
    const plan = snapshotGymPlan(settings.prefs);
    if (plan) for (const origin of planRoutineIds(plan)) includeRoutine(origin, "Para recuperar tu planificación de gym, incluí también las rutinas que elegiste.");
  }
  tables.food_entries.push(...source.tables.food_entries.filter(row=>dates.has(row.date)).map(row=>({...row})));
  // A required exercise must be newly selected or an exact verified existing
  // match. A logical placeholder lets the selected snapshot validate without
  // creating a new record; the writer remaps to the guarded destination ID.
  const exerciseIds=new Set(tables.exercises.map(row=>row.id));
  const exerciseMatches=new Map<string,string>();
  const linkedIds=new Set([...tables.workout_sets,...tables.routine_items].flatMap(row=>row.exercise_id===null?[]:[String(row.exercise_id)]));
  for(const sourceId of linkedIds){
    if(exerciseIds.has(sourceId))continue;
    const match=available.get(selectionKey("exercises",sourceId));
    const original=source.tables.exercises.find(row=>row.id===sourceId);
    if(match?.state!=="matched"||!match.destinationId||!original)throw new SnapshotError("Para recuperar esos entrenamientos o rutinas, incluí también sus ejercicios vinculados.");
    exerciseMatches.set(sourceId,match.destinationId);
    tables.exercises.push({...original,import_id:null});
  }
  const importIds=new Set(Object.values(tables).flatMap(rows=>rows.map(row=>row.import_id)).filter(id=>typeof id==="string"));
  tables.imports=source.tables.imports.filter(row=>includeHistory||importIds.has(String(row.id))).map(row=>({...row}));
  if(includeHistory) tables.legacy_blobs=source.tables.legacy_blobs.map(row=>({...row}));
  // Historical operations are kept outside the selected active snapshot.
  // Their original references may point to unselected photos or workouts.
  // Do not rewrite them into live records or strip those references.
  const historicalEvidence=includeHistory?ARCHIVED.filter(table=>table!=="imports"&&table!=="legacy_blobs").flatMap(table=>source.tables[table].map((original,position)=>({table,position,original:{...original}}))):[];
  const profileSelected=has("users","profile");
  if(!profileSelected) tables.users=[Object.fromEntries(Object.keys(source.tables.users[0]!).map(key=>[key,null]))];
  const selectedSnapshot=validateNativeRestoreValues({version:source.version,tables});
  const retained=preview.decisions.filter(d=>!has(d.table,d.sourceId));
  // Original evidence is not lost or represented as successfully recovered.
  // It must be handled separately from the selected active rows before apply.
  const historyCounts=Object.fromEntries(ARCHIVED.map(table=>[table,source.tables[table].length]));
  return {selectedSnapshot,profileSelected,retained,historyCounts,historicalEvidence,exerciseMatches,routineMatches,selectedGroups:chosen.size};
}
