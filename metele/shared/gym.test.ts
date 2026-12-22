import { describe, expect, it } from "vitest";
import { consistentExerciseNotes, exerciseNotesInput, applyDraftWarmups, warmupApplyBlock, PLATES, MAX_PLATE_PAIRS, validPlateInventory, workoutBlockAt, moveWorkoutBlock, canReplaceDraftExercise, replaceDraftExercise, draftReplacementMode, replaceWorkoutExercise, clock, consistentExerciseLinks, exerciseInput, exerciseVideoUrl, hasWorkoutActivity, plates, restOrDefault, routineInput, sessionInput, warmups, workoutCompletionIssue } from "./gym";

describe("plates", () => {
  it("loads an exact target with the fewest plates", () => {
    expect(plates(100, 20)).toEqual({ actual: 100, perSide: [25, 15], exact: true });
    expect(plates(60)).toEqual({ actual: 60, perSide: [20], exact: true });
    expect(plates(142.5, 20)).toEqual({ actual: 142.5, perSide: [25, 25, 10, 1.25], exact: true });
  });

  it("returns the bar alone when the target equals the bar", () => {
    expect(plates(20, 20)).toEqual({ actual: 20, perSide: [], exact: true });
  });

  it("falls back to the closest lower load", () => {
    expect(plates(21, 20)).toEqual({ actual: 20, perSide: [], exact: false });
    expect(plates(23.75, 20)).toEqual({ actual: 22.5, perSide: [1.25], exact: false });
  });

  it("supports other bars", () => {
    expect(plates(45, 15)).toEqual({ actual: 45, perSide: [15], exact: true });
  });

  it("rejects invalid input", () => {
    expect(plates(10, 20)).toBeNull();
    expect(plates(60.1, 20)).toBeNull();
    expect(plates(Number.NaN, 20)).toBeNull();
    expect(plates(1001, 20)).toBeNull();
    expect(plates(60, 0)).toBeNull();
  });
});

describe("warmups", () => {
  it("matches V10.6: 40/60/80 % rounded down to a loadable weight", () => {
    expect(warmups(100, 20)).toEqual([{ kg: 40, reps: 8 }, { kg: 60, reps: 5 }, { kg: 80, reps: 3 }]);
  });
  it("drops duplicates and loads at or above the target", () => {
    expect(warmups(25, 20)).toEqual([{ kg: 20, reps: 8 }]);
    expect(warmups(20, 20)).toEqual([]);
  });
});

describe("helpers and schemas", () => {
  it("defaults rest to 90 s and formats clocks", () => {
    expect(restOrDefault(null)).toBe(90);
    expect(restOrDefault(150)).toBe(150);
    expect(clock(125)).toBe("02:05");
    expect(clock(-3)).toBe("00:00");
  });

  it("validates routines and sessions", () => {
    expect(routineInput.safeParse({ name: "X", cardio: null, items: [] }).success).toBe(false);
    expect(sessionInput.safeParse({ date: "2026-12-11", name: "X", durationSec: 60, cardio: null, sets: [
      { exerciseName: "A", exerciseOrder: 0, setOrder: 0, kg: 50, reps: 8, rir: 11, done: true, kind: "effective" },
    ] }).success).toBe(false);
  });
});

describe("workout completion", () => {
  const effective = { exerciseName: "A", exerciseOrder: 0, setOrder: 0, kg: 0, reps: 8, rir: null, done: true, kind: "effective" as const };
  it("accepts completed bodyweight series and explicitly recorded cardio", () => {
    expect(hasWorkoutActivity({ sets: [effective], cardio: null })).toBe(true);
    expect(hasWorkoutActivity({ sets: [], cardio: "15 min caminata" })).toBe(true);
  });
  it("rejects empty, warmup-only, unfinished, incomplete and zero-rep evidence", () => {
    for (const sets of [[], [{ ...effective, kind: "warmup" as const }], [{ ...effective, done: false }], [{ ...effective, kg: null }], [{ ...effective, reps: null }], [{ ...effective, reps: 0 }]]) {
      expect(hasWorkoutActivity({ sets, cardio: "  " })).toBe(false);
    }
  });
});

