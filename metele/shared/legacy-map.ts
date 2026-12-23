// Maps a decrypted V10.6 payload (asia84-portable-v1) to rows for the new DB.
// Pure: no DOM, no network. Field names follow index.html, gym826.js, gym84.mjs on main.
import type { BodyRow, DailyRow, FoodRow, FullImportRequest, PhotoUpload, RoutineRow, SetRow, WorkoutRow } from "./import-schema";
import ORIGINALS from "./v106-original-routines.json" with { type: "json" };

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

// ---------------- Full backup (phase 1) ----------------

const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.slice(0, max) : null);
const ADH: Record<string, DailyRow["adherence"]> = { yes: "yes", partial: "partial", no: "no", vac: "vacation" };
const DAILY_KNOWN = new Set(["ad", "steps", "energy", "sleep", "recovery", "notes", "intakeKcal", "proteinG", "checkin89", "foods52"]);
const DATA_URL = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;

export function restSec(v: unknown): number | null {
  if (typeof v === "number") return Math.round(v);
  const s = String(v ?? "");
  // "2–3 min" → 120 s: V10.6's timer takes the low end of a range.
  const m = /(\d+(?:[.,]\d+)?)(?:\s*[–-]\s*\d+(?:[.,]\d+)?)?\s*(min|s)/.exec(s);
  if (!m) return null;
  const x = Number(m[1]!.replace(",", "."));
  return Math.round(m[2] === "min" ? x * 60 : x);
}

export function mapFood(f: Obj, position: number): FoodRow | null {
  const name = str(f.name, 200);
  if (!name) return null;
  return {
    position, name, meal: str(f.meal830, 60), basis: str(f.basis, 100),
    kcal: n(f.kcal), protein: n(f.protein), carbs: n(f.carbs), fat: n(f.fat), fiber: n(f.fiber830),
    barcode: str(f.barcode830, 20), source: str(f.source, 30), origin: str(f.origin830, 60),
  };
}

