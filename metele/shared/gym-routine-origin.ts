// Versioned app-owned origin. Legacy opaque workout extras are not interpreted.
export const ROUTINE_ORIGIN_KEY = "meteleRoutineOriginV1";
export function validRoutineOriginId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 200 && value === value.trim() && !value.includes("\u0000");
}
// undefined: no metadata; null: present but invalid. Never infer from name.
export function routineOriginOf(extra: unknown): string | undefined | null {
  if (!extra || typeof extra !== "object" || Array.isArray(extra) || !Object.hasOwn(extra, ROUTINE_ORIGIN_KEY)) return undefined;
  const value = (extra as Record<string, unknown>)[ROUTINE_ORIGIN_KEY];
  return validRoutineOriginId(value) ? value : null;
}
export function snapshotRoutineOrigin(row: { [key: string]: unknown }): string | undefined | null {
  if (row.source !== "app" || typeof row.extra !== "string") return undefined;
  try { return routineOriginOf(JSON.parse(row.extra)); }
  catch { return undefined; } // Invalid JSON is rejected by restore-value validation.
}
// Call only after validation and exact routine identity resolution. All other
// extra keys are untouched; old unrelated serialized JSON stays byte-for-byte.
export function remapSnapshotRoutineOrigin(row: { [key: string]: unknown }, destinationId: string): string {
  if (typeof row.extra !== "string" || typeof snapshotRoutineOrigin(row) !== "string" || !validRoutineOriginId(destinationId)) throw new Error("Referencia de rutina no válida.");
  return JSON.stringify({ ...JSON.parse(row.extra), [ROUTINE_ORIGIN_KEY]: destinationId });
}
