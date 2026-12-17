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

// Mifflin-St Jeor estimates resting expenditure. Activity/goal factors and floors are
// existing product heuristics, not guarantees of clinical appropriateness.
export function baseTarget(p: MaybeProfile | null | undefined, weightKg: number | null | undefined, year = thisYear()): BaseTarget | null {
  if (!complete(p) || !adultEligible(p.birthYear, year) || weightKg == null || !Number.isFinite(weightKg) || weightKg <= 0) return null;
  const age = year - p.birthYear;
  const bmr = 10 * weightKg + 625 * p.heightM - 5 * age + (p.sex === "m" ? 5 : -161);
  const maintenance = bmr * ACTIVITY[p.activity];
  if (!Number.isFinite(maintenance) || bmr <= 0) return null;
  const lower = Math.max(bmr, floorKcal(p.sex));
  const intended = maintenance * GOAL_FACTOR[p.goalDirection];
  // Do not silently invent a higher maintenance/gain target or offer a deficit
  // when even estimated maintenance is below the product's lower bound.
  if ((p.goalDirection === "lose" && maintenance <= lower) ||
      (p.goalDirection !== "lose" && intended < lower)) return null;
  const kcal = Math.max(intended, lower);
  const calories = Math.max(round(kcal, 50), Math.ceil(lower));
  const protein = Math.min(round(refWeight(weightKg, p.heightM) * PROTEIN_PER_KG[p.goalDirection], 5), Math.floor((calories * 0.35) / 4));
  if (![calories, protein].every(Number.isSafeInteger) || protein <= 0 ||
      (p.goalDirection === "lose" && calories >= maintenance)) return null;
  return { calories, protein, bmr: Math.ceil(bmr), maintenance: Math.round(maintenance) };
}

// What a coach proposal may be: one step of at most ±250 kcal from today's target, never under the BMR or the floor,
// protein 1.4–2.4 g/kg of reference weight and at most 35 % of the energy.
export function boundsFor(p: Profile, weightKg: number, current: { calories: number }, base: BaseTarget) {
  const ref = refWeight(weightKg, p.heightM);
  const kcalMin = Math.ceil(Math.max(current.calories - 250, base.bmr, floorKcal(p.sex)));
  const kcalMax = Math.floor(current.calories + 250);
  return { kcalMin, kcalMax, proteinMin: Math.ceil(ref * 1.4), proteinMax: Math.floor(ref * 2.4) };
}

type ProposalBounds = ReturnType<typeof boundsFor>;
type ProposalNumbers = { kcal: number; protein: number };
const proteinCeiling = (kcal: number) => Math.floor(kcal * 35 / 400);
export function feasibleBounds(b: ProposalBounds): boolean {
  return [b.kcalMin, b.kcalMax, b.proteinMin, b.proteinMax].every(Number.isSafeInteger) &&
    b.kcalMin > 0 && b.proteinMin > 0 && b.kcalMin <= b.kcalMax &&
    b.proteinMin <= b.proteinMax && proteinCeiling(b.kcalMax) >= b.proteinMin;
}

export function proposalWithinBounds(p: ProposalNumbers, b: ProposalBounds): boolean {
  return feasibleBounds(b) && Number.isSafeInteger(p.kcal) && Number.isSafeInteger(p.protein) &&
    p.kcal >= b.kcalMin && p.kcal <= b.kcalMax &&
    p.protein >= b.proteinMin && p.protein <= b.proteinMax && p.protein <= proteinCeiling(p.kcal);
}

export function clampProposal(raw: ProposalNumbers, b: ProposalBounds) {
  if (!feasibleBounds(b) || !Number.isFinite(raw.kcal) || !Number.isFinite(raw.protein)) return null;
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const lower = Math.max(b.kcalMin, Math.ceil(b.proteinMin * 400 / 35));
  // Rounding can cross a non-multiple boundary; enforce all limits again.
  const kcal = clamp(round(clamp(raw.kcal, lower, b.kcalMax), 10), lower, b.kcalMax);
  const roundedProtein = clamp(round(clamp(raw.protein, b.proteinMin, b.proteinMax), 5), b.proteinMin, b.proteinMax);
  const protein = Math.min(roundedProtein, proteinCeiling(kcal));
  if (!proposalWithinBounds({ kcal, protein }, b)) return null;
  return { kcal, protein, adjusted: kcal !== raw.kcal || protein !== raw.protein };
}

// The AI must answer with exactly this.
export const coachReply = z.object({
  kcal: z.number().int().min(800).max(6000),
  protein: z.number().int().min(20).max(400),
  reason: z.string().trim().min(10).max(600),
});

// Provisional development ceilings, shared by all future Coach capabilities.
// These cap requests, not tokens or expenditure. Reassess with measured usage before scaling.
export const COACH_LIMITS = { perUserPerDay: 50, allUsersPerDay: 1000 } as const;

export const proposalApprovalInput=z.object({kcal:z.number().int().positive(),protein:z.number().int().positive()}).strict();
export type ProposalNumbersInput=z.infer<typeof proposalApprovalInput>;
export type ReviewEvidenceSummary={intakeDays:number;weightDays:number;incomplete:number;zero:number;missing:number;activityAllowed:boolean;stepDays:number;start:string;end:string};
// Never relay free-form provider claims as verified explanations.
export function proposalExplanation(before:{calories:number;protein:number},after:ProposalNumbers,adjusted:boolean,edited=false){
  const delta=(n:number,unit:string)=>n===0?"sin cambio":`${n>0?"+":""}${n} ${unit}`;
  return `${edited?"Elegiste estos números al editar la propuesta.":"La revisión del Coach propone estos números."} Energía: ${delta(after.kcal-before.calories,"kcal")}. Proteína: ${delta(after.protein-before.protein,"g")}. ${adjusted?"La propuesta original se ajustó a los límites de la revisión. ":""}Son estimaciones, no una garantía de que sean adecuadas para vos.`;
}
export function evidenceSummary(context:{coverage:{intakeDays:number;weightDays:number};incomplete:number;zero:number;steps:unknown[];start:string;end:string},activityAllowed:boolean):ReviewEvidenceSummary{
  return {intakeDays:context.coverage.intakeDays,weightDays:context.coverage.weightDays,incomplete:context.incomplete,zero:context.zero,missing:Math.max(0,28-context.coverage.intakeDays-context.incomplete-context.zero),activityAllowed,stepDays:activityAllowed?context.steps.length:0,start:context.start,end:context.end};
}
export function evidenceText(e:ReviewEvidenceSummary){
  return `Datos de la revisión: ${e.intakeDays}/28 días con totales utilizables, ${e.weightDays} pesajes; ${e.missing} días sin totales, ${e.incomplete} incompletos y ${e.zero} con energía cero. ${e.activityAllowed?`${e.stepDays}/14 días con pasos.`:"Pasos no autorizados."} Registrar totales no prueba que se haya registrado todo lo consumido.`;
}
