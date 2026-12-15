import { z } from "zod";

// Stable IDs; never reorder the sprite cells. A new collection gets a new asset/version.
export const AVATARS = [
  { id: "uy-01", label: "Paseo por la rambla" },
  { id: "uy-02", label: "Running urbano" },
  { id: "uy-03", label: "Musculación" },
  { id: "uy-04", label: "Ciclismo" },
  { id: "uy-05", label: "Fútbol" },
  { id: "uy-06", label: "Tenis" },
  { id: "uy-07", label: "Surf" },
  { id: "uy-08", label: "Trekking" },
  { id: "uy-09", label: "Natación" },
  { id: "uy-10", label: "Mate y paseo" },
  { id: "uy-11", label: "Yoga" },
  { id: "uy-12", label: "Running en la rambla" },
  { id: "uy-13", label: "Básquetbol" },
  { id: "uy-14", label: "Senderismo" },
  { id: "uy-15", label: "Entrenamiento con música" },
  { id: "uy-16", label: "Actividad al aire libre" },
] as const;
export type AvatarId = typeof AVATARS[number]["id"];
export function validAvatar(value: unknown): AvatarId | null {
  return AVATARS.find((a) => a.id === value)?.id ?? null;
}
export const avatarInput = z.object({
  avatarId: z.string().refine((value) => validAvatar(value) !== null).nullable(),
}).strict();

export function initials(name: string | null | undefined) {
  return (name ?? "").trim().split(/\s+/u).filter(Boolean).slice(0, 2).map((part) => Array.from(part)[0]?.toLocaleUpperCase("es-UY") ?? "").join("") || "M";
}
