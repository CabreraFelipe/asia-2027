import { and, asc, eq, isNotNull, ne, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import {
  goalInput, isClosed, movingAverage, project, targetKg, topLoadPRs, topPRs, weeklyAdherence, weeklyTraining, uniquePrimary, weightGoalView, weightGoalIssue,
} from "../../shared/progreso";
import { bodyMeasurements, dailyLogs, exercises, goals, userSettings, workoutSessions, workoutSets } from "../db/schema";
import { coachDay } from "../../shared/coach-context";
import { type AppEnv, db } from "../session";

const firstIssue = (e: { issues: { message: string }[] }) => e.issues[0]?.message ?? "Datos inválidos.";
const todayQuery = z.object({ today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida (AAAA-MM-DD).").optional() });

const GOAL_COLS = {
  id: goals.id, legacyRef: goals.legacyRef, title: goals.title, kind: goals.kind, target: goals.target, targetWeightKg: goals.targetWeightKg, motivation: goals.motivation,
  startDate: goals.startDate, deadline: goals.deadline, status: goals.status, closedOn: goals.closedOn, result: goals.result, isPrimary: goals.isPrimary,
};
type Goal = { status: string; isPrimary: boolean; closedOn: string | null };
// Primary first, then open goals, then closed ones newest first.
const order = (a: Goal, b: Goal) =>
  Number(b.isPrimary) - Number(a.isPrimary) || Number(isClosed(a.status)) - Number(isClosed(b.status)) || (b.closedOn ?? "").localeCompare(a.closedOn ?? "");

// Mounted at /api/progreso behind requireUser: c.get("userId") is always set. Every query must filter by it.
export const progreso = new Hono<AppEnv>()
  .get("/summary", async (c) => {
    const q = todayQuery.safeParse(c.req.query());
    if (!q.success) return c.json({ error: firstIssue(q.error) }, 400);
    const today = q.data.today ?? new Date().toISOString().slice(0, 10);
    const userId = c.get("userId");
    const d = db(c.env);
    const [bodies, settings, goalRows, logs, sets] = await d.batch([
      d.select({ date: bodyMeasurements.date, weight: bodyMeasurements.weight, fat: bodyMeasurements.fat, fatMass: bodyMeasurements.fatMass, muscle: bodyMeasurements.muscle, waist: bodyMeasurements.waist })
        .from(bodyMeasurements).where(eq(bodyMeasurements.userId, userId)).orderBy(asc(bodyMeasurements.date)),
      d.select({ baselineKg: userSettings.baselineKg, heightM: userSettings.heightM, birthYear: userSettings.birthYear, goalDirection: userSettings.goalDirection }).from(userSettings).where(eq(userSettings.userId, userId)),
      d.select(GOAL_COLS).from(goals).where(eq(goals.userId, userId)),
      d.select({ date: dailyLogs.date, adherence: dailyLogs.adherence }).from(dailyLogs).where(and(eq(dailyLogs.userId, userId), isNotNull(dailyLogs.adherence))),
      d.select({ sessionId: workoutSets.sessionId, date: workoutSessions.date, exerciseName: workoutSets.exerciseName, exerciseId: workoutSets.exerciseId, muscles: exercises.muscles, technique: exercises.technique, kg: workoutSets.kg, reps: workoutSets.reps, done: workoutSets.done, kind: workoutSets.kind })
        .from(workoutSets)
        .innerJoin(workoutSessions, and(eq(workoutSessions.id, workoutSets.sessionId), eq(workoutSessions.userId, userId)))
        .leftJoin(exercises,and(eq(exercises.id,workoutSets.exerciseId),eq(exercises.userId,userId)))
        .where(and(eq(workoutSets.userId, userId), eq(workoutSets.done, true), ne(workoutSets.kind, "warmup"))),
    ]);

    const weights = bodies.map(({ date, weight }) => ({ date, weight }));
    const ma = movingAverage(weights);
    const { baselineKg = null, heightM = null } = settings[0] ?? {};
    const latest = weights.at(-1) ?? null;
    const primary = uniquePrimary(goalRows);
    const weightGoal=weightGoalView(goalRows,settings[0],weights.filter(w=>w.date<=coachDay()).at(-1)?.weight,coachDay());
    const target = primary ? targetKg(primary) : null;
    const projection =
      primary && weightGoal?.active && !weightGoal.issue && !weightGoal.notice && target !== null && primary.deadline
        ? project(weights, today, primary.deadline, target)
        : null;
    const composition = (["fat", "fatMass", "muscle", "waist"] as const).map((key) => {
      const rows = bodies.filter((b) => b[key] !== null);
      const first = rows[0];
      const last = rows.at(-1);
      return { key, last: last ? { date: last.date, value: last[key]! } : null, delta: rows.length >= 2 ? last![key]! - first![key]! : null };
    });

    const markedSets=sets.map(({muscles,technique,...row})=>({...row,catalogLabel:row.exerciseId?[muscles?.join(", "),technique?.slice(0,90)].filter(Boolean).join(" · ")||null:null}));
    return c.json({
      today,
      weights: weights.map((w, i) => ({ ...w, avg: Math.round(ma[i]!.avg * 100) / 100 })),
      baselineKg,
      heightM,
      bmi: latest && heightM ? Math.round((latest.weight / heightM ** 2) * 10) / 10 : null,
      primaryGoal: primary && { ...primary, targetKg: target },
      weightGoal,
      projection,
      composition,
      adherence: weeklyAdherence(logs),
      training: weeklyTraining(sets),
      prs: topPRs(markedSets),
      loadPrs: topLoadPRs(markedSets),
    });
  })
  .get("/goals", async (c) => {
    const rows = await db(c.env).select(GOAL_COLS).from(goals).where(eq(goals.userId, c.get("userId")));
    return c.json({ goals: rows.sort(order).map(({ legacyRef: _, ...g }) => g) });
  })
  .post("/goals", async (c) => {
    const parsed = goalInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: firstIssue(parsed.error) }, 400);
    if (parsed.data.status !== "Activa") return c.json({ error: "Una meta nueva tiene que estar activa." }, 400);
    const userId = c.get("userId");
    const d = db(c.env);
    const id = crypto.randomUUID();
    if(parsed.data.targetWeightKg!=null) {
      const profile=await d.select().from(userSettings).where(eq(userSettings.userId,userId)).get();
      const issue=weightGoalIssue(parsed.data.targetWeightKg,profile);
      if(issue) return c.json({error:issue},422);
    }
    const insert = d.insert(goals).values({ ...parsed.data, id, userId });
    if (parsed.data.isPrimary) await d.batch([d.update(goals).set({ isPrimary: false }).where(eq(goals.userId, userId)), insert]);
    else await insert;
    return c.json({ id }, 201);
  })
  .put("/goals/:id", async (c) => {
    const parsed = goalInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: firstIssue(parsed.error) }, 400);
    const userId = c.get("userId");
    const id = c.req.param("id");
    const d = db(c.env);
    const mine = and(eq(goals.userId, userId), eq(goals.id, id));
    const before = await d.select({ status: goals.status, targetWeightKg: goals.targetWeightKg, kind: goals.kind }).from(goals).where(mine).get();
    if (!before) return c.json({ error: "No existe esa meta." }, 404);
    // V10.1: a closed goal stays in the history as it was closed.
    if (isClosed(before.status)) return c.json({ error: "Una meta cerrada se conserva en el historial." }, 409);
    // Cached clients omit the new field. Retain it when the type is unchanged.
    const kg=parsed.data.kind==="Peso corporal" ? (parsed.data.targetWeightKg===undefined?before.targetWeightKg:parsed.data.targetWeightKg) : null;
    if(kg!=null && (kg!==before.targetWeightKg || (!isClosed(parsed.data.status)&&parsed.data.status==="Activa"&&before.status!=="Activa"))) {
      const profile=await d.select().from(userSettings).where(eq(userSettings.userId,userId)).get();
      const issue=weightGoalIssue(kg,profile);
      if(issue) return c.json({error:issue},422);
    }
    // Compare the actual preflight state within the atomic write. A stale
    // request must not clear the current primary flag or overwrite a new kg.
    const gate=sql`EXISTS (SELECT 1 FROM goals AS candidate WHERE candidate.user_id=${userId} AND candidate.id=${id} AND candidate.status=${before.status} AND candidate.kind IS ${before.kind} AND candidate.target_weight_kg IS ${before.targetWeightKg})`;
    const update=d.update(goals).set({...parsed.data,targetWeightKg:kg}).where(and(mine,gate)).returning({id:goals.id});
    const updated=parsed.data.isPrimary
      ? (await d.batch([d.update(goals).set({isPrimary:false}).where(and(eq(goals.userId,userId),ne(goals.id,id),gate)),update]))[1]
      : await update;
    if(updated.length!==1)return c.json({error:"La meta cambió. Volvé a abrirla antes de guardar."},409);
    return c.json({ ok: true });
  });
