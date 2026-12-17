import { and, desc, eq, lte, sql } from "drizzle-orm";
import { Hono } from "hono";
import { validAvatar } from "../../shared/avatars";
import { validAvatarPhoto } from "../../shared/avatar-photo";
import { day, pickTarget, rnd, intakeSummary } from "../../shared/dieta";
import { baseTarget } from "../../shared/meta";
import { coachDay } from "../../shared/coach-context";
import { daysBetween, type InicioToday } from "../../shared/inicio";
import { effectiveStepsGoal } from "../../shared/salud";
import { uniquePrimary } from "../../shared/progreso";
import {
  bodyMeasurements, dailyLogs, foodEntries, goals, healthDaily, nutritionPlans, userSettings, users, workoutSessions,
} from "../db/schema";
import { type AppEnv, db } from "../session";
import { withVerifiedDeclaration } from "../intake-history";

// Mounted at /api/inicio behind requireUser: c.get("userId") is always set. Every query must filter by it.
export const inicio = new Hono<AppEnv>();

// Same check as V10.6 dayOK: a real calendar day (2026-02-30 is not).
const validDay = (d: string | null | undefined): d is string => !!d && day.safeParse(d).success && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;

// `date` is the client's local day: "today" is never the server's UTC date.
inicio.get("/today", async (c) => {
  const date = c.req.query("date");
  if (!validDay(date)) return c.json({ error: "Fecha inválida." }, 400);
  const userId = c.get("userId");
  const d = db(c.env);

  const [settingsRows, userRows, plans, foods, logRows, stepRows, latestRows, priorRows, sessionRows, goalRows, loggedLogs, loggedFoods, targetWeightRows] = await d.batch([
    d.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1),
    d.select({
      name: users.name,
      preferredName: users.preferredName,
      preferredStepsGoal: users.preferredStepsGoal,
      avatarId: users.avatarId,
      avatarPhoto: users.avatarPhoto,
      has: sql<number>`exists(select 1 from body_measurements where user_id = ${userId}) or exists(select 1 from daily_logs where user_id = ${userId})
        or exists(select 1 from food_entries where user_id = ${userId}) or exists(select 1 from workout_sessions where user_id = ${userId})
        or exists(select 1 from goals where user_id = ${userId})`,
    }).from(users).where(eq(users.id, userId)).limit(1),
    d.select({ id: nutritionPlans.id, name: nutritionPlans.name, calories: nutritionPlans.calories, protein: nutritionPlans.protein, fat: nutritionPlans.fat })
      .from(nutritionPlans).where(eq(nutritionPlans.userId, userId)).orderBy(desc(nutritionPlans.created), desc(sql`rowid`)),
    d.select({ kcal: foodEntries.kcal, protein: foodEntries.protein, carbs: foodEntries.carbs, fat: foodEntries.fat, fiber: foodEntries.fiber })
      .from(foodEntries).where(and(eq(foodEntries.userId, userId), eq(foodEntries.date, date))),
    d.select().from(dailyLogs).where(and(eq(dailyLogs.userId, userId), eq(dailyLogs.date, date))).limit(1),
    d.select({ value: healthDaily.value }).from(healthDaily)
      .where(and(eq(healthDaily.userId, userId), eq(healthDaily.date, date), eq(healthDaily.metric, "step_count"))).limit(1),
    d.select({ date: bodyMeasurements.date, weight: bodyMeasurements.weight }).from(bodyMeasurements)
      .where(and(eq(bodyMeasurements.userId, userId), lte(bodyMeasurements.date, date))).orderBy(desc(bodyMeasurements.date)).limit(1),
    // The weigh-in on or before (latest weigh-in − 7 days).
    d.select({ date: bodyMeasurements.date, weight: bodyMeasurements.weight }).from(bodyMeasurements)
      .where(and(
        eq(bodyMeasurements.userId, userId),
        lte(bodyMeasurements.date, sql`(select date(max(date), '-7 days') from body_measurements where user_id = ${userId} and date <= ${date})`),
      ))
      .orderBy(desc(bodyMeasurements.date)).limit(1),
    d.select({ date: workoutSessions.date, name: workoutSessions.name }).from(workoutSessions)
      .where(and(eq(workoutSessions.userId, userId), lte(workoutSessions.date, date))).orderBy(desc(workoutSessions.date)).limit(1),
    d.select({ title: goals.title, target: goals.target, startDate: goals.startDate, deadline: goals.deadline, status: goals.status, isPrimary: goals.isPrimary }).from(goals)
      .where(and(eq(goals.userId, userId), eq(goals.isPrimary, true))),
    // V10.6 v44.js "días registrados": adherence, closed intake, vacation activity, kcal/protein or sleep. V12 also counts any food row.
    d.select({ date: dailyLogs.date }).from(dailyLogs).where(and(
      eq(dailyLogs.userId, userId), lte(dailyLogs.date, date),
      sql`(adherence is not null or intake_kcal is not null or protein_g is not null or sleep is not null
        or json_extract(extra, '$.intakeComplete') = 1 or json_extract(extra, '$.vacActivity44') = 1)`,
    )),
    d.selectDistinct({ date: foodEntries.date }).from(foodEntries).where(and(eq(foodEntries.userId, userId), lte(foodEntries.date, date))),
    d.select({ weight: bodyMeasurements.weight }).from(bodyMeasurements).where(and(eq(bodyMeasurements.userId, userId), lte(bodyMeasurements.date, coachDay()))).orderBy(desc(bodyMeasurements.date)).limit(1),
  ]);

  const settings = settingsRows[0];
  const log = logRows[0];
  const latest = latestRows[0];
  const prior = priorRows[0];
  const session = sessionRows[0];
  const goal = uniquePrimary(goalRows);

  const t = pickTarget(plans, settings, baseTarget(settings, targetWeightRows[0]?.weight)).target;
  const target = t && { calories: t.calories, protein: t.protein, source: t.source, origin: t.origin, planName: t.planName };
  const intake = intakeSummary(foods, await withVerifiedDeclaration(c.env, userId, date, log));

  const health = stepRows[0]?.value;
  const from = goal?.startDate && validDay(goal.startDate) ? goal.startDate : null;
  const to = goal?.deadline && validDay(goal.deadline) && goal.deadline < date ? goal.deadline : date;

  const body: InicioToday = {
    date,
    displayName: userRows[0]?.preferredName || settings?.displayName || userRows[0]?.name || null,
    avatarId: validAvatar(userRows[0]?.avatarId),
    avatarPhoto: validAvatarPhoto(userRows[0]?.avatarPhoto) ? userRows[0]!.avatarPhoto : null,
    empty: !userRows[0]?.has,
    weight: latest
      ? { date: latest.date, kg: latest.weight, deltaKg: prior ? rnd(latest.weight - prior.weight) : null, vsDate: prior?.date ?? null }
      : null,
    nutrition: { kcal: intake.kcal.value ?? 0, protein: intake.protein.value ?? 0, foods: intake.foods, intake, target },
    steps: {
      value: health ?? log?.steps ?? null,
      source: health != null ? "health" : log?.steps != null ? "manual" : null,
      goal: effectiveStepsGoal(userRows[0]?.preferredStepsGoal, settings?.stepsGoal),
    },
    checkin: !!log && [log.adherence, log.steps, log.energy, log.sleep, log.recovery, log.notes].some((v) => v != null),
    lastWorkout: session ? { date: session.date, name: session.name, daysAgo: daysBetween(session.date, date) } : null,
    goal: goal
      ? { title: goal.title, target: goal.target, deadline: goal.deadline, daysLeft: goal.deadline && validDay(goal.deadline) ? daysBetween(date, goal.deadline) : null }
      : null,
    loggedDays: { count: new Set([...loggedLogs, ...loggedFoods].map((r) => r.date).filter((x) => (!from || x >= from) && x <= to)).size, from, to },
  };
  return c.json(body);
});
