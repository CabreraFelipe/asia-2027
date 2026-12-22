// Suggestions are deliberately conservative: exact catalog identity, named movement
// and shared muscle metadata. They are options, not equivalent loads or prescriptions.
type AlternativeExercise = { id: string; name: string; muscles: readonly string[] | null };
export const foldExerciseSearch = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es-UY");

const movement = (name: string) => {
  const n = foldExerciseSearch(name).trim();
  if (/^press\b/.test(n)) {
    if (/\bdeclinad[oa]\b/.test(n)) return "press-decline";
    if (/\binclinad[oa]\b/.test(n)) return "press-incline";
    if (/\b(banca|pecho|plano)\b/.test(n)) return "press-horizontal";
    if (/\b(militar|hombros)\b/.test(n)) return "press-overhead";
    return null;
  }
  if (/^remo\b/.test(n) && !/\b(menton|cuello|vertical|ergometro|cardio)\b/.test(n)) return "row";
  if (/^(dominadas?|jalon al pecho)\b/.test(n)) return "vertical-pull";
  if (/^elevaciones? laterales?\b/.test(n)) return "lateral-raise";
  if (/^pajaros\b/.test(n)) return "reverse-fly";
  if (/^curl (de )?(biceps|inclinado|predicador)\b/.test(n)) return "biceps-curl";
  if (/^curl (femoral|de piernas)\b/.test(n)) return "leg-curl";
  if (/^extension (de )?(cuadriceps|piernas|rodillas)\b/.test(n)) return "leg-extension";
  if (/^(extension (de )?triceps|triceps sobre cabeza|extension sobre cabeza)\b/.test(n)) {
    return /\bsobre cabeza\b/.test(n) ? "triceps-overhead" : /\btumbado\b/.test(n) ? "triceps-lying" : "triceps-extension";
  }
  if (/^sentadilla\b/.test(n)) {
    if (/\b(bulgara|espanola|sissy|pistol|unilateral)\b/.test(n)) return null;
    return "squat";
  }
  if (/^prensa de piernas\b/.test(n)) return "leg-press";
  if (/^peso muerto rumano\b/.test(n)) return "romanian-deadlift";
  if (/^patada de gluteos?\b/.test(n)) return "glute-kickback";
  if (/^elevaciones? de gemelos\b/.test(n)) return "calf-raise";
  if (/^crunch\b/.test(n)) return "crunch";
  if (/^(hip thrust|puente de gluteos?)\b/.test(n)) return "hip-extension";
  return null;
};

const equipment = (name: string) => {
  const n = foldExerciseSearch(name);
  const kinds = [
    [/\bpoleas?\b/, "Polea"],
    [/\b(maquinas?|smith|multipower)\b/, "Máquina"],
    [/\bbarras?\b/, "Barra"],
    [/\bmancuernas?\b/, "Mancuernas"],
    [/\bbandas?\b/, "Banda"],
    [/\bdiscos?\b/, "Disco"],
    [/\b(peso corporal|sin peso)\b/, "Peso corporal"],
  ] as const;
  const matches = kinds.filter(([pattern]) => pattern.test(n));
  return matches.length === 1 ? matches[0]?.[1] ?? null : null;
};

const muscleKeys = (muscles: readonly string[] | null) =>
  new Set((muscles ?? []).map(x => foldExerciseSearch(x).trim()).filter(Boolean));

export function suggestExerciseAlternatives<T extends AlternativeExercise>(exerciseId: string | null | undefined, catalog: readonly T[]) {
  if (!exerciseId) return [];
  const original = catalog.find(e => e.id === exerciseId);
  if (!original) return [];
  const family = movement(original.name);
  const muscles = muscleKeys(original.muscles);
  if (!family || !muscles.size) return [];
  const originalEquipment = equipment(original.name);
  return catalog.flatMap(exercise => {
    if (exercise.id === original.id || foldExerciseSearch(exercise.name).trim() === foldExerciseSearch(original.name).trim() ||
      movement(exercise.name) !== family) return [];
    const shared = [...muscleKeys(exercise.muscles)].filter(x => muscles.has(x)).length;
    if (!shared) return [];
    const optionEquipment = equipment(exercise.name);
    if (originalEquipment && optionEquipment === originalEquipment) return [];
    return [{ exercise, equipment: optionEquipment, differentEquipment: Boolean(originalEquipment && optionEquipment), shared }];
  }).sort((a, b) => Number(b.differentEquipment) - Number(a.differentEquipment) ||
    b.shared - a.shared || Number(Boolean(b.equipment)) - Number(Boolean(a.equipment)) ||
    a.exercise.name.localeCompare(b.exercise.name, "es-UY") || a.exercise.id.localeCompare(b.exercise.id)).slice(0, 4);
}
