import { distinctMeasuredReferences, measuredReferenceRequest, type MeasuredReferenceResponse } from "../../shared/gym-measured-reference";
import { completeMeasurement, consistentMeasurements, measurementInput, measurementModeInput, type MeasurementMode } from "../../shared/gym-measurements";
import { and, asc, desc, eq, getTableColumns, gt, gte, inArray, isNotNull, isNull, lte, max, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { Hono } from "hono";
import type { Context } from "hono";
import { z } from "zod";
import type { MeasuredPerformanceDetail, MeasuredPerformanceOption, PerformanceDetail, PerformanceOption } from "../../shared/gym-performance";
import { SESSION_NOTES_KEY, exerciseNotesInput, consistentExerciseNotes, type ExerciseNote, consistentExerciseLinks, createSessionInput, exerciseInput, type RoutineInput, routineInput, type SetInput, sessionInput, workoutCompletionIssue } from "../../shared/gym";
import { sha256Hex } from "../../shared/backup-crypto";
import { GENERAL_EXERCISES, generalExerciseFor } from "../../shared/gym-reference-library";
import { foldExerciseSearch } from "../../shared/gym-alternatives";
import { detectLoadRecords, linkedLoadCandidates, type LoadBaseline, type LoadRecord, plausibleRecordDay } from "../../shared/gym-records";
import { ROUTINE_ORIGIN_KEY, routineOriginOf } from "../../shared/gym-routine-origin";
import { chunk } from "../data";
import { exercises, photos, routineItems, routines, userSettings, workoutReceipts, workoutSessions, workoutSets } from "../db/schema";
import { type AppEnv, db } from "../session";
import { prepareGymPlanAdvance, registerGymPlan } from "./gym-plan";

// Mounted at /api/gym behind requireUser: c.get("userId") is always set. Every query must filter by it.
export const gym = new Hono<AppEnv>();
registerGymPlan(gym);

type Db = ReturnType<typeof db>;
type C = Context<AppEnv>;
const es = z.locales.es().localeError;
const batch = (d: Db, ops: BatchItem<"sqlite">[]) => d.batch(ops as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]]);
const inserts = <T extends object>(d: Db, table: Parameters<Db["insert"]>[0], rows: T[]) =>
  rows.length ? chunk(rows, Object.keys(getTableColumns(table)).length).map((p) => d.insert(table).values(p as never)) : [];

async function body<T>(c: C, schema: z.ZodType<T>) {
  const parsed = schema.safeParse(await c.req.json().catch(() => null), { error: es });
  if (parsed.success) return { data: parsed.data };
  const i = parsed.error.issues[0];
  const where = i?.path.length ? ` (${i.path.join(".")})` : "";
  return { error: c.json({ error: `Revisá los datos: ${i?.message ?? "no son válidos"}${where}` }, 400) };
}
const notFound = (c: C, what: string) => c.json({ error: `No encontramos ${what}.` }, 404);
const oldEditor = (c:C) => c.json({error:"Actualizá metele y volvé a abrir el registro para no perder los ejercicios vinculados.",code:"exercise_links_refresh"},409);
const refreshMeasurements = (c:C) => c.json({error:"Actualizá metele para editar sin perder las mediciones.",code:"exercise_measurements_refresh"},409);
const wrongMeasurement = (c:C) => c.json({error:"Revisá las mediciones de cada ejercicio.",code:"exercise_measurement_invalid"},422);
const wrongLink = (c:C) => c.json({error:"Revisá el ejercicio vinculado al catálogo.",code:"exercise_link_invalid"},422);
async function linksBelong(d:Db,userId:string,rows:readonly {exerciseId?:string|null}[]) {
  const ids=[...new Set(rows.flatMap(r=>r.exerciseId==null?[]:[r.exerciseId]))];
  for(const part of chunk(ids,2)){
    const found=await d.select({id:exercises.id}).from(exercises).where(and(eq(exercises.userId,userId),inArray(exercises.id,part)));
    if(found.length!==part.length)return false;
  }
  return true;
}
const missingLinkField=(rows:readonly {exerciseId?:string|null}[])=>!rows.length||rows.some(r=>r.exerciseId===undefined);
async function routineHasLinks(d:Db,userId:string,id:string){
  return Boolean(await d.select({id:routineItems.id}).from(routineItems).where(and(eq(routineItems.userId,userId),eq(routineItems.routineId,id),isNotNull(routineItems.exerciseId))).limit(1).get());
}
async function sessionHasLinks(d:Db,userId:string,id:string){
  return Boolean(await d.select({id:workoutSets.id}).from(workoutSets).where(and(eq(workoutSets.userId,userId),eq(workoutSets.sessionId,id),isNotNull(workoutSets.exerciseId))).limit(1).get());
}

async function routineHasTracking(d:Db,userId:string,id:string){
  return Boolean(await d.select({id:routineItems.id}).from(routineItems).where(and(eq(routineItems.userId,userId),eq(routineItems.routineId,id),isNotNull(routineItems.tracking))).limit(1).get());
}
async function sessionHasMeasurements(d:Db,userId:string,id:string){
  return Boolean(await d.select({id:workoutSets.id}).from(workoutSets).where(and(eq(workoutSets.userId,userId),eq(workoutSets.sessionId,id),isNotNull(workoutSets.measurement))).limit(1).get());
}
const missingMeasurementField=(rows:readonly SetInput[])=>!rows.length||rows.some(r=>r.measurement===undefined);

// ---------------- Routines ----------------

const itemRows = (userId: string, routineId: string, items: RoutineInput["items"]) =>
  items.map((it, position) => ({ id: crypto.randomUUID(), userId, routineId, position, ...it }));

