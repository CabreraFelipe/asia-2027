import { z } from "zod";
import { sha256Hex } from "./backup-crypto";
import { canonical } from "./import-comparison";
import type { FullImportRequest, PhotoUpload } from "./import-schema";
import { decodePhoto } from "./progress-photo";

export const IMPORT_MANIFEST_VERSION = "metele-mapped-import-v1" as const;
export const importHash = z.string().regex(/^[0-9a-f]{64}$/);
export const importManifestSchema = z.object({
  version: z.literal(IMPORT_MANIFEST_VERSION),
  recordsSha256: importHash,
  photoIdentities: z.array(importHash).max(20_000),
  manifestSha256: importHash,
});
export type ImportManifest = z.infer<typeof importManifestSchema>;

type PhotoMeta = Pick<PhotoUpload, "kind" | "date" | "view" | "exerciseName">;

// Preserve the exact slot identity already used by delivery 046.
export function photoIdentity(meta: PhotoMeta, bytesSha256: string, type: string, byteLength: number) {
  return sha256Hex(JSON.stringify([meta.kind, meta.date, meta.view, meta.exerciseName, bytesSha256, type, byteLength]));
}

export async function identifyPhoto(photo: PhotoUpload) {
  const image = decodePhoto(photo.dataUrl);
  if (!image) throw new Error("La foto no es válida.");
  const sha = [...new Uint8Array(await crypto.subtle.digest("SHA-256", image.bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
  return photoIdentity(photo, sha, image.type, image.bytes.length);
}

// Hash the validated mapped request, not the client-declared raw-file identifier.
// JSON strings in legacy blobs stay verbatim. Arrays retain order and multiplicity.
export function recordsIdentity(request: FullImportRequest) {
  const { fileSha256: _fileSha256, ...records } = request;
  return sha256Hex(canonical(records));
}

export function manifestIdentity(recordsSha256: string, photoIdentities: readonly string[]) {
  return sha256Hex(JSON.stringify([IMPORT_MANIFEST_VERSION, recordsSha256, photoIdentities]));
}

export async function buildImportManifest(request: FullImportRequest, photos: readonly PhotoUpload[]) {
  const recordsSha256 = await recordsIdentity(request);
  const photoIdentities: string[] = [];
  for (const photo of photos) photoIdentities.push(await identifyPhoto(photo));
  return {
    version: IMPORT_MANIFEST_VERSION,
    recordsSha256,
    photoIdentities,
    manifestSha256: await manifestIdentity(recordsSha256, photoIdentities),
  };
}
