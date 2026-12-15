import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { secureHeaders } from "hono/secure-headers";
import { fullImportRequest } from "../shared/import-schema";
import { MAX_PHOTO_REQUEST } from "../shared/progress-photo";
import { forUser } from "./data";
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

// A receipt attests only to the original records transaction, not current rows or R2 objects.
app.get("/import/:fileSha256", requireUser, async (c) => {
  const fileSha256 = c.req.param("fileSha256");
  if (!/^[0-9a-f]{64}$/.test(fileSha256)) return c.json({ error: "El identificador del respaldo no es válido." }, 400);
  const receipt = await forUser(c.env, c.get("userId")).importReceipt(fileSha256);
  return c.json({ receipt: receipt ?? null });
});

app.get("/import/:fileSha256/photos", requireUser, async (c) => {
  const fileSha256 = c.req.param("fileSha256");
  if (!/^[0-9a-f]{64}$/.test(fileSha256)) return c.json({ error: "El identificador del respaldo no es válido." }, 400);
  return c.json({ progress: await getImportPhotoProgress(c.env.DB, c.get("userId"), fileSha256) });
});

app.post(
  "/import",
  requireUser,
  bodyLimit({ maxSize: 20 * 1024 * 1024, onError: (c) => c.json({ error: "El respaldo es demasiado grande." }, 413) }),
  async (c) => {
    const parsed = fullImportRequest.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "El contenido del respaldo no es válido.", issues: parsed.error.issues.slice(0, 5) }, 400);
    return c.json(await forUser(c.env, c.get("userId")).importBackup(parsed.data));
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
