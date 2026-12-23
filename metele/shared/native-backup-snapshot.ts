import { measurementModeInput, measurementInput, consistentMeasurements } from "./gym-measurements";
import { planRoutineIds, snapshotGymPlan } from "./gym-plan";
import { snapshotRoutineOrigin } from "./gym-routine-origin";
export const NATIVE_SNAPSHOT_VERSION = "metele-native-snapshot-v4" as const;
const LEGACY_SNAPSHOT_VERSION="metele-native-snapshot-v1";
const PREVIOUS_SNAPSHOT_VERSION="metele-native-snapshot-v2";
const LINKED_SNAPSHOT_VERSION="metele-native-snapshot-v3";
export const MAX_SNAPSHOT_ROWS_PER_TABLE = 20_000;
export const MAX_SNAPSHOT_BYTES = 16 * 1024 * 1024;

export const NATIVE_SNAPSHOT_TABLES = [
  { table: "audit_log", columns: ["action","created_at"], owner: "user_id", order: ["id"] },
  { table: "body_measurements", columns: ["id","date","weight","fat","fat_mass","muscle","skeletal","visceral","water","protein","bmr","waist","hip","chest","arm","thigh","bmi","bone","body_age","body_score","import_id","created_at","health_observed_at"], owner: "user_id", order: ["id"] },
  { table: "coach_proposals", columns: ["id","created_at","day","kcal","protein","reason","adjusted","status","prev_kcal","prev_protein"], owner: "user_id", order: ["id"] },
  { table: "daily_logs", columns: ["id","date","adherence","steps","energy","sleep","recovery","notes","intake_kcal","protein_g","checkin","extra","import_id","intake_source"], owner: "user_id", order: ["id"] },
  { table: "exercises", columns: ["id","legacy_ref","name","technique","video","image_ref","muscles","import_id"], owner: "user_id", order: ["id"] },
  { table: "food_entries", columns: ["id","date","position","meal","name","basis","kcal","protein","carbs","fat","fiber","barcode","source","origin"], owner: "user_id", order: ["id"] },
  { table: "goals", columns: ["id","legacy_ref","title","kind","target","motivation","start_date","deadline","status","closed_on","result","is_primary","import_id","created_at","target_weight_kg"], owner: "user_id", order: ["id"] },
  { table: "health_daily", columns: ["id","date","metric","value","unit","source","updated_at","observed_at"], owner: "user_id", order: ["id"] },
  { table: "imports", columns: ["id","format","file_sha256","counts","created_at","manifest_sha256"], owner: "user_id", order: ["id"] },
  { table: "journal_entries", columns: ["id","date","text","import_id"], owner: "user_id", order: ["id"] },
  { table: "legacy_blobs", columns: ["id","import_id","key","value"], owner: "user_id", order: ["id"] },
  { table: "nutrition_plans", columns: ["id","legacy_ref","name","kind","created","review","calories","protein","fat","shares","import_id"], owner: "user_id", order: ["id"] },
  { table: "photos", columns: ["id","date","view","kind","exercise_name","content_type","bytes","sha256","created_at"], owner: "user_id", order: ["id"] },
  { table: "routine_items", columns: ["id","routine_id","position","exercise_name","sets","reps","rest_sec","group","note","exercise_id","tracking"], owner: "user_id", order: ["id"] },
  { table: "routines", columns: ["id","legacy_ref","name","cardio","source","position","archived","import_id"], owner: "user_id", order: ["id"] },
  { table: "saved_foods", columns: ["id","legacy_ref","kind","name","servings","data","import_id"], owner: "user_id", order: ["id"] },
  { table: "user_settings", columns: ["display_name","personal_context","motivation","height_m","baseline_kg","steps_goal","kcal_target","protein_target","prefs","sex","birth_year","activity","goal_direction"], owner: "user_id", order: ["user_id"] },
  { table: "users", columns: ["preferred_name","preferred_steps_goal","avatar_id","avatar_photo"], owner: "id", order: ["id"] },
  { table: "workout_sessions", columns: ["id","date","name","source","legacy_key","duration_sec","extra","import_id","created_at","revision"], owner: "user_id", order: ["id"] },
  { table: "workout_sets", columns: ["id","session_id","exercise_name","exercise_order","set_order","kg","reps","rir","done","kind","exercise_id","measurement"], owner: "user_id", order: ["id"] },
  { table: "workout_receipts", columns: ["id","operation_id","session_id","payload_hash","created_at"], owner: "user_id", order: ["id"] },
  { table: "import_photo_attempts", columns: ["file_sha256","total"], owner: "user_id", order: ["file_sha256"] },
  { table: "import_photo_progress", columns: ["file_sha256","total","position","identity_sha256","photo_id"], owner: "user_id", order: ["file_sha256","position"] },
  { table: "import_manifests", columns: ["file_sha256","records_sha256","manifest_sha256","photo_identities"], owner: "user_id", order: ["file_sha256"] },
] as const;

