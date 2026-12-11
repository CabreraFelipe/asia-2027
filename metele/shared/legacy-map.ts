// Maps a decrypted V10.6 payload (asia84-portable-v1) to rows for the new DB.
// Pure: no DOM, no network. Field names follow index.html, gym826.js, gym84.mjs on main.
import type { BodyRow, SetRow, WorkoutRow } from "./import-schema";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function n(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const x = typeof v === "number" ? v : Number(String(v).replace(",", "."));
  return Number.isFinite(x) ? x : null;
}
const int = (v: unknown) => {
  const x = n(v);
  return x === null ? null : Math.round(x);
};

const BODY_FIELDS: [keyof BodyRow, string][] = [
  ["fat", "fat"], ["fatMass", "fatMass"], ["muscle", "muscle"], ["skeletal", "skeletal"], ["visceral", "visceral"],
  ["water", "water"], ["protein", "protein"], ["bmr", "bmr"], ["waist", "waist"], ["hip", "hip896"],
  ["chest", "chest896"], ["arm", "arm896"], ["thigh", "thigh896"], ["bmi", "bmi"], ["bone", "bone"],
  ["bodyAge", "bodyAge"], ["bodyScore", "bodyScore"],
];

export function mapBodies(legacy: Obj): BodyRow[] {
  const body = isObj(legacy.body) ? legacy.body : {};
  const rows: BodyRow[] = [];
  for (const [date, raw] of Object.entries(body)) {
    if (!DAY.test(date) || !isObj(raw)) continue;
    const weight = n(raw.weight);
    if (weight === null) continue;
    const row = { date, weight } as BodyRow;
    for (const [to, from] of BODY_FIELDS) (row as Record<string, unknown>)[to] = n(raw[from]);
    rows.push(row);
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}

function seriesRows(name: string, exerciseOrder: number, list: unknown, kind: SetRow["kind"], start = 0): SetRow[] {
  if (!Array.isArray(list)) return [];
  return list.filter(isObj).map((s, i) => ({
    exerciseName: name,
    exerciseOrder,
    setOrder: start + i,
    kg: n(s.kg),
    reps: int(s.reps),
    rir: int(s.rir828 ?? s.rir),
    done: s.done === true,
    kind: s.kind === "warmup" ? "warmup" : kind,
  }));
}

export function mapClassicWorkouts(legacy: Obj): WorkoutRow[] {
  const work = isObj(legacy.work) ? legacy.work : {};
  const settings = isObj(legacy.settings) ? legacy.settings : {};
  const custom = Array.isArray(settings.routines826) ? settings.routines826 : [];
  const rows: WorkoutRow[] = [];
  for (const [key, raw] of Object.entries(work)) {
    const m = /^(\d{4}-\d{2}-\d{2})_(\d+)$/.exec(key);
    if (!m || !isObj(raw)) continue;
    const slot = Number(m[2]);
    const routine = slot >= 4 ? custom[slot - 4] : undefined;
    const ex = isObj(raw.ex) ? raw.ex : {};
    const warm = isObj(raw.extras830) && isObj(raw.extras830.warmups) ? raw.extras830.warmups : {};
    const sets: SetRow[] = [];
    Object.entries(ex).forEach(([name, list], order) => {
      const warmups = seriesRows(name, order, warm[name], "warmup");
      sets.push(...warmups, ...seriesRows(name, order, list, "effective", warmups.length));
    });
    rows.push({
      legacyKey: key,
      date: m[1]!,
      name: isObj(routine) && typeof routine.name === "string" ? routine.name.slice(0, 200) : null,
      source: "classic",
      durationSec: int(raw.durationSec),
      sets,
    });
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date) || a.legacyKey.localeCompare(b.legacyKey));
}

// V10.6 can copy a PRO session into legacy work (work[key].pro826 = session); that copy wins, so skip the original.
export function embeddedProIds(legacy: Obj): Set<string> {
  const work = isObj(legacy.work) ? legacy.work : {};
  return new Set(Object.values(work).flatMap((w) => (isObj(w) && isObj(w.pro826) && typeof w.pro826.id === "string" ? [w.pro826.id] : [])));
}

export function mapProWorkouts(gym: unknown, skipIds: Set<string> = new Set()): WorkoutRow[] {
  const sessions = isObj(gym) && Array.isArray(gym.sessions) ? gym.sessions : [];
  return sessions.filter(isObj).flatMap((s) => {
    if (typeof s.id === "string" && skipIds.has(s.id)) return [];
    const date = typeof s.date === "string" ? s.date.slice(0, 10) : "";
    if (!DAY.test(date) || typeof s.id !== "string") return [];
    const ms = (v: unknown) => (typeof v === "number" ? v : Date.parse(String(v)));
    const start = ms(s.start), finish = ms(s.finish);
    const entries = Array.isArray(s.entries) ? s.entries.filter(isObj) : [];
    return [{
      legacyKey: `pro:${s.id}`,
      date,
      name: typeof s.name === "string" ? s.name.slice(0, 200) : null,
      source: "pro" as const,
      durationSec: Number.isFinite(start) && Number.isFinite(finish) && finish >= start ? Math.round((finish - start) / 1000) : null,
      sets: entries.flatMap((e, order) =>
        seriesRows(String(e.name ?? e.exerciseId ?? "Ejercicio"), order, e.series, "effective"),
      ),
    }];
  });
}

export function mapPayload(payload: unknown) {
  const p = isObj(payload) ? payload : {};
  const legacy = isObj(p.legacy) ? p.legacy : {};
  const bodies = mapBodies(legacy);
  const workouts = [...mapClassicWorkouts(legacy), ...mapProWorkouts(p.gym, embeddedProIds(legacy))];
  return {
    bodies,
    workouts,
    counts: {
      bodyDays: bodies.length,
      workoutSessions: workouts.filter((w) => w.source === "classic").length,
      gymSessions: workouts.filter((w) => w.source === "pro").length,
      workoutSets: workouts.reduce((t, w) => t + w.sets.length, 0),
    },
  };
}
