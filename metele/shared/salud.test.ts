import { describe, expect, it } from "vitest";
import { bodyInput, localDay, parseHealthExport, rangeQuery } from "./salud";

const one = (name: string, units: string, e: Record<string, unknown>) => parseHealthExport({ data: { metrics: [{ name, units, data: [e] }] } });

describe("parseHealthExport", () => {
  it("uses the local calendar day, not UTC", () => {
    expect(localDay("2026-12-01 23:59:00 -0300")).toBe("2026-12-01");
    expect(localDay("2026-12-01T23:59:00-03:00")).toBe("2026-12-01");
    expect(localDay("1/12/2026")).toBeNull();
  });

  it("rejects impossible dates, clocks and offsets without changing the local day", () => {
    for (const invalid of ["2026-02-30", "2026-02-29", "2026-12-01 25:00:00 -0300", "2026-12-01 09:00:00 -0360", "2026-12-01 09:00:00", "2026-12-01 garbage"]) {
      expect(localDay(invalid)).toBeNull();
    }
    expect(localDay("2024-02-29")).toBe("2024-02-29");
    expect(localDay("2026-12-01T23:59:59.123-03:00")).toBe("2026-12-01");
    expect(bodyInput.safeParse({ date: "2026-02-30", weight: 80 }).success).toBe(false);
    expect(rangeQuery.safeParse({ from: "2026-02-30", to: "2026-03-10" }).success).toBe(false);
  });

  it("deduplicates equivalent instants across metric blocks and takes the latest actual reading", () => {
    const parsed = parseHealthExport({ data: { metrics: [
      { name: "step_count", units: "count", data: [{ date: "2026-12-01 08:00:00 -0300", qty: 100 }, { date: "2026-12-01 09:00:00 -0300", qty: 250 }] },
      { name: "step_count", units: "count", data: [{ date: "2026-12-01T11:00:00Z", qty: 100 }] },
      { name: "weight_body_mass", units: "kg", data: [{ date: "2026-12-01 10:00:00 -0300", qty: 81 }, { date: "2026-12-01 08:00:00 -0300", qty: 82 }] },
    ] } });
    expect(parsed).toEqual({ rows: [
      { date: "2026-12-01", metric: "step_count", value: 350, unit: "pasos" },
      { date: "2026-12-01", metric: "weight_body_mass", value: 81, unit: "kg", observedAt: Date.parse("2026-12-01T13:00:00Z") },
    ], skipped: 1 });
  });

  it("omits conflicting or ambiguous groups while preserving unrelated valid metrics", () => {
    const parsed = parseHealthExport({ data: { metrics: [
      { name: "step_count", units: "count", data: [{ date: "2026-12-01", qty: 100 }, { date: "2026-12-01", qty: 200 }, { date: "2026-12-02", qty: 0 }] },
      { name: "active_energy", units: "kcal", data: [{ date: "2026-12-01", qty: 500 }, { date: "2026-12-01 08:00:00 -0300", qty: 50 }] },
      { name: "weight_body_mass", units: "kg", data: [{ date: "2026-12-01", qty: 80 }] },
    ] } });
    expect(parsed).toEqual({ rows: [
      { date: "2026-12-02", metric: "step_count", value: 0, unit: "pasos" },
      { date: "2026-12-01", metric: "weight_body_mass", value: 80, unit: "kg" },
    ], skipped: 4 });
  });

  it("normalizes units like V10.6", () => {
    expect(one("walking_running_distance", "m", { date: "2026-12-01 00:00:00 -0300", qty: 2500 }).rows[0]).toMatchObject({ value: 2.5, unit: "km" });
    expect(one("heart_rate_variability", "s", { date: "2026-12-01 00:00:00 -0300", qty: 0.05 }).rows[0]?.value).toBeCloseTo(50);
    expect(one("weight_body_mass", "lb", { date: "2026-12-01 00:00:00 -0300", qty: 180 }).rows[0]?.value).toBe(81.6);
    expect(one("step_count", "km", { date: "2026-12-01 00:00:00 -0300", qty: 1 })).toEqual({ rows: [], skipped: 1 });
  });

  it("reads sleep from totalSleep, asleep or the stages", () => {
    const d = "2026-12-02 00:00:00 -0300";
    expect(one("sleep_analysis", "hr", { date: d, totalSleep: 7 }).rows[0]?.value).toBe(7);
    expect(one("sleep_analysis", "hr", { date: d, asleep: 6.5 }).rows[0]?.value).toBe(6.5);
    expect(one("sleep_analysis", "hr", { date: d, core: 3, deep: 1, rem: 2 }).rows[0]?.value).toBe(6);
  });

  it("adds up totals and keeps the last reading for non-daily aggregation; ignores unknown metrics", () => {
    const { rows } = parseHealthExport({
      data: {
        metrics: [
          { name: "step_count", units: "count", data: [{ date: "2026-12-01 08:00:00 -0300", qty: 100 }, { date: "2026-12-01 09:00:00 -0300", qty: 250 }] },
          { name: "resting_heart_rate", units: "bpm", data: [{ date: "2026-12-01 08:00:00 -0300", qty: 60 }, { date: "2026-12-01 20:00:00 -0300", qty: 57 }] },
          { name: "blood_glucose", units: "mg/dL", data: [{ date: "2026-12-01 08:00:00 -0300", qty: 90 }] },
        ],
      },
    });
    expect(rows).toEqual([
      { date: "2026-12-01", metric: "step_count", value: 350, unit: "pasos" },
      { date: "2026-12-01", metric: "resting_heart_rate", value: 57, unit: "lpm" },
    ]);
  });
});

describe("schemas", () => {
  it("requires weight and checks V10.6 ranges", () => {
    expect(bodyInput.safeParse({ date: "2026-12-01", weight: 80, visceral: 9, thigh: 55 }).success).toBe(true);
    expect(bodyInput.safeParse({ date: "2026-12-01", weight: 80, visceral: 9.5 }).success).toBe(false);
    expect(bodyInput.safeParse({ date: "2026-12-01", weight: 80, arm: 10 }).success).toBe(false);
    expect(bodyInput.safeParse({ date: "2026-12-01" }).success).toBe(false);
  });

  it("caps the range at 400 days", () => {
    expect(rangeQuery.safeParse({ from: "2026-01-01", to: "2027-02-05" }).success).toBe(true);
    expect(rangeQuery.safeParse({ from: "2026-01-01", to: "2027-02-06" }).success).toBe(false);
    expect(rangeQuery.safeParse({ from: "2026-12-02", to: "2026-12-01" }).success).toBe(false);
  });
});
