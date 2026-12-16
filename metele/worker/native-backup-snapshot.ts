// Internal snapshot only. No HTTP route, export file or restore operation yet.
import { MAX_SNAPSHOT_ROWS_PER_TABLE, NATIVE_SNAPSHOT_TABLES, NATIVE_SNAPSHOT_VERSION, SnapshotError, validateNativeSnapshot, type SnapshotRow, type NativeSnapshot } from "../shared/native-backup-snapshot";
export { MAX_SNAPSHOT_BYTES, MAX_SNAPSHOT_ROWS_PER_TABLE, NATIVE_SNAPSHOT_VERSION, SnapshotError, type NativeSnapshot } from "../shared/native-backup-snapshot";

const quote = (name: string) => '"' + name.replaceAll('"', '""') + '"';

// One read-only D1 batch, not a sequence of independent requests. D1 batches execute
// transactionally; R2 bytes are deliberately not part of this snapshot.
export async function captureNativeSnapshot(db: D1Database, userId: string): Promise<NativeSnapshot> {
  const statements = NATIVE_SNAPSHOT_TABLES.map(({ table, columns, owner, order }) =>
    db.prepare(`SELECT ${columns.map(quote).join(",")} FROM ${quote(table)} WHERE ${quote(owner)}=? ORDER BY ${order.map(quote).join(",")} LIMIT ?`)
      .bind(userId, MAX_SNAPSHOT_ROWS_PER_TABLE + 1));
  const results = await db.batch<SnapshotRow>(statements);
  if (results.length !== NATIVE_SNAPSHOT_TABLES.length) throw new SnapshotError("No pudimos confirmar todas las tablas del respaldo.");
  const tables = {} as NativeSnapshot["tables"];
  for (const [i, spec] of NATIVE_SNAPSHOT_TABLES.entries()) {
    const result = results[i];
    if (!result?.success || !Array.isArray(result.results)) throw new SnapshotError("No pudimos leer todos los registros del respaldo.");
    tables[spec.table] = result.results;
  }
  return validateNativeSnapshot({ version: NATIVE_SNAPSHOT_VERSION, tables });
}
