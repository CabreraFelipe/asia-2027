import { planNativeRestore } from "../shared/native-backup-restore-plan";
import { validateNativeRestoreValues } from "../shared/native-backup-restore-values";
import { NATIVE_SNAPSHOT_TABLES, SnapshotError, type NativeSnapshot, type SnapshotRow } from "../shared/native-backup-snapshot";
import { isEmptyNativeDestination, nativeRestoreEmptyGuard } from "./native-backup-destination";
import { prepareNativeRestorePhoto, stageNativeRestorePhoto } from "./native-backup-restore-photos";
import { NATIVE_LOCAL_EXPORT_MAX } from "../shared/native-backup-local-export";
import { checkNativeOpaqueData } from "../shared/native-backup-opaque-data";
import { prepareNativeProvenance } from "../shared/native-backup-provenance";
import { packageNativeHistory, nativeHistoryKey } from "../shared/native-backup-history";
import { possibleNativeHistoryOverlap } from "../shared/native-backup-history-overlap";
import { selectNativeMerge } from "../shared/native-backup-merge-selection";
import { nativeRestoreUnchangedGuard } from "./native-backup-merge-guard";
import { NATIVE_RESTORE_ROW_MAX,checkNativeRestoreRows } from "../shared/native-backup-write-budget";
import { captureNativeSnapshot } from "./native-backup-snapshot";
import { nativeRestoreOperation, readNativeRestoreReceipt, nativeRestoreReceiptInsert, type NativeRestoreOperation } from "./native-backup-receipt";

// Internal first-stage writer for records, verified photos and inert history.
const ORDER = ["body_measurements", "daily_logs", "exercises", "food_entries", "goals",
  "health_daily", "journal_entries", "nutrition_plans", "routines", "routine_items",
  "saved_foods", "workout_sessions", "workout_sets"] as const;
// This specific rejection occurs before R2 staging and the data batch.
// Do not classify general SnapshotError or a failed batch as definitive.
export class NativeRestoreStaleReview extends SnapshotError {
  constructor() { super("La cuenta cambió. Volvé a revisar la copia."); }
}
const MAX_INITIAL_STATEMENTS = 600;
const MAX_INITIAL_DATA_BYTES = 8 * 1024 * 1024;
const MAX_INITIAL_PHOTOS = 64;
const quote = (name: string) => `"${name.replaceAll('"', '""')}"`;

function columns(table: keyof NativeSnapshot["tables"]): readonly string[] {
  const spec = NATIVE_SNAPSHOT_TABLES.find(s => s.table === table);
  if (!spec) throw new SnapshotError("Tabla no prevista para recuperación.");
  return spec.columns;
}

// Bound all parameters per SQL statement; preserve parent-before-child order.
type InsertTable = typeof ORDER[number] | "user_settings" | "imports" | "legacy_blobs" | "photos";
function inserts(db: D1Database, table: InsertTable, userId: string, rows: SnapshotRow[]) {
  const keys = table === "photos" ? [...columns(table), "r2_key", "upload_key"] : columns(table);
  const width = keys.length + 1;
  const size = Math.floor(100 / width);
  if (size < 1) throw new SnapshotError("No pudimos preparar los registros.");
  const group = `(${Array.from({length:width},()=>"?").join(",")})`;
  const statements: D1PreparedStatement[] = [];
  for (let i=0; i<rows.length; i+=size) {
    const part=rows.slice(i,i+size);
    statements.push(db.prepare(`INSERT INTO ${quote(table)} ("user_id",${keys.map(quote).join(",")}) VALUES ${part.map(()=>group).join(",")}`)
      .bind(...part.flatMap(row=>[userId,...keys.map(key=>row[key])])));
  }
  return statements;
}

// Not a public endpoint. The caller supplies the already authenticated destination,
// not an ID from the archive. No data may be silently omitted or truncated.
type PhotoInput = { bucket: R2Bucket; bytes: ReadonlyMap<string, Uint8Array<ArrayBuffer>> };

type RestoreMode = { kind: "empty" } | { kind: "selected"; reviewed: NativeSnapshot; profileSelected: boolean; historicalEvidence: ReturnType<typeof selectNativeMerge>["historicalEvidence"]; exerciseMatches:ReadonlyMap<string,string>; routineMatches:ReadonlyMap<string,string>; collectionKey?:string };

export async function restoreInitialNativeRecords(db: D1Database, userId: string, input: unknown, photoInput?: PhotoInput, operationId?:string) {
  const snapshot=validateNativeRestoreValues(JSON.parse(JSON.stringify(validateNativeRestoreValues(input))));
  const operation=operationId===undefined?undefined:await nativeRestoreOperation(operationId,JSON.stringify(["empty",snapshotSignature(snapshot)]));
  return writeWithReceipt(db,userId,snapshot,{kind:"empty"},photoInput,operation);
}

