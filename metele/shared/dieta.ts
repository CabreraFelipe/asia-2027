// Dieta: schemas and pure rules shared by worker and UI. Rules follow V10.6 nutrition52.js / nutrition817.js / nutrition103.js.
import { z } from "zod";

// meal830 options in V10.6 order; "" (sin clasificar) is stored as null.
export const MEALS = ["Desayuno", "Almuerzo", "Merienda", "Cena", "Snack", "Otro"] as const;
export const ADHERENCE = { yes: "Cumplido", partial: "Parcial", no: "No cumplido", vacation: "Vacaciones / flexible" } as const;
// core105 defaults when there is no target anywhere.

export const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida.");
const opt = (max: number, msg: string) => z.number({ error: msg }).min(0, msg).max(max, msg).nullable().optional().transform((v) => v ?? null);

export const foodInput = z.object({
  name: z.string().trim().min(1, "Poné el nombre del alimento.").max(200, "Nombre demasiado largo."),
  basis: z.string().trim().min(1, "Indicá la base (ej. 100 g o 1 porción).").max(100, "Base demasiado larga."),
  kcal: z.number({ error: "Indicá las calorías." }).min(0, "Calorías inválidas.").max(15000, "Calorías inválidas."),
  protein: z.number({ error: "Indicá la proteína." }).min(0, "Proteína inválida.").max(1000, "Proteína inválida."),
  carbs: opt(2000, "Carbohidratos inválidos."),
  fat: opt(1000, "Grasas inválidas."),
  fiber: opt(300, "Fibra inválida."),
  meal: z.enum(MEALS, { error: "Comida inválida." }).nullable().optional().transform((v) => v ?? null),
  barcode: z.string().regex(/^\d{0,14}$/, "Código de barras inválido.").nullable().optional().transform((v) => v || null),
  source: z.string().max(30).nullable().optional().transform((v) => v || "manual"), // imported rows keep their V10.6 source
  origin: z.string().max(120, "Procedencia demasiado larga.").nullable().optional().transform((v) => v?.trim() || null),
});
export type FoodInput = z.input<typeof foodInput>;
export type Food = z.output<typeof foodInput>;

export const checkinInput = z.object({
  adherence: z.enum(["yes", "partial", "no", "vacation"], { error: "Cumplimiento inválido." }).nullable(),
  steps: z.number().int("Pasos inválidos.").min(0, "Pasos inválidos.").max(200_000, "Pasos inválidos.").nullable(),
  energy: z.number().int("Energía inválida.").min(1, "Energía de 1 a 5.").max(5, "Energía de 1 a 5.").nullable(),
  sleep: z.number().min(0, "Sueño de 0 a 24 h.").max(24, "Sueño de 0 a 24 h.").nullable(),
  recovery: z.number().int("Recuperación inválida.").min(1, "Recuperación de 1 a 5.").max(5, "Recuperación de 1 a 5.").nullable(),
  notes: z.string().max(5000, "Notas demasiado largas.").nullable().transform((v) => v?.trim() || null),
});
export type Checkin = z.output<typeof checkinInput>;

const ingredient = foodInput.omit({ meal: true });
export const savedInput = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("favorite"), food: ingredient }),
  z.object({
    kind: z.literal("recipe"),
    name: z.string().trim().min(1, "Poné el nombre de la receta.").max(100, "Nombre demasiado largo."),
    servings: z.number().int("Porciones: número entero.").min(1, "Porciones de 1 a 50.").max(50, "Porciones de 1 a 50."),
    ingredients: z.array(ingredient).min(1, "Agregá al menos un ingrediente.").max(30, "Máximo 30 ingredientes."),
  }),
]);
export type SavedInput = z.input<typeof savedInput>;

export const useSavedInput = z.object({
  servings: z.number().min(0.01, "Cantidad de 0,01 a 50.").max(50, "Cantidad de 0,01 a 50.").default(1),
  meal: z.enum(MEALS).nullable().default(null),
});