type SnapshotTable = (typeof NATIVE_SNAPSHOT_TABLES)[number]["table"];
export type SnapshotRow = Record<string, string | number | null>;
export type NativeSnapshot = { version: typeof NATIVE_SNAPSHOT_VERSION; tables: Record<SnapshotTable, SnapshotRow[]> };
export class SnapshotError extends Error {}

export const hasLinkedExercises = (s: NativeSnapshot) => [...s.tables.workout_sets, ...s.tables.routine_items].some(row => row.exercise_id !== null);

function validateLinks(t: NativeSnapshot["tables"]) {
  const ids = (table: SnapshotTable) => new Set(t[table].map((row) => row.id));
  const importIds = ids("imports");
  for (const table of ["body_measurements", "daily_logs", "exercises", "goals", "journal_entries", "legacy_blobs", "nutrition_plans", "routines", "saved_foods", "workout_sessions"] as const) {
    for (const row of t[table]) {
      if (row.import_id !== null && !importIds.has(row.import_id)) throw new SnapshotError("Referencia de importación fuera de la cuenta.");
    }
  }
  const sessionIds = ids("workout_sessions"), routineIds = ids("routines"), photoIds = ids("photos");
  for (const row of t.workout_sets) if (!sessionIds.has(row.session_id)) throw new SnapshotError("Serie sin sesión en la cuenta.");
  for (const row of t.routine_items) if (!routineIds.has(row.routine_id)) throw new SnapshotError("Ejercicio sin rutina en la cuenta.");
  for (const row of t.user_settings) {
    const plan = snapshotGymPlan(row.prefs);
    if (plan === null || (plan && planRoutineIds(plan).some(id => !routineIds.has(id)))) throw new SnapshotError("Planificación de gym sin rutinas válidas en el respaldo.");
  }
  for (const row of t.workout_sessions) {
    const origin = snapshotRoutineOrigin(row);
    if (origin !== undefined && (origin === null || !routineIds.has(origin))) throw new SnapshotError("Entrenamiento vinculado sin rutina válida en el respaldo.");
  }
  const exerciseIds = ids("exercises");
  for (const row of [...t.workout_sets, ...t.routine_items]) {
    if (row.exercise_id !== null && (typeof row.exercise_id !== "string" || !exerciseIds.has(row.exercise_id))) {
      throw new SnapshotError("Ejercicio vinculado sin referencia válida en la cuenta.");
    }
  }
  for (const row of t.routine_items) if (row.tracking !== null && !measurementModeInput.safeParse(row.tracking).success) throw new SnapshotError("Medición de rutina no válida.");
  // Group-based training edits need one stable identity throughout a linked exercise.
  for (const group of Map.groupBy(t.workout_sets,row=>JSON.stringify([row.session_id,row.exercise_order])).values()) {
    const measured = group.map(row => {
      if (row.measurement === null) return { ...row, exerciseOrder: row.exercise_order, setOrder: row.set_order, kg: row.kg, reps: row.reps, rir: row.rir, done: row.done === 1, measurement: null };
      let value: unknown;
      try { value = JSON.parse(typeof row.measurement === "string" ? row.measurement : ""); } catch { throw new SnapshotError("Medición deportiva no válida."); }
      const parsed = measurementInput.safeParse(value);
      if (!parsed.success) throw new SnapshotError("Medición deportiva no válida.");
      return { ...row, exerciseOrder: row.exercise_order, setOrder: row.set_order, kg: row.kg, reps: row.reps, rir: row.rir, done: row.done === 1, measurement: parsed.data };
    });
    if (!consistentMeasurements(measured)) throw new SnapshotError("Las mediciones deportivas no coinciden con el grupo.");
    const linked=group.find(row=>row.exercise_id!==null);
    if(linked&&group.some(row=>row.exercise_id!==linked.exercise_id||row.exercise_name!==linked.exercise_name))throw new SnapshotError("Una serie tiene un ejercicio vinculado distinto al resto del grupo.");
  }
  const attempts = new Map(t.import_photo_attempts.map((row) => [row.file_sha256, row.total]));
  for (const row of t.import_photo_progress) {
    if (attempts.get(row.file_sha256) !== row.total || (row.photo_id !== null && !photoIds.has(row.photo_id))) {
      throw new SnapshotError("Avance fotográfico sin referencia válida en la cuenta.");
    }
  }
  // Workout operation receipts and audit entries are archival: their targets may have been deleted.
  // Do not reinterpret them as active foreign keys or executable operations.
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype;
}