async function loadRoutine(d: Db, userId: string, id: string) {
  const r = await d.select().from(routines).where(and(eq(routines.userId, userId), eq(routines.id, id))).get();
  if (!r) return null;
  const items = await d.select().from(routineItems)
    .where(and(eq(routineItems.userId, userId), eq(routineItems.routineId, id))).orderBy(asc(routineItems.position));
  return { ...publicRoutine(r), items: items.map(publicItem) };
}
const publicRoutine = ({ id, name, cardio, source, position, archived }: typeof routines.$inferSelect) => ({ id, name, cardio, source, position, archived });
const publicItem = ({ exerciseName, exerciseId, tracking, sets, reps, restSec, group, note }: typeof routineItems.$inferSelect) => ({ exerciseName, ...(exerciseId===null?{}:{exerciseId}), ...(tracking===null?{}:{tracking}), sets, reps, restSec, group, note });

gym.get("/routines", async (c) => {
  const d = db(c.env), userId = c.get("userId");
  const list = await d.select().from(routines)
    .where(and(eq(routines.userId, userId), eq(routines.archived, false))).orderBy(asc(routines.position), asc(routines.name));
  const items = await d.select().from(routineItems).where(eq(routineItems.userId, userId)).orderBy(asc(routineItems.position));
  const byRoutine = Map.groupBy(items, (i) => i.routineId);
  return c.json({ routines: list.map((r) => ({ ...publicRoutine(r), items: (byRoutine.get(r.id) ?? []).map(publicItem) })) });
});

gym.get("/routines/:id", async (c) => {
  const r = await loadRoutine(db(c.env), c.get("userId"), c.req.param("id"));
  return r ? c.json(r) : notFound(c, "esa rutina");
});

async function createRoutine(d: Db, userId: string, input: RoutineInput) {
  const top = await d.select({ p: max(routines.position) }).from(routines).where(eq(routines.userId, userId)).get();
  const id = crypto.randomUUID();
  await batch(d, [
    d.insert(routines).values({ id, userId, name: input.name, cardio: input.cardio, source: "app", position: (top?.p ?? 3) + 1 }),
    ...inserts(d, routineItems, itemRows(userId, id, input.items)),
  ]);
  return id;
}

gym.post("/routines", async (c) => {
  const b = await body(c, routineInput);
  if (b.error) return b.error;
  const d=db(c.env), userId=c.get("userId");
  if(!await linksBelong(d,userId,b.data.items)) return wrongLink(c);
  const id = await createRoutine(d, userId, b.data);
  return c.json({ id }, 201);
});

// Originals are V10.6's fixed program: read-only. Everything else (imported custom/PRO, app) is the user's.
async function editable(c: C, d: Db, userId: string, id: string) {
  const r = await d.select({ source: routines.source }).from(routines).where(and(eq(routines.userId, userId), eq(routines.id, id))).get();
  if (!r) return notFound(c, "esa rutina");
  if (r.source === "original") return c.json({ error: "Las rutinas originales no se pueden cambiar. Duplicala y editá la copia." }, 403);
  return null;
}

gym.put("/routines/:id", async (c) => {
  const d = db(c.env), userId = c.get("userId"), id = c.req.param("id");
  const b = await body(c, routineInput);
  if (b.error) return b.error;
  const denied = await editable(c, d, userId, id);
  if (denied) return denied;
  const old=missingLinkField(b.data.items);
  const oldTracking=b.data.items.some(row=>row.tracking===undefined);
  if(oldTracking&&await routineHasTracking(d,userId,id))return refreshMeasurements(c);
  if(old&&await routineHasLinks(d,userId,id))return oldEditor(c);
  if(!await linksBelong(d,userId,b.data.items))return wrongLink(c);
  // Abort the entire batch if an old editor races a newer linked routine.
  // routines.name is NOT NULL, so no child deletion can commit in that race.
  const name=(old||oldTracking)?sql<string>`CASE WHEN EXISTS (SELECT 1 FROM routine_items WHERE user_id=${userId} AND routine_id=${id} AND ((${Number(old)}=1 AND exercise_id IS NOT NULL) OR (${Number(oldTracking)}=1 AND tracking IS NOT NULL))) THEN NULL ELSE ${b.data.name} END`:b.data.name;
  try {
    await batch(d, [
      d.update(routines).set({ name, cardio: b.data.cardio }).where(and(eq(routines.userId, userId), eq(routines.id, id))),
      d.delete(routineItems).where(and(eq(routineItems.userId, userId), eq(routineItems.routineId, id))),
      ...inserts(d, routineItems, itemRows(userId, id, b.data.items)),
    ]);
  } catch(error) {
    if(oldTracking&&await routineHasTracking(d,userId,id))return refreshMeasurements(c);
    if(old&&await routineHasLinks(d,userId,id))return oldEditor(c);
    throw error;
  }
  return c.json({ id });
});

gym.post("/routines/:id/archive", async (c) => {
  const d = db(c.env), userId = c.get("userId"), id = c.req.param("id");
  const denied = await editable(c, d, userId, id);
  if (denied) return denied;
  await d.update(routines).set({ archived: true }).where(and(eq(routines.userId, userId), eq(routines.id, id)));
  return c.json({ ok: true });
});

gym.post("/routines/:id/duplicate", async (c) => {
  const d = db(c.env), userId = c.get("userId");
  const r = await loadRoutine(d, userId, c.req.param("id"));
  if (!r) return notFound(c, "esa rutina");
  const id = await createRoutine(d, userId, { name: `${r.name} (copia)`.slice(0, 200), cardio: r.cardio, items: r.items.map((it) => ({ ...it, sets: Math.max(1, it.sets) })) });
  return c.json({ id }, 201);
});

// ---------------- Exercise catalog ----------------

const publicExercise = ({ id, name, technique, video, muscles, legacyRef }: typeof exercises.$inferSelect) =>
  ({ id, name, technique, video, muscles, own: legacyRef === null });

gym.get("/exercises", async (c) => {
  const rows = await db(c.env).select().from(exercises).where(eq(exercises.userId, c.get("userId"))).orderBy(asc(exercises.name));
  return c.json({ exercises: rows.map(publicExercise) });
});

