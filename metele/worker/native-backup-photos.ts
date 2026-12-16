import { MAX_PHOTO_BYTES } from "../shared/progress-photo";
import { canonical } from "../shared/import-comparison";
import { captureNativeSnapshot, SnapshotError, type NativeSnapshot } from "./native-backup-snapshot";

type PhotoMetadata = { id: string; sha256: string; content_type: string; bytes: number };

// Verify a single logical record against its owner's current metadata and canonical object.
export async function readVerifiedNativePhoto(env: Env, userId: string, row: Record<string, unknown>) {
  const { id, sha256, content_type, bytes } = row;
  if (typeof id !== "string" || typeof sha256 !== "string" || !/^[0-9a-f]{64}$/.test(sha256) ||
    typeof content_type !== "string" || !["image/png", "image/jpeg", "image/webp"].includes(content_type) ||
    typeof bytes !== "number" || !Number.isInteger(bytes) || bytes <= 0 || bytes > MAX_PHOTO_BYTES) {
    throw new SnapshotError("Una foto tiene metadatos no válidos.");
  }
  // Resolve only an authenticated owner's current row; never trust a path from a snapshot.
  const current = await env.DB.prepare("SELECT r2_key,sha256,content_type,bytes FROM photos WHERE user_id=? AND id=?")
    .bind(userId, id).first<PhotoMetadata & { r2_key: string }>();
  const expectedKey = `u/${userId}/${sha256}.${content_type.split("/")[1]}`;
  if (!current || current.r2_key !== expectedKey || current.sha256 !== sha256 || current.content_type !== content_type || current.bytes !== bytes) {
    throw new SnapshotError("Una foto cambió o no pertenece a esta cuenta.");
  }
  const obj = await env.PHOTOS.get(expectedKey);
  if (!obj) throw new SnapshotError("Falta un archivo de foto. No se puede completar el respaldo.");
  if (obj.size !== bytes || obj.httpMetadata?.contentType !== content_type) {
    await obj.body.cancel();
    throw new SnapshotError("Una foto no coincide con sus metadatos.");
  }
  const data = new Uint8Array(await obj.arrayBuffer());
  const digest = [...new Uint8Array(await crypto.subtle.digest("SHA-256", data))].map(b => b.toString(16).padStart(2, "0")).join("");
  if (data.length !== bytes || digest !== sha256) throw new SnapshotError("Una foto no pasó la verificación de integridad.");
  return { meta: { id, sha256, content_type, bytes }, data };
}

// Internal verified reader. No HTTP route, no publication of incomplete output.
// Emit one photo at a time; the caller must discard partial output on any failure.
export async function captureNativePhotos(
  env: Env, userId: string, snapshot: NativeSnapshot,
  consume: (meta: PhotoMetadata, bytes: Uint8Array<ArrayBuffer>) => Promise<void>,
) {
  let totalBytes = 0;
  for (const row of snapshot.tables.photos) {
    const { meta, data } = await readVerifiedNativePhoto(env, userId, row);
    await consume(meta, data);
    totalBytes += data.length;
  }
  // Conservative second read detects observable changes during extraction. It is not a D1/R2 transaction,
  // nor proof against a change that was reverted between reads.
  const after = await captureNativeSnapshot(env.DB, userId);
  if (canonical(after) !== canonical(snapshot)) throw new SnapshotError("Tus datos cambiaron durante la captura. Volvé a intentar.");
  return { photos: snapshot.tables.photos.length, totalBytes };
}
