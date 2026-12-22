import { remapSnapshotRoutineOrigin, snapshotRoutineOrigin } from "./gym-routine-origin";
import { validateNativeRestoreValues } from "./native-backup-restore-values";
import { NATIVE_SNAPSHOT_TABLES, type NativeSnapshot, type SnapshotRow } from "./native-backup-snapshot";

// Read-only comparison. No writes or permission to merge. Identity is based on
// exact source IDs and actual unique database keys, never a fuzzy name/date match.
const KEYED = {
  body_measurements:["date"], daily_logs:["date"], exercises:["legacy_ref"],
  goals:["legacy_ref"], health_daily:["date","metric"], journal_entries:["date"],
  nutrition_plans:["legacy_ref"], routines:["legacy_ref"], saved_foods:["legacy_ref"],
  workout_sessions:["legacy_key"], photos:["kind","date","view","exercise_name","sha256"],
} as const;
type Table = keyof typeof KEYED;
type State = "new" | "matched" | "conflict" | "review";
type Decision = {table: Table | "users" | "user_settings" | "food_entries"; sourceId: string; destinationId?:string; state:State};
const uniqueKey = (table:Table,row:SnapshotRow) => {
  if (table==="photos") return [row.kind,row.date??"",row.view??"",row.exercise_name??"",row.sha256].join("|");
  const parts=KEYED[table].map(key=>row[key]);
  return parts.some(value=>value===null) ? null : JSON.stringify(parts);
};
function signature(table:keyof NativeSnapshot["tables"],row:SnapshotRow,omit:readonly string[]) {
  const spec=NATIVE_SNAPSHOT_TABLES.find(item=>item.table===table)!;
  return JSON.stringify(spec.columns.filter(key=>!omit.includes(key)).map(key=>row[key]));
}
function childIndex(rows:SnapshotRow[],key:string) {
  const grouped=new Map<string,SnapshotRow[]>();
  for(const row of rows) {
    const id=String(row[key]);
    const group=grouped.get(id)??[];
    group.push(row); grouped.set(id,group);
  }
  return grouped;
}
function childrenEqual(table:"workout_sets"|"routine_items"|"food_entries",a:SnapshotRow[],b:SnapshotRow[],parent:string,catalogMatches?:ReadonlyMap<string,string>) {
  // A linked child only matches after the catalog entry itself is verified.
  if(catalogMatches){
    if(a.some(row=>row.exercise_id!==null&&!catalogMatches.has(String(row.exercise_id))))return false;
    a=a.map(row=>row.exercise_id===null?row:{...row,exercise_id:catalogMatches.get(String(row.exercise_id))!});
  }
  const values=(rows:SnapshotRow[])=>rows.map(row=>signature(table,row,["id",parent])).sort();
  return JSON.stringify(values(a))===JSON.stringify(values(b));
}