gym.get("/exercises/:id", async (c) => {
  const d = db(c.env), userId = c.get("userId");
  const row = await d.select().from(exercises).where(and(eq(exercises.userId, userId), eq(exercises.id, c.req.param("id")))).get();
  if (!row) return notFound(c, "ese ejercicio");

  // Legacy exercise photos had only a name, not an exercise ID. Show them only
  // for an imported exercise with an exact name match and no normalized homonyms.
  // New custom exercises never inherit old photos by name. No external imageRef
  // is used as a URL, and progress/scale photos cannot enter a guide.
  let photoIds: string[] = [];
  if (row.legacyRef !== null) {
    const candidates = await d.select({ id: photos.id }).from(photos)
      .where(and(eq(photos.userId, userId), eq(photos.kind, "exercise"), eq(photos.exerciseName, row.name)))
      .orderBy(desc(photos.createdAt), asc(photos.id)).limit(6);
    if (candidates.length) {
      const names = await d.select({ name: exercises.name }).from(exercises).where(eq(exercises.userId, userId));
      const key = (name: string) => foldExerciseSearch(name).trim().replace(/\s+/g, " ");
      if (names.filter(x => key(x.name) === key(row.name)).length === 1) photoIds = candidates.map(x => x.id);
    }
  }
  return c.json({ ...publicExercise(row), photoIds });
});

gym.post("/exercises/library/:key", async (c) => {
  const entry = GENERAL_EXERCISES.find(x => x.key === c.req.param("key"));
  if (!entry) return notFound(c, "ese ejercicio");
  const d = db(c.env), userId = c.get("userId");
  const rows = await d.select().from(exercises).where(eq(exercises.userId, userId)).orderBy(asc(exercises.id));
  const existing = rows.find(row => generalExerciseFor(row.name)?.key === entry.key);
  if (existing) return c.json(publicExercise(existing));
  const id = `library-${await sha256Hex(JSON.stringify([userId, entry.key]))}`;
  const [inserted] = await d.insert(exercises).values({ id, userId, name: entry.name, technique: entry.technique, muscles: [...entry.muscles], video: null }).onConflictDoNothing({ target: exercises.id }).returning();
  if (inserted) return c.json(publicExercise(inserted), 201);
  const row = await d.select().from(exercises).where(and(eq(exercises.userId, userId), eq(exercises.id, id))).get();
  return row ? c.json(publicExercise(row)) : notFound(c, "ese ejercicio");
});

gym.post("/exercises", async (c) => {
  const b = await body(c, exerciseInput);
  if (b.error) return b.error;
  const id = crypto.randomUUID();
  await db(c.env).insert(exercises).values({ id, userId: c.get("userId"), ...b.data });
  return c.json({ id }, 201);
});

// ---------------- Sessions ----------------

const setRows = (userId: string, sessionId: string, sets: SetInput[]) => sets.map((s) => ({ ...s, id: crypto.randomUUID(), userId, sessionId }));
const publicSet = ({ exerciseName, exerciseId, exerciseOrder, setOrder, kg, reps, rir, done, kind, measurement }: typeof workoutSets.$inferSelect) =>
  ({ exerciseName, ...(exerciseId===null?{}:{exerciseId}), exerciseOrder, setOrder, kg, reps, rir, done, kind, ...(measurement===null?{}:{measurement}) });
const cardioOf = (extra: Record<string, unknown> | null) =>
  typeof extra?.cardio === "string" ? extra.cardio : extra?.cardio === null ? null : extra?.cardioMin != null && extra.cardioMin !== "" ? `${extra.cardioMin} min` : null;

const wrongNotes = (c: C) => c.json({ error: "Revisá las notas de los ejercicios.", code: "exercise_notes_invalid" }, 422);
const refreshNotes = (c: C) => c.json({ error: "Actualizá metele y volvé a abrir la sesión para no perder tus notas.", code: "exercise_notes_refresh" }, 409);
const unreadableNotes = (c: C) => c.json({ error: "No pudimos verificar las notas guardadas. No cambiamos tu entrenamiento.", code: "exercise_notes_unreadable" }, 409);

function publicNotes(extra: Record<string, unknown> | null, sets: readonly Pick<SetInput, "exerciseOrder" | "exerciseName" | "exerciseId">[]) {
  const parsed = exerciseNotesInput.safeParse(extra?.[SESSION_NOTES_KEY]);
  return parsed.success && parsed.data.length && consistentExerciseNotes(sets, parsed.data) ? { exerciseNotes: parsed.data } : {};
}

function sessionExtra(prior: Record<string, unknown> | null, cardio: string | null, notes: ExerciseNote[] | undefined, routineId?: string) {
  const extra = { ...prior };
  if (routineId !== undefined) extra[ROUTINE_ORIGIN_KEY] = routineId;
  if (cardio) extra.cardio = cardio;
  else if ("cardioMin" in extra) extra.cardio = null; // Explicit clearing must not resurrect a legacy cardioMin.
  else delete extra.cardio;
  if (notes !== undefined) {
    if (notes.length) extra[SESSION_NOTES_KEY] = notes;
    else delete extra[SESSION_NOTES_KEY];
  }
  return Object.keys(extra).length ? extra : null;
}

async function setsFor(d: Db, userId: string, ids: string[]) {
  const out: (typeof workoutSets.$inferSelect)[] = [];
  for (const part of chunk(ids, 2))
    out.push(...await d.select().from(workoutSets).where(and(eq(workoutSets.userId, userId), inArray(workoutSets.sessionId, part)))
      .orderBy(asc(workoutSets.exerciseOrder), asc(workoutSets.setOrder)));
  return Map.groupBy(out, (s) => s.sessionId);
}

type OriginRow = Pick<typeof workoutSessions.$inferSelect, "source" | "extra">;
function originFor(row: OriginRow) {
  return row.source === "app" ? routineOriginOf(row.extra) : undefined;
}
async function ownedRoutineOrigins(d: Db, userId: string, rows: readonly OriginRow[]) {
  const ids = [...new Set(rows.flatMap(row => { const id = originFor(row); return typeof id === "string" ? [id] : []; }))];
  if (!ids.length) return new Set<string>();
  // One page contains at most 30 origins; archived routines still belong to the account.
  const found = await d.select({ id: routines.id }).from(routines).where(and(eq(routines.userId, userId), inArray(routines.id, ids)));
  return new Set(found.map(row => row.id));
}
function publicOrigin(row: OriginRow, owned: ReadonlySet<string>) {
  const id = originFor(row);
  return typeof id === "string" && owned.has(id) ? { routineId: id } : {};
}
const PAGE = 30;

