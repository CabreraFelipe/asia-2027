import { isRecordedEffectiveSet, type SetInput } from "./gym";

export type LinkedLoad = { exerciseId: string; exerciseName: string; kg: number; reps: number };
export type LoadBaseline = { exerciseId: string | null; kg: number | null; latestDate: string | null };
export type LoadRecord = LinkedLoad & { previousKg: number };

const validDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value)
  && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;

// The user may be in any timezone. The active client also checks its actual local day before requesting feedback.
export function plausibleRecordDay(date: string, now: number = Date.now()) {
  return validDay(date) && date >= new Date(now - 12 * 3_600_000).toISOString().slice(0, 10)
    && date <= new Date(now + 14 * 3_600_000).toISOString().slice(0, 10);
}

// One candidate per explicitly linked exercise, even when it appears in several routine positions.
export function linkedLoadCandidates(sets: SetInput[]): LinkedLoad[] {
  const best = new Map<string, LinkedLoad>();
  for (const s of sets) {
    if (!s.exerciseId || !s.exerciseName.trim() || !isRecordedEffectiveSet(s) || s.kg <= 0) continue;
    const old = best.get(s.exerciseId);
    if (!old || s.kg > old.kg || (s.kg === old.kg && s.reps > old.reps))
      best.set(s.exerciseId, { exerciseId: s.exerciseId, exerciseName: s.exerciseName, kg: s.kg, reps: s.reps });
  }
  return [...best.values()];
}

// Baselines come from the same transaction, BEFORE the new session insert.
// No first-mark, tie, rounded comparison, or celebration for an older date.
export function detectLoadRecords(date: string, candidates: LinkedLoad[], baselines: LoadBaseline[]): LoadRecord[] {
  if (!validDay(date)) return [];
  const prior = Map.groupBy(baselines, (b) => b.exerciseId);
  return candidates.flatMap((candidate) => {
    const matches = prior.get(candidate.exerciseId);
    const old = matches?.length === 1 ? matches[0] : undefined;
    if (!old || old.kg === null || !Number.isFinite(old.kg) || old.kg <= 0 || old.kg > 1000
      || old.latestDate === null || !validDay(old.latestDate) || old.latestDate > date || candidate.kg <= old.kg) return [];
    return [{ ...candidate, previousKg: old.kg }];
  });
}
