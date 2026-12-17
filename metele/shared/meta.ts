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
// Shared voice, for every future Coach capability. Tone never replaces safety checks.
export const COACH_VOICE = "Sos el Coach de metele., una IA que acompaña a la persona con un tono de amigo cercano. Hablá en español rioplatense uruguayo, con voseo natural: tenés, podés, querés, probá, anotá. Usá frases cortas, cálidas y cotidianas. Un dale o vamo arriba puede quedar bien si viene al caso, sin forzarlo. No finjas ser una persona, un amigo real ni un profesional de salud. No culpes, no presiones por el peso, no inventes halagos, logros ni garantías. Si faltan datos, decilo claro. Priorizá la seguridad y respetá la decisión de la persona.";
// Never relay free-form provider claims as verified explanations.
export function proposalExplanation(before:{calories:number;protein:number},after:ProposalNumbers,adjusted:boolean,edited=false){
  const change=(difference:number,unit:string)=>`${Math.abs(difference).toLocaleString("es-UY",{maximumFractionDigits:3})} ${unit} ${difference>0?"más":"menos"}`;
  const kcal=after.kcal-before.calories, protein=after.protein-before.protein;
  const changes=[kcal===0?null:change(kcal,"kcal"),protein===0?null:change(protein,"g de proteína")].filter(Boolean);
  const lead=edited?"Así queda con los números que elegiste.":changes.length?"Te propongo un ajuste.":"Por ahora te propongo dejar tu meta como está.";
  const comparison=changes.length?`Comparado con tu meta de ahora: ${changes.join(" y ")} por día.`:"Las calorías y la proteína quedan igual.";
  return `${lead} ${comparison} ${adjusted?"Acomodé la propuesta original para que respete los límites de esta revisión. ":""}Tomalo como una estimación, no como una garantía de que sea lo mejor para vos.`;
}
export function evidenceSummary(context:{coverage:{intakeDays:number;weightDays:number};incomplete:number;zero:number;steps:unknown[];start:string;end:string},activityAllowed:boolean):ReviewEvidenceSummary{
  return {intakeDays:context.coverage.intakeDays,weightDays:context.coverage.weightDays,incomplete:context.incomplete,zero:context.zero,missing:Math.max(0,28-context.coverage.intakeDays-context.incomplete-context.zero),activityAllowed,stepDays:activityAllowed?context.steps.length:0,start:context.start,end:context.end};
}
export function evidenceText(e:ReviewEvidenceSummary){
  return `De los últimos 28 días, tengo datos de calorías y proteína que puedo usar en ${e.intakeDays}/28 y ${e.weightDays} pesajes. Me faltan los totales de ${e.missing} días; hay ${e.incomplete} con datos incompletos y ${e.zero} con cero calorías registradas. ${e.activityAllowed?`Tengo pasos de ${e.stepDays}/14 días.`:"No usé tus pasos porque no me diste permiso."} Ojo: lo que anotaste no necesariamente es todo lo que comiste.`;
}