gym.get("/sessions", async (c) => {
  const d = db(c.env), userId = c.get("userId");
  const page = Math.max(0, Number.parseInt(c.req.query("page") ?? "0", 10) || 0);
  const rows = await d.select().from(workoutSessions).where(eq(workoutSessions.userId, userId))
    .orderBy(desc(workoutSessions.date), desc(workoutSessions.createdAt)).limit(PAGE + 1).offset(page * PAGE);
  const list = rows.slice(0, PAGE);
  const [sets, origins] = await Promise.all([setsFor(d, userId, list.map((s) => s.id)), ownedRoutineOrigins(d, userId, list)]);
  return c.json({
    more: rows.length > PAGE,
    sessions: list.map((s) => ({
      id: s.id, date: s.date, name: s.name, source: s.source, durationSec: s.durationSec, cardio: cardioOf(s.extra), revision: s.revision,
      sets: (sets.get(s.id) ?? []).map(publicSet),
      ...publicNotes(s.extra, sets.get(s.id) ?? []),
      ...publicOrigin(s, origins),
    })),
  });
});

gym.get("/sessions/:id", async (c) => {
  const d = db(c.env), userId = c.get("userId");
  const id = c.req.param("id");
  // Read both parent and sets in the same D1 batch, so the edit starts from one revision.
  const [rows, sets] = await d.batch([
    d.select().from(workoutSessions).where(and(eq(workoutSessions.userId, userId), eq(workoutSessions.id, id))),
    d.select().from(workoutSets).where(and(eq(workoutSets.userId, userId), eq(workoutSets.sessionId, id))).orderBy(asc(workoutSets.exerciseOrder), asc(workoutSets.setOrder)),
  ]);
  const s = rows[0];
  if (!s) return notFound(c, "esa sesión");
  const origins = await ownedRoutineOrigins(d, userId, [s]);
  return c.json({ id: s.id, date: s.date, name: s.name, source: s.source, durationSec: s.durationSec, cardio: cardioOf(s.extra), revision: s.revision, sets: sets.map(publicSet), ...publicNotes(s.extra, sets), ...publicOrigin(s, origins) });
});

gym.post("/sessions", async (c) => {
  const b = await body(c, createSessionInput);
  if (b.error) return b.error;
  const d = db(c.env), userId = c.get("userId"), id = crypto.randomUUID();
  const { operationId, sets, cardio, exerciseNotes, routineId, planAssignment, ...s } = b.data;
  // Zod produces a stable field order and normalized values. The receipt records the original request, not later edits.
  const payloadHash = operationId
    ? [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify({ ...s, ...(exerciseNotes === undefined ? {} : { exerciseNotes }), ...(routineId === undefined ? {} : { routineId }), ...(planAssignment === undefined ? {} : { planAssignment }), cardio, sets }))))].map((x) => x.toString(16).padStart(2, "0")).join("")
    : "";
  const replay = async () => {
    if (!operationId) return null;
    const receipt = await d.select().from(workoutReceipts)
      .where(and(eq(workoutReceipts.userId, userId), eq(workoutReceipts.operationId, operationId))).get();
    if (!receipt) return null;
    if (receipt.payloadHash !== payloadHash) return c.json({ error: "Este guardado ya se usó con otros datos. Revisá tu historial.", code: "workout_save_conflict" }, 409);
    const saved = await d.select({ id: workoutSessions.id }).from(workoutSessions)
      .where(and(eq(workoutSessions.userId, userId), eq(workoutSessions.id, receipt.sessionId))).get();
    return saved ? c.json({ id: saved.id }, 200) : c.json({ error: "Este entrenamiento ya se había guardado y después se borró. No se volvió a crear.", code: "workout_save_deleted" }, 410);
  };
  const previous = await replay();
  if (previous) return previous;
  if (routineId !== undefined && !await d.select({ id: routines.id }).from(routines).where(and(eq(routines.userId, userId), eq(routines.id, routineId))).get()) return c.json({ error: "No encontramos la rutina de este entrenamiento.", code: "workout_routine_invalid" }, 422);
  if(routineId!==undefined&&missingMeasurementField(sets)&&await routineHasTracking(d,userId,routineId))return refreshMeasurements(c);
  if(!consistentMeasurements(sets))return wrongMeasurement(c);
  if(!consistentExerciseLinks(sets)||!await linksBelong(d,userId,sets))return wrongLink(c);
  if (!consistentExerciseNotes(sets, exerciseNotes)) return wrongNotes(c);
  // Old completed operations must replay even if their payload would no longer qualify as a new workout.
  const completionIssue = workoutCompletionIssue({ sets, cardio });
  if (completionIssue) return c.json({ error: completionIssue, code: "workout_completion_required" }, 422);
  const planChanged = () => c.json({ error: "Tu planificación cambió. Podés guardar este entrenamiento sin avanzar la rutina.", code: "workout_plan_changed" }, 422);
  const advance = planAssignment && operationId ? await prepareGymPlanAdvance(c.env, userId, planAssignment, routineId, s.date) : null;
  if (planAssignment && (!operationId || !advance)) {
    // A concurrent identical request may have completed since the first read.
    return await replay() ?? planChanged();
  }
  // NOT NULL receipt hash is the transaction guard. A concurrent changed
  // assignment or archive aborts the entire batch, not just the plan write.
  // Only the plan JSON is compared; unrelated preferences are preserved.
  const guardedHash = advance ? sql<string>`CASE WHEN
    EXISTS (SELECT 1 FROM user_settings WHERE user_id=${userId} AND CASE WHEN json_valid(prefs) THEN json_extract(prefs,'$.meteleGymPlanV1') IS json_extract(${advance.previousPrefs},'$.meteleGymPlanV1') ELSE 0 END)
    AND EXISTS (SELECT 1 FROM routines WHERE user_id=${userId} AND id=${routineId} AND archived=0)
    THEN ${payloadHash} ELSE NULL END` : payloadHash;
  // Only the active client opts in, with its actual local date, and a durable operation id.
  // The query parameter is presentation context, not part of the preserved receipt hash.
  const recordDay = c.req.query("recordDay");
  const candidates = operationId && recordDay === s.date && plausibleRecordDay(s.date) ? linkedLoadCandidates(sets) : [];
  const baselines = chunk(candidates.map((x) => x.exerciseId), 2).map((ids) => d.select({
    exerciseId: workoutSets.exerciseId, kg: max(workoutSets.kg), latestDate: max(workoutSessions.date),
  }).from(workoutSets).innerJoin(workoutSessions, and(eq(workoutSessions.id, workoutSets.sessionId), eq(workoutSessions.userId, userId)))
    .where(and(eq(workoutSets.userId, userId), inArray(workoutSets.exerciseId, ids),
      eq(workoutSets.done, true), eq(workoutSets.kind, "effective"), gt(workoutSets.kg, 0), lte(workoutSets.kg, 1000),
      gt(workoutSets.reps, 0), lte(workoutSets.reps, 1000), sql`${workoutSets.reps} = CAST(${workoutSets.reps} AS INTEGER)`,
      sql`length(trim(${workoutSets.exerciseName})) > 0`)).groupBy(workoutSets.exerciseId));
  let records: LoadRecord[] = [];
  try {
    // Acquire the transaction's write lock with the receipt before reading the baseline.
    // A concurrent or failed write cannot publish a record against a stale baseline.
    const results = await batch(d, [
      ...(operationId ? [d.insert(workoutReceipts).values({ id: crypto.randomUUID(), userId, operationId, sessionId: id, payloadHash: guardedHash })] : []),
      ...baselines,
      d.insert(workoutSessions).values({ ...s, id, userId, source: "app", extra: sessionExtra(null, cardio, exerciseNotes, routineId) }),
      ...inserts(d, workoutSets, setRows(userId, id, sets)),
      ...(advance ? [d.update(userSettings).set({ prefs: sql`json_set(${userSettings.prefs}, '$.meteleGymPlanV1', json(${JSON.stringify(advance.next)}))` }).where(eq(userSettings.userId, userId))] : []),
    ]);
    if (baselines.length) {
      // Opt-in requires a receipt; the following results are the typed aggregate queries.
      const previous = results.slice(1, 1 + baselines.length).flat() as LoadBaseline[];
      records = detectLoadRecords(s.date, candidates, previous);
    }
  } catch (e) {
    // Concurrent identical requests race on the unique receipt. The failed batch rolls back completely.
    const committed = await replay();
    if (committed) return committed;
    if (planAssignment && !await prepareGymPlanAdvance(c.env, userId, planAssignment, routineId, s.date)) return planChanged();
    throw e;
  }
  return c.json({ id, ...(records.length ? { loadRecords: records } : {}) }, 201);
});