export const planInput = z
  .object({
    name: z.string().trim().min(1, "Poné un nombre.").max(100, "Nombre demasiado largo."),
    kind: z.string().trim().max(100).nullable().default(null),
    review: day.nullable().default(null),
    calories: z.number().int("Calorías: número entero.").min(1000, "Calorías de 1000 a 6000.").max(6000, "Calorías de 1000 a 6000."),
    protein: z.number().int("Proteína: número entero.").min(30, "Proteína de 30 a 400 g.").max(400, "Proteína de 30 a 400 g."),
    fat: z.number().int("Grasas: número entero.").min(20, "Grasas de 20 a 150 g.").max(150, "Grasas de 20 a 150 g."),
    shares: z.array(z.number().int().min(5).max(85)).length(4).default([10, 35, 20, 35]),
  })
  .refine((p) => 4 * p.protein + 9 * p.fat <= p.calories, "Proteína y grasas superan las calorías del plan.")
  .refine((p) => p.shares.reduce((a, b) => a + b, 0) === 100, "Los porcentajes por comida tienen que sumar 100.");

export const rnd = (v: number) => Math.round(v * 10) / 10;
type Macros = { kcal: number | null; protein: number | null; carbs: number | null; fat: number | null; fiber: number | null };

// V10.6 totals: kcal/protein are summed; carbs/fat/fiber are partial when some rows have no data (known/n).
export function totals(rows: Macros[]) {
  const sum = (k: keyof Macros) => {
    const known = rows.filter((r) => r[k] != null);
    return { value: known.length ? rnd(known.reduce((a, r) => a + (r[k] as number), 0)) : null, known: known.length };
  };
  return { n: rows.length, kcal: sum("kcal").value ?? 0, protein: sum("protein").value ?? 0, carbs: sum("carbs"), fat: sum("fat"), fiber: sum("fiber") };
}

// Historical daily declarations and food detail are separate observations, never additive.
export type IntakeMetric = {
  value: number | null;
  source: "declared" | "foods" | "none";
  declared: number | null;
  subtotal: number | null;
  known: number;
};
export type IntakeSummary = { kcal: IntakeMetric; protein: IntakeMetric; foods: number };

export const intakeSourceInput = z.strictObject({ source: z.enum(["foods", "declared"]) });
export function intakeSummary(rows: Macros[], log?: { intakeKcal: number | null; proteinG: number | null; intakeSource?: "foods" | null } | null): IntakeSummary {
  const metric = (key: "kcal" | "protein", declared: number | null): IntakeMetric => {
    // Old backups can contain invalid numbers; keep their raw rows but don't count them as nutritional evidence.
    const known = rows.filter((r) => r[key] != null && Number.isFinite(r[key]) && r[key]! >= 0);
    const subtotal = known.length ? rnd(known.reduce((sum, row) => sum + row[key]!, 0)) : null;
    const useDeclared = log?.intakeSource !== "foods" && declared != null;
    return { value: useDeclared ? declared : subtotal, source: useDeclared ? "declared" : subtotal != null ? "foods" : "none", declared, subtotal, known: known.length };
  };
  return { kcal: metric("kcal", log?.intakeKcal ?? null), protein: metric("protein", log?.proteinG ?? null), foods: rows.length };
}

// nutrition103 preview: carbs by difference.
export const planCarbs = (p: { calories: number; protein: number; fat: number | null }) =>
  p.fat == null ? null : Math.round(((p.calories - 4 * p.protein - 9 * p.fat) / 4) * 10) / 10;

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown) => (typeof v === "string" ? v : "");

// saved_foods.data holds either a V12 row or a verbatim V10.6 row (fiber830/barcode830/origin830).
export function toFood(x: Record<string, unknown>): Omit<Food, "meal"> {
  return {
    name: str(x.name).slice(0, 100) || "Alimento", basis: str(x.basis).slice(0, 100) || "Porción",
    kcal: num(x.kcal) ?? 0, protein: num(x.protein) ?? 0, carbs: num(x.carbs), fat: num(x.fat), fiber: num(x.fiber ?? x.fiber830),
    barcode: str(x.barcode ?? x.barcode830) || null, source: "manual", origin: str(x.origin ?? x.origin830).slice(0, 120) || null,
  };
}

const qty = (q: number) => String(q).replace(".", ",");