describe("completion of each marked set", () => {
  const base = { exerciseName: "Sentadilla", exerciseOrder: 0, setOrder: 0, kg: 0, reps: 8, rir: null, done: true, kind: "effective" as const };
  it("identifies an incomplete effective set even with a completed set and cardio", () => {
    const bad = { ...base, setOrder: 1, reps: null };
    expect(workoutCompletionIssue({ cardio: "10 min bici", sets: [base, bad] })).toContain("Sentadilla · S2");
    expect(workoutCompletionIssue({ cardio: null, sets: [base, { ...bad, kg: null }] })).toContain("Sentadilla · S2");
  });
  it("identifies warmups separately and permits incomplete unfinished rows", () => {
    const warmup = { ...base, kind: "warmup" as const, reps: 0 };
    expect(workoutCompletionIssue({ cardio: "10 min bici", sets: [warmup, base] })).toContain("Sentadilla · A1");
    expect(workoutCompletionIssue({ cardio: null, sets: [base, { ...warmup, done: false }, { ...base, done: false, kg: null, reps: null }] })).toBeNull();
  });
});

it("preserves missing link fields in pre-082 save receipts and rejects inconsistent linked groups",()=>{
  const payload={date:"2026-12-21",name:"Rutina",durationSec:80,cardio:null,sets:[{exerciseName:"Remo",exerciseOrder:0,setOrder:0,kg:42,reps:8,rir:2,done:true,kind:"effective" as const}]};
  const parsed=sessionInput.parse(payload);
  expect(JSON.stringify(parsed)).toBe(JSON.stringify(payload));
  const linked={...parsed.sets[0]!,exerciseId:"ex-a"};
  expect(consistentExerciseLinks([linked,{...linked}])).toBe(true);
  expect(consistentExerciseLinks([linked,{...linked,exerciseId:"ex-b"}])).toBe(false);
  expect(consistentExerciseLinks([linked,{...linked,exerciseId:null}])).toBe(false);
  expect(consistentExerciseLinks([linked,{...linked,exerciseName:"Otro"}])).toBe(false);
  expect(consistentExerciseLinks([linked,{...linked,exerciseId:"ex-b",exerciseOrder:1}])).toBe(true);
});

describe("exercise video links", () => {
  it("permits valid explicit web links only and never propagates credentials or executable schemes", () => {
    expect(exerciseVideoUrl(" https://example.invalid/video?v=1 ")).toBe("https://example.invalid/video?v=1");
    expect(exerciseVideoUrl("HTTP://example.invalid/video")).toBe("http://example.invalid/video");
    for (const unsafe of [null, undefined, "", "javascript:alert(1)", "data:text/html,a", "//example.invalid/video", "https://", "https://user:pass@example.invalid/video", "ftp://example.invalid/video"])
      expect(exerciseVideoUrl(unsafe)).toBeNull();
    const base = { name: "Remo", technique: null, muscles: null };
    expect(exerciseInput.safeParse({ ...base, video: null }).success).toBe(true);
    expect(exerciseInput.safeParse({ ...base, video: "https://example.invalid/video" }).success).toBe(true);
    expect(exerciseInput.safeParse({ ...base, video: "javascript:alert(1)" }).success).toBe(false);
    expect(exerciseInput.safeParse({ ...base, video: "https://user:pass@example.invalid" }).success).toBe(false);
  });
});

describe("replacing a workout exercise", () => {
  const blank = { kg: "", reps: "", rir: "", done: false };
  const planned = { name: "Remo", exerciseId: "old", note: "Usá la polea", reps: "8", restSec: 90, group: "A", sets: [blank, blank], warmups: [blank] };
  const choice = { id: "new", name: "Remo" };
  it("uses the explicit catalog identity, preserves the plan and removes the old exercise's note", () => {
    expect(canReplaceDraftExercise(planned)).toBe(true);
    expect(replaceDraftExercise(planned, choice)).toEqual({ ...planned, exerciseId: "new", note: null });
    expect(planned.exerciseId).toBe("old");
    expect(replaceDraftExercise(planned, { id: "old", name: "Remo" })).toBeNull();
    expect(replaceDraftExercise({ ...planned, exerciseId: null }, choice)?.exerciseId).toBe("new");
  });
  it("blocks replacement for any typed value or marked row, including warmups", () => {
    for (const row of [{ ...blank, kg: "0" }, { ...blank, kg: "7," }, { ...blank, reps: "8" }, { ...blank, rir: "0" }, { ...blank, done: true }]) {
      for (const kind of ["sets", "warmups"] as const) {
        const current = { ...planned, [kind]: [row] };
        expect(canReplaceDraftExercise(current)).toBe(false);
        expect(replaceDraftExercise(current, choice)).toBeNull();
      }
    }
  });
});

