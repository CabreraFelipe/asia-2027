// Gym module: request schemas and pure helpers shared by the worker and the app.
import { z } from "zod";
import { measurementModeInput, measurementInput, completeMeasurement, parseDraftMeasurement, type DraftMeasurement, type MeasurementMode } from "./gym-measurements";
import { validRoutineOriginId } from "./gym-routine-origin";
import { planAssignmentInput } from "./gym-plan";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida.");
const text = (max: number) => z.string().trim().max(max).nullable();
// Missing is distinct from null: preserve the exact payload of pre-link receipts.
export const exerciseIdInput = z.string().min(1).max(200).nullable().optional();

export const routineItemInput = z.object({
  exerciseName: z.string().trim().min(1, "Cada ejercicio necesita un nombre.").max(200),
  exerciseId: exerciseIdInput,
  tracking: measurementModeInput.nullable().optional(),
  sets: z.number().int().min(1).max(30),
  reps: text(40),
  restSec: z.number().int().min(0).max(3600).nullable(),
  group: text(40),
  note: text(1000),
});

export const routineInput = z.object({
  name: z.string().trim().min(1, "Poné un nombre a la rutina.").max(200),
  cardio: text(300),
  items: z.array(routineItemInput).min(1, "Agregá al menos un ejercicio.").max(60),
});

export const setInput = z.object({
  exerciseName: z.string().trim().min(1).max(200),
  exerciseId: exerciseIdInput,
  exerciseOrder: z.number().int().min(0).max(100),
  setOrder: z.number().int().min(0).max(100),
  kg: z.number().min(0).max(1000).nullable(),
  reps: z.number().int().min(0).max(1000).nullable(),
  rir: z.number().int().min(0).max(10).nullable(),
  done: z.boolean(),
  kind: z.enum(["effective", "warmup"]),
  measurement: measurementInput.nullable().optional(),
});

export const MAX_SESSION_NOTE_LENGTH = 500;
export const SESSION_NOTES_KEY = "meteleExerciseNotesV1";
export const exerciseNoteInput = z.object({
  exerciseOrder: z.number().int().min(0).max(100),
  text: z.string().trim().min(1).max(MAX_SESSION_NOTE_LENGTH),
});
export const exerciseNotesInput = z.array(exerciseNoteInput).max(101);
export type ExerciseNote = z.infer<typeof exerciseNoteInput>;

export const sessionInput = z.object({
  date: day,
  name: z.string().trim().min(1).max(200),
  durationSec: z.number().int().min(0).max(86_400).nullable(),
  cardio: text(1000),
  sets: z.array(setInput).max(600),
  exerciseNotes: exerciseNotesInput.optional(), // Absent remains distinct from explicit removal.
});

// Origin belongs to the initial save only, not editable history. Missing
// remains distinct from supplied for older receipts and pending drafts.
export const sessionSaveInput = sessionInput.extend({ routineId: z.string().refine(validRoutineOriginId, "Identidad de rutina no válida.").optional(), planAssignment: planAssignmentInput.optional() });
export const createSessionInput = sessionSaveInput.extend({ operationId: z.uuid().optional() });

