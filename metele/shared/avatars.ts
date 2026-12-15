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
// Row-major order matches the approved 1024px sprite: sport rows, hair columns.
export const AVATAR_GROUPS = [
  {
    "id": "futbol",
    "label": "Fútbol",
    "variants": [
      {
        "id": "uy-futbol-morocho",
        "label": "Morocho"
      },
      {
        "id": "uy-futbol-castano",
        "label": "Castaño"
      },
      {
        "id": "uy-futbol-rubio",
        "label": "Rubio"
      },
      {
        "id": "uy-futbol-pelirrojo",
        "label": "Pelirrojo"
      }
    ]
  },
  {
    "id": "running",
    "label": "Running",
    "variants": [
      {
        "id": "uy-running-morocho",
        "label": "Morocho"
      },
      {
        "id": "uy-running-castano",
        "label": "Castaño"
      },
      {
        "id": "uy-running-rubio",
        "label": "Rubio"
      },
      {
        "id": "uy-running-pelirrojo",
        "label": "Pelirrojo"
      }
    ]
  },
  {
    "id": "gym",
    "label": "Musculación",
    "variants": [
      {
        "id": "uy-gym-morocho",
        "label": "Morocho"
      },
      {
        "id": "uy-gym-castano",
        "label": "Castaño"
      },
      {
        "id": "uy-gym-rubio",
        "label": "Rubio"
      },
      {
        "id": "uy-gym-pelirrojo",
        "label": "Pelirrojo"
      }
    ]
  },
  {
    "id": "tenis",
    "label": "Tenis",
    "variants": [
      {
        "id": "uy-tenis-morocho",
        "label": "Morocho"
      },
      {
        "id": "uy-tenis-castano",
        "label": "Castaño"
      },
      {
        "id": "uy-tenis-rubio",
        "label": "Rubio"
      },
      {
        "id": "uy-tenis-pelirrojo",
        "label": "Pelirrojo"
      }
    ]
  }
] as const;
export type AvatarGroupId = typeof AVATAR_GROUPS[number]["id"];
export type AvatarId = typeof AVATARS[number]["id"] | typeof AVATAR_GROUPS[number]["variants"][number]["id"];
export const AVATAR_VARIANTS = AVATAR_GROUPS.flatMap((group) => [...group.variants] as readonly { id: AvatarId; label: string }[]);

export function avatarGroupFor(value: unknown): AvatarGroupId | null {
  return AVATAR_GROUPS.find((group) => group.variants.some((variant) => variant.id === value))?.id ?? null;
}

export function validAvatar(value: unknown): AvatarId | null {
  return AVATARS.find((a) => a.id === value)?.id ?? AVATAR_VARIANTS.find((a) => a.id === value)?.id ?? null;
}

export function avatarSprite(value: unknown): { path: string; index: number } | null {
  const original = AVATARS.findIndex((a) => a.id === value);
  if (original >= 0) return { path: "/brand/avatars-uy-v2.webp", index: original };
  const variant = AVATAR_VARIANTS.findIndex((a) => a.id === value);
  return variant < 0 ? null : { path: "/brand/avatars-uy-variantes-v1.webp", index: variant };
}
export const avatarInput = z.object({
  avatarId: z.string().refine((value) => validAvatar(value) !== null).nullable(),
}).strict();

export function initials(name: string | null | undefined) {
  return (name ?? "").trim().split(/\s+/u).filter(Boolean).slice(0, 2).map((part) => Array.from(part)[0]?.toLocaleUpperCase("es-UY") ?? "").join("") || "M";
}
