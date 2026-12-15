// Internal snapshot only. No HTTP route, export file or restore operation yet.
// Explicit projection: new columns require a deliberate review before inclusion.
export const NATIVE_SNAPSHOT_VERSION = "metele-native-snapshot-v1" as const;
export const MAX_SNAPSHOT_ROWS_PER_TABLE = 20_000;
export const MAX_SNAPSHOT_BYTES = 16 * 1024 * 1024;

const TABLES = [
  { table: "audit_log", columns: ["action","created_at"], owner: "user_id", order: ["id"] },
  { table: "body_measurements", columns: ["id","date","weight","fat","fat_mass","muscle","skeletal","visceral","water","protein","bmr","waist","hip","chest","arm","thigh","bmi","bone","body_age","body_score","import_id","created_at","health_observed_at"], owner: "user_id", order: ["id"] },
  { table: "coach_proposals", columns: ["id","created_at","day","kcal","protein","reason","adjusted","status","prev_kcal","prev_protein"], owner: "user_id", order: ["id"] },
  { table: "daily_logs", columns: ["id","date","adherence","steps","energy","sleep","recovery","notes","intake_kcal","protein_g","checkin","extra","import_id","intake_source"], owner: "user_id", order: ["id"] },
  { table: "exercises", columns: ["id","legacy_ref","name","technique","video","image_ref","muscles","import_id"], owner: "user_id", order: ["id"] },
  { table: "food_entries", columns: ["id","date","position","meal","name","basis","kcal","protein","carbs","fat","fiber","barcode","source","origin"], owner: "user_id", order: ["id"] },
  { table: "goals", columns: ["id","legacy_ref","title","kind","target","motivation","start_date","deadline","status","closed_on","result","is_primary","import_id","created_at"], owner: "user_id", order: ["id"] },
  { table: "health_daily", columns: ["id","date","metric","value","unit","source","updated_at","observed_at"], owner: "user_id", order: ["id"] },
  { table: "imports", columns: ["id","format","file_sha256","counts","created_at","manifest_sha256"], owner: "user_id", order: ["id"] },
  { table: "journal_entries", columns: ["id","date","text","import_id"], owner: "user_id", order: ["id"] },
  { table: "legacy_blobs", columns: ["id","import_id","key","value"], owner: "user_id", order: ["id"] },
  { table: "nutrition_plans", columns: ["id","legacy_ref","name","kind","created","review","calories","protein","fat","shares","import_id"], owner: "user_id", order: ["id"] },
  { table: "photos", columns: ["id","date","view","kind","exercise_name","content_type","bytes","sha256","created_at"], owner: "user_id", order: ["id"] },
  { table: "routine_items", columns: ["id","routine_id","position","exercise_name","sets","reps","rest_sec","group","note"], owner: "user_id", order: ["id"] },
  { table: "routines", columns: ["id","legacy_ref","name","cardio","source","position","archived","import_id"], owner: "user_id", order: ["id"] },
  { table: "saved_foods", columns: ["id","legacy_ref","kind","name","servings","data","import_id"], owner: "user_id", order: ["id"] },
  { table: "user_settings", columns: ["display_name","personal_context","motivation","height_m","baseline_kg","steps_goal","kcal_target","protein_target","prefs","sex","birth_year","activity","goal_direction"], owner: "user_id", order: ["user_id"] },
  { table: "users", columns: ["preferred_name","preferred_steps_goal","avatar_id","avatar_photo"], owner: "id", order: ["id"] },
  { table: "workout_sessions", columns: ["id","date","name","source","legacy_key","duration_sec","extra","import_id","created_at","revision"], owner: "user_id", order: ["id"] },
  { table: "workout_sets", columns: ["id","session_id","exercise_name","exercise_order","set_order","kg","reps","rir","done","kind"], owner: "user_id", order: ["id"] },
  { table: "workout_receipts", columns: ["id","operation_id","session_id","payload_hash","created_at"], owner: "user_id", order: ["id"] },
  { table: "import_photo_attempts", columns: ["file_sha256","total"], owner: "user_id", order: ["file_sha256"] },
  { table: "import_photo_progress", columns: ["file_sha256","total","position","identity_sha256","photo_id"], owner: "user_id", order: ["file_sha256","position"] },
  { table: "import_manifests", columns: ["file_sha256","records_sha256","manifest_sha256","photo_identities"], owner: "user_id", order: ["file_sha256"] },
] as const;

type SnapshotTable = (typeof TABLES)[number]["table"];
type SnapshotRow = Record<string, string | number | null>;
export type NativeSnapshot = { version: typeof NATIVE_SNAPSHOT_VERSION; tables: Record<SnapshotTable, SnapshotRow[]> };

const quote = (name: string) => '"' + name.replaceAll('"', '""') + '"';

export class SnapshotError extends Error {}

// References are checked within the captured account, not merely against global FK validity.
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
  const attempts = new Map(t.import_photo_attempts.map((row) => [row.file_sha256, row.total]));
  for (const row of t.import_photo_progress) {
    if (attempts.get(row.file_sha256) !== row.total || (row.photo_id !== null && !photoIds.has(row.photo_id))) {
      throw new SnapshotError("Avance fotográfico sin referencia válida en la cuenta.");
    }
  }
  // Workout operation receipts and audit entries are archival: their targets may have been deleted.
  // Do not reinterpret them as active foreign keys or executable operations.
}

// One read-only D1 batch, not a sequence of independent requests. D1 batches execute
// transactionally; R2 bytes are deliberately not part of this snapshot.
export async function captureNativeSnapshot(db: D1Database, userId: string): Promise<NativeSnapshot> {
  const statements = TABLES.map(({ table, columns, owner, order }) =>
    db.prepare(`SELECT ${columns.map(quote).join(",")} FROM ${quote(table)} WHERE ${quote(owner)}=? ORDER BY ${order.map(quote).join(",")} LIMIT ?`)
      .bind(userId, MAX_SNAPSHOT_ROWS_PER_TABLE + 1));
  const results = await db.batch<SnapshotRow>(statements);
  if (results.length !== TABLES.length) throw new SnapshotError("No pudimos confirmar todas las tablas del respaldo.");
  const tables = {} as NativeSnapshot["tables"];
  let bytes = 0;
  for (const [i, spec] of TABLES.entries()) {
    const result = results[i];
    if (!result?.success || !Array.isArray(result.results)) throw new SnapshotError("No pudimos leer todos los registros del respaldo.");
    if (result.results.length > MAX_SNAPSHOT_ROWS_PER_TABLE) throw new SnapshotError("El respaldo supera el límite de registros por tabla.");
    for (const row of result.results) {
      if (Object.keys(row).length !== spec.columns.length || spec.columns.some((col) => !Object.hasOwn(row, col))) {
        throw new SnapshotError("El esquema del respaldo no coincide.");
      }
      // Retain raw SQLite JSON text and integer timestamps; do not silently parse, round, or drop values.
      if (Object.values(row).some((value) => value !== null && typeof value !== "string" && !(typeof value === "number" && Number.isFinite(value)))) {
        throw new SnapshotError("El respaldo contiene un valor no compatible.");
      }
      bytes += new TextEncoder().encode(JSON.stringify(row)).byteLength;
      if (bytes > MAX_SNAPSHOT_BYTES) throw new SnapshotError("El respaldo supera el límite de datos de esta versión.");
    }
    tables[spec.table] = result.results;
  }
  if (tables.users.length !== 1) throw new SnapshotError("No encontramos el perfil de la cuenta.");
  validateLinks(tables);
  return { version: NATIVE_SNAPSHOT_VERSION, tables };
}
