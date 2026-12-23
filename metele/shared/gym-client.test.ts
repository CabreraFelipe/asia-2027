import { describe, expect, it } from "vitest";
import { adjustRest, lastEffectiveSummary, nextCopy, restAfterExerciseChange, restSeconds, toggleRestPause } from "./gym";

type DraftSet = { kg: string; reps: string; rir: string; done: boolean };
const emptySet = (): DraftSet => ({ kg: "", reps: "", rir: "", done: false });

describe("repeat the previous effective series", () => {
  const completed: DraftSet = { kg: "42,5", reps: "8", rir: "3", done: true };
  it("copies the immediate completed row without changing raw decimal input or RIR", () => {
    const target = { ...emptySet(), rir: "2" };
    const sets = [completed, target, emptySet()];
    expect(nextCopy(sets)).toEqual({ index: 1, kg: "42,5", reps: "8" });
    expect(sets[1]).toEqual({ kg: "", reps: "", rir: "2", done: false });
  });
  it("accepts a bodyweight set with explicitly logged zero kg", () => {
    expect(nextCopy([{ ...completed, kg: "0" }, emptySet()])).toEqual({ index: 1, kg: "0", reps: "8" });
  });
  it("does not offer invalid or incomplete values even when marked completed", () => {
    for (const part of [{ kg: "" }, { kg: "-1" }, { kg: "1001" }, { kg: "abc" }, { reps: "" }, { reps: "0" }, { reps: "7,5" }, { reps: "1001" }]) {
      expect(nextCopy([{ ...completed, ...part }, emptySet()])).toBeNull();
    }
  });
  it("does not skip an unfinished row or copy when all rows are done", () => {
    expect(nextCopy([emptySet(), completed, emptySet()])).toBeNull();
    expect(nextCopy([completed, completed])).toBeNull();
    expect(nextCopy([])).toBeNull();
  });
  it("does not overwrite any meaningful destination weight or repetitions", () => {
    expect(nextCopy([completed, { ...emptySet(), kg: "0" }])).toBeNull();
    expect(nextCopy([completed, { ...emptySet(), reps: "8" }])).toBeNull();
  });
});

describe("previous workout summary", () => {
  const valid = { kg: 64, reps: 8, rir: 3, done: true, kind: "effective" as const };
  it("summarizes repeated values without losing the original rows", () => {
    const rows = Array.from({ length: 4 }, () => valid);
    expect(lastEffectiveSummary(rows)).toEqual({ rows, count: 4, kgMin: 64, kgMax: 64, reps: 8 });
  });
  it("summarizes ranges only from valid completed effective sets", () => {
    const other = { ...valid, kg: 70, reps: 6 };
    expect(lastEffectiveSummary([valid, { ...valid, kg: 200, done: false }, { ...valid, kg: 30, kind: "warmup" }, { ...valid, reps: 0 }, other])).toEqual({ rows: [valid, other], count: 2, kgMin: 64, kgMax: 70, reps: null });
  });
  it("omits a reference without any valid completed effective set", () => {
    expect(lastEffectiveSummary([{ ...valid, kg: null }, { ...valid, done: false }])).toBeNull();
    expect(lastEffectiveSummary([])).toBeNull();
  });
});

