import { describe, expect, it } from "vitest";
import { lastEffectiveSummary, nextCopy } from "./gym";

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
