import { z } from "zod";

// The daily target from the person's own data. Code, not AI: one formula, one answer.
// The AI coach (worker/modules/coach.ts) only proposes adjustments, and boundsFor() keeps them sane.

export const ACTIVITY = { sedentary: 1.2, light: 1.375, moderate: 1.55, high: 1.725 } as const;
export const ACTIVITY_LABEL: Record<keyof typeof ACTIVITY, string> = {
  sedentary: "Poco movimiento (oficina, menos de 5.000 pasos)",
  light: "Algo de movimiento (1–3 entrenamientos por semana)",
  moderate: "Activo (3–5 entrenamientos por semana)",
  high: "Muy activo (6–7 entrenamientos o trabajo físico)",
};
export const GOAL_LABEL = { lose: "Bajar grasa", maintain: "Mantener", gain: "Ganar músculo" } as const;
const PROTEIN_PER_KG = { lose: 2.0, maintain: 1.6, gain: 1.8 } as const;
const GOAL_FACTOR = { lose: 0.8, maintain: 1, gain: 1.1 } as const;

const thisYear = () => new Date().getUTCFullYear();

// With only a birth year, someone turning 18 this year may still be 17.
export const adultEligible = (birthYear: number | null | undefined, year = thisYear()): boolean =>
  typeof birthYear === "number" && Number.isInteger(birthYear) && birthYear >= 1920 && birthYear <= year - 19;

export const ADULT_REQUIRED = "El Coach está disponible para mayores de 18 años. Con tu año de nacimiento todavía no podemos confirmarlo.";

export const profileInput = z.object({
  sex: z.enum(["m", "f"], { error: "Elegí el sexo biológico." }),
  birthYear: z.number({ error: "Indicá el año de nacimiento." }).int().min(1920, "Año de nacimiento inválido.").refine((y) => y <= thisYear() - 18, "metele. es para personas de 18 años o más."),
  heightM: z.number({ error: "Indicá la altura." }).min(1.2, "Altura de 1,20 a 2,30 m.").max(2.3, "Altura de 1,20 a 2,30 m."),
  activity: z.enum(["sedentary", "light", "moderate", "high"], { error: "Elegí tu nivel de actividad." }),
  goalDirection: z.enum(["lose", "maintain", "gain"], { error: "Elegí tu objetivo." }),
});
export type Profile = z.infer<typeof profileInput>;
type MaybeProfile = { [K in keyof Profile]?: Profile[K] | null };

export const complete = (p: MaybeProfile | null | undefined): p is Profile => profileInput.safeParse(p ?? {}).success;

// Protein is dosed on body size, not on extra fat: past a BMI of 27 the reference weight stops growing.
const refWeight = (kg: number, heightM: number) => Math.min(kg, 27 * heightM * heightM);
const floorKcal = (sex: Profile["sex"]) => (sex === "m" ? 1500 : 1200);
const round = (v: number, step: number) => Math.round(v / step) * step;

export type BaseTarget = { calories: number; protein: number; bmr: number; maintenance: number };

// Mifflin-St Jeor × activity, then the goal: −20 % to lose (never under the BMR or a safe floor), +10 % to gain.
export function baseTarget(p: MaybeProfile | null | undefined, weightKg: number | null | undefined, year = thisYear()): BaseTarget | null {
  if (!complete(p) || !adultEligible(p.birthYear, year) || weightKg == null || !Number.isFinite(weightKg) || weightKg <= 0) return null;
  const age = year - p.birthYear;
  const bmr = 10 * weightKg + 625 * p.heightM - 5 * age + (p.sex === "m" ? 5 : -161);
  const maintenance = bmr * ACTIVITY[p.activity];
  const kcal = Math.max(maintenance * GOAL_FACTOR[p.goalDirection], p.goalDirection === "lose" ? Math.max(bmr, floorKcal(p.sex)) : 0);
  const calories = round(kcal, 50);
  const protein = Math.min(round(refWeight(weightKg, p.heightM) * PROTEIN_PER_KG[p.goalDirection], 5), Math.floor((calories * 0.35) / 4));
  return { calories, protein, bmr: Math.round(bmr), maintenance: Math.round(maintenance) };
}

// What a coach proposal may be: one step of at most ±250 kcal from today's target, never under the BMR or the floor,
// protein 1.4–2.4 g/kg of reference weight and at most 35 % of the energy.
export function boundsFor(p: Profile, weightKg: number, current: { calories: number }, base: BaseTarget) {
  const ref = refWeight(weightKg, p.heightM);
  const kcalMin = Math.max(current.calories - 250, base.bmr, floorKcal(p.sex));
  const kcalMax = Math.max(current.calories + 250, kcalMin);
  return { kcalMin, kcalMax, proteinMin: Math.round(ref * 1.4), proteinMax: Math.round(ref * 2.4) };
}

export function clampProposal(raw: { kcal: number; protein: number }, b: ReturnType<typeof boundsFor>) {
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  // Rounding can cross a non-multiple boundary; enforce the limits again.
  const kcal = clamp(round(clamp(raw.kcal, b.kcalMin, b.kcalMax), 10), b.kcalMin, b.kcalMax);
  const roundedProtein = clamp(round(clamp(raw.protein, b.proteinMin, b.proteinMax), 5), b.proteinMin, b.proteinMax);
  const protein = Math.min(roundedProtein, Math.floor((kcal * 0.35) / 4));
  return { kcal, protein, adjusted: kcal !== raw.kcal || protein !== raw.protein };
}

// The AI must answer with exactly this.
export const coachReply = z.object({
  kcal: z.number().int().min(800).max(6000),
  protein: z.number().int().min(20).max(400),
  reason: z.string().trim().min(10).max(600),
});

export const COACH_LIMITS = { perUserPerDay: 3, allUsersPerDay: 50 } as const;
