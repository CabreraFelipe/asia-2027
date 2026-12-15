import { z } from "zod";

export const profileInput = z.object({
  preferredName: z.string().trim().max(60).nullable(),
}).strict();

export type Profile = { preferredName: string | null; inheritedName: string | null };

export const stepsPreferenceInput = z.object({
  preferredStepsGoal: z.number().int().min(1).max(200_000).nullable(),
}).strict();

export type StepsPreference = { preferredStepsGoal: number | null; inheritedStepsGoal: number; effectiveStepsGoal: number };
