import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { avatarPhotoInput, MAX_AVATAR_URL, validAvatarPhoto } from "../../shared/avatar-photo";
import { avatarInput, validAvatar } from "../../shared/avatars";
import { profileInput, stepsPreferenceInput, type Profile, type StepsPreference } from "../../shared/profile";
import { effectiveStepsGoal } from "../../shared/salud";
import { userSettings, users } from "../db/schema";
import { type AppEnv, db } from "../session";

export const profile = new Hono<AppEnv>();

profile.get("/", async (c) => {
  const userId = c.get("userId");
  const row = await db(c.env).select({
    preferredName: users.preferredName,
    importedName: userSettings.displayName,
    googleName: users.name,
  }).from(users).leftJoin(userSettings, eq(userSettings.userId, users.id)).where(eq(users.id, userId)).get();
  if (!row) return c.json({ error: "No encontramos tu perfil." }, 404);
  const result: Profile = { preferredName: row.preferredName, inheritedName: row.importedName || row.googleName || null };
  return c.json(result);
});

profile.put("/", async (c) => {
  const parsed = profileInput.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "El nombre puede tener hasta 60 caracteres." }, 400);
  const preferredName = parsed.data.preferredName || null;
  await db(c.env).update(users).set({ preferredName }).where(eq(users.id, c.get("userId")));
  return c.json({ preferredName });
});


profile.get("/pasos", async (c) => {
  const userId = c.get("userId");
  const row = await db(c.env).select({
    preferredStepsGoal: users.preferredStepsGoal,
    importedGoal: userSettings.stepsGoal,
  }).from(users).leftJoin(userSettings, eq(userSettings.userId, users.id)).where(eq(users.id, userId)).get();
  if (!row) return c.json({ error: "No encontramos tu perfil." }, 404);
  const result: StepsPreference = {
    preferredStepsGoal: row.preferredStepsGoal,
    inheritedStepsGoal: effectiveStepsGoal(null, row.importedGoal),
    effectiveStepsGoal: effectiveStepsGoal(row.preferredStepsGoal, row.importedGoal),
  };
  return c.json(result);
});

profile.put("/pasos", async (c) => {
  const parsed = stepsPreferenceInput.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "Ingresá una cantidad entera de 1 a 200.000 pasos, o dejá el campo vacío." }, 400);
  await db(c.env).update(users).set(parsed.data).where(eq(users.id, c.get("userId")));
  return c.json(parsed.data);
});


profile.get("/avatar", async (c) => {
  const row = await db(c.env).select({ avatarId: users.avatarId, avatarPhoto: users.avatarPhoto }).from(users).where(eq(users.id, c.get("userId"))).get();
  if (!row) return c.json({ error: "No encontramos tu perfil." }, 404);
  return c.json({ avatarId: validAvatar(row.avatarId), avatarPhoto: validAvatarPhoto(row.avatarPhoto) ? row.avatarPhoto : null });
});

profile.put("/avatar", async (c) => {
  const parsed = avatarInput.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "Elegí un avatar de la galería o usá tus iniciales." }, 400);
  const avatarId = validAvatar(parsed.data.avatarId);
  await db(c.env).update(users).set({ avatarId, avatarPhoto: null }).where(eq(users.id, c.get("userId")));
  return c.json({ avatarId, avatarPhoto: null });
});


profile.put("/avatar/photo", bodyLimit({ maxSize: MAX_AVATAR_URL + 128, onError: (c) => c.json({ error: "La foto es demasiado grande." }, 413) }), async (c) => {
  const parsed = avatarPhotoInput.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "No pudimos guardar la foto preparada. Volvé a elegirla e intentá de nuevo." }, 400);
  const avatarPhoto = parsed.data.avatarPhoto;
  // One atomic update; selecting an illustration/initials later clears this field.
  await db(c.env).update(users).set({ avatarPhoto, avatarId: null }).where(eq(users.id, c.get("userId")));
  return c.json({ avatarId: null, avatarPhoto });
});