// V10.6 nutrition52 read(): factor × base, each value rounded to 0.1.
export function scale(f: Omit<Food, "meal">, q: number): Omit<Food, "meal"> {
  const s = (v: number | null) => (v == null ? null : rnd(v * q));
  return { ...f, basis: q === 1 ? f.basis : `${qty(q)} × ${f.basis}`.slice(0, 100), kcal: rnd(f.kcal * q), protein: rnd(f.protein * q), carbs: s(f.carbs), fat: s(f.fat), fiber: s(f.fiber) };
}

// V10.6 portion853: recipe total / servings (each total null if any ingredient lacks it), then × the eaten portions.
export function recipePortion(r: { name: string; servings: number; ingredients: Record<string, unknown>[] }, portions: number) {
  const ing = r.ingredients.map(toFood);
  const per = (k: keyof Macros) => {
    if (!ing.every((x) => x[k] != null)) return null;
    const t = ing.reduce((a, x) => a + (x[k] as number), 0);
    return rnd((k === "fiber" ? t : rnd(t)) / r.servings); // V10.6 rounds the macro total first, fiber only once
  };
  const one = { name: r.name, basis: `1 porción (de ${r.servings})`, kcal: per("kcal") ?? 0, protein: per("protein") ?? 0, carbs: per("carbs"), fat: per("fat"), fiber: per("fiber"), barcode: null, source: "recipe" as const, origin: null };
  return scale(one, portions);
}

type PlanLike = { id: string; name: string; calories: number | null; protein: number | null; fat: number | null };
type SettingsLike = { kcalTarget: number | null; proteinTarget: number | null; prefs: Record<string, unknown> | null } | null | undefined;

// Keep the broad source for cached clients; origin distinguishes provenance.
export type TargetOrigin = "calculated" | "manual" | "plan" | "coach" | "legacy";
export type NutritionTarget = { calories: number; protein: number; fat: number | null; carbs: number | null; source: "plan" | "settings" | "profile"; origin: TargetOrigin; planName: string | null };
export const targetLabel = (t: Pick<NutritionTarget, "origin" | "planName">) => ({
  calculated: "Meta calculada con tu perfil",
  manual: "Meta ingresada por vos",
  plan: t.planName ? `Plan: ${t.planName}` : "Meta de tu plan",
  coach: "Meta ajustada por el Coach",
  legacy: "Meta guardada de origen desconocido",
})[t.origin];

export const targetChoiceInput = z.discriminatedUnion("origin", [
  z.object({ origin: z.literal("calculated") }).strict(),
  z.object({
    origin: z.literal("manual"),
    calories: z.number().int().min(1000, "Calorías de 1000 a 6000.").max(6000, "Calorías de 1000 a 6000."),
    protein: z.number().int().min(30, "Proteína de 30 a 400 g.").max(400, "Proteína de 30 a 400 g."),
  }).strict().refine(p => 4 * p.protein <= p.calories, "La proteína supera las calorías ingresadas."),
]);

// Preserve pre-060 precedence exactly for stored legacy selections. Explicit new
// calculated selection never falls back to a plan or old stored numbers.
export function pickTarget(plans: PlanLike[], settings: SettingsLike, base: { calories: number; protein: number } | null = null): { activeId: string | null; target: NutritionTarget | null } {
  const active = plans.find(p => p.id === settings?.prefs?.dietaPlanId) ?? plans[0] ?? null;
  const choice = settings?.prefs?.targetSource;
  const stored: NutritionTarget | null = settings?.kcalTarget != null && settings.proteinTarget != null
    ? { calories: settings.kcalTarget, protein: settings.proteinTarget, fat: null, carbs: null, source: "settings", origin: choice === "coach" ? "coach" : choice === "manual" ? "manual" : "legacy", planName: null }
    : null;
  const plan: NutritionTarget | null = active?.calories != null && active.protein != null
    ? { calories: active.calories, protein: active.protein, fat: active.fat, carbs: planCarbs({ calories: active.calories, protein: active.protein, fat: active.fat }), source: "plan", origin: "plan", planName: active.name }
    : null;
  const calculated: NutritionTarget | null = base ? { calories: base.calories, protein: base.protein, fat: null, carbs: null, source: "profile", origin: "calculated", planName: null } : null;
  const target = choice === "calculated" ? calculated
    : choice === "manual" ? stored
    : ((choice === "coach" ? stored ?? plan : plan ?? stored) ?? calculated);
  return { activeId: target?.origin === "plan" ? active?.id ?? null : null, target };
}
