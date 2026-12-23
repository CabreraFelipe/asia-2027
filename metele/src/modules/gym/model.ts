// Gym client model: API shapes, the in-progress session kept in localStorage, and conversions.
import { MAX_SESSION_NOTE_LENGTH, type ExerciseNote, parseDraftNumber as num, type RoutineInput, type SessionSaveInput, type SetInput } from "../../../shared/gym";

import { completeMeasurement, draftMeasurement, emptyMeasurement, parseDraftMeasurement, type DraftMeasurement, type ExerciseMeasurement, type MeasurementMode } from "../../../shared/gym-measurements";
import type { PlanAssignment } from "../../../shared/gym-plan";

export type Item = RoutineInput["items"][number];
export type Routine = { id: string; name: string; cardio: string | null; source: "original" | "custom" | "pro" | "app"; position: number; archived: boolean; items: Item[] };
export type SavedSet = SetInput;
export type Session = { id: string; date: string; name: string | null; source: "classic" | "pro" | "app"; durationSec: number | null; cardio: string | null; revision: string; sets: SavedSet[]; exerciseNotes?: ExerciseNote[]; routineId?: string };
export type Last = { sessionId: string; date: string; sessionName: string | null; sets: { kg: number | null; reps: number | null; rir: number | null; done: boolean; kind: "effective" | "warmup" }[] };

// Inputs stay strings while typing ("7," is valid mid-edit); parsed once on save.
export type DraftSet = { kg: string; reps: string; rir: string; done: boolean; measurement?: DraftMeasurement };
export type DraftExercise = { name: string; exerciseId?: string | null; tracking?: MeasurementMode | null; reps: string | null; restSec: number | null; group: string | null; note: string | null; sessionNote?: string; sets: DraftSet[]; warmups: DraftSet[] };
export type Rest = { end: number; paused: number | null };
export type Draft = {
  routineId: string; name: string; cardioPlan: string | null; date: string; start: number;
  exercises: DraftExercise[]; cardio: string; rest: Rest | null;
  operationId?: string;
  planAssignment?: PlanAssignment;
  pending?: SessionSaveInput;
};

// The unowned legacy key is left untouched and is never assigned to a user automatically.
export const keyFor = (userId: string) => `metele-gym-draft:v2:${userId}`;
export const measuredKeyFor = (userId: string) => `metele-gym-measured-draft:v1:${userId}`;
export const isDraftStorageKey = (userId: string, key: string | null) => key === null || key === keyFor(userId) || key === measuredKeyFor(userId);
const hasMeasuredDraft = (d: Draft) => d.exercises.some(ex => ex.tracking || [...ex.sets, ...ex.warmups].some(s => s.measurement)) || Boolean(d.pending?.sets.some(s => s.measurement));
// All current clients use the same per-account Web Lock before mutating a draft.
export const draftLockName = (userId: string) => `metele-gym-editor:${userId}`;
export const sameDraft = (a: Draft | null, b: Draft | null) => JSON.stringify(a) === JSON.stringify(b);
export const emptySet = (mode?: MeasurementMode | null): DraftSet => ({ kg: "", reps: "", rir: "", done: false, ...(mode ? { measurement: emptyMeasurement(mode) } : {}) });

function readDraft(userId: string, key: string): Draft | null {
  try {
    const entry = JSON.parse(localStorage.getItem(key) ?? "null");
    const d = entry?.draft;
    return entry?.userId === userId && d && typeof d.start === "number" && Array.isArray(d.exercises) ? d : null;
  } catch { return null; }
}
export function loadDraft(userId: string): Draft | null {
  if (!userId) return null;
  return readDraft(userId, measuredKeyFor(userId)) ?? readDraft(userId, keyFor(userId));
}
export function saveDraft(userId: string, d: Draft | null) {
  try {
    if (!userId) return false;
    const measuredKey = measuredKeyFor(userId), legacyKey = keyFor(userId);
    const measured = readDraft(userId, measuredKey);
    const legacy = readDraft(userId, legacyKey);
    // Older cached clients can only touch the legacy key. If one created a
    // second draft, preserve it rather than silently replacing or deleting it.
    if (!d) { localStorage.removeItem(measured ? measuredKey : legacyKey); return true; }
    if (hasMeasuredDraft(d)) {
      localStorage.setItem(measuredKey, JSON.stringify({ userId, draft: d }));
      if (!measured && legacy) localStorage.removeItem(legacyKey);
    } else {
      if (measured && legacy) return false;
      localStorage.setItem(legacyKey, JSON.stringify({ userId, draft: d }));
      if (measured) localStorage.removeItem(measuredKey);
    }
    return true;
  } catch { return false; }
}

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export function draftFromRoutine(r: Routine, planAssignment?: PlanAssignment): Draft {
  const date = today();
  if (planAssignment && (planAssignment.routineId !== r.id || planAssignment.day !== date)) throw new Error("Tu planificación cambió. Volvé a abrir Gym.");
  return {
    routineId: r.id, name: r.name, cardioPlan: r.cardio, date, start: Date.now(), cardio: "", rest: null, operationId: crypto.randomUUID(),
    ...(planAssignment ? { planAssignment } : {}),
    exercises: r.items.map((it) => ({ name: it.exerciseName, exerciseId: it.exerciseId??null, ...(it.tracking ? { tracking: it.tracking } : {}), reps: it.reps, restSec: it.restSec, group: it.group, note: it.note, sets: Array.from({ length: Math.max(1, it.sets) }, () => emptySet(it.tracking)), warmups: [] })),
  };
}