// Only a trusted internal caller may provide the authenticated account and its
// reviewed state. An eventual public endpoint must bind these to confirmation.
// Photos passed here must correspond exactly to the explicitly selected groups.
// Historical rows outside this selection remain pending, never marked restored.
export async function restoreSelectedNativeRecords(db:D1Database,userId:string,input:unknown,reviewed:unknown,selection:Parameters<typeof selectNativeMerge>[2],photoInput?:PhotoInput,operationId?:string,includeHistory=false) {
  if (!userId) throw new SnapshotError("No se pudo verificar la cuenta.");
  const current=validateNativeRestoreValues(JSON.parse(JSON.stringify(validateNativeRestoreValues(reviewed))));
  const source=validateNativeRestoreValues(JSON.parse(JSON.stringify(validateNativeRestoreValues(input))));
  const selected=selectNativeMerge(source,current,selection,includeHistory);
  const selectionSignature=selection.map(row=>JSON.stringify([row.table,row.sourceId])).sort();
  const operation=operationId===undefined?undefined:await nativeRestoreOperation(operationId,JSON.stringify(["selected",snapshotSignature(source),snapshotSignature(current),selectionSignature,...(includeHistory?["archive-history"]:[])]));
  const collectionKey=includeHistory?await nativeHistoryKey(source):undefined;
  const result=await writeWithReceipt(db,userId,selected.selectedSnapshot,{kind:"selected",reviewed:current,profileSelected:selected.profileSelected,historicalEvidence:selected.historicalEvidence,exerciseMatches:selected.exerciseMatches,routineMatches:selected.routineMatches,collectionKey},photoInput,operation);
  return {...result,selectedGroups:selected.selectedGroups,retained:selected.retained,historyPending:includeHistory?Object.fromEntries(Object.keys(selected.historyCounts).map(key=>[key,0])):selected.historyCounts,historyArchived:includeHistory?selected.historyCounts:undefined};
}

function snapshotSignature(snapshot:NativeSnapshot) {
  // Preserve v1/v2 receipt signatures when the new nullable fields have no values.
  const oldCompatible=snapshot.tables.goals.every(row=>row.target_weight_kg===null);
  const oldExercises=[...snapshot.tables.workout_sets,...snapshot.tables.routine_items].every(row=>row.exercise_id===null);
  const oldMeasurements=snapshot.tables.workout_sets.every(row=>row.measurement===null)&&snapshot.tables.routine_items.every(row=>row.tracking===null);
  return JSON.stringify(NATIVE_SNAPSHOT_TABLES.map(spec=>snapshot.tables[spec.table].map(row=>spec.columns.filter(key=>
    !(oldMeasurements&&((spec.table==="workout_sets"&&key==="measurement")||(spec.table==="routine_items"&&key==="tracking"))) &&
    !(oldCompatible&&spec.table==="goals"&&key==="target_weight_kg") &&
    !(oldExercises&&(spec.table==="workout_sets"||spec.table==="routine_items")&&key==="exercise_id")).map(key=>row[key]))));
}

async function writeWithReceipt(db:D1Database,userId:string,input:unknown,mode:RestoreMode,photoInput?:PhotoInput,operation?:NativeRestoreOperation) {
  if(operation) {
    const prior=await readNativeRestoreReceipt(db,userId,operation);
    if(prior) return prior;
  }
  try { return await writeNativeRecords(db,userId,input,mode,photoInput,operation); }
  catch(error) {
    // A failed response or concurrent request may follow a successful commit.
    // Never retry the writes after finding the exact account/request receipt.
    if(operation) {
      const prior=await readNativeRestoreReceipt(db,userId,operation);
      if(prior) return prior;
    }
    throw error;
  }
}

