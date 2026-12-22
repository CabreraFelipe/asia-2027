import { describe, expect, it } from "vitest";
import { e1rm, goalInput, monday, movingAverage, project, type SetLike, shift, targetKg, topLoadPRs, topPRs, weeklyAdherence, weeklyTraining } from "./progreso";

// Daily weigh-ins from `from` for `n` days, changing `perDay` kg each day.
const line = (from: string, n: number, start: number, perDay: number) =>
  Array.from({ length: n }, (_, i) => ({ date: shift(from, i), weight: start + perDay * i }));

describe("movingAverage", () => {
  it("averages the weigh-ins of the 7 calendar days up to each one, without filling gaps", () => {
    const pts = [
      { date: "2026-11-01", weight: 80 },
      { date: "2026-11-03", weight: 82 },
      { date: "2026-11-07", weight: 84 },
      { date: "2026-11-08", weight: 86 }, // window 11-02..11-08 drops 11-01
      { date: "2026-11-20", weight: 70 }, // alone in its window
    ];
    expect(movingAverage(pts).map((p) => p.avg)).toEqual([80, 81, 82, 84, 70]);
  });
});

describe("project (V10.6 trajectory887)", () => {
  const asOf = "2026-12-15";
  it("reports too little data", () => {
    const p = project(line("2026-12-10", 5, 85, -0.1), asOf, "2027-03-08", 72);
    expect(p.status).toBe("insufficient");
    expect(p.message).toMatch(/datos suficientes/);
  });

  it("fits a perfect line exactly and reaches the goal before the deadline", () => {
    // 42 closed days at -0.1 kg/day ending yesterday at 80 kg → base 79.9 today.
    const pts = line(shift(asOf, -42), 42, 80 + 0.1 * 41, -0.1);
    const p = project(pts, asOf, "2027-03-08", 72);
    expect(p.slope).toBeCloseTo(-0.1, 10);
    expect(p.base).toBeCloseTo(79.9, 10);
    expect(p.projected).toBeCloseTo(79.9 - 0.1 * 83, 10); // 83 days to 2027-03-08
    expect(p.status).toBe("reached");
    expect(p.reachDate).toBe(shift(asOf, 79)); // 79.9 - 7.9 = 72
  });

  it("vacation days are modelled at zero rate and push the reach date", () => {
    const pts = line(shift(asOf, -42), 42, 80 + 0.1 * 41, -0.1);
    const p = project(pts, asOf, "2027-03-08", 72, { start: "2026-12-26", end: "2027-01-07" });
    expect(p.vacDays).toBe(13);
    expect(p.scenario).toBeCloseTo(79.9 - 0.1 * 70, 10);
    expect(p.reachDate).toBe(shift(asOf, 79 + 13));
  });

  it("not reached when the rate is too slow", () => {
    const pts = line(shift(asOf, -42), 42, 85, -0.02);
    const p = project(pts, asOf, "2027-03-08", 72);
    expect(p.status).toBe("notReached");
    expect(p.reachDate! > "2027-03-08").toBe(true);
    expect(p.message).toMatch(/no llegás/);
  });

  it("wrong direction and unsteady trends do not extrapolate a date", () => {
    expect(project(line(shift(asOf, -42), 42, 80, 0.05), asOf, "2027-03-08", 72)).toMatchObject({ status: "wrongWay", reachDate: null });
    expect(project(line(shift(asOf, -42), 42, 100, -0.3), asOf, "2027-03-08", 72).status).toBe("unsteady");
  });

  it("already at goal, or past the deadline", () => {
    expect(project(line(shift(asOf, -42), 42, 73, -0.05), asOf, "2027-03-08", 72).status).toBe("atGoal");
    expect(project(line(shift(asOf, -42), 42, 80, -0.1), "2027-03-08", "2027-03-08", 72).status).toBe("past");
  });
});

