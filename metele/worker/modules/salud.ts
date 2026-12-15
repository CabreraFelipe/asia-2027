import { and, between, desc, eq, isNotNull, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { bodyInput, effectiveStepsGoal, haePayload, parseHealthExport, rangeQuery } from "../../shared/salud";
import { chunk } from "../data";
import { bodyMeasurements, dailyLogs, healthDaily, healthTokens, userSettings, users } from "../db/schema";
import { type AppEnv, db, emailAllowed } from "../session";

const sha256 = async (s: string) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");

const firstIssue = (e: { issues: { message: string }[] }) => e.issues[0]?.message ?? "Datos inválidos.";

const BODY_COLS = {
  date: bodyMeasurements.date, weight: bodyMeasurements.weight, fat: bodyMeasurements.fat, fatMass: bodyMeasurements.fatMass,
  muscle: bodyMeasurements.muscle, skeletal: bodyMeasurements.skeletal, visceral: bodyMeasurements.visceral, water: bodyMeasurements.water,
  protein: bodyMeasurements.protein, bmr: bodyMeasurements.bmr, waist: bodyMeasurements.waist, hip: bodyMeasurements.hip,
  chest: bodyMeasurements.chest, arm: bodyMeasurements.arm, thigh: bodyMeasurements.thigh, bmi: bodyMeasurements.bmi,
  bone: bodyMeasurements.bone, bodyAge: bodyMeasurements.bodyAge, bodyScore: bodyMeasurements.bodyScore,
};

// Mounted at /api/salud behind requireUser: c.get("userId") is always set. Every query must filter by it.
export const salud = new Hono<AppEnv>()
  .get("/body", async (c) => {
    const rows = await db(c.env).select(BODY_COLS).from(bodyMeasurements).where(eq(bodyMeasurements.userId, c.get("userId"))).orderBy(desc(bodyMeasurements.date)).limit(60);
    return c.json({ bodies: rows });
  })
  .put("/body/:date", async (c) => {
    const parsed = bodyInput.safeParse({ ...(await c.req.json().catch(() => ({}))), date: c.req.param("date") });
    if (!parsed.success) return c.json({ error: firstIssue(parsed.error) }, 400);
    // Every optional field not sent is cleared: the form always sends the whole weigh-in.
    const fields = Object.fromEntries(Object.keys(BODY_COLS).map((k) => [k, (parsed.data as Record<string, unknown>)[k] ?? null])) as typeof parsed.data;
    await db(c.env)
      .insert(bodyMeasurements)
      .values({ ...fields, id: crypto.randomUUID(), userId: c.get("userId") })
      .onConflictDoUpdate({ target: [bodyMeasurements.userId, bodyMeasurements.date], set: { ...fields, importId: null } });
    return c.json({ ok: true });
  })
  .delete("/body/:date", async (c) => {
    const res = await db(c.env).delete(bodyMeasurements).where(and(eq(bodyMeasurements.userId, c.get("userId")), eq(bodyMeasurements.date, c.req.param("date"))));
    return res.meta.changes ? c.json({ ok: true }) : c.json({ error: "No hay pesaje para esa fecha." }, 404);
  })
  .get("/daily", async (c) => {
    const q = rangeQuery.safeParse(c.req.query());
    if (!q.success) return c.json({ error: firstIssue(q.error) }, 400);
    const d = db(c.env);
    const userId = c.get("userId");
    const [health, manual] = await d.batch([
      d.select({ date: healthDaily.date, metric: healthDaily.metric, value: healthDaily.value, unit: healthDaily.unit, updatedAt: healthDaily.updatedAt })
        .from(healthDaily).where(and(eq(healthDaily.userId, userId), between(healthDaily.date, q.data.from, q.data.to))),
      d.select({ date: dailyLogs.date, steps: dailyLogs.steps }).from(dailyLogs)
        .where(and(eq(dailyLogs.userId, userId), between(dailyLogs.date, q.data.from, q.data.to), isNotNull(dailyLogs.steps))),
    ]);
    // Match Inicio: synced daily totals take precedence, even when zero; manual fills missing dates only.
    const synced = new Set(health.filter((r) => r.metric === "step_count").map((r) => r.date));
    const rows = [...health.map((r) => ({ ...r, source: "health" as const })), ...manual.flatMap((r) => r.steps != null && !synced.has(r.date) ? [{ date: r.date, metric: "step_count", value: r.steps, unit: "pasos", updatedAt: null, source: "manual" as const }] : [])]
      .sort((a, b) => a.date.localeCompare(b.date) || a.metric.localeCompare(b.metric));
    const s = await d.select({ stepsGoal: userSettings.stepsGoal, preferred: users.preferredStepsGoal }).from(users).leftJoin(userSettings, eq(userSettings.userId, users.id)).where(eq(users.id, userId)).get();
    return c.json({ rows, stepsGoal: effectiveStepsGoal(s?.preferred, s?.stepsGoal) });
  })
  .get("/token", async (c) => {
    const t = await db(c.env).select({ createdAt: healthTokens.createdAt }).from(healthTokens).where(eq(healthTokens.userId, c.get("userId"))).get();
    return c.json({ exists: Boolean(t), createdAt: t?.createdAt ?? null });
  })
  .post("/token", async (c) => {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const token = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const tokenHash = await sha256(token);
    const createdAt = new Date();
    await db(c.env)
      .insert(healthTokens)
      .values({ userId: c.get("userId"), tokenHash, createdAt })
      .onConflictDoUpdate({ target: healthTokens.userId, set: { tokenHash, createdAt } });
    return c.json({ token, createdAt }); // the only time the plain token leaves the server
  });

const MAX_BYTES = 2 * 1024 * 1024;

// Mounted at /api/ingest/health WITHOUT cookie auth: authenticate with the per-user bearer token (health_tokens).
export const saludIngest = new Hono<AppEnv>().post(
  "/",
  bodyLimit({ maxSize: MAX_BYTES, onError: (c) => c.json({ error: "El envío supera los 2 MB. Exportá menos días por vez." }, 413) }),
  async (c) => {
    const token = c.req.header("Authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
    const d = db(c.env);
    const owner = token ? await d.select({ userId: healthTokens.userId }).from(healthTokens).where(eq(healthTokens.tokenHash, await sha256(token))).get() : undefined;
    if (!owner) return c.json({ error: "Clave de Apple Health inválida. Generá una nueva en Metele." }, 401);
    const userId = owner.userId; // the token hash is the only source of identity here
    const who = await d.select({ email: users.email }).from(users).where(eq(users.id, userId)).get();
    if (!who || !emailAllowed(c.env, who.email)) return c.json({ error: "Tu invitación a Metele ya no está activa." }, 401);

    const parsed = haePayload.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "Formato no reconocido. En Health Auto Export elegí JSON." }, 400);
    const { rows, skipped } = parseHealthExport(parsed.data);

    const now = new Date();
    const health = rows.map((r) => ({ ...r, id: crypto.randomUUID(), userId, source: "health-auto-export", updatedAt: now }));
    const weights = rows.filter((r) => r.metric === "weight_body_mass").map((r) => ({ id: crypto.randomUUID(), userId, date: r.date, weight: r.value }));
    const ops: BatchItem<"sqlite">[] = [
      ...chunk(health, 9).map((part) =>
        d.insert(healthDaily).values(part).onConflictDoUpdate({
          target: [healthDaily.userId, healthDaily.date, healthDaily.metric],
          set: { value: sql`excluded.value`, unit: sql`excluded.unit`, source: sql`excluded.source`, updatedAt: sql`excluded.updated_at` },
        }),
      ),
      // A manual or imported weigh-in for that day always wins.
      ...chunk(weights, 5).map((part) => d.insert(bodyMeasurements).values(part).onConflictDoNothing()),
    ];
    if (ops.length) await d.batch(ops as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]]);
    return c.json({ ok: true, saved: rows.length, skipped });
  },
);
