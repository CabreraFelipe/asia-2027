import { z } from "zod";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida (AAAA-MM-DD).");

// V10.6 index.html `fields`: [key, label, unit, step, min, max]. Weight is the only required one.
export const BODY_FIELDS = [
  ["weight", "Peso", "kg", 0.1, 20, 300],
  ["fat", "Grasa corporal", "%", 0.1, 0, 70],
  ["fatMass", "Masa grasa", "kg", 0.1, 0, 200],
  ["muscle", "Masa muscular", "kg", 0.1, 0, 200],
  ["skeletal", "Músculo esquelético", "kg", 0.1, 0, 150],
  ["visceral", "Grasa visceral", "nivel", 1, 0, 99],
  ["water", "Agua corporal", "%", 0.1, 0, 100],
  ["protein", "Proteína corporal", "%", 0.1, 0, 100],
  ["bmr", "Metabolismo basal", "kcal", 1, 0, 5000],
  ["waist", "Cintura", "cm", 0.1, 30, 250],
  ["hip", "Cadera", "cm", 0.1, 30, 250],
  ["chest", "Pecho", "cm", 0.1, 30, 250],
  ["arm", "Brazo (mismo lado)", "cm", 0.1, 15, 100],
  ["thigh", "Muslo (mismo lado)", "cm", 0.1, 15, 150],
  ["bmi", "IMC", "kg/m²", 0.1, 10, 100],
  ["bone", "Masa ósea", "kg", 0.1, 0, 30],
  ["bodyAge", "Edad corporal", "años", 1, 0, 150],
  ["bodyScore", "Puntuación corporal", "puntos", 1, 0, 100],
] as const;

export type BodyKey = (typeof BODY_FIELDS)[number][0];

const ranged = (label: string, min: number, max: number, int: boolean) => {
  const n = z.number(`${label}: tiene que ser un número.`).min(min, `${label}: mínimo ${min}.`).max(max, `${label}: máximo ${max}.`);
  return int ? n.int(`${label}: tiene que ser un número entero.`) : n;
};

const optional = Object.fromEntries(
  BODY_FIELDS.filter(([k]) => k !== "weight").map(([k, label, , , min, max]) => [k, ranged(label, min, max, k === "visceral").nullable().optional()]),
) as Record<Exclude<BodyKey, "weight">, z.ZodOptional<z.ZodNullable<z.ZodNumber>>>;

export const bodyInput = z.object({ date: day, weight: ranged("Peso", 20, 300, false), ...optional });

export type BodyInput = z.infer<typeof bodyInput>;

export const rangeQuery = z
  .object({ from: day, to: day })
  .refine((q) => q.from <= q.to, "La fecha inicial tiene que ser anterior a la final.")
  .refine((q) => (Date.parse(q.to) - Date.parse(q.from)) / 86_400_000 <= 400, "El rango máximo es de 400 días.");

export const DEFAULT_STEPS_GOAL = 8000; // V10.6 v42.js / coach.js

export function effectiveStepsGoal(preferred: number | null | undefined, inherited: number | null | undefined) {
  return [preferred, inherited].find((n): n is number => typeof n === "number" && Number.isInteger(n) && n > 0 && n <= 200_000) ?? DEFAULT_STEPS_GOAL;
}

// ---- Health Auto Export (REST API automation, JSON, v2 format) ----
// { data: { metrics: [{ name, units, data: [{ date: "2026-12-01 00:00:00 -0300", qty, ... }] }] } }
export const haePayload = z.object({
  data: z.object({
    metrics: z
      .array(z.object({ name: z.string(), units: z.string().optional().default(""), data: z.array(z.record(z.string(), z.unknown())).max(20_000) }))
      .max(200),
  }),
});

export type HealthRow = { date: string; metric: string; value: number; unit: string };

// Metrics we keep, with the label shown on screen. Anything else in the export is ignored.
export const HEALTH_METRICS: Record<string, string> = {
  step_count: "Pasos", active_energy: "Energía activa", basal_energy_burned: "Energía en reposo", apple_exercise_time: "Ejercicio",
  walking_running_distance: "Distancia", resting_heart_rate: "FC en reposo", heart_rate_variability: "VFC", vo2_max: "VO₂ máximo",
  sleep_analysis: "Sueño", weight_body_mass: "Peso",
};

