import { readNativeBackup } from "./native-backup-payload";
import { NATIVE_LOCAL_EXPORT_MAX } from "./native-backup-local-export";
import { SnapshotError, type NativeSnapshot } from "./native-backup-snapshot";
import { checkNativeOpaqueData } from "./native-backup-opaque-data";

const magic = new TextEncoder().encode("METELE01");
export async function isNativeBackup(file: Blob): Promise<boolean> {
  if (file.size < magic.length) return false;
  const prefix = new Uint8Array(await file.slice(0, magic.length).arrayBuffer());
  return prefix.length === magic.length && magic.every((byte, i) => prefix[i] === byte);
}

// Local inspection only. Return counts after verified EOF; discard decrypted photo
// bytes and all record values. No network or destination-account writes here.
export async function openNativeBackupForReview(file: Blob, phrase: string) {
  if (file.size > NATIVE_LOCAL_EXPORT_MAX) throw new SnapshotError("El archivo supera el límite de esta versión.");
  const snapshot = await readNativeBackup(file, phrase, async () => {});
  checkNativeOpaqueData(snapshot);
  return snapshot;
}

export async function inspectNativeBackup(file: Blob, phrase: string) {
  return nativeBackupCounts(await openNativeBackupForReview(file,phrase));
}

export function nativeBackupCounts(snapshot:NativeSnapshot) {
  const { tables } = snapshot;
  return [
    { label: "Pesajes y mediciones", count: tables.body_measurements.length },
    { label: "Entrenamientos", count: tables.workout_sessions.length },
    { label: "Series", count: tables.workout_sets.length },
    { label: "Rutinas", count: tables.routines.length },
    { label: "Alimentos registrados", count: tables.food_entries.length },
    { label: "Días registrados", count: tables.daily_logs.length },
    { label: "Planes nutricionales", count: tables.nutrition_plans.length },
    { label: "Recetas y favoritos", count: tables.saved_foods.length },
    { label: "Fotografías", count: tables.photos.length },
    { label: "Metas", count: tables.goals.length },
    { label: "Registros de salud", count: tables.health_daily.length },
    { label: "Notas del diario", count: tables.journal_entries.length },
    { label: "Ejercicios del catálogo", count: tables.exercises.length },
  ];
}