describe("weeklyAdherence", () => {
  it("groups by Monday weeks and counts only yes/partial/no days", () => {
    expect(monday("2026-12-13")).toBe("2026-12-07"); // Sunday
    expect(monday("2026-12-14")).toBe("2026-12-14"); // Monday
    const logs = [
      { date: "2026-12-07", adherence: "yes" },
      { date: "2026-12-10", adherence: "partial" },
      { date: "2026-12-12", adherence: "vacation" },
      { date: "2026-12-13", adherence: "yes" },
      { date: "2026-12-14", adherence: "no" },
      { date: "2026-12-15", adherence: null },
    ];
    expect(weeklyAdherence(logs)).toEqual([
      { week: "2026-12-07", yes: 2, rated: 3, pct: 67 },
      { week: "2026-12-14", yes: 0, rated: 1, pct: 0 },
    ]);
  });
});

describe("training", () => {
  const set = (o: Partial<SetLike>): SetLike => ({ sessionId: "a", date: "2026-12-07", exerciseName: "Sentadilla", kg: 100, reps: 5, done: true, kind: "effective", ...o });
  it("e1RM is Epley, one rep is the load", () => {
    expect(e1rm(100, 1)).toBe(100);
    expect(e1rm(100, 10)).toBeCloseTo(133.33, 2);
  });
  it("weekly sessions and volume skip undone, warm-up and empty sets", () => {
    const sets = [
      set({}),
      set({ sessionId: "b", date: "2026-12-13", kg: 50, reps: 10 }),
      set({ done: false }),
      set({ kind: "warmup" }),
      set({ reps: 0 }),
      set({ sessionId: "c", date: "2026-12-14", kg: 0, reps: 12 }),
    ];
    expect(weeklyTraining(sets)).toEqual([
      { week: "2026-12-07", sessions: 2, volume: 1000 },
      { week: "2026-12-14", sessions: 1, volume: 0 },
    ]);
  });
  it("PRs pick the best e1RM per exercise, earliest on ties, strongest first", () => {
    const sets = [
      set({ date: "2026-12-01", kg: 100, reps: 5 }),
      set({ date: "2026-12-08", kg: 110, reps: 1 }), // 110 < 116.7
      set({ date: "2026-12-09", kg: 100, reps: 5 }), // tie: keeps 12-01
      set({ exerciseName: "Press banca", kg: 80, reps: 8 }),
      set({ exerciseName: "Remo", kg: 200, reps: 5, done: false }),
    ];
    expect(topPRs(sets)).toEqual([
      { exercise: "Sentadilla", kg: 100, reps: 5, e1rm: 116.7, date: "2026-12-01" },
      { exercise: "Press banca", kg: 80, reps: 8, e1rm: 101.3, date: "2026-12-07" },
    ]);
  });
  it("compares unrounded estimates before rounding for display in both directions", () => {
    expect(topPRs([set({ date: "2026-12-01", kg: 100.04, reps: 1 }), set({ date: "2026-12-02", kg: 100.01, reps: 1 })])[0])
      .toEqual({ exercise: "Sentadilla", kg: 100.04, reps: 1, e1rm: 100, date: "2026-12-01" });
    expect(topPRs([set({ date: "2026-12-01", kg: 100.06, reps: 1 }), set({ date: "2026-12-02", kg: 100.09, reps: 1 })])[0])
      .toEqual({ exercise: "Sentadilla", kg: 100.09, reps: 1, e1rm: 100.1, date: "2026-12-02" });
  });
  it("estimates strength only for valid completed effective sets with positive load and 1–10 reps", () => {
    const invalid = [
      set({ kg: 200, reps: 11 }),
      set({ kg: 200, reps: 5, kind: "warmup" }),
      set({ kg: 200, reps: 5, done: false }),
      set({ kg: 200, reps: 1.5 }),
      set({ kg: 200, reps: 0 }),
      set({ kg: 200, reps: null }),
      set({ kg: Infinity, reps: 5 }),
      set({ kg: 1001, reps: 5 }),
      set({ kg: 0, reps: 5, exerciseName: "Sin carga" }),
      set({ kg: -1, reps: 5 }),
      set({ kg: null, reps: 5 }),
      set({ exerciseName: "", kg: 200, reps: 5 }),
    ];
    expect(topPRs(invalid)).toEqual([]);
    expect(topPRs([...invalid, set({ kg: 60, reps: 10 }), set({ kg: 70, reps: 1 })])[0])
      .toMatchObject({ kg: 60, reps: 10, e1rm: 80 });
  });
  it("keeps maximum actual load separate from estimates and excludes invalid, unmade and warmup sets", () => {
    const sets = [
      set({ kg: 120.25, reps: 12, date: "2026-12-01" }),
      set({ kg: 120.25, reps: 20, date: "2026-12-03" }),
      set({ kg: 100, reps: 8 }),
      set({ kg: 250, reps: 3, kind: "warmup" }),
      set({ kg: 200, reps: 4, done: false }),
      set({ kg: 200, reps: 1.5 }),
      set({ kg: 200, reps: 1001 }),
      set({ kg: 0, reps: 12, exerciseName: "Fondos" }),
    ];
    expect(topLoadPRs(sets)).toEqual([{ exercise: "Sentadilla", kg: 120.25, reps: 12, date: "2026-12-01" }]);
    expect(topPRs(sets)).toEqual([{ exercise: "Sentadilla", kg: 100, reps: 8, e1rm: 126.7, date: "2026-12-07" }]);
  });
  it("does not merge differently named exercises and uses deterministic ties within a date", () => {
    const marks = [set({ sessionId: "b", kg: 80, reps: 6 }), set({ sessionId: "a", kg: 80, reps: 8 }),
      set({ exerciseName: "Sentadilla goblet", kg: 20, reps: 12 })];
    const expected = [{ exercise: "Sentadilla", kg: 80, reps: 8, date: "2026-12-07" }, { exercise: "Sentadilla goblet", kg: 20, reps: 12, date: "2026-12-07" }];
    expect(topLoadPRs(marks)).toEqual(expected);
    expect(topLoadPRs([...marks].reverse())).toEqual(expected);
    expect(topLoadPRs(marks, 1)).toEqual(expected.slice(0, 1));
  });
});

