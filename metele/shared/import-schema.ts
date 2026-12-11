import { z } from "zod";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const num = z.number().finite().nullable();

export const bodyRow = z.object({
  date: day,
  weight: z.number().min(20).max(300),
  fat: num, fatMass: num, muscle: num, skeletal: num, visceral: num, water: num, protein: num, bmr: num,
  waist: num, hip: num, chest: num, arm: num, thigh: num, bmi: num, bone: num, bodyAge: num, bodyScore: num,
});

export const setRow = z.object({
  exerciseName: z.string().min(1).max(200),
  exerciseOrder: z.number().int().min(0),
  setOrder: z.number().int().min(0),
  kg: z.number().min(0).max(2000).nullable(),
  reps: z.number().int().min(0).max(1000).nullable(),
  rir: z.number().int().min(0).max(10).nullable(),
  done: z.boolean(),
  kind: z.enum(["effective", "warmup"]),
});

export const workoutRow = z.object({
  legacyKey: z.string().min(1).max(200),
  date: day,
  name: z.string().max(200).nullable(),
  source: z.enum(["classic", "pro"]),
  durationSec: z.number().int().min(0).max(86_400).nullable(),
  sets: z.array(setRow).max(1000),
});

export const importRequest = z.object({
  format: z.literal("asia84-portable-v1"),
  fileSha256: z.string().regex(/^[0-9a-f]{64}$/),
  bodies: z.array(bodyRow).max(20_000),
  workouts: z.array(workoutRow).max(20_000),
});

export type BodyRow = z.infer<typeof bodyRow>;
export type WorkoutRow = z.infer<typeof workoutRow>;
export type SetRow = z.infer<typeof setRow>;
export type ImportRequest = z.infer<typeof importRequest>;
