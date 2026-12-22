import { z } from "zod";
import { validRoutineOriginId } from "./gym-routine-origin";

export const GYM_PLAN_KEY = "meteleGymPlanV1";
const id = z.string().refine(validRoutineOriginId, "Rutina no válida.");
export const gymPlanDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(
  value => !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value,
  "Fecha no válida.",
);
const days = z.array(id.nullable()).length(7).refine(values => values.some(value => value !== null), "Elegí al menos una rutina.");
const ordered = z.array(id).min(1).max(60).refine(values => new Set(values).size === values.length, "No repitas rutinas en el orden.");
const index = z.number().int().min(0);
export const gymPlanConfig = z.discriminatedUnion("mode", [
  z.strictObject({ mode: z.literal("days"), days }),
  z.strictObject({ mode: z.literal("order"), routineIds: ordered, startIndex: index }),
]).refine(value => value.mode !== "order" || value.startIndex < value.routineIds.length, "Elegí por dónde empezar.");
const state = { revision: z.uuid(), lastDoneDay: gymPlanDay.nullable() };
export const gymPlanState = z.discriminatedUnion("mode", [
  z.strictObject({ mode: z.literal("days"), days, ...state }),
  z.strictObject({ mode: z.literal("order"), routineIds: ordered, cursor: index.max(Number.MAX_SAFE_INTEGER - 1), ...state }),
]).refine(value => value.mode !== "order" || value.lastDoneDay === null || value.cursor > 0, "Avance no válido.");
export const gymPlanUpdate = z.strictObject({ expectedRevision: z.uuid().nullable(), config: gymPlanConfig.nullable() });
export type GymPlan = z.infer<typeof gymPlanState>;
export type GymPlanConfig = z.infer<typeof gymPlanConfig>;
export const planAssignmentInput = z.strictObject({ revision: z.uuid(), day: gymPlanDay, routineId: id, cursor: index.max(Number.MAX_SAFE_INTEGER - 1).nullable() });
export type PlanAssignment = z.infer<typeof planAssignmentInput>;
export type GymToday =
  | { status: "setup" | "rest" | "done" }
  | { status: "review"; routineId: string }
  | { status: "ready"; assignment: PlanAssignment };

export function planRoutineIds(plan: GymPlan | GymPlanConfig): string[] {
  return [...new Set(plan.mode === "days" ? plan.days.filter((value): value is string => value !== null) : plan.routineIds)];
}

// Undefined means no planning preference. Null means invalid tagged data.
export function gymPlanOf(prefs: unknown): GymPlan | undefined | null {
  if (!prefs || typeof prefs !== "object" || Array.isArray(prefs) || !Object.hasOwn(prefs, GYM_PLAN_KEY)) return undefined;
  const parsed = gymPlanState.safeParse((prefs as Record<string, unknown>)[GYM_PLAN_KEY]);
  return parsed.success ? parsed.data : null;
}
export function snapshotGymPlan(raw: unknown): GymPlan | undefined | null {
  if (typeof raw !== "string") return undefined;
  try { return gymPlanOf(JSON.parse(raw)); }
  catch { return undefined; } // Invalid unrelated JSON is handled by restore-value validation.
}
export function newGymPlan(config: GymPlanConfig, revision: string): GymPlan {
  const common = { revision, lastDoneDay: null };
  return config.mode === "days"
    ? { mode: "days", days: [...config.days], ...common }
    : { mode: "order", routineIds: [...config.routineIds], cursor: config.startIndex, ...common };
}
export function remapGymPlan(plan: GymPlan, remap: (id: string) => string): GymPlan {
  return plan.mode === "days" ? { ...plan, days: plan.days.map(id => id === null ? null : remap(id)) }
    : { ...plan, routineIds: plan.routineIds.map(remap) };
}

// Caller provides the local calendar date explicitly. UTC only determines the weekday,
// independent of the server's or browser's timezone. Reading never consumes a step.
export function gymToday(plan: GymPlan | null | undefined, day: string, activeIds: ReadonlySet<string>): GymToday {
  if (!gymPlanDay.safeParse(day).success) throw new Error("Fecha no válida.");
  if (!plan) return { status: "setup" };
  if (plan.lastDoneDay !== null && day <= plan.lastDoneDay) return { status: "done" };
  const routineId = plan.mode === "days" ? plan.days[(new Date(day).getUTCDay() + 6) % 7] : plan.routineIds[plan.cursor % plan.routineIds.length];
  if (!routineId) return { status: "rest" };
  if (!activeIds.has(routineId)) return { status: "review", routineId };
  return { status: "ready", assignment: { revision: plan.revision, day, routineId, cursor: plan.mode === "order" ? plan.cursor : null } };
}

// Pure transition for an atomic session write. A manual workout does not
// receive an assignment. A stale or duplicate assignment cannot advance twice.
export function advanceGymPlan(plan: GymPlan, assignment: PlanAssignment, activeIds: ReadonlySet<string>): GymPlan | null {
  const current = gymToday(plan, assignment.day, activeIds);
  if (current.status !== "ready" || current.assignment.revision !== assignment.revision ||
      current.assignment.routineId !== assignment.routineId || current.assignment.cursor !== assignment.cursor) return null;
  if (plan.mode === "order" && plan.cursor >= Number.MAX_SAFE_INTEGER - 1) return null;
  return plan.mode === "days" ? { ...plan, lastDoneDay: assignment.day }
    : { ...plan, cursor: plan.cursor + 1, lastDoneDay: assignment.day };
}
