import type { ExerciseMeasurement, MeasurementMode } from "./gym-measurements";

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


export type MeasuredPerformanceOption = {
  exerciseId: string | null;
  name: string;
  technique: string | null;
  mode: MeasurementMode;
  lastDay: string;
  records: number;
};
export type MeasuredPerformanceRecord = {
  id: string;
  date: string;
  measurement: ExerciseMeasurement;
};
export type MeasuredPerformanceDetail = {
  name: string | null;
  mode: MeasurementMode;
  records: number;
  history: MeasuredPerformanceRecord[];
};