const editConflict = (c: C) => c.json({ error: "Este entrenamiento cambió en otro dispositivo o pestaña. Tus cambios no se guardaron. Revisá la versión actual antes de volver a editar." }, 409);

async function ownApp(c: C, d: Db, userId: string, id: string) {
  const s = await d.select({ source: workoutSessions.source, revision: workoutSessions.revision }).from(workoutSessions).where(and(eq(workoutSessions.userId, userId), eq(workoutSessions.id, id))).get();
  if (!s) return notFound(c, "esa sesión");
  if (s.source !== "app") return c.json({ error: "Las sesiones importadas de Asia 2027 no se pueden cambiar." }, 403);
  const expected = c.req.header("If-Match");
  if (!expected) return c.json({ error: "Actualizá metele. y volvé a abrir el entrenamiento antes de cambiarlo." }, 428);
  if (expected !== `"${s.revision}"`) return editConflict(c);
  return null;
}

gym.put("/sessions/:id", async (c) => {
  const d = db(c.env), userId = c.get("userId"), id = c.req.param("id");
  const b = await body(c, sessionInput);
  if (b.error) return b.error;
  const denied = await ownApp(c, d, userId, id);
  if (denied) return denied;
  const { sets, cardio, exerciseNotes, ...s } = b.data;
  if(missingMeasurementField(sets)&&await sessionHasMeasurements(d,userId,id))return refreshMeasurements(c);
  if(!consistentMeasurements(sets))return wrongMeasurement(c);
  if(missingLinkField(sets)&&await sessionHasLinks(d,userId,id))return oldEditor(c);
  if(!consistentExerciseLinks(sets)||!await linksBelong(d,userId,sets))return wrongLink(c);
  if (!consistentExerciseNotes(sets, exerciseNotes)) return wrongNotes(c);
  const expected = c.req.header("If-Match")!.slice(1, -1);
  const current = await d.select({ revision: workoutSessions.revision, extra: workoutSessions.extra }).from(workoutSessions)
    .where(and(eq(workoutSessions.userId, userId), eq(workoutSessions.id, id))).get();
  if (!current || current.revision !== expected) return editConflict(c);
  if (current.extra?.[SESSION_NOTES_KEY] !== undefined) {
    if (exerciseNotes === undefined) return refreshNotes(c);
    const oldNotes = exerciseNotesInput.safeParse(current.extra[SESSION_NOTES_KEY]);
    if (!oldNotes.success) return unreadableNotes(c);
    const previousSets = await d.select({ exerciseOrder: workoutSets.exerciseOrder, exerciseName: workoutSets.exerciseName, exerciseId: workoutSets.exerciseId }).from(workoutSets)
      .where(and(eq(workoutSets.userId, userId), eq(workoutSets.sessionId, id)));
    if (!consistentExerciseNotes(previousSets, oldNotes.data)) return unreadableNotes(c);
  }
  const extra = sessionExtra(current.extra, cardio, exerciseNotes);
  const revision = crypto.randomUUID();
  const database = c.env.DB;
  // Every child mutation is conditional on THIS transaction's new revision.
  // If another edit wins, the first UPDATE changes zero rows and all children remain untouched.
  const guard = "EXISTS (SELECT 1 FROM workout_sessions WHERE id = ? AND user_id = ? AND revision = ? AND source = 'app')";
  const guardArgs = [id, userId, revision];
  const queries = [
    database.prepare("UPDATE workout_sessions SET date = ?, name = ?, duration_sec = ?, extra = ?, revision = ? WHERE id = ? AND user_id = ? AND revision = ? AND source = 'app'")
      .bind(s.date, s.name, s.durationSec, extra === null ? null : JSON.stringify(extra), revision, id, userId, expected),
    database.prepare(`DELETE FROM workout_sets WHERE session_id = ? AND user_id = ? AND ${guard}`).bind(id, userId, ...guardArgs),
    ...chunk(setRows(userId, id, sets), 14).map((part) => {
      const values = part.map(() => "(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").join(", ");
      return database.prepare(`WITH incoming(id, user_id, session_id, exercise_name, exercise_order, set_order, kg, reps, rir, done, kind, exercise_id, measurement) AS (VALUES ${values}) INSERT INTO workout_sets (id, user_id, session_id, exercise_name, exercise_order, set_order, kg, reps, rir, done, kind, exercise_id, measurement) SELECT * FROM incoming WHERE ${guard}`)
        .bind(...part.flatMap((row) => [row.id, row.userId, row.sessionId, row.exerciseName, row.exerciseOrder, row.setOrder, row.kg, row.reps, row.rir, Number(row.done), row.kind, row.exerciseId??null, row.measurement==null?null:JSON.stringify(row.measurement)]), ...guardArgs);
    }),
  ];
  const result = await database.batch(queries);
  if (result[0]?.meta.changes !== 1) return editConflict(c);
  return c.json({ id, revision });
});

