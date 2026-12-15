import { z } from "zod";
import { decodePhoto, MAX_PHOTO_URL } from "./progress-photo";

// A date-shaped string is not necessarily a real calendar day.
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(
  (value) => !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value,
  "Fecha inválida.",
);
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
  extra: z.record(z.string(), z.unknown()).nullable().optional(),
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

// ---- Full V10.6 backup (phase 1) ----
const txt = (max: number) => z.string().max(max).nullable();
const jsonObj = z.record(z.string(), z.unknown());

export const foodRow = z.object({
  position: z.number().int().min(0),
  meal: txt(60), name: z.string().min(1).max(200), basis: txt(100),
  kcal: num, protein: num, carbs: num, fat: num, fiber: num,
  barcode: txt(20), source: txt(30), origin: txt(60),
});

export const dailyRow = z.object({
  date: day,
  adherence: z.enum(["yes", "partial", "no", "vacation"]).nullable(),
  steps: z.number().int().min(0).max(200_000).nullable(),
  energy: z.number().int().nullable(),
  sleep: num,
  recovery: z.number().int().nullable(),
  notes: txt(5000),
  intakeKcal: z.number().int().nullable(),
  proteinG: z.number().int().nullable(),
  checkin: z.record(z.string(), z.number()).nullable(),
  extra: jsonObj.nullable(),
  foods: z.array(foodRow).max(200),
});

export const routineRow = z.object({
  legacyRef: z.string().min(1).max(200),
  name: z.string().min(1).max(200),
  cardio: txt(300),
  source: z.enum(["original", "custom", "pro"]),
  position: z.number().int().min(0),
  items: z.array(z.object({
    position: z.number().int().min(0), exerciseName: z.string().min(1).max(200), sets: z.number().int().min(0).max(30),
    reps: txt(40), restSec: z.number().int().min(0).max(3600).nullable(), group: txt(40), note: txt(1000),
  })).max(60),
});

export const exerciseRow = z.object({
  legacyRef: z.string().min(1).max(200), name: z.string().min(1).max(200), technique: txt(2000),
  video: txt(500), imageRef: txt(300), muscles: z.array(z.string().max(60)).max(20).nullable(),
});

export const savedFoodRow = z.object({
  legacyRef: z.string().min(1).max(200), kind: z.enum(["favorite", "recipe"]), name: z.string().min(1).max(200),
  servings: num, data: jsonObj,
});

export const goalRow = z.object({
  legacyRef: z.string().min(1).max(200), title: z.string().min(1).max(200), kind: txt(100), target: txt(200),
  motivation: txt(1000), startDate: txt(10), deadline: txt(10), status: z.string().max(40), closedOn: txt(10),
  result: txt(2000), isPrimary: z.boolean(),
});

export const planRow = z.object({
  legacyRef: z.string().min(1).max(200), name: z.string().min(1).max(200), kind: txt(100), created: txt(10), review: txt(10),
  calories: z.number().int().nullable(), protein: z.number().int().nullable(), fat: z.number().int().nullable(),
  shares: z.array(z.number()).max(10).nullable(),
});

export const settingsRow = z.object({
  displayName: txt(60), personalContext: txt(500), motivation: txt(500),
  heightM: z.number().min(0.8).max(2.5).nullable(), baselineKg: z.number().min(20).max(300).nullable(),
  stepsGoal: z.number().int().min(0).max(200_000).nullable(),
  kcalTarget: z.number().int().min(800).max(6000).nullable(),
  proteinTarget: z.number().int().min(20).max(400).nullable(),
});

const uniqueImportKeys = <T>(rows: T[], key: (row: T) => string, field: string, ctx: z.RefinementCtx) => {
  const seen = new Set<string>();
  for (const [i, row] of rows.entries()) {
    const value = key(row);
    if (seen.has(value)) {
      ctx.addIssue({ code: "custom", path: [field, i], message: "El respaldo contiene claves repetidas." });
      return; // One diagnostic per collection; never emit the private key.
    }
    seen.add(value);
  }
};

export const fullImportRequest = importRequest.extend({
  dailyLogs: z.array(dailyRow).max(20_000),
  routines: z.array(routineRow).max(200),
  exercises: z.array(exerciseRow).max(2000),
  savedFoods: z.array(savedFoodRow).max(2000),
  goals: z.array(goalRow).max(200),
  nutritionPlans: z.array(planRow).max(200),
  journal: z.array(z.object({ date: day, text: z.string().max(20_000) })).max(20_000),
  settings: settingsRow,
  // Verbatim JSON strings of everything without a table yet.
  blobs: z
    .array(z.object({ key: z.string().min(1).max(100), value: z.string().max(1_900_000) }))
    .max(50)
    .refine((b) => b.reduce((n, x) => n + x.value.length, 0) <= 8_000_000, "El respaldo es demasiado grande."),
}).superRefine((req, ctx) => {
  uniqueImportKeys(req.bodies, (r) => r.date, "bodies", ctx);
  uniqueImportKeys(req.workouts, (r) => r.legacyKey, "workouts", ctx);
  uniqueImportKeys(req.dailyLogs, (r) => r.date, "dailyLogs", ctx);
  uniqueImportKeys(req.routines, (r) => r.legacyRef, "routines", ctx);
  uniqueImportKeys(req.exercises, (r) => r.legacyRef, "exercises", ctx);
  uniqueImportKeys(req.savedFoods, (r) => r.legacyRef, "savedFoods", ctx);
  uniqueImportKeys(req.goals, (r) => r.legacyRef, "goals", ctx);
  uniqueImportKeys(req.nutritionPlans, (r) => r.legacyRef, "nutritionPlans", ctx);
  uniqueImportKeys(req.journal, (r) => r.date, "journal", ctx);
  uniqueImportKeys(req.blobs, (r) => r.key, "blobs", ctx);
});

export const photoUpload = z.object({
  kind: z.enum(["progress", "scale", "exercise"]),
  date: day.nullable(),
  view: txt(30),
  exerciseName: txt(200),
  dataUrl: z.string().max(MAX_PHOTO_URL),
});

// Optional context only for backup imports; ordinary photo uploads remain unchanged.
export const importPhotoContext = z.object({
  fileSha256: z.string().regex(/^[0-9a-f]{64}$/),
  total: z.number().int().min(1).max(4294967295),
  position: z.number().int().min(0).max(4294967294),
}).refine((context) => context.position < context.total, "La posición de la foto no es válida.");
export type ImportPhotoContext = z.infer<typeof importPhotoContext>;

export const validPhotoUpload = photoUpload.refine((photo) => decodePhoto(photo.dataUrl) !== null, { message: "La foto no es válida.", path: ["dataUrl"] });

export type FullImportRequest = z.infer<typeof fullImportRequest>;
export type DailyRow = z.infer<typeof dailyRow>;
export type FoodRow = z.infer<typeof foodRow>;
export type RoutineRow = z.infer<typeof routineRow>;
export type PhotoUpload = z.infer<typeof photoUpload>;
