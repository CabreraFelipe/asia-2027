import { and, eq } from "drizzle-orm";
import type { Hono } from "hono";
import {
  advanceGymPlan, GYM_PLAN_KEY, gymPlanDay, gymPlanOf, gymPlanUpdate, gymToday, newGymPlan, planRoutineIds, type PlanAssignment,
} from "../../shared/gym-plan";
import { routines } from "../db/schema";
import { type AppEnv, db } from "../session";

// Keep the plan in account-backed preferences, included in native backups.
// Work on the raw JSON so a concurrent write cannot erase unrelated preferences.
async function currentSettings(env: Env, userId: string) {
  const row = await env.DB.prepare("SELECT prefs FROM user_settings WHERE user_id=?").bind(userId).first<{ prefs: string | null }>();
  let value: unknown;
  try { value = row?.prefs == null ? {} : JSON.parse(row.prefs); }
  catch { return { row, prefs: null, plan: null }; }
  const prefs = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
  return { row, prefs, plan: gymPlanOf(value) };
}
async function activeRoutines(env: Env, userId: string) {
  const rows = await db(env).select({ id: routines.id }).from(routines).where(and(eq(routines.userId, userId), eq(routines.archived, false)));
  return new Set(rows.map(row => row.id));
}

// Prepare only, never write here. The session batch guards the current
// plan JSON and active origin again under the same transaction's write lock.
export async function prepareGymPlanAdvance(env: Env, userId: string, assignment: PlanAssignment, routineId: string | undefined, date: string) {
  if (routineId !== assignment.routineId || date !== assignment.day) return null;
  const current = await currentSettings(env, userId);
  if (!current.plan || typeof current.row?.prefs !== "string") return null;
  const next = advanceGymPlan(current.plan, assignment, await activeRoutines(env, userId));
  if (!next) return null;
  // Configuration editors opened before this completion must not reset progress.
  return { previousPrefs: current.row.prefs, next: { ...next, revision: crypto.randomUUID() } };
}

export function registerGymPlan(gym: Hono<AppEnv>) {
  gym.get("/plan", async c => {
    const day = gymPlanDay.safeParse(c.req.query("day"));
    if (!day.success) return c.json({ error: "Revisá la fecha." }, 400);
    const userId = c.get("userId");
    const settings = await currentSettings(c.env, userId);
    if (settings.plan === null) return c.json({ error: "Revisá tu planificación antes de seguir.", code: "gym_plan_invalid" }, 409);
    const active = await activeRoutines(c.env, userId);
    return c.json({ plan: settings.plan ?? null, today: gymToday(settings.plan, day.data, active) });
  });

  gym.put("/plan", async c => {
    const parsed = gymPlanUpdate.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "Revisá cómo querés organizar tus rutinas." }, 400);
    const { config, expectedRevision } = parsed.data, userId = c.get("userId");
    const concurrent = () => c.json({ error: "Tu planificación cambió. Volvé a abrirla.", code: "gym_plan_changed" }, 409);
    const current = await currentSettings(c.env, userId);
    if (current.plan === null || !current.prefs) return c.json({ error: "No pudimos leer tu planificación sin perder otros datos.", code: "gym_plan_invalid" }, 409);
    if ((current.plan?.revision ?? null) !== expectedRevision) return concurrent();
    if (config) {
      const active = await activeRoutines(c.env, userId);
      if (planRoutineIds(config).some(id => !active.has(id))) return c.json({ error: "Elegí rutinas activas de tu cuenta." }, 422);
    }
    // Reorganizing after a workout must not reopen a day already completed.
    const plan = config ? newGymPlan(config, crypto.randomUUID(), current.plan?.lastDoneDay ?? null) : null;
    if (!config && !current.plan) return c.json({ plan: null });
    const next = { ...current.prefs };
    if (plan) next[GYM_PLAN_KEY] = plan;
    else delete next[GYM_PLAN_KEY];
    const raw = JSON.stringify(next);
    const write = current.row
      ? await c.env.DB.prepare("UPDATE user_settings SET prefs=? WHERE user_id=? AND prefs IS ?").bind(raw, userId, current.row.prefs).run()
      : await c.env.DB.prepare("INSERT INTO user_settings(user_id,prefs) VALUES (?,?) ON CONFLICT(user_id) DO NOTHING").bind(userId, raw).run();
    if (write.meta.changes !== 1) return concurrent();
    return c.json({ plan });
  });
}
