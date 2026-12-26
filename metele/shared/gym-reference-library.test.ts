import { describe, expect, it } from "vitest";
import { MEASUREMENT_MODES, measurementModeInput } from "./gym-measurements";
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
    expect(GENERAL_EXERCISES).toHaveLength(321);
    expect(new Set(GENERAL_EXERCISES.map(x => x.key)).size).toBe(321);
    expect(GENERAL_EXERCISES.flatMap(x => x.tile === undefined ? [] : [x.tile])).toEqual([0, 1, 2, 3]);
    for (const entry of GENERAL_EXERCISES) {
      expect(exerciseInput.safeParse({ name: entry.name, technique: entry.technique, muscles: [...entry.muscles], video: entry.video ?? null }).success).toBe(true);
      expect(entry.kind).toBeTruthy();
      expect(entry.equipment).toBeTruthy();
      expect(entry.technique.length).toBeGreaterThan(35);
      for (const name of [entry.name, ...entry.aliases]) expect(generalExerciseFor(name)?.key).toBe(entry.key);
      const link = generalExerciseVideo(entry);
      expect(new URL(link.href).hostname).toBe("www.youtube.com");
      if (link.direct) {
        const url = new URL(link.href);
        expect(url.pathname).toBe("/watch");
        expect(url.searchParams.get("v")).toMatch(/^[A-Za-z0-9_-]{11}$/);
      }
      else {
        expect(new URL(link.href).pathname).toBe("/results");
        expect(new URL(link.href).searchParams.get("search_query")).toContain(entry.name);
      }
    }
    expect(GENERAL_EXERCISES.filter(e => generalExerciseVideo(e).direct)).toHaveLength(312);
  });
  it("suggests the six explicit recording modes without changing the original catalog", () => {
    const measured = GENERAL_EXERCISES.filter(e => e.tracking);
    expect(measured).toHaveLength(103);
    expect(GENERAL_EXERCISES.slice(0, 218).every(e => !e.tracking)).toBe(true);
    expect(new Set(measured.map(e => e.tracking))).toEqual(new Set(MEASUREMENT_MODES));
    for (const entry of measured) expect(measurementModeInput.safeParse(entry.tracking).success).toBe(true);
    expect(generalExerciseFor("Sprint 20 m")?.tracking).toBe("time-distance");
    expect(generalExerciseFor("Plancha")?.tracking).toBe("seconds");
    expect(generalExerciseFor("Empuje de trineo")?.tracking).toBe("load-distance");
    expect(generalExerciseFor("CMJ")?.tracking).toBe("jump-height");
    expect(generalExerciseFor("Salto horizontal medido")?.tracking).toBe("jump-distance");
    expect(generalExerciseFor("Tiros libres")?.tracking).toBe("attempts-successes");
    expect(generalExerciseFor("Salto horizontal")?.tracking).toBeUndefined();
    expect(generalExerciseVideo(generalExerciseFor("CMJ")!).direct).toBe(true);
    expect(generalExerciseVideo(generalExerciseFor("Sprint de 40 metros")!).direct).toBe(true);
    expect(generalExerciseVideo(generalExerciseFor("Desplazamiento en estrella")!).direct).toBe(false);
    expect(generalExerciseFor("Sprint 20 m")?.kind).toBe("Velocidad");
    expect(generalExerciseFor("Aceleración de 10 metros")?.kind).toBe("Velocidad");
    expect(matchesGeneralExercise(generalExerciseFor("CMJ")!, "voLEIbol salto vertical")).toBe(true);
  });
  it("keeps links specific to the movement and preserves searches where no direct technique is selected", () => {
    expect(generalExerciseVideo(generalExerciseFor("Curl femoral sentado")!)).toEqual({ direct: true, href: "https://www.youtube.com/watch?v=kU6YEyUzPcA" });
    expect(generalExerciseVideo(generalExerciseFor("Curl femoral tumbado")!)).toEqual({ direct: true, href: "https://www.youtube.com/watch?v=9xbBr5Ytl8c" });
    expect(generalExerciseVideo(generalExerciseFor("Aducción de cadera en máquina")!).href).not.toBe(generalExerciseVideo(generalExerciseFor("Abducción de cadera en máquina")!).href);
    expect(generalExerciseVideo(generalExerciseFor("Natación pecho")!).direct).toBe(true);
    expect(generalExerciseVideo(generalExerciseFor("Desplazamiento en estrella")!).direct).toBe(false);
    expect(GENERAL_EXERCISES.filter(e => !generalExerciseVideo(e).direct)).toHaveLength(9);
  });
  it("matches sport, capacity and equipment without conflating identities or measured drills", () => {
    const jump = generalExerciseFor("Salto vertical")!;
    expect(matchesGeneralExercise(jump, "futbol salto")).toBe(true);
    expect(matchesGeneralExercise(jump, "voLEIbol explosividad")).toBe(true);
    expect(matchesGeneralExercise(jump, "mancuernas")).toBe(false);
    expect(generalExerciseFor("Sprint de 30 metros")?.tracking).toBe("time-distance");
    expect(jump.tracking).toBeUndefined();
    expect(generalExerciseFor("Control orientado y pase")?.sports).toContain("Fútbol");
  });
});