describe("goals", () => {
  it("reads explicit weight only, never interprets free text", () => {
    expect(targetKg({ kind: "Peso corporal", targetWeightKg: 72 })).toBe(72);
    expect(targetKg({ kind: "Peso corporal" })).toBeNull();
    expect(targetKg({ kind: "Peso corporal", targetWeightKg: 74.5 })).toBe(74.5);
    expect(targetKg({ kind: "Fuerza", targetWeightKg: 100 })).toBeNull();
  });
  it("validates in Spanish and clears close fields on open goals", () => {
    const ok = goalInput.parse({ title: " Correr ", kind: "Hábitos", startDate: "2026-12-01", closedOn: "2026-12-02", result: "x" });
    expect(ok).toMatchObject({ title: "Correr", status: "Activa", closedOn: null, result: null, target: null });
    const bad = goalInput.safeParse({ title: "A", kind: "Otro", startDate: "2026-12-01", status: "Cerrada" });
    expect(bad.error?.issues[0]?.message).toBe("Para cerrar la meta poné la fecha de cierre.");
    expect(goalInput.safeParse({ title: "", kind: "Otro", startDate: "2026-12-01" }).error?.issues[0]?.message).toBe("Poné un nombre.");
  });
});

it("keeps homonyms and unlinked history separate while grouping a linked exercise across names",()=>{
  const base:SetLike={sessionId:"a",date:"2026-12-21",exerciseName:"Remo",kg:42,reps:6,done:true,kind:"effective"};
  const sets=[{...base,exerciseId:"a"},{...base,exerciseId:"a",exerciseName:"Remo polea",kg:52,sessionId:"b"},
    {...base,exerciseId:"b",kg:80},{...base,kg:100}];
  expect(topLoadPRs(sets).map(p=>[p.exerciseId??null,p.kg])).toEqual([[null,100],["b",80],["a",52]]);
  expect(topPRs(sets).map(p=>[p.exerciseId??null,p.kg])).toEqual([[null,100],["b",80],["a",52]]);
});