describe("replacing only the pending series of a workout", () => {
  const blank = { kg: "", reps: "", rir: "", done: false };
  const completed = { kg: "0", reps: "8", rir: "2", done: true };
  const original = { name: "Press máquina", exerciseId: "old", note: "Ajustá el asiento", sessionNote: "Asiento alto", reps: "8", restSec: 120, group: null as string | null, sets: [completed, blank, blank], warmups: [{ ...completed, kg: "10" }] };
  const later = { ...original, exerciseId: "later", name: "Remo" };
  const choice = { id: "new", name: "Press banca" };

  it("splits only blank remaining series and keeps the original recorded rows, warmups, notes and next position", () => {
    const exercises = [original, later];
    expect(draftReplacementMode(exercises, 0)).toEqual({ kind: "remaining", count: 2 });
    const result = replaceWorkoutExercise(exercises, 0, choice);
    expect(result?.activeIndex).toBe(1);
    expect(result?.exercises).toEqual([
      { ...original, sets: [completed] },
      { ...original, name: choice.name, exerciseId: choice.id, note: null, sessionNote: "", sets: [blank, blank], warmups: [] },
      later,
    ]);
    expect(result?.exercises[2]).toBe(later);
    expect(original.sets).toEqual([completed, blank, blank]);
    expect(replaceWorkoutExercise(exercises, 0, { id: "old", name: "Otro nombre" })).toBeNull();
  });

  it("does not split an incomplete, noncontiguous or finished exercise or a started superseries", () => {
    for (const ex of [
      { ...original, group: "A" },
      { ...original, sets: [completed, { ...blank, kg: "0" }, blank] },
      { ...original, sets: [completed, { ...blank, reps: "8" }] },
      { ...original, sets: [completed, { ...blank, rir: "0" }] },
      { ...original, sets: [blank, completed, blank] },
      { ...original, sets: [{ ...completed, reps: "" }, blank] },
      { ...original, sets: [completed, completed] },
      { ...original, sets: [blank, blank] },
    ]) {
      expect(draftReplacementMode([ex], 0)).toBeNull();
      expect(replaceWorkoutExercise([ex], 0, choice)).toBeNull();
    }
  });

  it("retains untouched exercise replacement (even in a group or at the 60-position cap)", () => {
    const untouched = { ...original, group: "A", sets: [blank], warmups: [], sessionNote: "" };
    const exercises = Array.from({ length: 60 }, () => untouched);
    expect(draftReplacementMode(exercises, 0)).toEqual({ kind: "replace" });
    const result = replaceWorkoutExercise(exercises, 0, choice);
    expect(result?.activeIndex).toBe(0);
    expect(result?.exercises).toHaveLength(60);
    expect(result?.exercises[0]).toEqual({ ...untouched, name: choice.name, exerciseId: choice.id, note: null });
    expect(draftReplacementMode([original, ...exercises.slice(1)], 0)).toBeNull();
    expect(draftReplacementMode(exercises, -1)).toBeNull();
    expect(draftReplacementMode(exercises, 0.5)).toBeNull();
  });
});

describe("reordering workout blocks", () => {
  const blank = { kg: "", reps: "", rir: "", done: false };
  const item = (name: string, group: string | null = null) => ({ name, exerciseId: name, note: null, group, restSec: 90, sets: [blank], warmups: [] as typeof blank[] });
  it("swaps whole contiguous groups and standalone exercises without changing any exercise object", () => {
    const a = item("A"), b = item("B", "1"), c = item("C", "1"), d = item("D");
    const original = [a, b, c, d];
    expect(workoutBlockAt(original, 2)).toEqual({ start: 1, end: 2, movable: true });
    const reordered = moveWorkoutBlock(original, 1, 1)!;
    expect(reordered).toEqual([a, d, b, c]);
    expect(reordered[2]).toBe(b);
    expect(reordered[3]).toBe(c);
    expect(original).toEqual([a, b, c, d]);
    expect(moveWorkoutBlock(reordered, 2, -1)).toEqual(original);
    expect(moveWorkoutBlock(original, 2, -1)).toBeNull();
    expect(moveWorkoutBlock(original, 0, -1)).toBeNull();
    expect(moveWorkoutBlock(original, 3, 1)).toBeNull();
  });
  it("keeps entered sets, partially entered warmups, and their entire grouped round fixed", () => {
    const a = item("A"), b = item("B", "1"), c = { ...item("C", "1"), warmups: [{ ...blank, kg: "0" }] }, d = item("D");
    const original = [a, b, c, d];
    expect(moveWorkoutBlock(original, 0, 1)).toBeNull();
    expect(moveWorkoutBlock(original, 1, 1)).toBeNull();
    expect(moveWorkoutBlock(original, 3, -1)).toBeNull();
    expect(moveWorkoutBlock([{ ...a, sets: [{ ...blank, done: true }] }, d], 1, -1)).toBeNull();
  });
  it("does not break up noncontiguous groups or permit invalid indices", () => {
    const original = [item("A", "1"), item("B"), item("C", "1"), item("D")];
    expect(workoutBlockAt(original, 0)?.movable).toBe(false);
    expect(moveWorkoutBlock(original, 1, -1)).toBeNull();
    expect(moveWorkoutBlock(original, 1, 1)).toBeNull();
    expect(moveWorkoutBlock(original, -1, 1)).toBeNull();
    expect(moveWorkoutBlock(original, 1.5, 1)).toBeNull();
  });
});

