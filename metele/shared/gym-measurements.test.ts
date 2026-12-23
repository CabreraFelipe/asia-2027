import { describe, expect, it } from "vitest";
import { measurementInput, completeMeasurement, consistentMeasurements } from "./gym-measurements";

describe("sports measurements", () => {
  it("accepts the six explicit modes, fractional timing and zero successes or load", () => {
    for (const value of [
      { mode: "time-distance", seconds: 3.42, meters: 20 },
      { mode: "seconds", seconds: 31.5 },
      { mode: "load-distance", kg: 0, meters: 12 },
      { mode: "jump-height", cm: 51.2 },
      { mode: "jump-distance", cm: 201.4 },
      { mode: "attempts-successes", attempts: 10, successes: 0 },
    ]) expect(completeMeasurement(measurementInput.parse(value))).toBe(true);
  });
  it("keeps unfinished rows explicit and does not accept mixed modes", () => {
    const row = { exerciseOrder: 0, setOrder: 0, kg: null, reps: null, rir: null, done: false, measurement: measurementInput.parse({ mode: "seconds", seconds: null }) };
    expect(consistentMeasurements([row])).toBe(true);
    expect(consistentMeasurements([{ ...row, done: true }])).toBe(false);
    expect(consistentMeasurements([row, { ...row, setOrder: 1, measurement: null }])).toBe(false);
    expect(consistentMeasurements([{ ...row, measurement: measurementInput.parse({ mode: "attempts-successes", attempts: 2, successes: 3 }) }])).toBe(false);
    expect(measurementInput.safeParse({ mode:"seconds", seconds: 0 }).success).toBe(false);
    expect(measurementInput.safeParse({ mode:"jump-height", cm: "40" }).success).toBe(false);
  });
});
