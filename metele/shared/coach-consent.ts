import { z } from "zod";

export const coachPermissionsInput = z.strictObject({
  profile: z.boolean(), weight: z.boolean(), nutrition: z.boolean(), activity: z.boolean(),
});
export type CoachPermissions = z.infer<typeof coachPermissionsInput>;
export const NO_COACH_PERMISSIONS: CoachPermissions = { profile: false, weight: false, nutrition: false, activity: false };
export const coachConsentInput = z.strictObject({
  expectedRevision: z.string().uuid().nullable(),
  permissions: coachPermissionsInput,
});
export const canReviewNutrition = (p: CoachPermissions) => p.profile && p.weight;
export const COACH_PERMISSION_ERROR = "Para revisar tu meta necesito permiso para usar tu perfil y tus pesajes. Podés elegirlo en los permisos del Coach.";
