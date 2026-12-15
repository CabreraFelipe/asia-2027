import { z } from "zod";

export const profileInput = z.object({
  preferredName: z.string().trim().max(60).nullable(),
}).strict();

export type Profile = { preferredName: string | null; inheritedName: string | null };
