import { encodeNativeBackup, NATIVE_SNAPSHOT_FILE_MAX } from "./native-backup-payload";
import { NATIVE_SNAPSHOT_TABLES, validateNativeSnapshot, SnapshotError, type NativeSnapshot } from "./native-backup-snapshot";
import { NATIVE_FRAME_MAX } from "./native-backup-crypto";
import { checkNativeOpaqueData } from "./native-backup-opaque-data";
import { MAX_PHOTO_BYTES } from "./progress-photo";

// Initial in-memory export budget; not a device memory guarantee. The archive format
// supports larger files, but do not promise those until mobile storage is tested.
export const NATIVE_LOCAL_EXPORT_MAX = 32 * 1024 * 1024;
export type NativeExportSource = {
  snapshot: (signal?: AbortSignal) => Promise<unknown>;
  photo: (id: string, expectedBytes: number, expectedType: string, signal?: AbortSignal) => Promise<Uint8Array<ArrayBuffer>>;
};
const canceled = (signal?: AbortSignal) => {
  if (signal?.aborted) throw new SnapshotError("Cancelaste el respaldo.");
};

function sameSnapshot(a: NativeSnapshot, b: NativeSnapshot) {
  for (const { table, columns } of NATIVE_SNAPSHOT_TABLES) {
    const rows = a.tables[table], other = b.tables[table];
    if (rows.length !== other.length) return false;
    for (let i = 0; i < rows.length; i++) {
      if (columns.some(key => rows[i]![key] !== other[i]![key])) return false;
    }
  }
  return true;
}

// Read-only orchestration. Source must enforce the same authenticated account for
// every request and bound response bytes before allocation. Never pass phrase to it.
export async function buildNativeBackup(
  source: NativeExportSource, phrase: string, signal?: AbortSignal,
): Promise<Blob> {
  canceled(signal);
  const first = validateNativeSnapshot(await source.snapshot(signal));
  canceled(signal);
  const json = JSON.stringify(first);
  const length = new TextEncoder().encode(json).length;
  if (length > NATIVE_SNAPSHOT_FILE_MAX) throw new SnapshotError("El respaldo supera el límite de datos de esta versión.");
  // Independent copy: subsequent calls may not mutate our baseline in place.
  const snapshot = validateNativeSnapshot(JSON.parse(json));
  checkNativeOpaqueData(snapshot);
  const specs = snapshot.tables.photos.map(({ id, bytes, content_type }) => {
    if (typeof id !== "string" || !id || typeof bytes !== "number" || !Number.isInteger(bytes) ||
        bytes < 1 || bytes > MAX_PHOTO_BYTES || typeof content_type !== "string" ||
        !["image/png", "image/jpeg", "image/webp"].includes(content_type)) throw new SnapshotError("Una foto tiene metadatos no válidos.");
    return { id, bytes, content_type };
  });
  // Outer header, inner header, JSON frames, photo frames and authenticated end.
  const budget = 32 + 12 + length + specs.reduce((sum, p) => sum + p.bytes, 0) +
    21 * (2 + Math.ceil(length / NATIVE_FRAME_MAX) + specs.length);
  if (budget > NATIVE_LOCAL_EXPORT_MAX) throw new SnapshotError("El respaldo es demasiado grande para esta versión. No se descargó ningún archivo.");

  async function* photos() {
    for (const spec of specs) {
      canceled(signal);
      const bytes = await source.photo(spec.id, spec.bytes, spec.content_type, signal);
      canceled(signal);
      yield { id: spec.id, bytes };
    }
    // This runs before the payload generator can emit its authenticated end.
    const after = validateNativeSnapshot(await source.snapshot(signal));
    canceled(signal);
    if (!sameSnapshot(snapshot, after)) throw new SnapshotError("Tus datos cambiaron durante la captura. Volvé a intentar.");
  }

  const parts: Uint8Array<ArrayBuffer>[] = [];
  let total = 0;
  try {
    for await (const part of encodeNativeBackup(snapshot, photos(), phrase)) {
      canceled(signal);
      total += part.length;
      if (total > NATIVE_LOCAL_EXPORT_MAX) throw new SnapshotError("El respaldo es demasiado grande para esta versión.");
      parts.push(part);
    }
    canceled(signal);
    if (total !== budget) throw new SnapshotError("No pudimos confirmar el tamaño del respaldo.");
    return new Blob(parts, { type: "application/octet-stream" });
  } finally {
    parts.length = 0;
  }
}
