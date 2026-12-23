// Explicit tracking modes. Never infer the mode of a historic strength exercise.
import { z } from "zod";

export const MEASUREMENT_MODES = ["time-distance", "seconds", "load-distance", "jump-height", "jump-distance", "attempts-successes"] as const;
export const measurementModeInput = z.enum(MEASUREMENT_MODES);
export type MeasurementMode = z.infer<typeof measurementModeInput>;

const positive = (max: number) => z.number().gt(0).max(max).nullable();
const seconds = positive(86400);
const meters = positive(1000000);
const cm = positive(10000);
export const measurementInput = z.discriminatedUnion("mode", [
  z.strictObject({ mode: z.literal("time-distance"), seconds, meters }),
  z.strictObject({ mode: z.literal("seconds"), seconds }),
  z.strictObject({ mode: z.literal("load-distance"), kg: z.number().min(0).max(1000).nullable(), meters }),
  z.strictObject({ mode: z.literal("jump-height"), cm }),
  z.strictObject({ mode: z.literal("jump-distance"), cm }),
  z.strictObject({ mode: z.literal("attempts-successes"), attempts: z.number().int().min(1).max(10000).nullable(), successes: z.number().int().min(0).max(10000).nullable() }),
]);
export type ExerciseMeasurement = z.infer<typeof measurementInput>;

export function completeMeasurement(value: ExerciseMeasurement) {
  return Object.values(value).every(v => v !== null) && (value.mode !== "attempts-successes" || (value.attempts !== null && value.successes !== null && value.successes <= value.attempts));
}

type MeasuredRow = { measurement?: ExerciseMeasurement | null; kg: unknown; reps: unknown; rir: unknown; done: boolean };
export function validMeasuredRow(row: MeasuredRow) {
  const value = row.measurement;
  if (value == null) return true;
  return row.kg === null && row.reps === null && row.rir === null &&
    (value.mode !== "attempts-successes" || value.successes === null || value.attempts === null || value.successes <= value.attempts) &&
    (!row.done || completeMeasurement(value));
}

export function consistentMeasurements(rows: readonly (MeasuredRow & { exerciseOrder: unknown; setOrder: unknown })[]) {
  return [...Map.groupBy(rows, row => row.exerciseOrder).values()].every(group => {
    const mode = group.find(row => row.measurement != null)?.measurement?.mode;
    return group.every(validMeasuredRow) && (!mode || (group.every(row => row.measurement?.mode === mode) && new Set(group.map(row => row.setOrder)).size === group.length));
  });
}