const ADDITIVE = new Set(["step_count", "active_energy", "basal_energy_burned", "apple_exercise_time", "walking_running_distance"]);

// Unit rules from V10.6 health.js normalize(); returns null for an unsupported unit or an out-of-range value.
function normalize(metric: string, units: string, q: number): [number, string] | null {
  const u = units.toLowerCase().replace(/\s/g, "");
  switch (metric) {
    case "step_count": return u === "count" && q <= 100_000 ? [Math.round(q), "pasos"] : null;
    case "active_energy":
    case "basal_energy_burned": {
      const f = { kcal: 1, cal: 1 / 1000, kj: 1 / 4.184, j: 1 / 4184 }[u];
      return f ? [q * f, "kcal"] : null;
    }
    case "walking_running_distance": {
      const f = { km: 1, m: 1 / 1000, mi: 1.609344 }[u];
      return f ? [q * f, "km"] : null;
    }
    case "apple_exercise_time": {
      const f = { min: 1, s: 1 / 60, h: 60, hr: 60 }[u];
      return f ? [q * f, "min"] : null;
    }
    case "resting_heart_rate": return ["count/min", "bpm", "lpm"].includes(u) && q >= 25 && q <= 220 ? [q, "lpm"] : null;
    case "heart_rate_variability": {
      const ms = u === "s" ? q * 1000 : u === "ms" ? q : null;
      return ms !== null && ms <= 500 ? [ms, "ms"] : null;
    }
    case "vo2_max": return ["ml/kg/min", "ml/(kg*min)", "ml/min/kg", "ml/(min*kg)", "ml/(kg·min)"].includes(u) ? [q, "ml/kg/min"] : null;
    case "sleep_analysis": {
      const h = u === "min" ? q / 60 : u === "hr" || u === "h" || u === "" ? q : null;
      return h !== null && h <= 24 ? [h, "h"] : null;
    }
    case "weight_body_mass": {
      const kg = u === "kg" ? q : u === "lb" || u === "lbs" ? q * 0.45359237 : null;
      return kg !== null && kg >= 20 && kg <= 300 ? [Math.round(kg * 10) / 10, "kg"] : null;
    }
    default: return null;
  }
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);

// Health Auto Export sends the device's local time with its offset: the calendar day is the prefix, never the UTC day.
export const localDay = (s: unknown) => (typeof s === "string" && /^\d{4}-\d{2}-\d{2}(?:[ T]|$)/.test(s) ? s.slice(0, 10) : null);

// Sleep (aggregated) has no qty: totalSleep (new app versions) or asleep, else core+deep+rem.
function quantity(metric: string, e: Record<string, unknown>) {
  if (metric !== "sleep_analysis") return num(e.qty);
  const stages = [e.core, e.deep, e.rem].map(num);
  return num(e.totalSleep) ?? num(e.asleep) ?? (stages.some((x) => x !== null) ? stages.reduce<number>((a, b) => a + (b ?? 0), 0) : null) ?? num(e.qty);
}

export function parseHealthExport(payload: z.infer<typeof haePayload>) {
  const out = new Map<string, HealthRow>();
  let skipped = 0;
  for (const m of payload.data.metrics) {
    if (!Object.hasOwn(HEALTH_METRICS, m.name)) continue;
    for (const e of m.data) {
      const date = localDay(e.date ?? e.sleepEnd);
      const q = quantity(m.name, e);
      const n = date && q !== null ? normalize(m.name, m.units, q) : null;
      if (!date || !n) {
        skipped++;
        continue;
      }
      const key = `${date}|${m.name}`;
      const prev = out.get(key);
      // Non-daily aggregation sends several points per day: add up totals, keep the last reading otherwise.
      const value = prev && ADDITIVE.has(m.name) ? prev.value + n[0] : n[0];
      out.set(key, { date, metric: m.name, value: m.name === "step_count" ? Math.round(value) : value, unit: n[1] });
    }
  }
  return { rows: [...out.values()], skipped };
}
