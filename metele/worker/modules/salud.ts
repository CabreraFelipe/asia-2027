import { and, between, desc, eq, isNotNull } from "drizzle-orm";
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
      .onConflictDoUpdate({ target: [bodyMeasurements.userId, bodyMeasurements.date], set: { ...fields, importId: null, healthObservedAt: null } });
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

    const now = Date.now();
    const weights = rows.filter((r) => r.metric === "weight_body_mass");
    // Body writes precede health writes within a single D1 transaction. Compare with
    // the previous synchronized value, never infer ownership from equal weights alone.
    // If a previously synchronized body row was deleted, don't recreate it.
    const bodyOps = chunk(weights, 9).map((part) => c.env.DB.prepare(`
      WITH incoming(id,user_id,date,weight,health_observed_at) AS (VALUES ${part.map(() => "(?,?,?,?,?)").join(",")})
      INSERT INTO body_measurements(id,user_id,date,weight,health_observed_at)
      SELECT i.id,i.user_id,i.date,i.weight,i.health_observed_at FROM incoming i
      WHERE (EXISTS (SELECT 1 FROM body_measurements b WHERE b.user_id=i.user_id AND b.date=i.date)
        OR NOT EXISTS (SELECT 1 FROM health_daily h WHERE h.user_id=i.user_id AND h.date=i.date AND h.metric='weight_body_mass'))
      ON CONFLICT(user_id,date) DO UPDATE SET weight=excluded.weight,health_observed_at=excluded.health_observed_at
      WHERE body_measurements.import_id IS NULL
        AND body_measurements.health_observed_at < excluded.health_observed_at
        AND body_measurements.fat IS NULL AND body_measurements.fat_mass IS NULL AND body_measurements.muscle IS NULL
        AND body_measurements.skeletal IS NULL AND body_measurements.visceral IS NULL AND body_measurements.water IS NULL
        AND body_measurements.protein IS NULL AND body_measurements.bmr IS NULL AND body_measurements.waist IS NULL
        AND body_measurements.hip IS NULL AND body_measurements.chest IS NULL AND body_measurements.arm IS NULL
        AND body_measurements.thigh IS NULL AND body_measurements.bmi IS NULL AND body_measurements.bone IS NULL
        AND body_measurements.body_age IS NULL AND body_measurements.body_score IS NULL
        AND EXISTS (SELECT 1 FROM health_daily h WHERE h.user_id=body_measurements.user_id
          AND h.date=body_measurements.date AND h.metric='weight_body_mass'
          AND h.observed_at=body_measurements.health_observed_at AND h.value=body_measurements.weight)
      `).bind(...part.flatMap((r) => [crypto.randomUUID(), userId, r.date, r.value, r.observedAt ?? null])));
    // A daily aggregate's interval timestamp isn't its export time. Preserve the
    // established replace-on-sync contract for non-weight metrics.
    const healthOps = chunk(rows, 9).map((part) => c.env.DB.prepare(`
      INSERT INTO health_daily(id,user_id,date,metric,value,unit,source,updated_at,observed_at)
      VALUES ${part.map(() => "(?,?,?,?,?,?,?,?,?)").join(",")}
      ON CONFLICT(user_id,date,metric) DO UPDATE SET value=excluded.value,unit=excluded.unit,
        source=excluded.source,updated_at=excluded.updated_at,observed_at=excluded.observed_at
      WHERE health_daily.metric <> 'weight_body_mass'
        OR (excluded.observed_at IS NOT NULL AND (health_daily.observed_at IS NULL OR excluded.observed_at > health_daily.observed_at))
      RETURNING id
      `).bind(...part.flatMap((r) => [crypto.randomUUID(), userId, r.date, r.metric, r.value, r.unit, "health-auto-export", now, r.observedAt ?? null])));
    const ops = [...bodyOps, ...healthOps];
    const result = ops.length ? await c.env.DB.batch(ops) : [];
    // Revision triggers can add to D1's meta.changes. Count only returned health rows.
    const saved = result.slice(bodyOps.length).reduce((n, r) => n + r.results.length, 0);
    return c.json({ ok: true, saved, skipped: skipped + rows.length - saved });
  },
);
