// Progreso maths. Pure: no worker, no DOM. Parity reference: V10.6 progress818.js (rollingWeight90, trajectory887).
import { z } from "zod";
import { adultEligible } from "./meta";

const DAY_MS = 86_400_000;
export const shift = (d: string, n: number) => new Date(Date.parse(d) + DAY_MS * n).toISOString().slice(0, 10);
export const diffDays = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DAY_MS);
export const monday = (d: string) => shift(d, -((new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7));
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export type WeightPoint = { date: string; weight: number };

// V10.6 rollingWeight90: mean of the weigh-ins in the 7 calendar days up to each weigh-in. Missing days are not filled.
export function movingAverage(points: WeightPoint[]) {
  const out: { date: string; avg: number }[] = [];
  let left = 0;
  let sum = 0;
  for (let right = 0; right < points.length; right++) {
    const p = points[right]!;
    sum += p.weight;
    while (points[left]!.date < shift(p.date, -6)) sum -= points[left++]!.weight;
    out.push({ date: p.date, avg: sum / (right - left + 1) });
  }
  return out;
}

// V10.6 Asia 2027 vacation window: those remaining days are modelled at zero rate (trajectory887 "scenario").
export const ASIA_VACATION = { start: "2026-12-26", end: "2027-01-07" } as const;

export type Projection = {
  status: "past" | "insufficient" | "atGoal" | "unsteady" | "wrongWay" | "reached" | "notReached";
  message: string;
  mean7: number | null;
  count7: number;
  previousCount: number;
  n: number;
  slope?: number; // kg per day
  base?: number; // regression value at asOf
  projected?: number; // at deadline, no pause
  scenario?: number; // at deadline, vacation days at zero rate
  vacDays?: number;
  reachDate?: string | null;
};

const kg = (v: number) => `${v.toLocaleString("es-UY", { maximumFractionDigits: 1, minimumFractionDigits: 1 })} kg`;

// V10.6 trajectory887: least squares over the weigh-ins of the 42 closed days before asOf; needs ≥3 weigh-ins in each
// of the last two closed 7-day blocks and ≥14 days between first and last. |slope·7| > 1 kg is not extrapolated.
export function project(points: WeightPoint[], asOf: string, deadline: string, targetKg: number, vacation?: { start: string; end: string }): Projection {
  const end = shift(asOf, -1);
  const pts = points.filter((p) => p.date <= end && p.date >= shift(end, -41) && p.weight >= 20 && p.weight <= 300);
  const recent = pts.filter((p) => p.date >= shift(end, -6));
  const previous = pts.filter((p) => p.date >= shift(end, -13) && p.date < shift(end, -6));
  const mean7 = avg(recent.map((p) => p.weight));
  const info = { mean7, count7: recent.length, previousCount: previous.length, n: pts.length };
  if (asOf >= deadline) return { ...info, status: "past", message: "La fecha de la meta ya llegó." };
  if (recent.length < 3 || previous.length < 3 || diffDays(pts[0]!.date, pts.at(-1)!.date) < 14)
    return {
      ...info,
      status: "insufficient",
      message: `Todavía no hay datos suficientes: necesitás al menos 3 pesajes en cada una de las dos últimas semanas cerradas (hoy tenés ${recent.length}/3 y ${previous.length}/3) y 14 días entre el primero y el último.`,
    };
  const x = pts.map((p) => diffDays(asOf, p.date));
  const y = pts.map((p) => p.weight);
  const xm = avg(x)!;
  const ym = avg(y)!;
  const slope = x.reduce((a, v, i) => a + (v - xm) * (y[i]! - ym), 0) / x.reduce((a, v) => a + (v - xm) ** 2, 0);
  const base = ym - slope * xm;
  const remaining = diffDays(asOf, deadline);
  if(!Number.isSafeInteger(remaining)||remaining>3660) return {...info,status:"unsteady",message:"No hay una estimación fiable para ese plazo."};
  const isVac = (d: string) => !!vacation && d >= vacation.start && d <= vacation.end;
  const vacDays = Array.from({ length: remaining }, (_, i) => shift(asOf, i + 1)).filter(isVac).length;
  const projected = base + slope * remaining;
  const scenario = base + slope * (remaining - vacDays);
  const model = { ...info, slope, base, projected, scenario, vacDays };
  const down = targetKg < pts[0]!.weight; // direction of the goal, from where this window started
  if (mean7 !== null && (down ? mean7 <= targetKg : mean7 >= targetKg))
    return { ...model, status: "atGoal", message: `Tu media de 7 días (${kg(mean7)}) ya está en la meta de ${kg(targetKg)}.` };
  if (Math.abs(slope * 7) > 1 || projected < 20 || projected > 300 || scenario < 20 || scenario > 300)
    return { ...model, status: "unsteady", message: "La tendencia es inestable o demasiado pronunciada: no se extrapola. Revisá los registros y la recuperación." };
  if (down ? slope >= 0 : slope <= 0)
    return {
      ...model,
      status: "wrongWay",
      reachDate: null,
      message: `A este ritmo no llegás: el peso va ${slope === 0 ? "estable" : down ? "subiendo" : "bajando"} y la meta está ${down ? "abajo" : "arriba"}.`,
    };
  // Walk forward with the same model as the scenario (vacation days at zero rate) until the line crosses the target.
  let active = 0;
  let reachDate: string | null = null;
  for (let i = 1; i <= 3660 && reachDate === null; i++) {
    const d = shift(asOf, i);
    if (!isVac(d)) active++;
    const w = base + slope * active;
    if (down ? w <= targetKg + 1e-9 : w >= targetKg - 1e-9) reachDate = d;
  }
  const reached = reachDate !== null && reachDate <= deadline;
  return {
    ...model,
    reachDate,
    status: reached ? "reached" : "notReached",
    message: reached
      ? `Si se mantuviera esta tendencia, podrías llegar a ${kg(targetKg)} antes de la fecha.`
      : `Si se mantuviera esta tendencia, no llegás a ${kg(targetKg)} para la fecha: la estimación sería ${kg(scenario)}.`,
  };
}

// A numeric target must be explicitly supplied; never parse legacy free text.
export const validTargetWeight = (v: unknown): v is number => typeof v==="number" && Number.isFinite(v) && v>=20 && v<=300 && Math.abs(v*10-Math.round(v*10))<1e-8;
export function targetKg(goal: { kind: string | null; targetWeightKg?: number | null }) {
  return goal.kind==="Peso corporal" && validTargetWeight(goal.targetWeightKg) ? goal.targetWeightKg : null;
}
type WeightProfile = { birthYear?:number|null; heightM?:number|null; goalDirection?:string|null } | null | undefined;
// Conservative product gate, not a diagnosis or an ideal-weight formula.
export function weightGoalIssue(kg:number, profile:WeightProfile):string|null {
  if(!adultEligible(profile?.birthYear)) return "Para fijar un peso objetivo, primero confirmá tu edad en Mi meta.";
  if(profile?.heightM==null || !Number.isFinite(profile.heightM) || profile.heightM<1.2 || profile.heightM>2.3) return "Completá tu altura en Mi meta antes de fijar un peso objetivo.";
  if(kg/profile.heightM**2<18.5) return "Ese peso queda por debajo del límite de seguridad de esta función. Revisalo con un profesional de salud.";
  return null;
}
export function weightDirectionNotice(kg:number, current:number|null|undefined, profile:WeightProfile):string|null {
  if(current==null || !Number.isFinite(current)) return null;
  if((profile?.goalDirection==="lose" && kg>current+0.1)||(profile?.goalDirection==="gain" && kg<current-0.1))
    return "Tu peso objetivo y la dirección de tu meta nutricional podrían no coincidir. Revisá ambos; ganar músculo o bajar grasa no siempre implica cambiar el peso.";
  return null;
}
export function weightGoalView<T extends {id:string;title:string;kind:string|null;targetWeightKg?:number|null;status:string;isPrimary:boolean;startDate:string|null;deadline:string|null}>(rows:T[], profile:WeightProfile, current:number|null|undefined,today:string) {
  const g=uniquePrimary(rows);
  if(!g||g.kind!=="Peso corporal") return null;
  const kg=targetKg(g);
  const issue=kg==null?null:weightGoalIssue(kg,profile);
  const active=g.status==="Activa"&&(!g.startDate||g.startDate<=today);
  return {id:g.id,title:g.title,kg,unit:"kg" as const,status:g.status,deadline:g.deadline,active,issue,notice:kg==null?null:weightDirectionNotice(kg,current,profile)};
}

// Monday weeks: share of days rated "yes" among the days rated yes/partial/no. "vacation" and unrated days do not count.
export function weeklyAdherence(logs: { date: string; adherence: string | null }[]) {
  const weeks = new Map<string, { week: string; yes: number; rated: number }>();
  for (const l of logs) {
    if (l.adherence !== "yes" && l.adherence !== "partial" && l.adherence !== "no") continue;
    const k = monday(l.date);
    const w = weeks.get(k) ?? { week: k, yes: 0, rated: 0 };
    w.rated++;
    if (l.adherence === "yes") w.yes++;
    weeks.set(k, w);
  }
  return [...weeks.values()].sort((a, b) => a.week.localeCompare(b.week)).map((w) => ({ ...w, pct: Math.round((w.yes / w.rated) * 100) }));
}

// Epley. One rep is the load itself.
export const e1rm = (kg: number, reps: number) => (reps <= 1 ? kg : kg * (1 + reps / 30));

export type SetLike = { sessionId: string; date: string; exerciseName: string; exerciseId?: string | null; catalogLabel?: string | null; kg: number | null; reps: number | null; done: boolean; kind: string };
// V10.6 counts a set when it is done with a load ≥ 0 and reps > 0; warm-ups never count.
const counts = (s: SetLike): s is SetLike & { kg: number; reps: number } => s.done && s.kind === "effective" && s.kg !== null && s.kg >= 0 && s.reps !== null && s.reps > 0;

// Per Monday week: sessions with at least one counted set, and volume (Σ kg × reps).
export function weeklyTraining(sets: SetLike[]) {
  const weeks = new Map<string, { week: string; sessions: Set<string>; volume: number }>();
  for (const s of sets.filter(counts)) {
    const k = monday(s.date);
    const w = weeks.get(k) ?? { week: k, sessions: new Set(), volume: 0 };
    w.sessions.add(s.sessionId);
    w.volume += s.kg * s.reps;
    weeks.set(k, w);
  }
  return [...weeks.values()].sort((a, b) => a.week.localeCompare(b.week)).map((w) => ({ week: w.week, sessions: w.sessions.size, volume: Math.round(w.volume) }));
}

// Linked marks compare catalog IDs; unlinked historic marks compare only exact names.
// Distinct namespaces prevent accidental merging. Celebrations are a separate feature.
const markKey=(s:SetLike)=>s.exerciseId?`id:${s.exerciseId}`:`name:${s.exerciseName}`;
const markIdentity=(s:SetLike):{exerciseId?:string;catalogLabel?:string}=>s.exerciseId?{exerciseId:s.exerciseId,...(s.catalogLabel?{catalogLabel:s.catalogLabel}:{})}:{};
type LoadedSet = SetLike & { kg: number; reps: number };
const validLoadedSet = (s: SetLike): s is LoadedSet =>
  counts(s) && Number.isFinite(s.kg) && s.kg > 0 && s.kg <= 1000 &&
  Number.isInteger(s.reps) && s.reps <= 1000 && s.exerciseName.trim().length > 0;

// Compare unrounded values. Earliest date wins a tie; deterministic within the same date.
function bestLoggedMarks(sets: SetLike[], score: (s: LoadedSet) => number, limit: number, maxReps = 1000) {
  const best = new Map<string, { set: LoadedSet; score: number }>();
  const eligible = sets.filter(validLoadedSet).filter((s) => s.reps <= maxReps)
    .sort((a, b) => a.date.localeCompare(b.date) || a.sessionId.localeCompare(b.sessionId) || b.kg - a.kg || b.reps - a.reps);
  for (const s of eligible) {
    const value = score(s);
    const key=markKey(s),old=best.get(key);
    if (!old || value > old.score) best.set(key, { set: s, score: value });
  }
  return [...best.values()].sort((a, b) => b.score - a.score || a.set.exerciseName.localeCompare(b.set.exerciseName) || markKey(a.set).localeCompare(markKey(b.set))).slice(0, limit);
}

// Estimate only for 1–10 reps with positive recorded load; round solely for display.
export function topPRs(sets: SetLike[], limit = 10) {
  return bestLoggedMarks(sets, (s) => e1rm(s.kg, s.reps), limit, 10)
    .map(({ set: s, score }) => ({ exercise: s.exerciseName, ...markIdentity(s), kg: s.kg, reps: s.reps, e1rm: Math.round(score * 10) / 10, date: s.date }));
}

// Actual heaviest recorded load, regardless of rep count within valid set bounds.
export function topLoadPRs(sets: SetLike[], limit = 10) {
  return bestLoggedMarks(sets, (s) => s.kg, limit)
    .map(({ set: s }) => ({ exercise: s.exerciseName, ...markIdentity(s), kg: s.kg, reps: s.reps, date: s.date }));
}

// V10.1 goals101 kinds and states. Alcanzada/Cerrada are terminal.
export const GOAL_KINDS = ["Peso corporal", "Fuerza", "Hábitos", "Bienestar", "Otro"] as const;
export const GOAL_STATES = ["Activa", "Pausada", "Alcanzada", "Cerrada"] as const;
export const isClosed = (status: string) => status === "Alcanzada" || status === "Cerrada";
// Conflicting historical flags are not a license to select an arbitrary goal.
export function uniquePrimary<T extends { status: string; isPrimary: boolean }>(rows: T[]): T | null {
  const eligible = rows.filter((g) => g.isPrimary && !isClosed(g.status));
  return eligible.length === 1 ? eligible[0]! : null;
}

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida (AAAA-MM-DD).").refine(v=>Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v,"Fecha inválida.");
const text = (label: string, max: number) =>
  z.string().trim().max(max, `${label}: máximo ${max} caracteres.`).nullish().transform((v) => v || null);

export const goalInput = z
  .object({
    title: z.string("Poné un nombre.").trim().min(1, "Poné un nombre.").max(200, "Nombre: máximo 200 caracteres."),
    kind: z.enum(GOAL_KINDS, "Elegí un tipo de meta."),
    target: text("Objetivo", 200),
    targetWeightKg: z.number().refine(validTargetWeight, "Peso objetivo de 20 a 300 kg, con un decimal como máximo.").nullable().optional(),
    motivation: text("Motivación", 1000),
    startDate: day,
    deadline: day.nullish().transform((v) => v ?? null),
    status: z.enum(GOAL_STATES, "Estado inválido.").default("Activa"),
    closedOn: day.nullish().transform((v) => v ?? null),
    result: text("Resultado", 2000),
    isPrimary: z.boolean().default(false),
  })
  .superRefine((g, ctx) => {
    if(g.targetWeightKg!=null&&g.kind!=="Peso corporal") ctx.addIssue({code:"custom",path:["targetWeightKg"],message:"El peso objetivo corresponde a una meta de peso corporal."});
    if (g.deadline && g.deadline < g.startDate) ctx.addIssue({ code: "custom", message: "La fecha objetivo no puede ser anterior al inicio.", path: ["deadline"] });
    if (isClosed(g.status) && !g.closedOn) ctx.addIssue({ code: "custom", message: "Para cerrar la meta poné la fecha de cierre.", path: ["closedOn"] });
    if (isClosed(g.status) && g.closedOn && g.closedOn < g.startDate)
      ctx.addIssue({ code: "custom", message: "La fecha de cierre no puede ser anterior al inicio.", path: ["closedOn"] });
  })
  .transform((g) => (isClosed(g.status) ? { ...g, isPrimary: false } : { ...g, closedOn: null, result: null }));

export type GoalInput = z.input<typeof goalInput>;
