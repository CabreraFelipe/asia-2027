import { describe, expect, it } from "vitest";
import { measurementInput, completeMeasurement, consistentMeasurements, parseDraftMeasurement, draftMeasurement } from "./gym-measurements";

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

it("round-trips editable values without losing a decimal, zero or blank", () => {
  const drafts = [
    { mode: "time-distance", seconds: 3.42, meters: 20 },
    { mode: "seconds", seconds: null },
    { mode: "load-distance", kg: 0, meters: 20.5 },
    { mode: "jump-height", cm: 54.25 },
    { mode: "jump-distance", cm: 230 },
    { mode: "attempts-successes", attempts: 10, successes: 0 },
  ];
  for (const input of drafts) {
    const value = measurementInput.parse(input);
    expect(parseDraftMeasurement(draftMeasurement(value))).toEqual(value);
  }
  expect(parseDraftMeasurement({ mode: "time-distance", values: { meters: "20,5", seconds: "3,42" } })).toEqual({ mode: "time-distance", meters: 20.5, seconds: 3.42 });
  expect(parseDraftMeasurement({ mode: "seconds", values: { seconds: "abc" } })).toBeNull();
  expect(parseDraftMeasurement({ mode: "attempts-successes", values: { attempts: "4", successes: "5" } })).toBeNull();
  expect(parseDraftMeasurement({ mode: "attempts-successes", values: { attempts: "4", successes: "1,5" } })).toBeNull();
});
