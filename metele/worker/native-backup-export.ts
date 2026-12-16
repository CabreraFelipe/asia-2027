import type { Context } from "hono";
import { ACCOUNT_HEADER } from "../shared/account";
import { checkNativeOpaqueData, NativeOpaqueDataError } from "../shared/native-backup-opaque-data";
import { NATIVE_SNAPSHOT_FILE_MAX } from "../shared/native-backup-payload";
import { captureNativeSnapshot, SnapshotError } from "./native-backup-snapshot";
import type { AppEnv } from "./session";
import { readVerifiedNativePhoto } from "./native-backup-photos";

// Must run behind requireUser. The expected-account header is a stale-UI guard,
// never an alternative credential. No caller-controlled user ID or storage path.
export async function getNativeBackupSnapshot(c: Context<AppEnv>) {
  const userId = c.get("userId");
  if (c.req.header(ACCOUNT_HEADER) !== userId) {
    return c.json({ error: "La cuenta cambió. Volvé a abrir metele.", code: "account_changed" }, 409);
  }
  try {
    const snapshot = await captureNativeSnapshot(c.env.DB, userId);
    checkNativeOpaqueData(snapshot);
    const text = JSON.stringify(snapshot);
    if (new TextEncoder().encode(text).length > NATIVE_SNAPSHOT_FILE_MAX) {
      return c.json({ error: "El respaldo supera el límite de datos de esta versión." }, 413);
    }
    return c.body(text, 200, { "Content-Type": "application/json; charset=UTF-8", "Cache-Control": "no-store" });
  } catch (error) {
    // No snapshot data or database exception details in logs or the response.
    if (error instanceof NativeOpaqueDataError) return c.json({ error: error.message, code: "backup_data_review" }, 409);
    if (error instanceof SnapshotError) return c.json({ error: error.message }, 409);
    return c.json({ error: "No pudimos preparar el respaldo. Volvé a intentar." }, 500);
  }
}

// A fresh authenticated request for every image; never accept storage keys from clients.
export async function getNativeBackupPhoto(c: Context<AppEnv>) {
  const userId = c.get("userId");
  if (c.req.header(ACCOUNT_HEADER) !== userId) {
    return c.json({ error: "La cuenta cambió. Volvé a abrir metele.", code: "account_changed" }, 409);
  }
  try {
    const id = c.req.param("id");
    const row = await c.env.DB.prepare("SELECT id,sha256,content_type,bytes FROM photos WHERE user_id=? AND id=?")
      .bind(userId, id).first<Record<string, unknown>>();
    if (!row) return c.json({ error: "No existe." }, 404);
    const { meta, data } = await readVerifiedNativePhoto(c.env, userId, row);
    return new Response(data, { headers: {
      "Content-Type": meta.content_type, "Cache-Control": "no-store",
      "Content-Length": String(meta.bytes), "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    } });
  } catch (error) {
    if (error instanceof SnapshotError) return c.json({ error: error.message }, 409);
    return c.json({ error: "No pudimos preparar la foto del respaldo. Volvé a intentar." }, 500);
  }
}
