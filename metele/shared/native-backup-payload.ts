import { NATIVE_ARCHIVE_MAX, NATIVE_FRAME_MAX } from "./native-backup-crypto";
import { encodeNativeArchive, readNativeArchive } from "./native-backup-archive";
import { validateNativeSnapshot, SnapshotError, type NativeSnapshot } from "./native-backup-snapshot";
import { MAX_PHOTO_BYTES } from "./progress-photo";

// Payload version is separate from encryption/container version. One header frame,
// bounded snapshot JSON frames, then one frame per photo in snapshot order.
const MAGIC = new TextEncoder().encode("METDATA1");
const HEADER_BYTES = 12;
export const NATIVE_SNAPSHOT_FILE_MAX = 20 * 1024 * 1024;
type PhotoSource = { id: string; bytes: Uint8Array<ArrayBuffer> };
type PhotoSpec = { id: string; bytes: number; sha256: string; content_type: string };
const invalid = () => new SnapshotError("El contenido del respaldo está incompleto o no coincide.");

function photoSpecs(snapshot: NativeSnapshot): PhotoSpec[] {
  return snapshot.tables.photos.map(({ id, bytes, sha256, content_type }) => {
    if (typeof id !== "string" || !id || typeof bytes !== "number" || !Number.isInteger(bytes) ||
        bytes < 1 || bytes > MAX_PHOTO_BYTES || typeof sha256 !== "string" || !/^[0-9a-f]{64}$/.test(sha256) ||
        typeof content_type !== "string" || !["image/jpeg", "image/png", "image/webp"].includes(content_type)) throw invalid();
    return { id, bytes, sha256, content_type };
  });
}

function checkBudget(snapshotBytes: number, specs: readonly PhotoSpec[]) {
  if (snapshotBytes < 1 || snapshotBytes > NATIVE_SNAPSHOT_FILE_MAX ||
      HEADER_BYTES + snapshotBytes + specs.reduce((sum, p) => sum + p.bytes, 0) > NATIVE_ARCHIVE_MAX) throw invalid();
}

async function verifyPhoto(spec: PhotoSpec, bytes: Uint8Array<ArrayBuffer>) {
  if (bytes.length !== spec.bytes) throw invalid();
  const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map(b => b.toString(16).padStart(2, "0")).join("");
  if (hash !== spec.sha256) throw invalid();
}

async function* payload(
  input: NativeSnapshot, photos: AsyncIterable<PhotoSource> | Iterable<PhotoSource>,
) {
  const snapshot = validateNativeSnapshot(input);
  const specs = photoSpecs(snapshot);
  const json = new TextEncoder().encode(JSON.stringify(snapshot));
  checkBudget(json.length, specs);
  const header = new Uint8Array(HEADER_BYTES);
  header.set(MAGIC);
  new DataView(header.buffer).setUint32(8, json.length);
  yield header;
  for (let offset = 0; offset < json.length; offset += NATIVE_FRAME_MAX) {
    yield json.subarray(offset, Math.min(json.length, offset + NATIVE_FRAME_MAX));
  }
  let index = 0;
  for await (const photo of photos) {
    const spec = specs[index];
    if (!spec || photo.id !== spec.id) throw invalid();
    await verifyPhoto(spec, photo.bytes);
    yield photo.bytes;
    index++;
  }
  if (index !== specs.length) throw invalid();
}

// Only encrypted chunks leave this generator. The caller must not publish a partial archive.
export function encodeNativeBackup(
  snapshot: NativeSnapshot, photos: AsyncIterable<PhotoSource> | Iterable<PhotoSource>, phrase: string,
) {
  return encodeNativeArchive(payload(snapshot, photos), phrase);
}

// The consumer may stage photo bytes, but MUST discard all staged data on failure.
// No writes to a destination account before authenticated EOF and content checks.
export async function readNativeBackup(
  file: Blob, phrase: string, stagePhoto: (meta: PhotoSpec, bytes: Uint8Array<ArrayBuffer>) => Promise<void>,
) {
  let json: Uint8Array<ArrayBuffer> | undefined;
  let offset = 0, photoIndex = 0;
  let snapshot: NativeSnapshot | undefined;
  let specs: PhotoSpec[] = [];
  await readNativeArchive(file, phrase, async (chunk) => {
    if (!json && !snapshot) {
      if (chunk.length !== HEADER_BYTES || !MAGIC.every((b, i) => chunk[i] === b)) throw invalid();
      const length = new DataView(chunk.buffer, chunk.byteOffset, chunk.byteLength).getUint32(8);
      checkBudget(length, []);
      json = new Uint8Array(length);
      return;
    }
    if (json) {
      if (chunk.length !== Math.min(NATIVE_FRAME_MAX, json.length - offset)) throw invalid();
      json.set(chunk, offset);
      offset += chunk.length;
      if (offset === json.length) {
        let parsed: unknown;
        try {
          // Reject malformed UTF-8 without relying on DOM-only decoder options.
          const text = new TextDecoder().decode(json);
          const encoded = new TextEncoder().encode(text);
          if (encoded.length !== json.length || encoded.some((byte, i) => byte !== json![i])) throw invalid();
          parsed = JSON.parse(text);
        } catch { throw invalid(); }
        snapshot = validateNativeSnapshot(parsed);
        specs = photoSpecs(snapshot);
        checkBudget(json.length, specs);
        json = undefined;
      }
      return;
    }
    const spec = specs[photoIndex];
    if (!snapshot || !spec) throw invalid();
    await verifyPhoto(spec, chunk);
    await stagePhoto({ ...spec }, chunk);
    photoIndex++;
  });
  if (!snapshot || json || photoIndex !== specs.length) throw invalid();
  return snapshot;
}
