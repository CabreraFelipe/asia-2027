import { z } from "zod";

const validDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
const day = z.string().refine(validDay, "Fecha inválida (AAAA-MM-DD).");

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

export type HealthRow = { date: string; metric: string; value: number; unit: string; observedAt?: number };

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
type HealthStamp = { day: string; instant: number | null };
function healthStamp(s: unknown): HealthStamp | null {
  if (typeof s !== "string") return null;
  const m = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?\s*(Z|[+-]\d{2}:?\d{2}))?$/.exec(s);
  if (!m || !validDay(m[1]!)) return null;
  const date = m[1]!;
  if (!m[2]) return { day: date, instant: null };
  if (Number(m[2]) > 23 || Number(m[3]) > 59 || Number(m[4]) > 59) return null;
  let offset = m[6]!;
  if (offset !== "Z") {
    offset = offset.replace(":", "");
    if (Number(offset.slice(1, 3)) > 23 || Number(offset.slice(3)) > 59) return null;
    offset = offset.slice(0, 3) + ":" + offset.slice(3);
  }
  const instant = Date.parse(date + "T" + m[2] + ":" + m[3] + ":" + m[4] + "." + (m[5] ?? "0").padEnd(3, "0") + offset);
  return Number.isFinite(instant) ? { day: date, instant } : null;
}
export const localDay = (s: unknown) => healthStamp(s)?.day ?? null;

// Sleep (aggregated) has no qty: totalSleep (new app versions) or asleep, else core+deep+rem.
function quantity(metric: string, e: Record<string, unknown>) {
  if (metric !== "sleep_analysis") return num(e.qty);
  const stages = [e.core, e.deep, e.rem].map(num);
  return num(e.totalSleep) ?? num(e.asleep) ?? (stages.some((x) => x !== null) ? stages.reduce<number>((a, b) => a + (b ?? 0), 0) : null) ?? num(e.qty);
}

export function parseHealthExport(payload: z.infer<typeof haePayload>) {
  type Group = { date: string; metric: string; unit: string; points: Map<number | null, number>; conflict: boolean; count: number };
  const groups = new Map<string, Group>();
  let skipped = 0;
  for (const m of payload.data.metrics) {
    if (!Object.hasOwn(HEALTH_METRICS, m.name)) continue;
    for (const e of m.data) {
      const stamp = healthStamp(e.date ?? e.sleepEnd);
      const q = quantity(m.name, e);
      const n = stamp && q !== null ? normalize(m.name, m.units, q) : null;
      if (!stamp || !n || !Number.isFinite(n[0])) {
        skipped++;
        continue;
      }
      const key = `${stamp.day}|${m.name}`;
      let group = groups.get(key);
      if (!group) {
        group = { date: stamp.day, metric: m.name, unit: n[1], points: new Map(), conflict: false, count: 0 };
        groups.set(key, group);
      }
      group.count++;
      const old = group.points.get(stamp.instant);
      if (group.unit !== n[1] || (old !== undefined && old !== n[0])) group.conflict = true;
      else group.points.set(stamp.instant, n[0]);
    }
  }
  const rows: HealthRow[] = [];
  for (const group of groups.values()) {
    // Same instant + value is a repeated aggregate; contradictory values or mixed
    // date-only/timed data cannot establish a trustworthy total. Keep the prior DB row.
    if (group.conflict || (group.points.has(null) && group.points.size > 1)) {
      skipped += group.count;
      continue;
    }
    const points = [...group.points];
    const value = ADDITIVE.has(group.metric)
      ? points.reduce((sum, [, v]) => sum + v, 0)
      : points.sort(([a], [b]) => (b ?? 0) - (a ?? 0))[0]![1];
    if (!Number.isFinite(value) || (group.metric === "step_count" && value > 100_000)) {
      skipped += group.count;
      continue;
    }
    skipped += group.count - group.points.size;
    const observedAt = group.metric === "weight_body_mass" ? points[0]?.[0] : null;
    rows.push({ date: group.date, metric: group.metric, value: group.metric === "step_count" ? Math.round(value) : value, unit: group.unit, ...(observedAt != null ? { observedAt } : {}) });
  }
  return { rows, skipped };
}