function hasExactKeys(record: Record<string, unknown>, keys: readonly string[]) {
  return Object.keys(record).length === keys.length && keys.every((key) => Object.hasOwn(record, key));
}

// Structural validation only: domain constraints and destination remapping are separate restore gates.
// Do not silently strip extra fields (including credentials), fill missing columns or coerce values.
export function validateNativeSnapshot(value: unknown): NativeSnapshot {
  if (!isRecord(value) || !hasExactKeys(value, ["version", "tables"]) || (value.version !== NATIVE_SNAPSHOT_VERSION && value.version !== LEGACY_SNAPSHOT_VERSION && value.version !== PREVIOUS_SNAPSHOT_VERSION && value.version !== LINKED_SNAPSHOT_VERSION) ||
      !isRecord(value.tables) || !hasExactKeys(value.tables, NATIVE_SNAPSHOT_TABLES.map((spec) => spec.table))) {
    throw new SnapshotError("El formato del respaldo no coincide.");
  }
  const legacy=value.version===LEGACY_SNAPSHOT_VERSION;
  const oldExercises=legacy||value.version===PREVIOUS_SNAPSHOT_VERSION;
  const oldMeasurements=value.version!==NATIVE_SNAPSHOT_VERSION;
  const encoder = new TextEncoder();
  let bytes = 0;
  for (const spec of NATIVE_SNAPSHOT_TABLES) {
    const rows = value.tables[spec.table];
    if (!Array.isArray(rows) || rows.length > MAX_SNAPSHOT_ROWS_PER_TABLE) throw new SnapshotError("Cantidad de registros no válida.");
    const keys = new Set<string>();
    // Archive log order and single-row profiles omit their source keys intentionally.
    const columns: readonly string[] = spec.columns.filter(key =>
      !(legacy && spec.table==="goals" && key==="target_weight_kg") &&
      !(oldExercises && (spec.table==="workout_sets" || spec.table==="routine_items") && key==="exercise_id") &&
      !(oldMeasurements && ((spec.table==="workout_sets" && key==="measurement") || (spec.table==="routine_items" && key==="tracking"))));
    const identity = spec.order.filter((key) => columns.includes(key));
    for (const row of rows) {
      if (!isRecord(row) || !hasExactKeys(row, columns) ||
          Object.values(row).some((v) => v !== null && typeof v !== "string" && !(typeof v === "number" && Number.isFinite(v)))) {
        throw new SnapshotError("El esquema del respaldo no coincide.");
      }
      if (identity.length) {
        const parts = identity.map((key) => row[key]);
        if (parts.some((part) => part === null || part === "")) throw new SnapshotError("Identidad de registro no válida.");
        const key = JSON.stringify(parts);
        if (keys.has(key)) throw new SnapshotError("El respaldo contiene identidades repetidas.");
        keys.add(key);
      }
      bytes += encoder.encode(JSON.stringify(row)).byteLength;
      if (bytes > MAX_SNAPSHOT_BYTES) throw new SnapshotError("El respaldo supera el límite de datos de esta versión.");
    }
  }
  // Only the precisely recognized old schema gets an explicit null. No other missing field is accepted.
  const tables = value.tables as unknown as NativeSnapshot["tables"];
  const snapshot: NativeSnapshot = oldMeasurements ? {version:NATIVE_SNAPSHOT_VERSION,tables:{
    ...tables,
    ...(legacy ? { goals: tables.goals.map(row=>({...row,target_weight_kg:null})) } : {}),
    workout_sets: tables.workout_sets.map(row=>({...row,...(oldExercises?{exercise_id:null}:{}),measurement:null})),
    routine_items: tables.routine_items.map(row=>({...row,...(oldExercises?{exercise_id:null}:{}),tracking:null})),
  }} : value as unknown as NativeSnapshot;
  if (snapshot.tables.users.length !== 1 || snapshot.tables.user_settings.length > 1) throw new SnapshotError("Cantidad de perfiles no válida.");
  validateLinks(snapshot.tables);
  return snapshot;
}