describe("automatic rest after effective rounds", () => {
  const ready = { kg: "40", reps: "8", done: true };
  const blank = { kg: "", reps: "", done: false };
  const a = { group: "A", restSec: 60, sets: [blank, blank] };
  const b = { group: "A", restSec: 120, sets: [blank] };
  it("does not start a rest until all participating members of the round are completed", () => {
    expect(restAfterExerciseChange([a, b], 0, { ...a, sets: [ready, blank] })).toBeNull();
    expect(restAfterExerciseChange([{ ...a, sets: [ready, blank] }, b], 1, { ...b, sets: [ready] })).toBe(120);
  });
  it("handles uneven series counts using the group's longest planned rest", () => {
    expect(restAfterExerciseChange([{ ...a, sets: [ready, blank] }, { ...b, sets: [ready] }], 0, { ...a, sets: [ready, ready] })).toBe(120);
  });
  it("does not treat marked incomplete rows as complete", () => {
    const incomplete = { ...ready, reps: "0" };
    expect(restAfterExerciseChange([a, { ...b, sets: [incomplete] }], 0, { ...a, sets: [ready, blank] })).toBeNull();
    expect(restAfterExerciseChange([{ ...a, sets: [ready, blank] }, { ...b, sets: [incomplete] }], 1, { ...b, sets: [ready] })).toBe(120);
  });
  it("starts the configured or default rest for an independent valid series", () => {
    const solo = { ...a, group: null, restSec: null };
    expect(restAfterExerciseChange([solo, b], 0, { ...solo, sets: [ready, blank] })).toBe(90);
    expect(restAfterExerciseChange([{ ...a, group: "B" }, b], 0, { ...a, group: "B", sets: [ready, blank] })).toBe(60);
  });
  it("does not restart on edits to a valid completed row, adding rows, or unchecking", () => {
    const solo = { ...a, group: null, sets: [ready] };
    expect(restAfterExerciseChange([solo], 0, { ...solo, sets: [{ ...ready, kg: "42" }] })).toBeNull();
    expect(restAfterExerciseChange([solo], 0, { ...solo, sets: [ready, blank] })).toBeNull();
    expect(restAfterExerciseChange([solo], 0, { ...solo, sets: [{ ...ready, done: false }] })).toBeNull();
  });
});

describe("rest timer uses the actual action timestamp", () => {
  it("does not add a second by pausing against a stale render timestamp", () => {
    const stamp = 100_300;
    const rest = { end: stamp + 120_000, paused: null };
    expect(restSeconds(rest, stamp)).toBe(120);
    expect(toggleRestPause(rest, stamp + 100)).toEqual({ ...rest, paused: 120 });
    expect(toggleRestPause(rest, stamp + 1300)).toEqual({ ...rest, paused: 119 });
  });
  it("adjusts a paused timer without resuming and closes it when the remaining time reaches zero", () => {
    const paused = { end: 220_000, paused: 15 };
    expect(adjustRest(paused, 30, 300_000)).toEqual({ ...paused, paused: 45 });
    expect(adjustRest(paused, -15, 300_000)).toBeNull();
    expect(adjustRest(paused, -30, 300_000)).toBeNull();
  });
  it("resumes with the paused remainder, and closes expired or exhausted running rests", () => {
    expect(toggleRestPause({ end: 220_000, paused: 15 }, 300_000)).toEqual({ end: 315_000, paused: null });
    expect(toggleRestPause({ end: 220_000, paused: null }, 220_001)).toBeNull();
    expect(adjustRest({ end: 315_000, paused: null }, -15, 300_000)).toBeNull();
    expect(adjustRest({ end: 315_000, paused: null }, 30, 300_000)).toEqual({ end: 345_000, paused: null });
  });
});

it("starts measured rests only after complete valid values, including mixed superseries", () => {
  const strength = { group: "A", restSec: 90, sets: [{ kg: "20", reps: "8", done: true }] };
  const timed = { group: "A", restSec: 60, sets: [{ kg: "", reps: "", done: false, measurement: { mode: "time-distance" as const, values: { seconds: "", meters: "20" } } }] };
  const incomplete = { ...timed, sets: [{ ...timed.sets[0]!, done: true }] };
  expect(restAfterExerciseChange([strength, timed], 1, incomplete)).toBeNull();
  const complete = { ...incomplete, sets: [{ ...incomplete.sets[0]!, measurement: { mode: "time-distance" as const, values: { seconds: "3,4", meters: "20" } } }] };
  expect(restAfterExerciseChange([strength, incomplete], 1, complete)).toBe(90);
  expect(restAfterExerciseChange([strength, complete], 1, complete)).toBeNull();
});