export function previewNativeMerge(input:unknown,current:unknown) {
  const source=validateNativeRestoreValues(input), destination=validateNativeRestoreValues(current);
  const decisions:Decision[]=[];
  const sourceSets=childIndex(source.tables.workout_sets,"session_id"), destSets=childIndex(destination.tables.workout_sets,"session_id");
  const sourceItems=childIndex(source.tables.routine_items,"routine_id"), destItems=childIndex(destination.tables.routine_items,"routine_id");
  const sourceFoods=childIndex(source.tables.food_entries,"date"), destFoods=childIndex(destination.tables.food_entries,"date");
  const sourceDays=new Set(source.tables.daily_logs.map(row=>String(row.date)));
  const destDays=new Set(destination.tables.daily_logs.map(row=>String(row.date)));
  const catalogMatches=new Map<string,string>();
  const routineMatches = new Map<string, string>();
  for(const table of Object.keys(KEYED) as Table[]) {
    const dest=destination.tables[table];
    const ids=new Map(dest.map(row=>[String(row.id),row]));
    const keys=new Map(dest.flatMap(row=>{const k=uniqueKey(table,row);return k===null?[]:[[k,row] as const]}));
    // Do not claim a natural-key match if the source ID points at a different row.
    for(const row of source.tables[table]) {
      const sourceId=String(row.id), key=uniqueKey(table,row);
      const byId=ids.get(sourceId), byKey=key===null?undefined:keys.get(key);
      let state:State, matched=byId??byKey;
      if(byId&&byKey&&byId.id!==byKey.id) {state="conflict";matched=undefined;}
      else if(!matched) {
        // No stable key: a different ID may be an earlier restoration of the
        // same logical record. In a populated table require explicit review.
        state=key===null&&dest.length>0?"review":"new";
        if(table==="daily_logs"&&destFoods.has(String(row.date))) state="review";
      } else {
        const targetId=String(matched.id);
        // Compare stored values, including raw JSON and timestamps. Different
        // import provenance is not proof of unequal user content.
        let comparable = row;
        let validOrigin = true;
        if (table === "workout_sessions") {
          const origin = snapshotRoutineOrigin(row);
          if (typeof origin === "string") {
            const verified = routineMatches.get(origin);
            validOrigin = verified !== undefined && snapshotRoutineOrigin(matched) === verified;
            if (verified !== undefined && validOrigin && verified !== origin) comparable = { ...row, extra: remapSnapshotRoutineOrigin(row, verified) };
          }
        }
        let equal=validOrigin&&signature(table,comparable,["id","import_id"])===signature(table,matched,["id","import_id"]);
        if(table==="workout_sessions") equal=equal&&childrenEqual("workout_sets",sourceSets.get(sourceId)??[],destSets.get(targetId)??[],"session_id",catalogMatches);
        if(table==="routines") equal=equal&&childrenEqual("routine_items",sourceItems.get(sourceId)??[],destItems.get(targetId)??[],"routine_id",catalogMatches);
        if(table==="daily_logs") equal=equal&&childrenEqual("food_entries",sourceFoods.get(String(row.date))??[],destFoods.get(String(matched.date))??[],"date");
        state=equal?"matched":"conflict";
        // Photo metadata equality is not proof that the destination image exists.
        if(table==="photos"&&state==="matched") state="review";
      }
      decisions.push({table,sourceId,state,...(matched?{destinationId:String(matched.id)}:{})});
    }
    // exercises precedes routines and workout_sessions in KEYED. Reuse only
    // unique, exact catalog matches (same ID or legacy unique key + same fields).
    if (table === "exercises" || table === "routines") {
      const exactMatches = table === "exercises" ? catalogMatches : routineMatches;
      const groups = Map.groupBy(decisions.filter(d => d.table === table && d.destinationId !== undefined), d => d.destinationId!);
      for (const [destinationId, group] of groups) if (group.length === 1 && group[0]!.state === "matched") exactMatches.set(group[0]!.sourceId, destinationId);
    }
  }
  // Food records without a day parent still need separate group-level review.
  for(const [date,rows] of sourceFoods) if(!sourceDays.has(date)) {
    const existing=destFoods.get(date)??[];
    const state:State=destDays.has(date)?"review":!existing.length?"new":childrenEqual("food_entries",rows,existing,"date")?"matched":"conflict";
    decisions.push({table:"food_entries",sourceId:date,state});
  }
  const a=source.tables.users[0]!,b=destination.tables.users[0]!;
  if(Object.values(a).some(value=>value!==null)) decisions.push({table:"users",sourceId:"profile",state:signature("users",a,[])===signature("users",b,[])?"matched":Object.values(b).every(value=>value===null)?"new":"conflict"});
  const incoming=source.tables.user_settings[0],existing=destination.tables.user_settings[0];
  if(incoming) decisions.push({table:"user_settings",sourceId:"settings",state:!existing?"new":signature("user_settings",incoming,[])===signature("user_settings",existing,[])?"matched":"conflict"});
  // A pair of incoming records must never be mapped to one destination record.
  const targets=Map.groupBy(decisions.filter(d=>d.destinationId!==undefined),d=>JSON.stringify([d.table,d.destinationId]));
  for(const group of targets.values()) if(group.length>1) for(const d of group) d.state="conflict";
  const counts={new:0,matched:0,conflict:0,review:0};
  for(const d of decisions) counts[d.state]++;
  return {decisions,counts};
}
