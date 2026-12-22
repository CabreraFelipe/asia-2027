import { describe, expect, it } from "vitest";
import { advanceGymPlan, GYM_PLAN_KEY, gymPlanConfig, gymPlanOf, gymToday, newGymPlan } from "./gym-plan";

const revision = "f7821a90-2cbd-41b1-aafa-025b1a6520af";
const active = new Set(["a", "b"]);
const monday = "2026-12-21", tuesday = "2026-12-22", wednesday = "2026-12-23";
const days = () => newGymPlan({ mode: "days", days: ["a", "b", null, "a", null, null, null] }, revision);
const order = () => newGymPlan({ mode: "order", routineIds: ["a", "b"], startIndex: 0 }, revision);
describe("gym planning", () => {
  it("maps Monday to Sunday and never reschedules a missed fixed day", () => {
    const plan = days();
    expect(gymToday(plan, monday, active)).toMatchObject({ status: "ready", assignment: { routineId: "a" } });
    expect(gymToday(plan, tuesday, active)).toMatchObject({ status: "ready", assignment: { routineId: "b" } });
    expect(gymToday(plan, wednesday, active)).toEqual({ status: "rest" });
    expect(gymToday(plan, "2026-12-27", active)).toEqual({ status: "rest" });
  });
  it("keeps the same routine after missed days, including across weeks", () => {
    const plan = order();
    for (const day of [monday, tuesday, "2027-01-01"]) expect(gymToday(plan, day, active)).toMatchObject({ status: "ready", assignment: { routineId: "a", cursor: 0 } });
  });
  it("only accepts the explicit current assignment once, wraps, and stops for today", () => {
    const plan = order(), today = gymToday(plan, monday, active);
    if (today.status !== "ready") throw new Error("expected assignment");
    const token = today.assignment;
    expect(advanceGymPlan(plan, { ...token, routineId: "b" }, active)).toBeNull();
    expect(advanceGymPlan(plan, { ...token, revision: crypto.randomUUID() }, active)).toBeNull();
    const next = advanceGymPlan(plan, token, active)!;
    expect(next).toMatchObject({ cursor: 1, lastDoneDay: monday });
    expect(advanceGymPlan(next, token, active)).toBeNull();
    expect(gymToday(next, monday, active)).toEqual({ status: "done" });
    const tomorrow = gymToday(next, tuesday, active);
    if (tomorrow.status !== "ready") throw new Error("expected assignment");
    expect(tomorrow.assignment.routineId).toBe("b");
    const wrapped = advanceGymPlan(next, tomorrow.assignment, active)!;
    expect(gymToday(wrapped, wednesday, active)).toMatchObject({ status: "ready", assignment: { routineId: "a", cursor: 2 } });
    expect(advanceGymPlan(wrapped, { ...token, day: wednesday }, active)).toBeNull();
  });
  it("honors the starting step, and stops rather than skipping a missing or archived routine", () => {
    const plan = newGymPlan({ mode: "order", routineIds: ["a", "b"], startIndex: 1 }, revision);
    expect(gymToday(plan, monday, new Set(["a"]))).toEqual({ status: "review", routineId: "b" });
    expect(gymToday(plan, monday, active)).toMatchObject({ status: "ready", assignment: { routineId: "b" } });
  });
  it("validates exact date, mode, unique order and bounds", () => {
    for (const invalid of [
      { mode: "days", days: Array(7).fill(null) },
      { mode: "days", days: ["a"] },
      { mode: "order", routineIds: ["a","a"], startIndex: 0 },
      { mode: "order", routineIds: ["a"], startIndex: 1 },
      { mode: "order", routineIds: ["a"], startIndex: 0, cursor: 99 },
    ]) expect(gymPlanConfig.safeParse(invalid).success).toBe(false);
    expect(() => gymToday(days(), "2026-02-30", active)).toThrow("Fecha");
    expect(gymPlanOf({ [GYM_PLAN_KEY]: {} })).toBeNull();
    expect(gymPlanOf({ other: 7 })).toBeUndefined();
  });
  it("marks the completed fixed day without changing the following scheduled routine", () => {
    const plan = days(), today = gymToday(plan, monday, active);
    if (today.status !== "ready") throw new Error("expected assignment");
    const next = advanceGymPlan(plan, today.assignment, active)!;
    expect(gymToday(next, monday, active)).toEqual({ status: "done" });
    expect(gymToday(next, tuesday, active)).toMatchObject({ status: "ready", assignment: { routineId: "b", cursor: null } });
  });
});