gym.delete("/sessions/:id", async (c) => {
  const d = db(c.env), userId = c.get("userId"), id = c.req.param("id");
  const denied = await ownApp(c, d, userId, id);
  if (denied) return denied;
  const expected = c.req.header("If-Match")!.slice(1, -1);
  const deleted = await d.delete(workoutSessions).where(and(eq(workoutSessions.userId, userId), eq(workoutSessions.id, id), eq(workoutSessions.revision, expected), eq(workoutSessions.source, "app"))).returning({ id: workoutSessions.id }); // sets cascade
  if (!deleted.length) return editConflict(c);
  return c.json({ ok: true });
});

// Reference: exact catalog ID when linked; names are only for unlinked historical rows.
const lastQuery = z.array(z.string().trim().min(1).max(200)).max(60);

gym.get("/last", async (c) => {
  const names=lastQuery.safeParse(c.req.queries("exercise")??[],{error:es});
  const ids=lastQuery.safeParse(c.req.queries("exerciseId")??[],{error:es});
  if(!names.success||!ids.success||names.data.length+ids.data.length<1||names.data.length+ids.data.length>60)return c.json({error:"Indicá entre 1 y 60 ejercicios."},400);
  const d=db(c.env),userId=c.get("userId");
  async function lookup(key:string,linked:boolean){
    const match=linked?eq(workoutSets.exerciseId,key):and(isNull(workoutSets.exerciseId),eq(workoutSets.exerciseName,key));
    const s=await d.select({id:workoutSessions.id,date:workoutSessions.date,name:workoutSessions.name})
      .from(workoutSets)
      .innerJoin(workoutSessions,eq(workoutSessions.id,workoutSets.sessionId))
      .where(and(eq(workoutSets.userId,userId),eq(workoutSessions.userId,userId),match,eq(workoutSets.done,true),eq(workoutSets.kind,"effective"),gte(workoutSets.kg,0),lte(workoutSets.kg,1000),gte(workoutSets.reps,1),lte(workoutSets.reps,1000),sql`${workoutSets.reps} = cast(${workoutSets.reps} as integer)`))
      .orderBy(desc(workoutSessions.date),desc(workoutSessions.createdAt),desc(workoutSessions.id)).limit(1).get();
    if(!s)return [key,null] as const;
    const sets=await d.select().from(workoutSets)
      .where(and(eq(workoutSets.userId,userId),eq(workoutSets.sessionId,s.id),match,isNull(workoutSets.measurement))).orderBy(...(linked?[asc(workoutSets.exerciseOrder),asc(workoutSets.setOrder)]:[asc(workoutSets.setOrder)]));
    return [key,{sessionId:s.id,date:s.date,sessionName:s.name,sets:sets.map(({kg,reps,rir,done,kind})=>({kg,reps,rir,done,kind}))}] as const;
  }
  const [last,lastById]=await Promise.all([Promise.all([...new Set(names.data)].map(n=>lookup(n,false))),Promise.all([...new Set(ids.data)].map(id=>lookup(id,true)))]);
  return c.json({last:Object.fromEntries(last),...(ids.data.length?{lastById:Object.fromEntries(lastById)}:{})});
});

