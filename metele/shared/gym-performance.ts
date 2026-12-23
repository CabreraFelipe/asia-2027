// Read-only summaries. A linked exercise never shares statistics with an
// unlinked name or a different catalog record with the same display name.
export type PerformanceOption = {
  exerciseId: string | null;
  name: string;
  technique: string | null;
  lastDay: string;
  maxKg: number;
};
export type PerformanceDay = { date: string; maxKg: number; reps: number; sets: number };
export type PerformanceDetail = { name: string | null; maxKg: number | null; days: number; history: PerformanceDay[] };
