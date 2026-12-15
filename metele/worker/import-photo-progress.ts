import type { ImportPhotoContext } from "../shared/import-schema";
import { manifestGuardFailure } from "./import-manifest";

// A reservation fixes the identity of a slot; it is not yet a receipt.
export async function claimImportPhoto(db: D1Database, userId: string, context: ImportPhotoContext, identity: string) {
  const { fileSha256, total, position } = context;
  try {
    await db.prepare("INSERT INTO import_photo_attempts (user_id,file_sha256,total) VALUES (?,?,?) ON CONFLICT(user_id,file_sha256) DO NOTHING")
      .bind(userId, fileSha256, total).run();
    const attempt = await db.prepare("SELECT total FROM import_photo_attempts WHERE user_id=? AND file_sha256=?")
      .bind(userId, fileSha256).first<{ total: number }>();
    if (attempt?.total !== total) return false;
    await db.prepare("INSERT INTO import_photo_progress (user_id,file_sha256,total,position,identity_sha256) VALUES (?,?,?,?,?) ON CONFLICT(user_id,file_sha256,position) DO NOTHING")
      .bind(userId, fileSha256, total, position, identity).run();
    const claim = await db.prepare("SELECT identity_sha256 FROM import_photo_progress WHERE user_id=? AND file_sha256=? AND position=?")
      .bind(userId, fileSha256, position).first<{ identity_sha256: string }>();
    return claim?.identity_sha256 === identity;
  } catch (error) {
    if (manifestGuardFailure(error)) return false;
    throw error;
  }
}

// Called only after the existing photo handler confirms the canonical object and its row.
export async function confirmImportPhoto(db: D1Database, userId: string, context: ImportPhotoContext, identity: string, photoId: string) {
  const row = await db.prepare("UPDATE import_photo_progress SET photo_id=? WHERE user_id=? AND file_sha256=? AND total=? AND position=? AND identity_sha256=? AND (photo_id IS NULL OR photo_id=?) RETURNING photo_id")
    .bind(photoId, userId, context.fileSha256, context.total, context.position, identity, photoId).first<{ photo_id: string }>();
  return row?.photo_id === photoId;
}

// COUNT(photo_id) excludes pending claims. This reports historical confirmations, not current R2 integrity.
export async function getImportPhotoProgress(db: D1Database, userId: string, fileSha256: string) {
  return db.prepare("SELECT a.total, COUNT(p.photo_id) AS confirmed FROM import_photo_attempts a LEFT JOIN import_photo_progress p ON p.user_id=a.user_id AND p.file_sha256=a.file_sha256 WHERE a.user_id=? AND a.file_sha256=? GROUP BY a.total")
    .bind(userId, fileSha256).first<{ total: number; confirmed: number }>();
}