// Only explicit web links are suitable for external navigation; never embed or auto-load them.
export function exerciseVideoUrl(value: string | null | undefined): string | null {
  if (typeof value !== "string" || !/^https?:\/\//i.test(value.trim())) return null;
  try {
    const url = new URL(value.trim());
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export const exerciseInput = z.object({
  name: z.string().trim().min(1, "Poné un nombre al ejercicio.").max(200),
  technique: text(2000),
  video: z.string().trim().url("El video tiene que ser un enlace.").max(500).refine((value) => exerciseVideoUrl(value) !== null, "Usá un enlace http o https para el video.").nullable(),
  muscles: z.array(z.string().trim().min(1).max(60)).max(20).nullable(),
});

export type RoutineInput = z.infer<typeof routineInput>;
export type RoutineItemInput = z.infer<typeof routineItemInput>;
export type SetInput = z.infer<typeof setInput>;
export type SessionInput = z.infer<typeof sessionInput>;
export type SessionSaveInput = z.infer<typeof sessionSaveInput>;

// A linked exercise group may not silently combine different catalog records or unlinked sets.
export function consistentExerciseLinks(sets: Pick<SetInput,"exerciseOrder"|"exerciseName"|"exerciseId">[]) {
  const groups = Map.groupBy(sets, s=>s.exerciseOrder);
  return [...groups.values()].every(group=>{
    const linked=group.find(s=>s.exerciseId!=null);
    return !linked||group.every(s=>s.exerciseId===linked.exerciseId&&s.exerciseName===linked.exerciseName);
  });
}

// Notes belong to a single workout position, not to the exercise name or catalog globally.
export function consistentExerciseNotes(sets: readonly Pick<SetInput, "exerciseOrder" | "exerciseName" | "exerciseId">[], notes: readonly ExerciseNote[] | undefined) {
  if (notes === undefined) return true;
  const groups = Map.groupBy(sets, s => s.exerciseOrder);
  const seen = new Set<number>();
  return notes.every(note => {
    const group = groups.get(note.exerciseOrder);
    if (!group?.length || seen.has(note.exerciseOrder)) return false;
    seen.add(note.exerciseOrder);
    const first = group[0]!;
    return group.every(s => s.exerciseName === first.exerciseName && (s.exerciseId ?? null) === (first.exerciseId ?? null));
  });
}

// New workouts need recorded activity; keep the base schema compatible with old receipts and history.
export const WORKOUT_COMPLETION_REQUIRED = "Completá al menos una serie efectiva con peso (0 kg si es sin carga) y repeticiones, o anotá el cardio realizado.";
function hasSetValues(s: Pick<SetInput, "kg" | "reps">) {
  return s.kg !== null && Number.isFinite(s.kg) && s.kg >= 0 && s.kg <= 1000 && s.reps !== null && Number.isInteger(s.reps) && s.reps > 0 && s.reps <= 1000;
}
type ReferenceSet = Pick<SetInput, "kg" | "reps" | "rir" | "done" | "kind">;
export function isRecordedEffectiveSet(s: ReferenceSet): s is ReferenceSet & { kg: number; reps: number; done: true; kind: "effective" } {
  return s.kind === "effective" && s.done && hasSetValues(s);
}
export function lastEffectiveSummary(sets: ReferenceSet[]) {
  const rows = sets.filter(isRecordedEffectiveSet);
  if (!rows.length) return null;
  return {
    rows,
    count: rows.length,
    kgMin: Math.min(...rows.map((s) => s.kg)),
    kgMax: Math.max(...rows.map((s) => s.kg)),
    reps: rows.every((s) => s.reps === rows[0]!.reps) ? rows[0]!.reps : null,
  };
}

// Use the same parsing and validation for the draft copy shortcut and workout save.
export function parseDraftNumber(s: string) {
  const x = Number(s.trim().replace(",", "."));
  return s.trim() === "" || !Number.isFinite(x) ? null : x;
}
export function nextCopy(sets: { kg: string; reps: string; done: boolean }[]) {
  const index = sets.findIndex((s) => !s.done);
  if (index <= 0) return null;
  const from = sets[index - 1], to = sets[index];
  if (!from?.done || !to || !hasSetValues({ kg: parseDraftNumber(from.kg), reps: parseDraftNumber(from.reps) }) || to.kg.trim() || to.reps.trim()) return null;
  return { index, kg: from.kg, reps: from.reps };
}
export function hasWorkoutActivity(session: Pick<SessionInput, "sets" | "cardio">) {
  return Boolean(session.cardio?.trim()) || session.sets.some(s => s.measurement == null ? isRecordedEffectiveSet(s) : s.done && s.kind === "effective" && completeMeasurement(s.measurement));
}

// New saves only: marked rows must be valid, even when other sets or cardio would qualify the workout.
// Unfinished rows are allowed; history and old idempotent receipts are not reinterpreted.
export function firstIncompleteMarkedSetIndex(sets: SetInput[]) {
  return sets.findIndex((s) => s.done && (s.measurement == null ? !hasSetValues(s) : !completeMeasurement(s.measurement)));
}
export function workoutCompletionIssue(session: Pick<SessionInput, "sets" | "cardio">): string | null {
  const index = firstIncompleteMarkedSetIndex(session.sets);
  if (index !== -1) {
    const row = session.sets[index]!;
    const number = session.sets.slice(0, index + 1).filter((s) => s.exerciseOrder === row.exerciseOrder && s.kind === row.kind).length;
    const warmup = row.kind === "warmup";
    if (row.measurement != null) return `${row.exerciseName} · ${warmup ? "A" : "S"}${number}: completá la medición o desmarcá la serie.`;
    return `${row.exerciseName} · ${warmup ? "A" : "S"}${number}: completá el peso (0 kg si es sin carga) y las repeticiones (al menos 1), o desmarcá la ${warmup ? "aproximación" : "serie"}.`;
  }
  return hasWorkoutActivity(session) ? null : session.sets.some(s => s.measurement != null) ? "Completá al menos una serie o anotá el cardio realizado." : WORKOUT_COMPLETION_REQUIRED;
}

// V10.6 default: free bar, unlimited standard pairs, 0.25 kg steps, closest lower load.
export const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25] as const;
export const DEFAULT_BAR = 20;
export const MAX_PLATE_PAIRS = 50;

// Array follows PLATES, one unit is a pair (one disk on each side).
export type PlateInventory = readonly number[];
export function validPlateInventory(value: unknown): value is PlateInventory {
  return Array.isArray(value) && value.length === PLATES.length && PLATES.every((_, i) =>
    Number.isInteger(value[i]) && value[i] >= 0 && value[i] <= MAX_PLATE_PAIRS);
}

export function plates(target: number, bar = DEFAULT_BAR, inventory?: PlateInventory) {
  const ok = (x: number) => Number.isFinite(x) && Number.isInteger(x * 4);
  if (!(ok(target) && ok(bar) && target <= 1000 && bar >= 0.25 && bar <= 100 && target >= bar)) return null;
  if (inventory !== undefined && !validPlateInventory(inventory)) return null;
  // Index = total plate load in 0.5 kg units; one plate of p kg per side adds 4p units.
  const units = Math.floor((target - bar) * 2);
  const best: (number[] | null)[] = Array(units + 1).fill(null);
  best[0] = [];
  if (inventory === undefined) {
    // Preserve the exact original choice and tie-breaks when no inventory is defined.
    for (let i = 1; i <= units; i++)
      for (const p of PLATES) {
        const prev = best[i - p * 4];
        if (i - p * 4 >= 0 && prev && (!best[i] || prev.length + 1 < best[i]!.length)) best[i] = [...prev, p];
      }
  } else {
    // Bounded knapsack: decompose each available pair count into single-use binary bundles.
    // Descending traversal prevents reusing a bundle; minimize number of disks for each attainable load.
    PLATES.forEach((p, index) => {
      let remaining = inventory[index]!, bundle = 1;
      while (remaining > 0) {
        const count = Math.min(bundle, remaining), weight = count * p * 4;
        for (let i = units; i >= weight; i--) {
          const prev = best[i - weight];
          if (prev && (!best[i] || prev.length + count < best[i]!.length)) best[i] = [...prev, ...Array<number>(count).fill(p)];
        }
        remaining -= count;
        bundle *= 2;
      }
    });
  }
  let n = units;
  while (!best[n]) n--;
  const actual = bar + n / 2;
  return { actual, perSide: best[n]!.toSorted((a, b) => b - a), exact: actual === target };
}

// V10.6 approach sets: 40% × 8, 60% × 5, 80% × 3, rounded down to a loadable weight, below the target.
export function warmups(target: number, bar = DEFAULT_BAR, inventory?: PlateInventory) {
  if (!plates(target, bar, inventory)) return [];
  const out: { kg: number; reps: number }[] = [];
  for (const [fraction, reps] of [[0.4, 8], [0.6, 5], [0.8, 3]] as const) {
    const kg = plates(Math.max(bar, Math.floor(target * fraction * 4) / 4), bar, inventory)!.actual;
    if (kg < target && !out.some((x) => x.kg === kg)) out.push({ kg, reps });
  }
  return out;
}

// V10.6 falls back to 90 s when a routine has no rest.
export const restOrDefault = (restSec: number | null | undefined) => (restSec && restSec > 0 ? restSec : 90);

type RestExercise = {
  group: string | null;
  restSec: number | null;
  sets: { kg: string; reps: string; done: boolean; measurement?: DraftMeasurement }[];
};

function completedDraftRow(row: RestExercise["sets"][number] | undefined) {
  if (!row?.done) return false;
  if (row.measurement) { const measurement = parseDraftMeasurement(row.measurement); return measurement !== null && completeMeasurement(measurement); }
  return hasSetValues({ kg: parseDraftNumber(row.kg), reps: parseDraftNumber(row.reps) });
}

// V10.6: one rest after all members of the effective-series round complete it.
// An invalid marked row does not start a rest; correcting it can complete the round.
export function restAfterExerciseChange(exercises: RestExercise[], index: number, next: RestExercise): number | null {
  const previous = exercises[index];
  if (!previous) return null;
  const round = next.sets.findIndex((row, i) => completedDraftRow(row) && !completedDraftRow(previous.sets[i]));
  if (round < 0) return null;
  const group = next.group?.trim();
  const peers = group ? exercises.filter((exercise, i) => i !== index && exercise.group?.trim() === group) : [];
  if (peers.some((exercise) => exercise.sets[round] && !completedDraftRow(exercise.sets[round]))) return null;
  return Math.max(restOrDefault(next.restSec), ...peers.map((exercise) => restOrDefault(exercise.restSec)));
}

type RestClock = { end: number; paused: number | null };
export function restSeconds(rest: RestClock | null, now: number) {
  return rest ? (rest.paused ?? Math.max(0, Math.ceil((rest.end - now) / 1000))) : 0;
}
export function toggleRestPause(rest: RestClock, now: number): RestClock | null {
  const remaining = restSeconds(rest, now);
  if (remaining <= 0) return null;
  return rest.paused === null ? { ...rest, paused: remaining } : { end: now + remaining * 1000, paused: null };
}
export function adjustRest(rest: RestClock, delta: number, now: number): RestClock | null {
  if (rest.paused !== null) {
    const paused = rest.paused + delta;
    return paused > 0 ? { ...rest, paused } : null;
  }
  const end = rest.end + delta * 1000;
  return end > now ? { ...rest, end } : null;
}

export const clock = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

type ReplaceableDraftExercise = {
  name: string;
  exerciseId?: string | null;
  note: string | null;
  sessionNote?: string;
  tracking?: MeasurementMode | null;
  sets: { kg: string; reps: string; rir: string; done: boolean; measurement?: DraftMeasurement }[];
  warmups: { kg: string; reps: string; rir: string; done: boolean; measurement?: DraftMeasurement }[];
};

// Never move even partially typed values (including zero) onto another exercise.
function blankDraftSet(s: ReplaceableDraftExercise["sets"][number]) {
  return !s.done && s.kg === "" && s.reps === "" && s.rir === "" && (!s.measurement || Object.values(s.measurement.values).every(v => v === ""));
}
export function canReplaceDraftExercise(exercise: ReplaceableDraftExercise) {
  return !exercise.sessionNote && [...exercise.sets, ...exercise.warmups].every(blankDraftSet);
}

export type WarmupSuggestion = { kg: number; reps: number };

// Applying a whole calculated sequence is only safe before any warmup or effective series was performed.
// Typed target weights/reps in unfinished effective series are preserved exactly.
export function warmupApplyBlock(exercise: ReplaceableDraftExercise): "warmup" | "effective" | null {
  if (exercise.tracking || exercise.sets.some(s => s.done)) return "effective";
  if (exercise.warmups.length > 3 || exercise.warmups.some(s => !blankDraftSet(s))) return "warmup";
  return null;
}

export function applyDraftWarmups<T extends ReplaceableDraftExercise>(exercise: T, suggestions: readonly WarmupSuggestion[]): T | null {
  if (warmupApplyBlock(exercise) !== null || suggestions.length === 0 || suggestions.length > 3) return null;
  if (!suggestions.every((s, i) => Number.isInteger(s.kg * 4) && s.kg > 0 && s.kg <= 1000 &&
    Number.isInteger(s.reps) && s.reps > 0 && s.reps <= 1000 && (i === 0 || s.kg > suggestions[i - 1]!.kg))) return null;
  // Fill existing blank rows first, append if needed, and preserve surplus blank rows.
  // Suggested values are never marked done or transferred to effective series.
  const rows = suggestions.map(s => ({ kg: String(s.kg).replace(".", ","), reps: String(s.reps), rir: "", done: false }));
  return { ...exercise, warmups: [...rows, ...exercise.warmups.slice(rows.length)] };
}

export function replaceDraftExercise<T extends ReplaceableDraftExercise>(exercise: T, replacement: { id: string; name: string }): T | null {
  if (exercise.tracking || !canReplaceDraftExercise(exercise) || replacement.id === exercise.exerciseId) return null;
  // Keep the planned series, rest and round; the old exercise's cues are not transferable.
  return { ...exercise, exerciseId: replacement.id, name: replacement.name, note: null };
}

type OrderedDraftExercise = ReplaceableDraftExercise & { group: string | null };

export type DraftReplacementMode = { kind: "replace" } | { kind: "remaining"; count: number };

// Only a completed prefix followed by untouched series can be split. An in-progress
// superseries has shared round timing, so it must remain a single uninterrupted block.
// Cap workout positions at the existing last-history query limit (60).
export function draftReplacementMode(exercises: readonly OrderedDraftExercise[], index: number): DraftReplacementMode | null {
  if (!Number.isInteger(index) || index < 0 || index >= exercises.length) return null;
  const exercise = exercises[index]!;
  // Until alternatives carry an explicit measurement mode, never substitute a measured exercise.
  if (exercise.tracking) return null;
  if (canReplaceDraftExercise(exercise)) return { kind: "replace" };
  if (exercise.group?.trim() || exercises.length >= 60) return null;
  const firstPending = exercise.sets.findIndex(s => !s.done);
  if (firstPending <= 0 || !exercise.sets.slice(0, firstPending).every(completedDraftRow) ||
    !exercise.sets.slice(firstPending).every(blankDraftSet)) return null;
  return { kind: "remaining", count: exercise.sets.length - firstPending };
}

// The old and new exercise have separate positions: persisted exercise IDs,
// completed rows, warmups and session notes never migrate to the alternative.
export function replaceWorkoutExercise<T extends OrderedDraftExercise>(exercises: readonly T[], index: number, replacement: { id: string; name: string }): { exercises: T[]; activeIndex: number } | null {
  const mode = draftReplacementMode(exercises, index);
  if (!mode) return null;
  const original = exercises[index]!;
  if (replacement.id === original.exerciseId) return null;
  if (mode.kind === "replace") {
    const next = replaceDraftExercise(original, replacement);
    return next ? { exercises: exercises.map((x, i) => i === index ? next : x), activeIndex: index } : null;
  }
  const completed = original.sets.length - mode.count;
  const previous = { ...original, sets: original.sets.slice(0, completed) };
  const next = {
    ...original, exerciseId: replacement.id, name: replacement.name, note: null, sessionNote: "", warmups: [],
    sets: original.sets.slice(completed),
  };
  return { exercises: [...exercises.slice(0, index), previous, next, ...exercises.slice(index + 1)], activeIndex: index + 1 };
}

const workoutGroup = (exercise: OrderedDraftExercise) => exercise.group?.trim() || null;

// A contiguous superseries is one block. Disjoint groups and started blocks stay fixed.
export function workoutBlockAt(exercises: readonly OrderedDraftExercise[], index: number) {
  if (!Number.isInteger(index) || index < 0 || index >= exercises.length) return null;
  const group = workoutGroup(exercises[index]!);
  let start = index, end = index;
  if (group !== null) {
    while (start > 0 && workoutGroup(exercises[start - 1]!) === group) start--;
    while (end < exercises.length - 1 && workoutGroup(exercises[end + 1]!) === group) end++;
  }
  const disjoint = group !== null && exercises.some((x, i) => (i < start || i > end) && workoutGroup(x) === group);
  const movable = !disjoint && exercises.slice(start, end + 1).every(canReplaceDraftExercise);
  return { start, end, movable };
}

export function moveWorkoutBlock<T extends OrderedDraftExercise>(exercises: readonly T[], index: number, direction: -1 | 1): T[] | null {
  const block = workoutBlockAt(exercises, index);
  if (!block?.movable || block.start !== index || (direction !== -1 && direction !== 1)) return null;
  const adjacent = workoutBlockAt(exercises, direction === -1 ? block.start - 1 : block.end + 1);
  if (!adjacent?.movable) return null;
  const first = direction === -1 ? adjacent : block;
  const second = direction === -1 ? block : adjacent;
  return [
    ...exercises.slice(0, first.start),
    ...exercises.slice(second.start, second.end + 1),
    ...exercises.slice(first.start, first.end + 1),
    ...exercises.slice(second.end + 1),
  ];
}
