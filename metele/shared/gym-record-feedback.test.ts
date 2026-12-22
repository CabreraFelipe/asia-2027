import { describe, expect, it } from "vitest";
import type { SetInput } from "./gym";
import { queueRecordFeedback, recordWeights, takeRecordFeedback, verifiedLoadRecords } from "./gym-record-feedback";

const set: SetInput = { exerciseId: "catalog-a", exerciseName: "Remo", exerciseOrder: 0, setOrder: 0, kg: 45, reps: 8, rir: null, done: true, kind: "effective" };
const record = { exerciseId: "catalog-a", exerciseName: "Remo", kg: 45, reps: 8, previousKg: 42 };
const day = "2026-12-22";

describe("one-time workout record feedback", () => {
  it("requires server records to match the saved linked work and rejects ambiguous or malformed results", () => {
    expect(verifiedLoadRecords([record], [set])).toEqual([record]);
    for (const invalid of [
      null, [{ ...record, exerciseId: "homonym" }], [{ ...record, previousKg: 45 }],
      [{ ...record, previousKg: Number.NaN }], [{ ...record, kg: 46 }], [{ ...record, reps: 9 }],
      [record, record], [{ ...record, exerciseName: "Otro" }],
    ]) expect(verifiedLoadRecords(invalid, [set])).toEqual([]);
    expect(verifiedLoadRecords([record], [{ ...set, done: false }])).toEqual([]);
    expect(verifiedLoadRecords([record], [{ ...set, exerciseId: null }])).toEqual([]);
    expect(verifiedLoadRecords([record], [{ ...set, kind: "warmup" }])).toEqual([]);
  });

  it("binds feedback to the navigation token, account, workout and local day; consumes it only once", () => {
    const now = 1_000;
    const issue = () => queueRecordFeedback("a", "session", day, [record], [set], now);
    const token = issue();
    expect(token).toBeTruthy();
    expect(takeRecordFeedback("incorrect", "a", "session", day, now)).toBeNull();
    expect(takeRecordFeedback(token, "a", "session", day, now)?.records).toEqual([record]);
    expect(takeRecordFeedback(token, "a", "session", day, now)).toBeNull();
    for (const [account, id, date] of [["b", "session", day], ["a", "other", day], ["a", "session", "2026-12-23"]] as const) {
      const wrong = issue();
      expect(takeRecordFeedback(wrong, account, id, date, now)).toBeNull();
      expect(takeRecordFeedback(wrong, "a", "session", day, now)).toBeNull();
    }
    expect(takeRecordFeedback(issue(), "a", "session", day, now + 120_000)).toBeNull();
    expect(queueRecordFeedback("a", "session", day, [], [set], now)).toBeUndefined();
  });

  it("uses simple local weight labels while preserving precise differences", () => {
    expect(recordWeights(42, 45)).toEqual({ before: "42", after: "45" });
    expect(recordWeights(42.005, 42.006)).toEqual({ before: "42,005", after: "42,006" });
    expect(recordWeights(42.5, 43)).toEqual({ before: "42,5", after: "43" });
  });
});
