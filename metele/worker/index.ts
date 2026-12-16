import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { secureHeaders } from "hono/secure-headers";
import { fullImportRequest } from "../shared/import-schema";
import { importHash, importManifestSchema } from "../shared/import-manifest";
import { ManifestConflict, reserveManifest } from "./import-manifest";
import { MAX_PHOTO_REQUEST } from "../shared/progress-photo";
import { forUser } from "./data";
import { getNativeBackupSnapshot, getNativeBackupPhoto } from "./native-backup-export";
import { postNativeRestore } from "./native-backup-restore-route";
import { googleCallback, googleStart } from "./google";
import { coach } from "./modules/coach";
import { dieta } from "./modules/dieta";
import { gym } from "./modules/gym";
import { inicio } from "./modules/inicio";
import { progreso } from "./modules/progreso";
import { profile } from "./modules/profile";
import { salud, saludIngest } from "./modules/salud";
import { getPhoto, listPhotos, uploadPhoto } from "./photos";
import { getImportPhotoProgress } from "./import-photo-progress";
import { type AppEnv, emailAllowed, endSession, requireUser, sameOrigin, startSession, upsertUser } from "./session";

export const app = new Hono<AppEnv>().basePath("/api");

// API responses get nosniff, frame and HSTS headers; static assets get theirs from public/_headers.
app.use(secureHeaders());
// Private API results, including authentication failures and photos, must not be stored by browsers or proxies.
app.use("*", async (c, next) => { await next(); c.header("Cache-Control", "no-store"); });
app.use(sameOrigin);
app.onError((err, c) => {
  console.error(err);
  return c.json({ error: "Algo falló de nuestro lado. Revisá si se guardaron tus cambios antes de volver a intentar." }, 500);
});

app.get("/health", (c) => c.json({ ok: true }));
app.get("/auth/config", (c) => c.json({ google: Boolean(c.env.GOOGLE_CLIENT_ID), devLogin: c.env.DEV_LOGIN === "true" }));
app.get("/auth/google", googleStart);
app.get("/auth/google/callback", googleCallback);

// Local development and tests only: never enabled in wrangler.jsonc vars.
app.post("/auth/dev", async (c) => {
  const host = new URL(c.req.url).hostname;
  if (c.env.DEV_LOGIN !== "true" || !["localhost", "127.0.0.1", "example.com"].includes(host)) return c.notFound();
  const { email } = await c.req.json<{ email?: string }>();
  if (!email || !/^[^@\s]+@[^@\s]+$/.test(email) || !emailAllowed(c.env, email)) return c.json({ error: "Email inválido." }, 400);
  const userId = await upsertUser(c.env, email, null, null);
  if (!userId) return c.json({ error: "No se pudo entrar." }, 403);
  await startSession(c, userId);
  return c.json({ ok: true });
});

app.post("/auth/logout", requireUser, async (c) => {
  await endSession(c);
  return c.json({ ok: true });
});

app.get("/me", requireUser, (c) => c.json({ userId: c.get("userId") }));

app.get("/history", requireUser, async (c) => c.json(await forUser(c.env, c.get("userId")).history()));

// Authenticated export and explicit selected-record recovery.
app.get("/backup/native/snapshot", requireUser, getNativeBackupSnapshot);
app.get("/backup/native/photo/:id", requireUser, getNativeBackupPhoto);
app.post("/backup/native/restore", requireUser, postNativeRestore);

// A receipt attests only to the original records transaction, not current rows or R2 objects.
app.get("/import/:fileSha256", requireUser, async (c) => {
  const fileSha256 = c.req.param("fileSha256");
  if (!/^[0-9a-f]{64}$/.test(fileSha256)) return c.json({ error: "El identificador del respaldo no es válido." }, 400);
  const receipt = await forUser(c.env, c.get("userId")).importReceipt(fileSha256);
  return c.json({ receipt: receipt ? { counts: receipt.counts, ...(receipt.manifestSha256 === null ? {} : { manifestSha256: receipt.manifestSha256 }) } : null });
});

app.get("/import/:fileSha256/photos", requireUser, async (c) => {
  const fileSha256 = c.req.param("fileSha256");
  if (!/^[0-9a-f]{64}$/.test(fileSha256)) return c.json({ error: "El identificador del respaldo no es válido." }, 400);
  return c.json({ progress: await getImportPhotoProgress(c.env.DB, c.get("userId"), fileSha256) });
});

app.post("/import/:fileSha256/manifest", requireUser,
  bodyLimit({ maxSize: 2 * 1024 * 1024, onError: (c) => c.json({ error: "El manifiesto es demasiado grande." }, 413) }),
  async (c) => {
    const hash = importHash.safeParse(c.req.param("fileSha256"));
    const parsed = importManifestSchema.safeParse(await c.req.json().catch(() => null));
    if (!hash.success || !parsed.success) return c.json({ error: "El manifiesto del respaldo no es válido." }, 400);
    try {
      return c.json(await reserveManifest(c.env, c.get("userId"), hash.data, parsed.data));
    } catch (error) {
      if (error instanceof ManifestConflict) return c.json({ error: error.message, code: "manifest_conflict" }, 409);
      throw error;
    }
  },
);

app.post(
  "/import",
  requireUser,
  bodyLimit({ maxSize: 20 * 1024 * 1024, onError: (c) => c.json({ error: "El respaldo es demasiado grande." }, 413) }),
  async (c) => {
    const raw = await c.req.json().catch(() => null);
    const parsed = fullImportRequest.safeParse(raw);
    if (!parsed.success) return c.json({ error: "El contenido del respaldo no es válido.", issues: parsed.error.issues.slice(0, 5) }, 400);
    const supplied = importHash.optional().safeParse(raw?.manifestSha256);
    if (!supplied.success) return c.json({ error: "El identificador del manifiesto no es válido." }, 400);
    try {
      return c.json(await forUser(c.env, c.get("userId")).importBackup(parsed.data, supplied.data ?? null));
    } catch (error) {
      if (error instanceof ManifestConflict) return c.json({ error: error.message, code: "manifest_conflict" }, 409);
      throw error;
    }
  },
);

app.post("/photos", requireUser, bodyLimit({ maxSize: MAX_PHOTO_REQUEST, onError: (c) => c.json({ error: "La solicitud de foto es demasiado grande." }, 413) }), uploadPhoto);
app.get("/photos", requireUser, listPhotos);
app.get("/photos/:id", requireUser, getPhoto);

for (const [path, mod] of Object.entries({ inicio, dieta, gym, salud, progreso, coach, perfil: profile })) {
  app.use(`/${path}/*`, requireUser);
  app.route(`/${path}`, mod);
}

app.route("/ingest/health", saludIngest);

app.notFound((c) => c.json({ error: "No existe." }, 404));

export default app;
