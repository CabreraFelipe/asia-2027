import { describe, expect, it } from "vitest";
import type { SetInput } from "./gym";
import { detectLoadRecords, linkedLoadCandidates, plausibleRecordDay } from "./gym-records";

const set: SetInput = { exerciseId: "a", exerciseName: "Remo", exerciseOrder: 0, setOrder: 0, kg: 40, reps: 8, rir: 2, done: true, kind: "effective" };

describe("linked load record candidates", () => {
  it("takes only valid completed effective positive loads, once per identity, not per name or position", () => {
    const rows: SetInput[] = [
      set, { ...set, kg: 42, exerciseOrder: 1, reps: 3 }, { ...set, kg: 42, exerciseOrder: 2, reps: 5 },
      { ...set, kg: 150, kind: "warmup" }, { ...set, kg: 120, done: false },
      { ...set, kg: 90, reps: 0 }, { ...set, kg: 100, reps: 1.5 }, { ...set, kg: Number.NaN },
      { ...set, kg: 0, exerciseId: "zero" }, { ...set, kg: 100, exerciseId: null }, { ...set, kg: 99, exerciseId: undefined },
      { ...set, exerciseId: "b", kg: 60 }, { ...set, exerciseId: "c", kg: 1001 },
    ];
    expect(linkedLoadCandidates(rows)).toEqual([
      { exerciseId: "a", exerciseName: "Remo", kg: 42, reps: 5 }, { exerciseId: "b", exerciseName: "Remo", kg: 60, reps: 8 },
    ]);
  });

  it("requires a prior positive reference, strictly exceeds raw load, and suppresses later or ambiguous history", () => {
    const candidates = linkedLoadCandidates([
      { ...set, kg: 42.006 }, { ...set, exerciseId: "tie" }, { ...set, exerciseId: "first" },
      { ...set, exerciseId: "future" }, { ...set, exerciseId: "ambiguous" }, { ...set, exerciseId: "invalid" },
      { ...set, exerciseId: "zero" }, { ...set, exerciseId: "older" },
    ]);
    const current = "2026-12-22";
    const prior = (exerciseId: string, kg: number, latestDate = current) => ({ exerciseId, kg, latestDate });
    expect(detectLoadRecords(current, candidates, [
      prior("a", 42.005), prior("tie", 40), prior("future", 30, "2026-12-23"),
      prior("ambiguous", 30), prior("ambiguous", 35), prior("invalid", 20, "2026-02-30"),
      prior("zero", 0), prior("older", 50, "2026-12-21"),
    ])).toEqual([{ exerciseId: "a", exerciseName: "Remo", kg: 42.006, reps: 8, previousKg: 42.005 }]);
    expect(detectLoadRecords("2026-02-30", candidates, [prior("a", 20)])).toEqual([]);
  });

  it("restricts the opt-in date to real dates plausible for the current instant across timezones", () => {
    const nearMidnight = Date.parse("2026-12-22T00:15:00Z");
    expect(plausibleRecordDay("2026-12-21", nearMidnight)).toBe(true);
    expect(plausibleRecordDay("2026-12-22", nearMidnight)).toBe(true);
    expect(plausibleRecordDay("2026-12-23", nearMidnight)).toBe(false);
    const midday = Date.parse("2026-12-22T12:00:00Z");
    expect(plausibleRecordDay("2026-12-23", midday)).toBe(true);
    expect(plausibleRecordDay("2026-12-21", midday)).toBe(false);
    expect(plausibleRecordDay("2026-02-30", Date.parse("2026-03-02T00:00:00Z"))).toBe(false);
  });
});
