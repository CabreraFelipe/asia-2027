import { and, eq, gte, lt, sql } from "drizzle-orm";
import type { CoachPermissions } from "../../shared/coach-consent";
import { intakeSummary } from "../../shared/dieta";
import { coachDay, intakeEvidence, preferredSteps, reviewEvidence, shiftCoachDay, validCoachDay, validWeight } from "../../shared/coach-context";
import { bodyMeasurements, dailyLogs, foodEntries, healthDaily } from "../db/schema";
import { withVerifiedDeclaration } from "../intake-history";
import { db } from "../session";

export async function nutritionContext(env: Env, userId: string, permissions: CoachPermissions, today = coachDay()) {
  const d = db(env), start = shiftCoachDay(today,-28), stepsStart = shiftCoachDay(today,-14);
  const [weights, foods, logs, synced, manual] = await Promise.all([
    d.select({date:bodyMeasurements.date,kg:bodyMeasurements.weight}).from(bodyMeasurements)
      .where(and(eq(bodyMeasurements.userId,userId),gte(bodyMeasurements.date,start),lt(bodyMeasurements.date,today))).orderBy(bodyMeasurements.date),
    permissions.nutrition ? d.select({date:foodEntries.date,kcal:foodEntries.kcal,protein:foodEntries.protein,carbs:sql<null>`NULL`,fat:sql<null>`NULL`,fiber:sql<null>`NULL`}).from(foodEntries)
      .where(and(eq(foodEntries.userId,userId),gte(foodEntries.date,start),lt(foodEntries.date,today))).orderBy(foodEntries.date) : Promise.resolve([]),
    permissions.nutrition ? d.select({date:dailyLogs.date,intakeKcal:dailyLogs.intakeKcal,proteinG:dailyLogs.proteinG,intakeSource:dailyLogs.intakeSource,importId:dailyLogs.importId,adherence:dailyLogs.adherence,
      complete:sql<number|null>`case when json_valid(${dailyLogs.extra}) then json_extract(${dailyLogs.extra}, '$.intakeComplete') end`,
      confirmed:sql<string|number|null>`case when json_valid(${dailyLogs.extra}) then json_extract(${dailyLogs.extra}, '$.coachIntakeConfirmation') end`}).from(dailyLogs)
      .where(and(eq(dailyLogs.userId,userId),gte(dailyLogs.date,start),lt(dailyLogs.date,today))).orderBy(dailyLogs.date) : Promise.resolve([]),
    permissions.activity ? d.select({date:healthDaily.date,value:healthDaily.value}).from(healthDaily)
      .where(and(eq(healthDaily.userId,userId),eq(healthDaily.metric,"step_count"),gte(healthDaily.date,stepsStart),lt(healthDaily.date,today))) : Promise.resolve([]),
    permissions.activity ? d.select({date:dailyLogs.date,value:dailyLogs.steps}).from(dailyLogs)
      .where(and(eq(dailyLogs.userId,userId),gte(dailyLogs.date,stepsStart),lt(dailyLogs.date,today))) : Promise.resolve([]),
  ]);
  const validWeights = weights.filter(w=>validCoachDay(w.date)&&validWeight(w.kg));
  const foodMap = new Map<string,typeof foods>();
  for (const food of foods) { const rows = foodMap.get(food.date) ?? []; rows.push(food); foodMap.set(food.date,rows); }
  const logMap = new Map(logs.map(l=>[l.date,l]));
  const days = [...new Set([...foodMap.keys(),...logMap.keys()])].filter(validCoachDay).sort();
  const intake = [];
  let unconfirmed = 0, zero = 0;
  for (const date of days) {
    const log = logMap.get(date);
    const declared = await withVerifiedDeclaration(env,userId,date,log);
    const summary = intakeSummary(foodMap.get(date) ?? [],declared);
    const evidence = intakeEvidence(summary,{intakeComplete: log?.complete === 1, coachIntakeConfirmation: log?.confirmed === 0 ? false : log?.confirmed});
    if (evidence.usable) intake.push({date,kcal:summary.kcal.value,protein:summary.protein.value,fuente_kcal:summary.kcal.source,fuente_proteina:summary.protein.source,cumplimiento:log?.adherence ?? null});
    else if (evidence.confirmed) zero++;
    else if (summary.kcal.value != null || summary.protein.value != null) unconfirmed++;
  }
  const syncedMap = new Map(synced.map(r=>[r.date,r.value])), manualMap = new Map(manual.map(r=>[r.date,r.value]));
  const steps = [...new Set([...syncedMap.keys(),...manualMap.keys()])].filter(validCoachDay).sort().flatMap(date=>{
    const value=preferredSteps(syncedMap.get(date),manualMap.get(date));
    return value ? [{date,...value}] : [];
  });
  const coverage = reviewEvidence(today,validWeights.map(w=>w.date),intake.length);
  return {start,end:shiftCoachDay(today,-1),coverage,weights:validWeights,intake,unconfirmed,zero,steps};
}
