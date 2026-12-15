import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { profileInput, type Profile } from "../../shared/profile";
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
