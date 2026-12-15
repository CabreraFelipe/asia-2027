import { describe, expect, it } from "vitest";
import { AVATARS, AVATAR_GROUPS, AVATAR_VARIANTS, HAIR_AVATAR_GROUPS, DIVERSITY_AVATAR_GROUPS, avatarGroupFor, avatarInput, avatarSprite, validAvatar } from "./avatars";

describe("avatar catalog", () => {
  it("preserves all original positions and maps all 32 variants to stable sprite cells", () => {
    expect(AVATARS).toHaveLength(16);
    expect(AVATAR_VARIANTS).toHaveLength(32);
    expect(HAIR_AVATAR_GROUPS).toHaveLength(4);
    expect(DIVERSITY_AVATAR_GROUPS).toHaveLength(4);
    expect(new Set([...AVATARS, ...AVATAR_VARIANTS].map((a) => a.id)).size).toBe(48);
    for (const [index, a] of AVATARS.entries()) {
      expect(a.id).toBe(`uy-${String(index + 1).padStart(2, "0")}`);
      expect(avatarSprite(a.id)).toEqual({ path: "/brand/avatars-uy-v2.webp", index });
      expect(avatarGroupFor(a.id)).toBeNull();
    }
    for (const [row, g] of AVATAR_GROUPS.entries()) {
      for (const [col, v] of g.variants.entries()) {
      expect(validAvatar(v.id)).toBe(v.id);
      expect(avatarGroupFor(v.id)).toBe(g.id);
      expect(avatarSprite(v.id)).toEqual(row < 4
        ? { path: "/brand/avatars-uy-variantes-v1.webp", index: row * 4 + col }
        : { path: "/brand/avatars-uy-diversidad-v1.webp", index: (row - 4) * 4 + col });
      expect(avatarInput.safeParse({ avatarId: v.id }).success).toBe(true);
      }
    }
  });
  it("rejects unimplemented variants, arbitrary paths and remote URLs", () => {
    for (const id of ["uy-futbol-canoso", "uy-99", "../foo", "https://example.com/avatar.webp", 123]) {
      expect(validAvatar(id)).toBeNull();
      expect(avatarSprite(id)).toBeNull();
      expect(avatarInput.safeParse({ avatarId: id }).success).toBe(false);
    }
  });
});
