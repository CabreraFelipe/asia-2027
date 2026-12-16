import { NATIVE_SNAPSHOT_TABLES, SnapshotError } from "../shared/native-backup-snapshot";

// A new login is not necessarily an empty data account. Be conservative:
// any user-owned history, settings, or linked health token blocks first restore.
// Sessions and Google identity are deliberately not part of this check.
const DATA_TABLES = NATIVE_SNAPSHOT_TABLES.filter(spec => spec.table !== "users");
const quote = (name: string) => '"' + name.replaceAll('"', '""') + '"';

// This is a read-only preflight, NOT a lock or permission to write.
// The future restore transaction must repeat this predicate atomically.
export function emptyNativeDestinationPredicate() {
  const checks = DATA_TABLES.map(({table, owner}) =>
    `NOT EXISTS (SELECT 1 FROM ${quote(table)} WHERE ${quote(owner)} = ?1)`);
  checks.push('NOT EXISTS (SELECT 1 FROM "health_tokens" WHERE "user_id" = ?1)');
  checks.push('EXISTS (SELECT 1 FROM "users" WHERE "id" = ?1 AND "preferred_name" IS NULL AND "preferred_steps_goal" IS NULL AND "avatar_id" IS NULL AND "avatar_photo" IS NULL)');
  return checks.join(" AND ");
}

export async function isEmptyNativeDestination(db: D1Database, userId: string) {
  if (!userId) throw new SnapshotError("No se pudo verificar la cuenta.");
  const result = await db.prepare(`SELECT CASE WHEN ${emptyNativeDestinationPredicate()} THEN 1 ELSE 0 END AS empty`)
    .bind(userId).first<{ empty: number }>();
  if (!result || (result.empty !== 0 && result.empty !== 1)) throw new SnapshotError("No se pudo comprobar el estado de la cuenta.");
  return result.empty === 1;
}