describe("finite plate inventory", () => {
  it("never uses more pairs than available and finds the closest attainable lower load", () => {
    const inventory = [0, 1, 0, 1, 0, 0, 0];
    expect(plates(100, 20, inventory)).toEqual({ actual: 80, perSide: [20, 10], exact: false });
    expect(plates(60, 20, inventory)).toEqual({ actual: 60, perSide: [20], exact: true });
    expect(plates(100, 20, PLATES.map(() => 0))).toEqual({ actual: 20, perSide: [], exact: false });
  });
  it("chooses the exact load with fewest available plates, including non-greedy combinations and repeated pairs", () => {
    expect(plates(100, 20, [1, 2, 0, 0, 0, 0, 0])).toEqual({ actual: 100, perSide: [20, 20], exact: true });
    expect(plates(100, 20, [0, 2, 0, 2, 0, 0, 0])).toEqual({ actual: 100, perSide: [20, 20], exact: true });
    expect(plates(140, 20, [0, 3, 0, 0, 0, 0, 0])).toEqual({ actual: 140, perSide: [20, 20, 20], exact: true });
  });
  it("keeps every approximation attainable with the same equipment and below the requested working load", () => {
    const inventory = [0, 1, 0, 1, 0, 0, 0];
    const rows = warmups(80, 20, inventory);
    expect(rows).toEqual([{ kg: 20, reps: 8 }, { kg: 40, reps: 5 }, { kg: 60, reps: 3 }]);
    for (const row of rows) expect(plates(row.kg, 20, inventory)?.exact).toBe(true);
    expect(warmups(20, 20, PLATES.map(() => 0))).toEqual([]);
  });
  it("rejects malformed counts instead of reverting to assumed unlimited equipment", () => {
    const bad = [[1, 2], [-1, 1, 1, 1, 1, 1, 1], [1.5, 1, 1, 1, 1, 1, 1], [MAX_PLATE_PAIRS + 1, 0, 0, 0, 0, 0, 0], [NaN, 0, 0, 0, 0, 0, 0]];
    for (const value of bad) {
      expect(validPlateInventory(value)).toBe(false);
      expect(plates(100, 20, value)).toBeNull();
      expect(warmups(100, 20, value)).toEqual([]);
    }
    expect(validPlateInventory([0, 0, 0, 0, 0, 0, MAX_PLATE_PAIRS])).toBe(true);
    expect(validPlateInventory(["1", 0, 0, 0, 0, 0, 0])).toBe(false);
    expect(validPlateInventory(null)).toBe(false);
  });
  it("matches exhaustive small-inventory combinations for maximum load and minimal pair count", () => {
    const inventory = [1, 2, 1, 2, 1, 1, 1];
    let all = [{ weight: 0, count: 0 }];
    PLATES.forEach((p, i) => {
      all = all.flatMap(x => Array.from({ length: inventory[i]! + 1 }, (_, n) => ({ weight: x.weight + 2 * p * n, count: x.count + n })));
    });
    for (let target = 20; target <= 190; target += 0.25) {
      const best = all.filter(x => x.weight + 20 <= target).sort((a, b) => b.weight - a.weight || a.count - b.count)[0]!;
      const p = plates(target, 20, inventory)!;
      expect(p.actual).toBe(best.weight + 20);
      expect(p.perSide.length).toBe(best.count);
      expect(PLATES.every((weight, i) => p.perSide.filter(x => x === weight).length <= inventory[i]!)).toBe(true);
    }
  });
});