// Repetitions and RIR must be supplied as integers. Never silently round the user's log.
const toSet = (s: DraftSet) => ({ kg: num(s.kg), reps: num(s.reps), rir: num(s.rir) });
const fromSet = (s: { kg: number | null; reps: number | null; rir: number | null; done: boolean; measurement?: ExerciseMeasurement | null }): DraftSet =>
  ({ kg: s.kg === null ? "" : String(s.kg), reps: s.reps === null ? "" : String(s.reps), rir: s.rir === null ? "" : String(s.rir), done: s.done, ...(s.measurement ? { measurement: draftMeasurement(s.measurement) } : {}) });

// Same order as the V10.6 importer: warmups first, then effective sets, one setOrder sequence per exercise.
export function toSets(exercises: DraftExercise[]): SavedSet[] {
  const measured = exercises.some(e => e.tracking || [...e.warmups,...e.sets].some(s=>s.measurement));
  return exercises.flatMap((e, exerciseOrder) => {
    const warm = e.warmups.filter((w) => w.kg.trim() || w.reps.trim() || w.done || (w.measurement && Object.values(w.measurement.values).some(v => v.trim())));
    return [...warm.map((s) => ({ s, kind: "warmup" as const })), ...e.sets.map((s) => ({ s, kind: "effective" as const }))].map(({ s, kind }, setOrder) => ({
      exerciseName: e.name, ...(e.exerciseId!==undefined?{exerciseId:e.exerciseId}:{}), exerciseOrder, setOrder, ...(e.tracking ? { kg: null, reps: null, rir: null, measurement: parseDraftMeasurement(s.measurement ?? emptyMeasurement(e.tracking)) } : { ...toSet(s), ...(measured ? { measurement: null } : {}) }), done: s.done, kind,
    }));
  });
}

export function toExerciseNotes(exercises: DraftExercise[]): ExerciseNote[] {
  return exercises.flatMap((ex, exerciseOrder) => {
    const text = ex.sessionNote?.trim();
    return text ? [{ exerciseOrder, text }] : [];
  });
}

export function exercisesFromSets(sets: SavedSet[], notes?: ExerciseNote[]): DraftExercise[] {
  const groups = Map.groupBy(sets.toSorted((a, b) => a.exerciseOrder - b.exerciseOrder || a.setOrder - b.setOrder), (s) => s.exerciseOrder);
  return [...groups.entries()].map(([exerciseOrder, list]) => ({
    name: list[0]!.exerciseName, exerciseId: list[0]!.exerciseId??null, ...(list[0]!.measurement ? { tracking: list[0]!.measurement.mode } : {}), reps: null, restSec: null, group: null, note: null,
    ...(notes?.find(n => n.exerciseOrder === exerciseOrder) ? { sessionNote: notes.find(n => n.exerciseOrder === exerciseOrder)!.text } : {}),
    warmups: list.filter((s) => s.kind === "warmup").map(fromSet),
    sets: list.filter((s) => s.kind === "effective").map(fromSet),
  }));
}

// Reasons a set can't be saved, in Spanish, or null.
export function invalid(exercises: DraftExercise[]) {
  for (const e of exercises) if (e.sessionNote && e.sessionNote.trim().length > MAX_SESSION_NOTE_LENGTH) return `${e.name}: la nota es demasiado larga.`;
  for (const e of exercises)
    for (const s of [...e.warmups, ...e.sets]) {
      if (e.tracking) {
        const measurement = parseDraftMeasurement(s.measurement ?? emptyMeasurement(e.tracking));
        if (!measurement || measurement.mode !== e.tracking) return `${e.name}: revisá los valores de la medición.`;
        if (s.done && !completeMeasurement(measurement)) return `${e.name}: completá la medición o desmarcá la serie.`;
        continue;
      }
      if (s.measurement) return `${e.name}: no pudimos leer la medición.`;
      const kg = num(s.kg), reps = num(s.reps), rir = num(s.rir);
      if (s.kg.trim() && (kg === null || kg < 0 || kg > 1000)) return `${e.name}: el peso tiene que ser entre 0 y 1000 kg.`;
      if (s.reps.trim() && (reps === null || reps < 0 || reps > 1000 || !Number.isInteger(reps))) return `${e.name}: las repeticiones tienen que ser un número entero entre 0 y 1000.`;
      if (s.rir.trim() && (rir === null || rir < 0 || rir > 10 || !Number.isInteger(rir))) return `${e.name}: el RIR tiene que ser un número entero entre 0 y 10.`;
    }
  return null;
}

export const fmtKg = (n: number) => n.toLocaleString("es-UY", { maximumFractionDigits: 2 });
export const fmtDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("es-UY", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
export const fmtRest = (s: number | null) => (s === null ? "—" : s >= 60 ? `${fmtKg(s / 60)} min` : `${s} s`);
export const measurementText = (m: ExerciseMeasurement) => {
  const n = (v: number | null) => v === null ? "—" : v.toLocaleString("es-UY", { maximumFractionDigits: 8 });
  switch (m.mode) {
    case "time-distance": return `${n(m.meters)} m · ${n(m.seconds)} s`;
    case "seconds": return `${n(m.seconds)} s`;
    case "load-distance": return `${n(m.kg)} kg · ${n(m.meters)} m`;
    case "jump-height": return `${n(m.cm)} cm de altura`;
    case "jump-distance": return `${n(m.cm)} cm de distancia`;
    case "attempts-successes": return `${n(m.successes)}/${n(m.attempts)} aciertos`;
  }
};
export const setText = (s: { kg: number | null; reps: number | null; rir?: number | null; measurement?: ExerciseMeasurement | null }) =>
  s.measurement ? measurementText(s.measurement) : `${s.kg === null ? "—" : fmtKg(s.kg)} kg × ${s.reps ?? "—"}${s.rir != null ? ` · RIR ${s.rir}` : ""}`;
