import { validNativePhotoBytes } from "../shared/progress-photo";
import { SnapshotError, type SnapshotRow } from "../shared/native-backup-snapshot";

const invalid = () => new SnapshotError("No pudimos comprobar el archivo de la foto.");
const hex = (buffer: ArrayBuffer) => [...new Uint8Array(buffer)].map(b => b.toString(16).padStart(2, "0")).join("");

export async function prepareNativeRestorePhoto(userId: string, row: SnapshotRow, bytes: Uint8Array<ArrayBuffer>) {
  if (!userId || userId.includes("/") || typeof row.id !== "string" || !row.id ||
      typeof row.content_type !== "string" || typeof row.sha256 !== "string" ||
      !/^[0-9a-f]{64}$/.test(row.sha256) || row.bytes !== bytes.length ||
      !validNativePhotoBytes(bytes, row.content_type)) throw invalid();
  if (hex(await crypto.subtle.digest("SHA-256", bytes)) !== row.sha256) throw invalid();
  const type = row.content_type;
  const key = `u/${userId}/${row.sha256}.${type.split("/")[1]}`;
  return { key, type };
}

// Internal staging only, after authorization and verification of the complete
// source archive. Never overwrite a pre-existing object; a concurrent creation
// is acceptable only if the resulting bytes and metadata are exactly identical.
// The relational transaction is separate. A failed transaction may leave an
// unreferenced object; never delete it here (a concurrent upload may use it).
export async function stageNativeRestorePhoto(bucket: R2Bucket, userId: string, row: SnapshotRow, bytes: Uint8Array<ArrayBuffer>) {
  const { key, type } = await prepareNativeRestorePhoto(userId, row, bytes);
  if (!await bucket.head(key)) {
    await bucket.put(key, bytes, { onlyIf: { etagDoesNotMatch: "*" }, httpMetadata: { contentType: type } });
  }
  const object = await bucket.get(key);
  if (!object) throw invalid();
  if (object.size !== bytes.length || object.httpMetadata?.contentType !== type) {
    await object.body.cancel();
    throw invalid();
  }
  const actual = new Uint8Array(await object.arrayBuffer());
  if (actual.length !== bytes.length || actual.some((byte, i) => byte !== bytes[i])) throw invalid();
  return { key, type, bytes: bytes.length };
}