describe("applying suggested warmups", () => {
  const blank = { kg: "", reps: "", rir: "", done: false };
  const planned = { name: "Press con barra", exerciseId: "id1", note: "Controlá la bajada", group: "A", restSec: 90, sets: [{ ...blank, kg: "80", reps: "8" }], warmups: [blank, blank] };
  const suggestions = [{ kg: 20, reps: 8 }, { kg: 40, reps: 5 }, { kg: 60, reps: 3 }];
  it("fills blank rows and appends up to three, preserving the target, plan and original object", () => {
    const next = applyDraftWarmups(planned, suggestions)!;
    expect(next.warmups).toEqual([{ ...blank, kg: "20", reps: "8" }, { ...blank, kg: "40", reps: "5" }, { ...blank, kg: "60", reps: "3" }]);
    expect(next.sets).toBe(planned.sets);
    expect(next.group).toBe("A");
    expect(next.note).toBe(planned.note);
    expect(planned.warmups).toEqual([blank, blank]);
    expect(applyDraftWarmups(next, suggestions)).toBeNull();
  });
  it("preserves surplus blank rows and formats decimal weights without marking them done", () => {
    const initial = { ...planned, warmups: [blank, blank, blank] };
    const next = applyDraftWarmups(initial, [{ kg: 22.5, reps: 8 }])!;
    expect(next.warmups).toEqual([{ ...blank, kg: "22,5", reps: "8" }, blank, blank]);
    expect(next.warmups[1]).toBe(initial.warmups[1]);
  });
  it("blocks any marked effective set or entered/marked warmup row, including zero and partial values", () => {
    for (const s of [{ ...blank, kg: "0" }, { ...blank, kg: "7," }, { ...blank, reps: "8" }, { ...blank, rir: "0" }, { ...blank, done: true }]) {
      const ex = { ...planned, warmups: [blank, s] };
      expect(warmupApplyBlock(ex)).toBe("warmup");
      expect(applyDraftWarmups(ex, suggestions)).toBeNull();
    }
    const started = { ...planned, sets: [{ ...blank, done: true }] };
    expect(warmupApplyBlock(started)).toBe("effective");
    expect(applyDraftWarmups(started, suggestions)).toBeNull();
  });
  it("rejects empty, excessive, invalid or non-increasing sequences instead of changing the draft", () => {
    for (const rows of [[], [...suggestions, { kg: 70, reps: 1 }], [{ kg: 0, reps: 8 }], [{ kg: 20.1, reps: 8 }], [{ kg: 20, reps: 0 }], [{ kg: 20, reps: 1.5 }], [{ kg: 20, reps: 8 }, { kg: 20, reps: 5 }], [{ kg: 40, reps: 8 }, { kg: 20, reps: 5 }]]) {
      expect(applyDraftWarmups(planned, rows)).toBeNull();
    }
  });
});

describe("exercise notes identities", () => {
  const blank = { kg: "", reps: "", rir: "", done: false };
  const a = { name: "Remo", exerciseId: "polea", note: "Indicación de rutina", sessionNote: "Anotación de sesión", group: null, sets: [blank], warmups: [] };
  it("does not transfer a note to a substituted exercise and treats it as recorded work for reordering", () => {
    expect(canReplaceDraftExercise(a)).toBe(false);
    expect(replaceDraftExercise(a, { id: "mancuerna", name: "Remo" })).toBeNull();
    expect(moveWorkoutBlock([a, { ...a, sessionNote: "" }], 0, 1)).toBeNull();
    expect(canReplaceDraftExercise({ ...a, sessionNote: "" })).toBe(true);
  });
  it("matches notes to distinct positions even when names are identical", () => {
    const sets = [{ exerciseOrder: 0, exerciseName: "Remo", exerciseId: "a" }, { exerciseOrder: 1, exerciseName: "Remo", exerciseId: "b" }];
    const notes = exerciseNotesInput.parse([{ exerciseOrder: 1, text: "  Otra técnica  " }]);
    expect(notes).toEqual([{ exerciseOrder: 1, text: "Otra técnica" }]);
    expect(consistentExerciseNotes(sets, notes)).toBe(true);
    expect(consistentExerciseNotes(sets, [...notes, ...notes])).toBe(false);
    expect(consistentExerciseNotes(sets, [{ exerciseOrder: 2, text: "No existe" }])).toBe(false);
    expect(consistentExerciseNotes([...sets, { ...sets[1]!, exerciseId: "a" }], notes)).toBe(false);
  });
});
