import type { Context } from "hono";
import { ACCOUNT_HEADER } from "../shared/account";
import { NATIVE_SNAPSHOT_FILE_MAX } from "../shared/native-backup-payload";
import { captureNativeSnapshot, SnapshotError } from "./native-backup-snapshot";
import type { AppEnv } from "./session";

// Must run behind requireUser. The expected-account header is a stale-UI guard,
// never an alternative credential. No caller-controlled user ID or storage path.
export async function getNativeBackupSnapshot(c: Context<AppEnv>) {
  const userId = c.get("userId");
  if (c.req.header(ACCOUNT_HEADER) !== userId) {
    return c.json({ error: "La cuenta cambió. Volvé a abrir metele.", code: "account_changed" }, 409);
  }
  try {
    const snapshot = await captureNativeSnapshot(c.env.DB, userId);
    const text = JSON.stringify(snapshot);
    if (new TextEncoder().encode(text).length > NATIVE_SNAPSHOT_FILE_MAX) {
      return c.json({ error: "El respaldo supera el límite de datos de esta versión." }, 413);
    }
    return c.body(text, 200, { "Content-Type": "application/json; charset=UTF-8", "Cache-Control": "no-store" });
  } catch (error) {
    // No snapshot data or database exception details in logs or the response.
    if (error instanceof SnapshotError) return c.json({ error: error.message }, 409);
    return c.json({ error: "No pudimos preparar el respaldo. Volvé a intentar." }, 500);
  }
}