async function writeNativeRecords(db: D1Database, userId: string, input: unknown, mode:RestoreMode, photoInput?: PhotoInput, operation?:NativeRestoreOperation) {
  if (!userId) throw new SnapshotError("No se pudo verificar la cuenta.");
  // Detach from mutable caller data before the first asynchronous operation.
  const snapshot = validateNativeRestoreValues(JSON.parse(JSON.stringify(validateNativeRestoreValues(input))));
  checkNativeOpaqueData(snapshot);
  const plan = planNativeRestore(snapshot, undefined, mode.kind === "selected" ? mode.exerciseMatches : undefined, mode.kind === "selected" ? mode.routineMatches : undefined);
  const rowCount = ORDER.reduce((sum, table) => sum + plan.records[table].length, 0) + snapshot.tables.user_settings.length + plan.records.photos.length;
  checkNativeRestoreRows(rowCount);
  const photoRows = snapshot.tables.photos;
  if (photoRows.length > MAX_INITIAL_PHOTOS) throw new SnapshotError("Las fotos superan el límite de esta etapa.");
  if (photoRows.length !== (photoInput?.bytes.size ?? 0)) throw new SnapshotError("Faltan o sobran archivos de fotos.");
  let photoBytes = 0;
  const staged = [];
  for (const [i, row] of photoRows.entries()) {
    const sourceId = plan.photoLinks[i]!.sourceId;
    const bytes = photoInput?.bytes.get(sourceId);
    if (!bytes || bytes.length !== row.bytes) throw new SnapshotError("Falta un archivo de foto.");
    photoBytes += bytes.length;
    if (photoBytes > NATIVE_LOCAL_EXPORT_MAX) throw new SnapshotError("Las fotos superan el límite de esta etapa.");
    staged.push({ row, bytes: bytes.slice(), target: plan.records.photos[i]! });
  }
  const provenance = await prepareNativeProvenance(snapshot, plan);
  if(mode.kind==="selected") provenance.evidence.push(...mode.historicalEvidence);
  const collectionKey=mode.kind==="empty"?await nativeHistoryKey(snapshot):mode.collectionKey;
  if(collectionKey&&mode.kind==="selected"&&mode.reviewed.tables.imports.some(row=>row.file_sha256===collectionKey)) {
    throw new SnapshotError("Este historial ya está archivado. Podés recuperar los registros nuevos sin volver a archivar el historial.");
  }
  if(collectionKey&&mode.kind==="selected"&&possibleNativeHistoryOverlap(provenance.evidence,snapshot.tables.legacy_blobs,mode.reviewed).length) {
    throw new SnapshotError("Parte del historial coincide con información archivada. Conservá la copia original y recuperá los registros nuevos sin archivar el historial hasta revisarlo.");
  }
  const archive = await packageNativeHistory(snapshot, provenance, collectionKey);
  const anchors = [...provenance.anchors, ...archive.anchors];
  const blobs = [...plan.provenance.legacy_blobs, ...archive.blobs];
  if (rowCount + anchors.length + blobs.length > NATIVE_RESTORE_ROW_MAX) throw new SnapshotError("El historial supera el límite de esta etapa.");
  checkNativeOpaqueData({ ...snapshot, tables: { ...snapshot.tables, legacy_blobs: blobs } });
  const logicalBytes = new TextEncoder().encode(JSON.stringify({profile:plan.profile,settings:plan.settings,records:plan.records,anchors,blobs})).byteLength;
  if (logicalBytes > MAX_INITIAL_DATA_BYTES) throw new SnapshotError("Los registros superan el límite de esta etapa.");
  // Verify every image before staging any object. No partial visible records.
  for (const p of staged) await prepareNativeRestorePhoto(userId, p.row, p.bytes);
  let guard:D1PreparedStatement;
  if(mode.kind==="empty") {
    if (!await isEmptyNativeDestination(db, userId)) throw new SnapshotError("La cuenta ya contiene información.");
    guard=nativeRestoreEmptyGuard(db,userId);
  } else {
    const actual=await captureNativeSnapshot(db,userId);
    if(snapshotSignature(actual)!==snapshotSignature(mode.reviewed)) throw new NativeRestoreStaleReview();
    guard=nativeRestoreUnchangedGuard(db,userId,mode.reviewed);
  }
  const statements: D1PreparedStatement[] = [guard];
  const profileSelected=mode.kind==="empty"||mode.profileSelected;
  if(profileSelected) {
    const profileKeys = columns("users");
    statements.push(db.prepare(`UPDATE users SET ${profileKeys.map(key => `${quote(key)}=?`).join(",")} WHERE id=?`)
      .bind(...profileKeys.map(key => plan.profile[key]), userId));
  }
  statements.push(...inserts(db,"imports",userId,anchors),...inserts(db,"legacy_blobs",userId,blobs),...inserts(db,"user_settings",userId,plan.settings));
  for (const table of ORDER) statements.push(...inserts(db,table,userId,plan.records[table]));
  // Derive all photo row keys and check the statement budget before writing R2.
  const targets: SnapshotRow[] = [];
  for (const p of staged) {
    const expected=await prepareNativeRestorePhoto(userId,p.row,p.bytes);
    targets.push({...p.target,r2_key:expected.key,
      upload_key:[p.target.kind,p.target.date??"",p.target.view??"",p.target.exercise_name??"",p.target.sha256].join("|")});
  }
  statements.push(...inserts(db,"photos",userId,targets));
  if(operation) statements.push(nativeRestoreReceiptInsert(db,userId,operation,{records:rowCount,profile:profileSelected}));
  if (statements.length > MAX_INITIAL_STATEMENTS) throw new SnapshotError("La recuperación supera el límite de operaciones de esta etapa.");
  for (const p of staged) await stageNativeRestorePhoto(photoInput!.bucket,userId,p.row,p.bytes);
  // All statements must run in a single batch; no OR IGNORE, partial success or
  // overwrite. The first statement rejects a destination that changed meanwhile.
  const results = await db.batch(statements);
  if (results.length !== statements.length || results.some(result => !result.success)) {
    throw new SnapshotError("No pudimos confirmar la recuperación.");
  }
  return { records: rowCount, profile: profileSelected };
}
