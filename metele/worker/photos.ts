import { and, desc, eq } from "drizzle-orm";
import type { Context } from "hono";
import { importPhotoContext, photoUpload } from "../shared/import-schema";
import { sha256Hex } from "../shared/backup-crypto";
import { decodePhoto } from "../shared/progress-photo";
import { photos } from "./db/schema";
import { claimImportPhoto, confirmImportPhoto } from "./import-photo-progress";
import { type AppEnv, db } from "./session";

// A receipt alone does not prove the R2 object exists or still contains the original bytes.
// Re-upload may repair only the canonical object for the authenticated user's exact photo.
async function ensureObject(bucket: R2Bucket, key: string, type: string, bytes: Uint8Array) {
  const head = await bucket.head(key);
  if (head && head.size === bytes.length && head.httpMetadata?.contentType === type) {
    const obj = await bucket.get(key);
    if (obj && obj.size === bytes.length && obj.httpMetadata?.contentType === type) {
      const current = new Uint8Array(await obj.arrayBuffer());
      if (current.length === bytes.length && current.every((b, i) => b === bytes[i])) return false;
    } else if (obj) {
      await obj.body.cancel();
    }
  }
  const written = await bucket.put(key, bytes, { httpMetadata: { contentType: type } });
  if (!written || written.size !== bytes.length) throw new Error("No pudimos confirmar el archivo de la foto.");
  return true;
}

// Idempotent per (user, upload key): re-uploading the same photo for the same day/view returns the existing row.
export async function uploadPhoto(c: Context<AppEnv>) {
  const parsed = photoUpload.extend({ importContext: importPhotoContext.optional() }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "La foto no es válida." }, 400);
  const { dataUrl, importContext, ...meta } = parsed.data;
  const image = decodePhoto(dataUrl);
  if (!image) return c.json({ error: "La imagen no es válida, no es compatible o supera los límites de tamaño." }, 400);
  const { type, bytes } = image;
  const sha256 = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const userId = c.get("userId");
  const d = db(c.env);
  const uploadKey = [meta.kind, meta.date ?? "", meta.view ?? "", meta.exerciseName ?? "", sha256].join("|");
  const r2Key = `u/${userId}/${sha256}.${type.split("/")[1]}`;
  // Bind a slot to exact metadata and bytes before touching R2. The original upload key is retained.
  const identity = importContext ? await sha256Hex(JSON.stringify([meta.kind, meta.date, meta.view, meta.exerciseName, sha256, type, bytes.length])) : null;
  if (importContext && identity && !await claimImportPhoto(c.env.DB, userId, importContext, identity)) {
    return c.json({ error: "El avance de este respaldo no coincide con la foto. Conservá el archivo original." }, 409);
  }
  const confirm = async (id: string) => !importContext || (identity !== null && await confirmImportPhoto(c.env.DB, userId, importContext, identity, id));
  const lookup = () => d.select().from(photos).where(and(eq(photos.userId, userId), eq(photos.uploadKey, uploadKey))).get();
  const confirmExisting = async (row: NonNullable<Awaited<ReturnType<typeof lookup>>>) => {
    if (row.r2Key !== r2Key || row.sha256 !== sha256 || row.bytes !== bytes.length || row.contentType !== type ||
      row.kind !== meta.kind || row.date !== meta.date || row.view !== meta.view || row.exerciseName !== meta.exerciseName) {
      return c.json({ error: "La foto existente no coincide con el respaldo. Conservá el archivo original." }, 409);
    }
    const repaired = await ensureObject(c.env.PHOTOS, r2Key, type, bytes);
    if (!await confirm(row.id)) return c.json({ error: "No pudimos registrar el avance de la foto. Volvé a intentar." }, 409);
    return c.json({ id: row.id, already: true, ...(repaired ? { repaired: true } : {}) });
  };
  const found = await lookup();
  if (found) return confirmExisting(found);
  // A previous attempt may have written the object without committing the row.
  await ensureObject(c.env.PHOTOS, r2Key, type, bytes);
  const id = crypto.randomUUID();
  const inserted = await d.insert(photos).values({ id, userId, ...meta, r2Key, contentType: type, bytes: bytes.length, sha256, uploadKey })
    .onConflictDoNothing({ target: [photos.userId, photos.uploadKey] }).returning({ id: photos.id });
  if (inserted.length) {
    if (!await confirm(id)) return c.json({ error: "No pudimos registrar el avance de la foto. Volvé a intentar." }, 409);
    return c.json({ id, already: false });
  }
  const winner = await lookup();
  if (!winner) return c.json({ error: "No pudimos confirmar la foto. Volvé a intentar." }, 409);
  return confirmExisting(winner);
}

export async function listPhotos(c: Context<AppEnv>) {
  const rows = await db(c.env)
    .select({ id: photos.id, date: photos.date, view: photos.view, kind: photos.kind, exerciseName: photos.exerciseName })
    .from(photos)
    .where(eq(photos.userId, c.get("userId")))
    .orderBy(desc(photos.date));
  return c.json({ photos: rows });
}

export async function getPhoto(c: Context<AppEnv>) {
  const row = await db(c.env)
    .select({ r2Key: photos.r2Key, contentType: photos.contentType })
    .from(photos)
    .where(and(eq(photos.id, c.req.param("id")!), eq(photos.userId, c.get("userId"))))
    .get();
  if (!row) return c.json({ error: "No existe." }, 404);
  const obj = await c.env.PHOTOS.get(row.r2Key);
  if (!obj) return c.json({ error: "No existe." }, 404);
  return new Response(obj.body, { headers: { "content-type": row.contentType, "cache-control": "private, no-cache", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'" } });
}
