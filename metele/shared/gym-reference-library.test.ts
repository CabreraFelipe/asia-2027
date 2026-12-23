import { describe, expect, it } from "vitest";
import { exerciseInput } from "./gym";
import { GENERAL_EXERCISES, generalExerciseFor, generalExerciseVideo, matchesGeneralExercise } from "./gym-reference-library";

describe("general reference library", () => {
  it("matches exact normalized equipment-specific names, never other movements", () => {
    expect(generalExerciseFor("  CURL  DE BÍCEPS CON MANCUERNAS ")?.key).toBe("curl-dumbbells");
    expect(generalExerciseFor("Press de banca con barra")?.key).toBe("bench-barbell");
    expect(generalExerciseFor("Press banca")).toBeUndefined();
    for (const name of ["Press banca con mancuernas", "Sentadilla frontal con barra", "Elevaciones laterales en polea"]) {
      expect(generalExerciseFor(name)?.name).toBe(name);
      expect(generalExerciseFor(name)?.tile).toBeUndefined();
    }
  });
  it("uses unique stable keys, four unique tiles and valid catalog fields", () => {
    expect(GENERAL_EXERCISES).toHaveLength(218);
    expect(new Set(GENERAL_EXERCISES.map(x => x.key)).size).toBe(218);
    expect(GENERAL_EXERCISES.flatMap(x => x.tile === undefined ? [] : [x.tile])).toEqual([0, 1, 2, 3]);
    for (const entry of GENERAL_EXERCISES) {
      expect(exerciseInput.safeParse({ name: entry.name, technique: entry.technique, muscles: [...entry.muscles], video: null }).success).toBe(true);
      expect(entry.kind).toBeTruthy();
      expect(entry.equipment).toBeTruthy();
      expect(entry.technique.length).toBeGreaterThan(35);
      for (const name of [entry.name, ...entry.aliases]) expect(generalExerciseFor(name)?.key).toBe(entry.key);
      const link = generalExerciseVideo(entry);
      expect(new URL(link.href).hostname).toBe("www.youtube.com");
      if (link.direct) expect(new URL(link.href).pathname).toBe("/watch");
      else {
        expect(new URL(link.href).pathname).toBe("/results");
        expect(new URL(link.href).searchParams.get("search_query")).toContain(entry.name);
      }
    }
    expect(GENERAL_EXERCISES.filter(e => generalExerciseVideo(e).direct)).toHaveLength(19);
  });
  it("matches sport, capacity and equipment without conflating identities or measured drills", () => {
    const jump = generalExerciseFor("Salto vertical")!;
    expect(matchesGeneralExercise(jump, "futbol salto")).toBe(true);
    expect(matchesGeneralExercise(jump, "voLEIbol explosividad")).toBe(true);
    expect(matchesGeneralExercise(jump, "mancuernas")).toBe(false);
    expect(generalExerciseFor("Sprint de 30 metros")).toBeUndefined();
    expect(generalExerciseFor("Control orientado y pase")?.sports).toContain("Fútbol");
  });
});