// ---------------- Performance (read-only) ----------------
// Same eligibility as the last-set lookup: completed, effective, valid kg/reps.
// Group by exact ID or literal unlinked name, never by a normalized alias.
const performanceEligible = and(isNull(workoutSets.measurement),eq(workoutSets.done,true),eq(workoutSets.kind,"effective"),gte(workoutSets.kg,0),lte(workoutSets.kg,1000),gte(workoutSets.reps,1),lte(workoutSets.reps,1000),sql`${workoutSets.reps} = cast(${workoutSets.reps} as integer)`);
const performanceName = sql<string>`coalesce(${exercises.name}, ${workoutSets.exerciseName})`;
const performanceKey = sql<string | null>`case when ${workoutSets.exerciseId} is null then ${workoutSets.exerciseName} else null end`;
const catalogJoin = and(eq(exercises.id,workoutSets.exerciseId),eq(exercises.userId,workoutSets.userId));
function performanceSearch(q: string) {
  if (!q) return undefined;
  let folded = sql`${performanceName}`;
  for (const [from,to] of [["á","a"],["Á","a"],["é","e"],["É","e"],["í","i"],["Í","i"],["ó","o"],["Ó","o"],["ú","u"],["Ú","u"],["ü","u"],["Ü","u"],["ñ","n"],["Ñ","n"]] as const) {
    folded = sql`replace(${folded}, ${from}, ${to})`;
  }
  return sql`instr(lower(${folded}), ${foldExerciseSearch(q)}) > 0`;
}
gym.get("/performance", async c => {
  const q = z.string().trim().max(200).safeParse(c.req.query("q") ?? "");
  if (!q.success) return c.json({error:"La búsqueda es demasiado larga."},400);
  const d=db(c.env), userId=c.get("userId");
  const rows=await d.select({exerciseId:workoutSets.exerciseId,name:sql<string>`max(${performanceName})`,technique:sql<string|null>`max(${exercises.technique})`,lastDay:sql<string>`max(${workoutSessions.date})`,maxKg:sql<number>`max(${workoutSets.kg})`})
    .from(workoutSets).innerJoin(workoutSessions,eq(workoutSessions.id,workoutSets.sessionId)).leftJoin(exercises,catalogJoin)
    .where(and(eq(workoutSets.userId,userId),eq(workoutSessions.userId,userId),performanceEligible,performanceSearch(q.data)))
    .groupBy(workoutSets.exerciseId,performanceKey)
    .orderBy(desc(max(workoutSessions.date)),asc(workoutSets.exerciseId),asc(performanceKey)).limit(51);
  const options: PerformanceOption[] = rows.slice(0,50).map(row=>({...row,technique:row.technique?.slice(0,80)??null}));
  return c.json({options,more:rows.length>50});
});
gym.get("/performance/detail", async c => {
  const id=c.req.query("exerciseId"), name=c.req.query("exercise");
  if ((id===undefined)===(name===undefined) || !z.string().min(1).max(200).safeParse(id??name).success) return c.json({error:"Elegí un ejercicio."},400);
  const d=db(c.env), userId=c.get("userId");
  const match=id!==undefined?eq(workoutSets.exerciseId,id):and(isNull(workoutSets.exerciseId),eq(workoutSets.exerciseName,name!));
  const where=and(eq(workoutSets.userId,userId),eq(workoutSessions.userId,userId),performanceEligible,match);
  const [overall,history]=await d.batch([
    d.select({name:sql<string|null>`max(${performanceName})`,maxKg:sql<number|null>`max(${workoutSets.kg})`,days:sql<number>`count(distinct ${workoutSessions.date})`}).from(workoutSets)
      .innerJoin(workoutSessions,eq(workoutSessions.id,workoutSets.sessionId)).leftJoin(exercises,catalogJoin).where(where),
    d.select({date:workoutSessions.date,maxKg:sql<number>`max(${workoutSets.kg})`,reps:sql<number>`sum(${workoutSets.reps})`,sets:sql<number>`count(*)`}).from(workoutSets)
      .innerJoin(workoutSessions,eq(workoutSessions.id,workoutSets.sessionId)).where(where).groupBy(workoutSessions.date).orderBy(desc(workoutSessions.date)).limit(30),
  ]);
  const data: PerformanceDetail={name:overall[0]?.name??null,maxKg:overall[0]?.maxKg??null,days:overall[0]?.days??0,history};
  return c.json(data);
});

