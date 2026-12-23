import { foldExerciseSearch } from "./gym-alternatives";

export type GeneralExercise = { key: string; name: string; aliases: readonly string[]; muscles: readonly string[]; technique: string; tile: 0 | 1 | 2 | 3 };

// Only exact movement and equipment matches. Generic names and other variants
// must not inherit a potentially misleading illustration.
export const GENERAL_EXERCISES: readonly GeneralExercise[] = [
  { key: "bench-barbell", name: "Press banca con barra", aliases: ["Press de banca con barra", "Press plano con barra", "Press de pecho con barra"], muscles: ["Pecho", "Tríceps"], technique: "Apoyá los pies y mantené la espalda estable. Bajá la barra con control y empujá hacia arriba.", tile: 0 },
  { key: "squat-barbell", name: "Sentadilla con barra", aliases: ["Sentadilla trasera con barra", "Sentadilla libre con barra"], muscles: ["Cuádriceps", "Glúteos"], technique: "Flexioná caderas y rodillas con control. Mantené los pies apoyados y evitá que las rodillas se cierren.", tile: 1 },
  { key: "curl-dumbbells", name: "Curl de bíceps con mancuernas", aliases: ["Curl bíceps con mancuernas", "Curl con mancuernas"], muscles: ["Bíceps"], technique: "Mantené los codos cerca del cuerpo. Flexioná los brazos sin balancearte y bajá despacio.", tile: 2 },
  { key: "lateral-dumbbells", name: "Elevaciones laterales con mancuernas", aliases: ["Elevación lateral con mancuernas", "Vuelos laterales con mancuernas"], muscles: ["Hombros"], technique: "Elevá los brazos hacia los lados con los codos apenas flexionados. Bajá lentamente.", tile: 3 },
];

const normalize = (name: string) => foldExerciseSearch(name).trim().replace(/\s+/g, " ");
export function generalExerciseFor(name: string): GeneralExercise | undefined {
  const key = normalize(name);
  return GENERAL_EXERCISES.find(entry => [entry.name, ...entry.aliases].some(candidate => normalize(candidate) === key));
}
