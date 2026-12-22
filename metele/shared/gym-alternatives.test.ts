import { describe, expect, it } from "vitest";
import { suggestExerciseAlternatives } from "./gym-alternatives";

const ex = (id: string, name: string, muscles: string[] | null = ["Pecho"]) => ({ id, name, muscles });

describe("exercise alternatives", () => {
  it("prioritizes different equipment with the same named movement and shared muscles", () => {
    const catalog = [
      ex("base", "Press banca con barra"), ex("good", "Press de pecho en máquina"),
      ex("dumbbell", "Press banca con mancuernas"), ex("unclear", "Press banca"),
      ex("same", "Press plano con barra"), ex("wrong-movement", "Aperturas con mancuernas"),
      ex("incline", "Press inclinado con mancuernas"), ex("wrong-muscle", "Press banca con mancuernas", ["Hombros"]),
      ex("no-metadata", "Press de pecho en polea", null), ex("homonym", "Press banca con barra"),
    ];
    const rows = suggestExerciseAlternatives("base", catalog);
    expect(rows.map(r => r.exercise.id)).toEqual(["dumbbell", "good", "unclear"]);
    expect(rows.map(r => [r.equipment, r.differentEquipment])).toEqual([["Mancuernas", true], ["Máquina", true], [null, false]]);
  });

  it("matches accents and exact muscle keys, without claiming equipment when unstated", () => {
    const catalog = [
      ex("source", "Jalón al pecho (agarre neutro)", ["Espalda"]),
      ex("band", "Jalon al pecho con banda", [" espalda "]),
      ex("pull-up", "Dominadas", ["ESPALDA"]),
      ex("row", "Remo con mancuernas", ["Espalda"]),
    ];
    expect(suggestExerciseAlternatives("source", catalog).map(r => [r.exercise.id, r.differentEquipment])).toEqual([["band", false], ["pull-up", false]]);
  });

  it("requires a source linked by exact ID and known compatible movement and muscle metadata", () => {
    const catalog = [ex("source", "Press banca con barra", null), ex("alt", "Press de pecho en máquina"), ex("other", "Press con barra")];
    expect(suggestExerciseAlternatives(undefined, catalog)).toEqual([]);
    expect(suggestExerciseAlternatives("Press banca con barra", catalog)).toEqual([]);
    expect(suggestExerciseAlternatives("source", catalog)).toEqual([]);
    expect(suggestExerciseAlternatives("other", catalog)).toEqual([]);
  });

  it("avoids confusing the upright row with a back row", () => {
    const rows = suggestExerciseAlternatives("source", [
      ex("source", "Remo sentado en polea", ["Espalda"]), ex("good", "Remo con mancuernas", ["Espalda"]),
      ex("bad", "Remo al mentón con barra", ["Espalda"]),
    ]);
    expect(rows.map(r => r.exercise.id)).toEqual(["good"]);
  });

  it("limits suggestions to four without modifying the catalog", () => {
    const catalog = [ex("source", "Press banca con barra"), ...Array.from({ length: 6 }, (_, i) => ex(String(i), "Press banca con mancuernas " + i))];
    const before = JSON.stringify(catalog);
    expect(suggestExerciseAlternatives("source", catalog)).toHaveLength(4);
    expect(JSON.stringify(catalog)).toBe(before);
  });
});