// Measured performance is independent of strength and remains read-only.
// Guard every JSON operation, including when older/restored rows contain malformed text.
const safeMeasurement = sql`case when json_valid(${workoutSets.measurement}) then ${workoutSets.measurement} else null end`;
const measuredMode = sql<MeasurementMode>`json_extract(${safeMeasurement}, '$.mode')`;
const measuredSize = sql`(select count(*) from json_each(${safeMeasurement}))`;
type NumericField = "seconds" | "meters" | "kg" | "cm" | "attempts" | "successes";
const measurementValue = (field: NumericField) => sql`json_extract(${safeMeasurement}, ${sql.raw("'$."+field+"'")})`;
function measuredNumber(field: NumericField, upper: number, minimum = 0, inclusive = false, integers = false) {
  const value = measurementValue(field);
  const type = sql`json_type(${safeMeasurement}, ${sql.raw("'$."+field+"'")})`;
  return sql`(${type} in ('integer','real') and ${inclusive ? sql`${value} >= ${minimum}` : sql`${value} > ${minimum}`} and ${value} <= ${upper}${integers ? sql` and ${value} = cast(${value} as integer)` : sql``})`;
}
const measuredSeconds = measuredNumber("seconds",86400);
const measuredMeters = measuredNumber("meters",1000000);
const jumpCm = measuredNumber("cm",10000);
// Match the strict shared measurement schema: exact keys, numeric bounds, no
// partial records, no mixed strength fields, and no more successes than attempts.
const measuredEligible = and(
  eq(workoutSets.done,true),eq(workoutSets.kind,"effective"),
  isNull(workoutSets.kg),isNull(workoutSets.reps),isNull(workoutSets.rir),
  sql`json_type(${safeMeasurement}) = 'object' and (case ${measuredMode}
    when 'time-distance' then ${measuredSize} = 3 and ${measuredSeconds} and ${measuredMeters}
    when 'seconds' then ${measuredSize} = 2 and ${measuredSeconds}
    when 'load-distance' then ${measuredSize} = 3 and ${measuredNumber("kg",1000,0,true)} and ${measuredMeters}
    when 'jump-height' then ${measuredSize} = 2 and ${jumpCm}
    when 'jump-distance' then ${measuredSize} = 2 and ${jumpCm}
    when 'attempts-successes' then ${measuredSize} = 3 and ${measuredNumber("attempts",10000,1,true,true)} and ${measuredNumber("successes",10000,0,true,true)} and ${measurementValue("successes")} <= ${measurementValue("attempts")}
    else 0 end)`,
);
gym.get("/performance/measured", async c => {
  const q = z.string().trim().max(200).safeParse(c.req.query("q") ?? "");
  if (!q.success) return c.json({error:"La búsqueda es demasiado larga."},400);
  const d=db(c.env),userId=c.get("userId");
  const rows=await d.select({exerciseId:workoutSets.exerciseId,name:sql<string>`max(${performanceName})`,technique:sql<string|null>`max(${exercises.technique})`,mode:measuredMode,lastDay:sql<string>`max(${workoutSessions.date})`,records:sql<number>`count(*)`})
    .from(workoutSets).innerJoin(workoutSessions,eq(workoutSessions.id,workoutSets.sessionId)).leftJoin(exercises,catalogJoin)
    .where(and(eq(workoutSets.userId,userId),eq(workoutSessions.userId,userId),measuredEligible,performanceSearch(q.data)))
    .groupBy(workoutSets.exerciseId,performanceKey,measuredMode)
    .orderBy(desc(max(workoutSessions.date)),asc(workoutSets.exerciseId),asc(performanceKey),asc(measuredMode)).limit(51);
  const options:MeasuredPerformanceOption[]=rows.slice(0,50).map(row=>({...row,technique:row.technique?.slice(0,80)??null}));
  return c.json({options,more:rows.length>50});
});
gym.get("/performance/measured/detail", async c => {
  const id=c.req.query("exerciseId"), name=c.req.query("exercise");
  const mode=measurementModeInput.safeParse(c.req.query("mode"));
  if ((id===undefined)===(name===undefined) || !z.string().min(1).max(200).safeParse(id??name).success || !mode.success) return c.json({error:"Elegí un ejercicio y una medición."},400);
  const d=db(c.env),userId=c.get("userId");
  const match=id!==undefined?eq(workoutSets.exerciseId,id):and(isNull(workoutSets.exerciseId),eq(workoutSets.exerciseName,name!));
  const where=and(eq(workoutSets.userId,userId),eq(workoutSessions.userId,userId),measuredEligible,match,eq(measuredMode,mode.data));
  const [overall,rows]=await d.batch([
    d.select({name:sql<string|null>`max(${performanceName})`,records:sql<number>`count(*)`}).from(workoutSets)
      .innerJoin(workoutSessions,eq(workoutSessions.id,workoutSets.sessionId)).leftJoin(exercises,catalogJoin).where(where),
    d.select({id:workoutSets.id,date:workoutSessions.date,raw:sql<string>`${workoutSets.measurement}`}).from(workoutSets)
      .innerJoin(workoutSessions,eq(workoutSessions.id,workoutSets.sessionId)).where(where)
      .orderBy(desc(workoutSessions.date),desc(workoutSessions.createdAt),desc(workoutSessions.id),desc(workoutSets.exerciseOrder),desc(workoutSets.setOrder),desc(workoutSets.id)).limit(100),
  ]);
  const history=rows.flatMap(({raw,...row})=>{
    // Validate again at the response boundary, without Drizzle decoding untrusted JSON.
    let value:unknown;
    try{value=JSON.parse(raw);}catch{return [];}
    const parsed=measurementInput.safeParse(value);
    return parsed.success&&parsed.data.mode===mode.data&&completeMeasurement(parsed.data)?[{...row,measurement:parsed.data}]:[];
  });
  const data:MeasuredPerformanceDetail={name:overall[0]?.name??null,mode:mode.data,records:overall[0]?.records??0,history};
  return c.json(data);
});

// Read-only lookup for the active workout. A single bounded request handles all
// distinct identities and modes, without a query per exercise or per series.
gym.post("/last/measured", async c => {
  const b=await body(c,measuredReferenceRequest);
  if(b.error)return b.error;
  const references=distinctMeasuredReferences(b.data.references);
  const d=db(c.env),userId=c.get("userId");
  const rows=await d.all<{slot:number;sessionId:string;date:string;total:number;raw:string}>(sql`
    with requested as (
      select cast(key as integer) as slot, json_extract(value,'$.exerciseId') as exercise_id,
        json_extract(value,'$.name') as exercise_name, json_extract(value,'$.mode') as mode
      from json_each(${JSON.stringify(references)})
    ), matching as (
      select requested.slot, ${workoutSessions.id} as session_id, ${workoutSessions.date} as date,
        ${workoutSets.id} as set_id, ${workoutSets.exerciseOrder} as exercise_order, ${workoutSets.setOrder} as set_order,
        ${workoutSets.measurement} as raw,
        dense_rank() over (partition by requested.slot order by ${workoutSessions.date} desc, ${workoutSessions.createdAt} desc, ${workoutSessions.id} desc) as session_rank
      from requested
      join ${workoutSets} on (
        (requested.exercise_id is not null and ${workoutSets.exerciseId}=requested.exercise_id)
        or (requested.exercise_id is null and ${workoutSets.exerciseId} is null and ${workoutSets.exerciseName}=requested.exercise_name)
      )
      join ${workoutSessions} on ${workoutSessions.id}=${workoutSets.sessionId}
      where ${workoutSets.userId}=${userId} and ${workoutSessions.userId}=${userId}
        and ${workoutSessions.date}<=${b.data.day} and ${measuredMode}=requested.mode and ${measuredEligible}
    ), latest as (
      select slot, session_id, date, raw, count(*) over (partition by slot) as total,
        row_number() over (partition by slot order by exercise_order desc, set_order desc, set_id desc) as ordinal
      from matching where session_rank=1
    )
    select slot, session_id as "sessionId", date, total, raw from latest where ordinal<=12 order by slot,ordinal
  `);
  const groups=Map.groupBy(rows,row=>row.slot);
  const result:MeasuredReferenceResponse={results:references.map((reference,slot)=>{
    const group=groups.get(slot)??[],first=group[0];
    if(!first)return {reference,workout:null};
    const measurements=group.flatMap(row=>{
      let value:unknown;
      try{value=JSON.parse(row.raw);}catch{return [];}
      const parsed=measurementInput.safeParse(value);
      return parsed.success&&parsed.data.mode===reference.mode&&completeMeasurement(parsed.data)?[parsed.data]:[];
    });
    return {reference,workout:measurements.length===group.length
      ?{sessionId:first.sessionId,date:first.date,total:first.total,measurements}:null};
  })};
  return c.json(result);
});
