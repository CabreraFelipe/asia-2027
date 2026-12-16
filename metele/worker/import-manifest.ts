import { LEGACY_IMPORT_FORMAT } from "../shared/native-backup-provenance-marker";
import { and, eq } from "drizzle-orm";
import { manifestIdentity, recordsIdentity, type ImportManifest } from "../shared/import-manifest";
import type { FullImportRequest } from "../shared/import-schema";
import { importManifests, imports } from "./db/schema";
import { db } from "./session";

export class ManifestConflict extends Error {
  constructor() { super("El contenido o el avance no coincide con este respaldo. Conservá el archivo original y volvé a revisarlo."); }
}

// Drizzle/D1 can wrap the original SQLite exception.
export function manifestGuardFailure(error: unknown) {
  let current: unknown = error;
  for (let i = 0; i < 5 && current instanceof Error; i++, current = current.cause) {
    if (/import_manifest_(reservation_conflict|receipt_conflict|photo_total_conflict|photo_identity_conflict)/.test(current.message)) return true;
  }
  return false;
}

export function findManifest(env: Env, userId: string, fileSha256: string) {
  return db(env).select().from(importManifests).where(and(eq(importManifests.userId, userId), eq(importManifests.fileSha256, fileSha256))).get();
}

export async function reserveManifest(env: Env, userId: string, fileSha256: string, value: ImportManifest) {
  if (await manifestIdentity(value.recordsSha256, value.photoIdentities) !== value.manifestSha256) throw new ManifestConflict();
  const d = db(env);
  const state = async () => {
    const row = await findManifest(env, userId, fileSha256);
    if (row) {
      if (row.manifestSha256 !== value.manifestSha256 || row.recordsSha256 !== value.recordsSha256 ||
        row.photoIdentities.length !== value.photoIdentities.length ||
        row.photoIdentities.some((id, i) => id !== value.photoIdentities[i])) throw new ManifestConflict();
      return { mode: "bound" as const, manifestSha256: row.manifestSha256 };
    }
    const prior = await d.select({ manifestSha256: imports.manifestSha256 }).from(imports)
      .where(and(eq(imports.userId, userId), eq(imports.fileSha256, fileSha256), eq(imports.format, LEGACY_IMPORT_FORMAT))).get();
    if (prior) {
      if (prior.manifestSha256 !== null) throw new ManifestConflict();
      return { mode: "historical" as const };
    }
    return null;
  };
  const existing = await state();
  if (existing) return existing;
  try {
    await d.insert(importManifests).values({
      userId, fileSha256, recordsSha256: value.recordsSha256,
      manifestSha256: value.manifestSha256, photoIdentities: value.photoIdentities,
    }).onConflictDoNothing({ target: [importManifests.userId, importManifests.fileSha256] });
  } catch (error) {
    if (!manifestGuardFailure(error)) throw error;
    const winner = await state();
    if (winner) return winner;
    throw new ManifestConflict();
  }
  const winner = await state();
  if (!winner) throw new ManifestConflict();
  return winner;
}

export async function verifyRecordsManifest(env: Env, userId: string, req: FullImportRequest, supplied: string | null) {
  const row = await findManifest(env, userId, req.fileSha256);
  if (!row) {
    if (supplied !== null) throw new ManifestConflict();
    return;
  }
  if (supplied !== row.manifestSha256) throw new ManifestConflict();
  let digest: string;
  try { digest = await recordsIdentity(req); } catch { throw new ManifestConflict(); }
  if (digest !== row.recordsSha256) throw new ManifestConflict();
}
