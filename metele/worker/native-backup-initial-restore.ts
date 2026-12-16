import { planNativeRestore } from "../shared/native-backup-restore-plan";
import { validateNativeRestoreValues } from "../shared/native-backup-restore-values";
import { NATIVE_SNAPSHOT_TABLES, SnapshotError, type NativeSnapshot, type SnapshotRow } from "../shared/native-backup-snapshot";
import { nativeRestoreEmptyGuard } from "./native-backup-destination";

// Initial internal writer for relational records only. Deliberately fail closed
// until photos and historical provenance have a safe persistence contract.
const ORDER = ["body_measurements", "daily_logs", "exercises", "food_entries", "goals",
  "health_daily", "journal_entries", "nutrition_plans", "routines", "routine_items",
  "saved_foods", "workout_sessions", "workout_sets"] as const;
const NOT_SUPPORTED = ["photos", "imports", "legacy_blobs", "audit_log", "coach_proposals",
  "workout_receipts", "import_photo_attempts", "import_photo_progress", "import_manifests"] as const;
const MAX_INITIAL_ROWS = 200;
const quote = (name: string) => `"${name.replaceAll('"', '""')}"`;

function columns(table: keyof NativeSnapshot["tables"]): readonly string[] {
  const spec = NATIVE_SNAPSHOT_TABLES.find(s => s.table === table);
  if (!spec) throw new SnapshotError("Tabla no prevista para recuperación.");
  return spec.columns;
}

function insert(db: D1Database, table: typeof ORDER[number] | "user_settings", userId: string, row: SnapshotRow) {
  const keys = columns(table);
  return db.prepare(`INSERT INTO ${quote(table)} ("user_id",${keys.map(quote).join(",")}) VALUES (${["user_id", ...keys].map(() => "?").join(",")})`)
    .bind(userId, ...keys.map(key => row[key]));
}

// Not a public endpoint. The caller supplies the already authenticated destination,
// not an ID from the archive. No data may be silently omitted or truncated.
export async function restoreInitialNativeRecords(db: D1Database, userId: string, input: unknown) {
  if (!userId) throw new SnapshotError("No se pudo verificar la cuenta.");
  const snapshot = validateNativeRestoreValues(input);
  if (NOT_SUPPORTED.some(table => snapshot.tables[table].length > 0)) {
    throw new SnapshotError("Esta etapa todavía no admite fotos ni historial de importaciones u operaciones.");
  }
  const rowCount = ORDER.reduce((sum, table) => sum + snapshot.tables[table].length, 0) + snapshot.tables.user_settings.length;
  if (rowCount > MAX_INITIAL_ROWS) throw new SnapshotError("La recuperación supera el límite de esta etapa.");
  const plan = planNativeRestore(snapshot);
  const statements: D1PreparedStatement[] = [nativeRestoreEmptyGuard(db, userId)];
  const profileKeys = columns("users");
  statements.push(db.prepare(`UPDATE users SET ${profileKeys.map(key => `${quote(key)}=?`).join(",")} WHERE id=?`)
    .bind(...profileKeys.map(key => plan.profile[key]), userId));
  for (const row of plan.settings) statements.push(insert(db, "user_settings", userId, row));
  for (const table of ORDER) for (const row of plan.records[table]) statements.push(insert(db, table, userId, row));
  // All statements must run in a single batch; no OR IGNORE, partial success or
  // overwrite. The first statement rejects a destination that changed meanwhile.
  const results = await db.batch(statements);
  if (results.length !== statements.length || results.some(result => !result.success)) {
    throw new SnapshotError("No pudimos confirmar la recuperación.");
  }
  return { records: rowCount, profile: true };
}