export function mapDaily(legacy: Obj): DailyRow[] {
  const diet = isObj(legacy.diet) ? legacy.diet : {};
  return Object.entries(diet)
    .filter(([d, v]) => DAY.test(d) && isObj(v))
    .map(([date, raw]) => {
      const v = raw as Obj;
      const extra = Object.fromEntries(Object.entries(v).filter(([k]) => !DAILY_KNOWN.has(k)));
      const checkin = isObj(v.checkin89)
        ? Object.fromEntries(Object.entries(v.checkin89).flatMap(([k, x]) => (typeof x === "number" ? [[k, x]] : [])))
        : null;
      const foods = (Array.isArray(v.foods52) ? v.foods52 : []).filter(isObj).flatMap((f, i) => mapFood(f, i) ?? []);
      return {
        date,
        adherence: ADH[String(v.ad)] ?? null,
        steps: int(v.steps), energy: int(v.energy), sleep: n(v.sleep), recovery: int(v.recovery),
        notes: str(v.notes, 5000), intakeKcal: int(v.intakeKcal), proteinG: int(v.proteinG),
        checkin, extra: Object.keys(extra).length ? extra : null, foods,
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function mapRoutines(legacy: Obj, gym: unknown): RoutineRow[] {
  const settings = isObj(legacy.settings) ? legacy.settings : {};
  const originals: RoutineRow[] = ORIGINALS.map((r) => ({
    legacyRef: `original:${r.slot}`, name: r.name, cardio: r.cardio, source: "original", position: r.slot,
    items: r.items.map((it, i) => ({ position: i, exerciseName: it.exercise, sets: it.sets, reps: it.reps, restSec: restSec(it.rest), group: null, note: it.note })),
  }));
  const custom: RoutineRow[] = (Array.isArray(settings.routines826) ? settings.routines826 : []).filter(isObj).map((r, i) => ({
    legacyRef: `custom:${i}`, name: str(r.name, 200) ?? `Rutina ${i + 5}`, cardio: str(r.cardio, 300), source: "custom", position: 4 + i,
    items: (Array.isArray(r.entries) ? r.entries : []).filter(isObj).map((e, j) => ({
      position: j, exerciseName: str(e.exercise, 200) ?? "Ejercicio", sets: int(e.sets) ?? 0,
      reps: e.min != null || e.max != null ? `${e.min ?? ""}–${e.max ?? ""}` : null, restSec: int(e.rest), group: null, note: null,
    })),
  }));
  // PRO routines: the seeded "original-N" ones duplicate the originals above.
  const g = isObj(gym) ? gym : {};
  const lib = new Map((Array.isArray(g.library) ? g.library : []).filter(isObj).map((x) => [x.id, x.name]));
  const pro: RoutineRow[] = (Array.isArray(g.routines) ? g.routines : [])
    .filter((r): r is Obj => isObj(r) && typeof r.id === "string" && !r.id.startsWith("original-"))
    .map((r, i) => ({
      legacyRef: `pro:${r.id}`, name: str(r.name, 200) ?? "Rutina PRO", cardio: str(r.cardio, 300), source: "pro", position: 100 + i,
      items: (Array.isArray(r.entries) ? r.entries : []).filter(isObj).map((e, j) => ({
        position: j, exerciseName: String(lib.get(e.exerciseId) ?? e.name ?? "Ejercicio").slice(0, 200), sets: int(e.sets) ?? 0,
        reps: str(e.reps, 40), restSec: int(e.rest), group: str(e.group, 40), note: null,
      })),
    }));
  return [...originals, ...custom, ...pro];
}

// Count incompatible entries before stripping legacy photo fields. Empty optional photos are normal.
function collectPhotos(legacy: Obj) {
  const photos: PhotoUpload[] = [];
  let omitted = 0;
  const add = (img: unknown, meta: Omit<PhotoUpload, "dataUrl">) => {
    if (img === null || img === undefined || img === "") return;
    if (typeof img === "string" && DATA_URL.test(img)) photos.push({ ...meta, dataUrl: img });
    else omitted++;
  };
  if (isObj(legacy.photos)) {
    for (const p of Object.values(legacy.photos)) {
      if (p === null || p === undefined || p === "") continue;
      if (!isObj(p) || p.img === null || p.img === undefined || p.img === "") { omitted++; continue; }
      add(p.img, { kind: "progress", date: DAY.test(String(p.date)) ? String(p.date) : null, view: str(p.view, 30), exerciseName: null });
    }
  } else if (legacy.photos !== undefined && legacy.photos !== null && legacy.photos !== "") omitted++;
  for (const [date, b] of Object.entries(isObj(legacy.body) ? legacy.body : {}))
    if (isObj(b)) add(b.photo, { kind: "scale", date: DAY.test(date) ? date : null, view: null, exerciseName: null });
  const settings = isObj(legacy.settings) ? legacy.settings : {};
  if (isObj(settings.exercisePhotos104)) {
    for (const [name, img] of Object.entries(settings.exercisePhotos104))
      add(img, { kind: "exercise", date: null, view: null, exerciseName: name.slice(0, 200) });
  } else if (settings.exercisePhotos104 !== undefined && settings.exercisePhotos104 !== null && settings.exercisePhotos104 !== "") omitted++;
  return { photos, omitted };
}

export function mapPhotos(legacy: Obj): PhotoUpload[] {
  return collectPhotos(legacy).photos;
}

function stripPhotos(legacy: Obj): Obj {
  const body = Object.fromEntries(Object.entries(isObj(legacy.body) ? legacy.body : {}).map(([d, b]) => [d, isObj(b) ? { ...b, photo: undefined } : b]));
  const settings = isObj(legacy.settings) ? { ...legacy.settings, exercisePhotos104: undefined } : legacy.settings;
  return { ...legacy, body, settings, photos: undefined };
}

export function mapFullPayload(payload: unknown) {
  const p = isObj(payload) ? payload : {};
  const legacy = isObj(p.legacy) ? p.legacy : {};
  const settings = isObj(legacy.settings) ? legacy.settings : {};
  const base = mapPayload(payload);
  // Name classic sessions after the routine they used (slots 0-3 = V10.6 originals).
  for (const w of base.workouts)
    if (w.source === "classic" && !w.name) {
      const slot = Number(w.legacyKey.split("_")[1]);
      w.name = ORIGINALS[slot]?.name ?? null;
    }
  const work = isObj(legacy.work) ? legacy.work : {};
  for (const w of base.workouts) {
    const raw = work[w.legacyKey];
    if (!isObj(raw)) continue;
    const extra = Object.fromEntries(Object.entries(raw).filter(([k]) => !["ex", "durationSec", "extras830"].includes(k)));
    if (Object.keys(extra).length) (w as FullImportRequest["workouts"][number] & { extra?: Obj }).extra = extra;
  }
  const g = isObj(p.gym) ? p.gym : {};
  const profile = isObj(settings.profile100) ? settings.profile100 : {};
  const goalsBook = isObj(settings.goals101) ? settings.goals101 : {};
  const nut = isObj(settings.nutrition103) ? settings.nutrition103 : {};
  const saved = [
    ...(Array.isArray(settings.favorites52) ? settings.favorites52 : []).filter(isObj).map((f, i) => ({
      legacyRef: `fav:${i}`, kind: "favorite" as const, name: str(f.name, 200) ?? "Alimento", servings: null, data: f,
    })),
    ...(Array.isArray(settings.recipes52) ? settings.recipes52 : []).filter(isObj).map((r, i) => ({
      legacyRef: `recipe:${i}`, kind: "recipe" as const, name: str(r.name, 200) ?? "Receta", servings: n(r.servings), data: r,
    })),
  ];
  const height = n(settings.height);
  const dailyLogs = mapDaily(legacy);
  const blobs = Object.entries({
    legacy: stripPhotos(legacy), // full diary minus photos: the safety net for anything not mapped yet
    preferences: p.preferences, gymPlanned: g.planned, gymRest: g.rest, presentation844: p.presentation844, coach844: p.coach844,
  })
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([key, v]) => ({ key, value: JSON.stringify(v) }));
  const request: Omit<FullImportRequest, "format" | "fileSha256"> = {
    bodies: base.bodies,
    workouts: base.workouts,
    dailyLogs,
    routines: mapRoutines(legacy, p.gym),
    exercises: (Array.isArray(g.library) ? g.library : []).filter(isObj).flatMap((x) =>
      typeof x.id === "string" && str(x.name, 200)
        ? [{ legacyRef: x.id, name: str(x.name, 200)!, technique: str(x.technique, 2000), video: str(x.video, 500), imageRef: str(x.photo, 300),
            muscles: Array.isArray(x.muscles) ? x.muscles.filter((m): m is string => typeof m === "string").map((m) => m.slice(0, 60)) : null }]
        : []),
    savedFoods: saved,
    goals: (Array.isArray(goalsBook.items) ? goalsBook.items : []).filter(isObj).flatMap((x) =>
      typeof x.id === "string" && str(x.title, 200)
        ? [{ legacyRef: x.id, title: str(x.title, 200)!, kind: str(x.kind, 100), target: str(x.target, 200), motivation: str(x.motivation, 1000),
            startDate: str(x.start, 10), deadline: str(x.deadline, 10), status: str(x.status, 40) ?? "Activa", closedOn: str(x.closedOn, 10),
            result: str(x.result, 2000), isPrimary: x.id === goalsBook.primary }]
        : []),
    nutritionPlans: (Array.isArray(nut.plans) ? nut.plans : []).filter(isObj).flatMap((x) =>
      typeof x.id === "string" && str(x.name, 200)
        ? [{ legacyRef: x.id, name: str(x.name, 200)!, kind: str(x.kind, 100), created: str(x.created, 10), review: str(x.review, 10),
            calories: int(x.calories), protein: int(x.protein), fat: int(x.fat), shares: Array.isArray(x.shares) ? x.shares.filter((s): s is number => typeof s === "number") : null }]
        : []),
    journal: Object.entries(isObj(legacy.journal96) ? legacy.journal96 : {}).flatMap(([date, text]) =>
      DAY.test(date) && typeof text === "string" && text.trim() ? [{ date, text: text.slice(0, 20_000) }] : []),
    settings: {
      displayName: str(profile.displayName, 60), personalContext: str(profile.personalContext, 500), motivation: str(profile.motivation, 500),
      heightM: height !== null && height >= 0.8 && height <= 2.5 ? height : null,
      baselineKg: (() => { const b = n(settings.baseline); return b !== null && b >= 20 && b <= 300 ? b : null; })(),
      stepsGoal: int(settings.stepsGoal42),
      // V10.6 coach targets (coach.js): the daily kcal/protein the diet screen compares against.
      kcalTarget: (() => { const k = int(settings.coachKcal50); return k !== null && k >= 800 && k <= 6000 ? k : null; })(),
      proteinTarget: (() => { const g = int(settings.coachProtein50); return g !== null && g >= 20 && g <= 400 ? g : null; })(),
    },
    blobs,
  };
  const { photos: photosList, omitted: omittedPhotos } = collectPhotos(legacy);
  return {
    request,
    photos: photosList,
    omittedPhotos,
    counts: {
      ...base.counts,
      dietDays: dailyLogs.length,
      foodEntries: dailyLogs.reduce((t, d) => t + d.foods.length, 0),
      photos: photosList.length,
      routines: request.routines.filter((r) => r.source !== "original").length,
      recipes: saved.filter((s) => s.kind === "recipe").length,
      favorites: saved.filter((s) => s.kind === "favorite").length,
      journalEntries: request.journal.length,
      goals: request.goals.length,
    },
  };
}
