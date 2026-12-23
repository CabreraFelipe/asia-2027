import { describe, expect, it } from "vitest";
import { exerciseInput } from "./gym";
import { GENERAL_EXERCISES, generalExerciseFor } from "./gym-reference-library";

describe("general reference library", () => {
  it("matches exact normalized equipment-specific names, never other movements", () => {
    expect(generalExerciseFor("  CURL  DE BÍCEPS CON MANCUERNAS ")?.key).toBe("curl-dumbbells");
    expect(generalExerciseFor("Press de banca con barra")?.key).toBe("bench-barbell");
    expect(generalExerciseFor("Press banca")).toBeUndefined();
    expect(generalExerciseFor("Press banca con mancuernas")).toBeUndefined();
    expect(generalExerciseFor("Sentadilla frontal con barra")).toBeUndefined();
    expect(generalExerciseFor("Elevaciones laterales en polea")).toBeUndefined();
  });
  it("uses four unique tiles and valid catalog fields", () => {
    expect(new Set(GENERAL_EXERCISES.map(x => x.key)).size).toBe(4);
    expect(new Set(GENERAL_EXERCISES.map(x => x.tile)).size).toBe(4);
    for (const entry of GENERAL_EXERCISES) {
      expect(exerciseInput.safeParse({ name: entry.name, technique: entry.technique, muscles: [...entry.muscles], video: null }).success).toBe(true);
      for (const name of [entry.name, ...entry.aliases]) expect(generalExerciseFor(name)?.key).toBe(entry.key);
    }
  });
});
