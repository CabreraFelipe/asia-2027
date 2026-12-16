// The only way routes touch personal tables: every query is bound to one userId.
import { LEGACY_IMPORT_FORMAT } from "../shared/native-backup-provenance-marker";
import { and, asc, desc, eq, getTableColumns, inArray, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { SQLiteColumn, SQLiteTable } from "drizzle-orm/sqlite-core";
import type { FullImportRequest } from "../shared/import-schema";
import { uniquePrimary } from "../shared/progreso";
import { compareImportRow, type ImportComparison, type ImportRow } from "../shared/import-comparison";
import {
  auditLog, bodyMeasurements, dailyLogs, exercises, foodEntries, goals, imports, journalEntries, legacyBlobs,
  nutritionPlans, routineItems, routines, savedFoods, userSettings, workoutSessions, workoutSets,
} from "./db/schema";
import { db } from "./session";
import { ManifestConflict, manifestGuardFailure, verifyRecordsManifest } from "./import-manifest";

type Db = ReturnType<typeof db>;

// D1 caps bound parameters per statement at 100.
export const chunk = <T>(rows: T[], cols: number) => {
  const size = Math.max(1, Math.floor(100 / cols));
  return Array.from({ length: Math.ceil(rows.length / size) }, (_, i) => rows.slice(i * size, i * size + size));
};

async function existing(d: Db, table: SQLiteTable & { userId: SQLiteColumn }, col: SQLiteColumn, key: string, userId: string, values: string[]) {
  const have = new Map<string, ImportRow>();
  for (const part of chunk([...new Set(values)], 2)) {
    const rows = await d.select().from(table).where(and(eq(table.userId, userId), inArray(col, part))) as unknown as ImportRow[];
    for (const row of rows) if (typeof row[key] === "string") have.set(row[key] as string, row);
  }
  return have;
}

async function existingChildren(d: Db, table: SQLiteTable & { userId: SQLiteColumn }, col: SQLiteColumn, key: string, userId: string, values: string[]) {
  const groups = new Map<string, ImportRow[]>();
  for (const part of chunk([...new Set(values)], 2)) {
    const rows = await d.select().from(table).where(and(eq(table.userId, userId), inArray(col, part))) as unknown as ImportRow[];
    for (const row of rows) {
      const parent = row[key];
      if (typeof parent !== "string") continue;
      const group = groups.get(parent);
      if (group) group.push(row);
      else groups.set(parent, [row]);
    }
  }
  return groups;
}

const ids = (rows: ReadonlyMap<string, ImportRow>) => [...rows.values()].flatMap((r) => typeof r.id === "string" ? [r.id] : []);

// Drizzle can bind defaults for columns absent from the input object. Count the table columns conservatively.
const inserts = <T extends object>(d: Db, table: SQLiteTable, rows: T[]) =>
  rows.length ? chunk(rows, Object.keys(getTableColumns(table)).length).map((p) => d.insert(table).values(p as never)) : [];

export function forUser(env: Env, userId: string) {
  const d = db(env);
  const importReceipt = (fileSha256: string) => d
    .select({ counts: imports.counts, manifestSha256: imports.manifestSha256 })
    .from(imports)
    .where(and(eq(imports.userId, userId), eq(imports.fileSha256, fileSha256), eq(imports.format, LEGACY_IMPORT_FORMAT)))
    .get();
  return {
    importReceipt,
    async history() {
      const bodies = await d
        .select({ date: bodyMeasurements.date, weight: bodyMeasurements.weight })
        .from(bodyMeasurements)
        .where(eq(bodyMeasurements.userId, userId))
        .orderBy(desc(bodyMeasurements.date));
      const sessions = await d.select().from(workoutSessions).where(eq(workoutSessions.userId, userId)).orderBy(desc(workoutSessions.date));
      const sets = sessions.length
        ? await d.select().from(workoutSets).where(eq(workoutSets.userId, userId)).orderBy(asc(workoutSets.exerciseOrder), asc(workoutSets.setOrder))
        : [];
      const bySession = Map.groupBy(sets, (s) => s.sessionId);
      return {
        bodies,
        workouts: sessions.map((s) => ({
          id: s.id, date: s.date, name: s.name, source: s.source, durationSec: s.durationSec,
          sets: (bySession.get(s.id) ?? []).map(({ exerciseName, kg, reps, rir, done, kind }) => ({ exerciseName, kg, reps, rir, done, kind })),
        })),
      };
    },

    async importBackup(req: FullImportRequest, manifestSha256: string | null = null) {
      const attempt = async (canRetry: boolean): Promise<{ already: boolean; counts: Record<string, number> }> => {
        await verifyRecordsManifest(env, userId, req, manifestSha256);
        const prior = await importReceipt(req.fileSha256);
        if (prior) {
          if (prior.manifestSha256 !== manifestSha256) throw new ManifestConflict();
          return { already: true, counts: prior.counts };
        }

        const importId = crypto.randomUUID();
        const mine = { userId, importId };
        const uid = () => crypto.randomUUID();
        // Existing keys win: preserve each row and its children; classify only the mapped fields read here.
        const haveBody = await existing(d, bodyMeasurements, bodyMeasurements.date, "date", userId, req.bodies.map((b) => b.date));
        const haveWork = await existing(d, workoutSessions, workoutSessions.legacyKey, "legacyKey", userId, req.workouts.map((w) => w.legacyKey));
        const haveDaily = await existing(d, dailyLogs, dailyLogs.date, "date", userId, req.dailyLogs.map((x) => x.date));
        const haveJournal = await existing(d, journalEntries, journalEntries.date, "date", userId, req.journal.map((x) => x.date));
        const haveRoutine = await existing(d, routines, routines.legacyRef, "legacyRef", userId, req.routines.map((x) => x.legacyRef));
        const haveEx = await existing(d, exercises, exercises.legacyRef, "legacyRef", userId, req.exercises.map((x) => x.legacyRef));
        const haveSaved = await existing(d, savedFoods, savedFoods.legacyRef, "legacyRef", userId, req.savedFoods.map((x) => x.legacyRef));
        const haveGoal = await existing(d, goals, goals.legacyRef, "legacyRef", userId, req.goals.map((x) => x.legacyRef));
        const havePlan = await existing(d, nutritionPlans, nutritionPlans.legacyRef, "legacyRef", userId, req.nutritionPlans.map((x) => x.legacyRef));
        const hasSettings = await d.select().from(userSettings).where(eq(userSettings.userId, userId)).get();
        const priorSets = await existingChildren(d, workoutSets, workoutSets.sessionId, "sessionId", userId, ids(haveWork));
        const priorFoods = await existingChildren(d, foodEntries, foodEntries.date, "date", userId, [...haveDaily.keys()]);
        const priorItems = await existingChildren(d, routineItems, routineItems.routineId, "routineId", userId, ids(haveRoutine));
        const comparisonCounts: Record<string, number> = {};
        const init = (category: string) => {
          for (const status of ["matched", "conflict", "unverified"]) comparisonCounts[`${status}${category}`] = 0;
        };
        const record = (category: string, result: ImportComparison) => {
          const key = `${result}${category}`;
          comparisonCounts[key] = (comparisonCounts[key] ?? 0) + 1;
        };
        const categories = ["BodyDays", "DietDays", "ClassicSessions", "GymSessions", "Routines", "Exercises", "Favorites", "Recipes", "JournalEntries", "Goals", "NutritionPlans", "Settings"];
        for (const category of categories) init(category);
        const classify = <T extends object>(category: string, incoming: T[], have: ReadonlyMap<string, ImportRow>, key: (row: T) => string) => {
          for (const row of incoming) {
            const current = have.get(key(row));
            if (current) record(category, compareImportRow(row, current));
          }
        };
        classify("BodyDays", req.bodies, haveBody, (r) => r.date);
        classify("JournalEntries", req.journal, haveJournal, (r) => r.date);
        classify("Exercises", req.exercises, haveEx, (r) => r.legacyRef);
        classify("Favorites", req.savedFoods.filter((r) => r.kind === "favorite"), haveSaved, (r) => r.legacyRef);
        classify("Recipes", req.savedFoods.filter((r) => r.kind === "recipe"), haveSaved, (r) => r.legacyRef);
        classify("Goals", req.goals, haveGoal, (r) => r.legacyRef);
        classify("NutritionPlans", req.nutritionPlans, havePlan, (r) => r.legacyRef);
        if (hasSettings) record("Settings", compareImportRow(req.settings, hasSettings));
        for (const { sets, extra, ...row } of req.workouts) {
          const current = haveWork.get(row.legacyKey);
          if (current) record(row.source === "classic" ? "ClassicSessions" : "GymSessions",
            compareImportRow({ ...row, extra: extra ?? null }, current, { incoming: sets, stored: typeof current.id === "string" ? priorSets.get(current.id) ?? [] : undefined }));
        }
        for (const { foods, ...row } of req.dailyLogs) {
          const current = haveDaily.get(row.date);
          if (current) record("DietDays", compareImportRow(row, current, { incoming: foods, stored: priorFoods.get(row.date) ?? [] }));
        }
        for (const { items, ...row } of req.routines) {
          const current = haveRoutine.get(row.legacyRef);
          if (current) record("Routines", compareImportRow(row, current, { incoming: items, stored: typeof current.id === "string" ? priorItems.get(current.id) ?? [] : undefined }));
        }

        const bodies = req.bodies.filter((b) => !haveBody.has(b.date)).map((b) => ({ ...b, id: uid(), ...mine }));
        const sessions = req.workouts.filter((w) => !haveWork.has(w.legacyKey)).map(({ sets, extra, ...w }) => ({ row: { ...w, extra: extra ?? null, id: uid(), ...mine }, sets }));
        const setRows = sessions.flatMap(({ row, sets }) => sets.map((s) => ({ ...s, id: uid(), userId, sessionId: row.id })));
        const days = req.dailyLogs.filter((x) => !haveDaily.has(x.date)).map(({ foods, ...x }) => ({ row: { ...x, id: uid(), ...mine }, foods }));
        const foodRows = days.flatMap(({ row, foods }) => foods.map((f) => ({ ...f, id: uid(), userId, date: row.date })));
        const routineRows = req.routines.filter((r) => !haveRoutine.has(r.legacyRef)).map(({ items, ...r }) => ({ row: { ...r, id: uid(), ...mine }, items }));
        const itemRows = routineRows.flatMap(({ row, items }) => items.map((it) => ({ ...it, id: uid(), userId, routineId: row.id })));
        const simple = <T extends { legacyRef: string }>(rows: T[], have: ReadonlyMap<string, ImportRow>) => rows.filter((r) => !have.has(r.legacyRef)).map((r) => ({ ...r, id: uid(), ...mine }));
        const exerciseRows = simple(req.exercises, haveEx);
        const savedRows = simple(req.savedFoods, haveSaved);
        const requestedPrimary = uniquePrimary(req.goals);
        // Preserve existing goals, even if an old import left ambiguous flags. Import every new goal
        // without a primary flag, then optionally promote one inside the same D1 batch.
        const goalRows = simple(req.goals, haveGoal).map((g) => ({ ...g, isPrimary: false }));
        const candidate = requestedPrimary && goalRows.find((g) => g.legacyRef === requestedPrimary.legacyRef);
        const planRows = simple(req.nutritionPlans, havePlan);
        const journalRows = req.journal.filter((j) => !haveJournal.has(j.date)).map((j) => ({ ...j, id: uid(), ...mine }));

        const counts = {
          ...comparisonCounts,
          bodyDays: bodies.length,
          workoutSessions: sessions.filter((s) => s.row.source === "classic").length,
          gymSessions: sessions.filter((s) => s.row.source === "pro").length,
          workoutSets: setRows.length,
          dietDays: days.length,
          foodEntries: foodRows.length,
          routines: routineRows.length,
          exercises: exerciseRows.length,
          savedFoods: savedRows.length,
          goals: goalRows.length,
          nutritionPlans: planRows.length,
          journalEntries: journalRows.length,
          routineItems: itemRows.length,
          favorites: savedRows.filter((s) => s.kind === "favorite").length,
          recipes: savedRows.filter((s) => s.kind === "recipe").length,
          settings: hasSettings ? 0 : 1,
          legacyBlobs: req.blobs.length,
          skippedClassicSessions: req.workouts.filter((s) => s.source === "classic").length - sessions.filter((s) => s.row.source === "classic").length,
          skippedGymSessions: req.workouts.filter((s) => s.source === "pro").length - sessions.filter((s) => s.row.source === "pro").length,
          skippedWorkoutSets: req.workouts.reduce((n, s) => n + s.sets.length, 0) - setRows.length,
          skippedFoodEntries: req.dailyLogs.reduce((n, x) => n + x.foods.length, 0) - foodRows.length,
          skippedRoutines: req.routines.length - routineRows.length,
          skippedRoutineItems: req.routines.reduce((n, r) => n + r.items.length, 0) - itemRows.length,
          skippedExercises: req.exercises.length - exerciseRows.length,
          skippedSavedFoods: req.savedFoods.length - savedRows.length,
          skippedFavorites: req.savedFoods.filter((s) => s.kind === "favorite").length - savedRows.filter((s) => s.kind === "favorite").length,
          skippedRecipes: req.savedFoods.filter((s) => s.kind === "recipe").length - savedRows.filter((s) => s.kind === "recipe").length,
          skippedGoals: req.goals.length - goalRows.length,
          skippedNutritionPlans: req.nutritionPlans.length - planRows.length,
          skippedJournalEntries: req.journal.length - journalRows.length,
          skippedSettings: hasSettings ? 1 : 0,
          skippedLegacyBlobs: 0,
          skippedBodyDays: req.bodies.length - bodies.length,
          skippedWorkouts: req.workouts.length - sessions.length,
          skippedDietDays: req.dailyLogs.length - days.length,
        };

        const ops: BatchItem<"sqlite">[] = [
          d.insert(imports).values({ id: importId, userId, format: req.format, fileSha256: req.fileSha256, manifestSha256, counts }),
          ...(hasSettings ? [] : [d.insert(userSettings).values({ ...req.settings, userId })]),
          ...inserts(d, bodyMeasurements, bodies),
          ...inserts(d, workoutSessions, sessions.map((s) => s.row)),
          ...inserts(d, workoutSets, setRows),
          ...inserts(d, dailyLogs, days.map((x) => x.row)),
          ...inserts(d, foodEntries, foodRows),
          ...inserts(d, routines, routineRows.map((r) => r.row)),
          ...inserts(d, routineItems, itemRows),
          ...inserts(d, exercises, exerciseRows),
          ...inserts(d, savedFoods, savedRows),
          ...inserts(d, goals, goalRows),
          ...(candidate ? [d.update(goals).set({ isPrimary: true }).where(and(
            eq(goals.userId, userId), eq(goals.id, candidate.id),
            sql`not exists (select 1 from goals as existing_primary where existing_primary.user_id = ${userId}
              and existing_primary.is_primary = 1 and existing_primary.status not in ('Alcanzada', 'Cerrada'))`,
          ))] : []),
          ...inserts(d, nutritionPlans, planRows),
          ...inserts(d, journalEntries, journalRows),
          ...req.blobs.map((b) => d.insert(legacyBlobs).values({ ...b, id: uid(), ...mine })),
          d.insert(auditLog).values({ userId, action: "import.backup", detail: { importId, counts } }),
        ];
        try {
          await d.batch(ops as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]]); // one transaction: all or nothing
        } catch (error) {
          // A competing identical import may have committed after the initial read.
          // Only its durable receipt proves success; otherwise propagate the failure.
          const winner = await importReceipt(req.fileSha256);
          if (winner) {
            if (winner.manifestSha256 !== manifestSha256) throw new ManifestConflict();
            return { already: true, counts: winner.counts };
          }
          if (manifestGuardFailure(error)) throw new ManifestConflict();
          if (canRetry) {
            // D1 batch is atomic. Replan only if a key that was going to be inserted
            // now exists for this account. Do not suppress arbitrary constraint or I/O errors.
            const appeared = async (table: SQLiteTable & { userId: SQLiteColumn }, col: SQLiteColumn, key: string, values: string[]) =>
              (await existing(d, table, col, key, userId, values)).size > 0;
            const collision =
              (!hasSettings && Boolean(await d.select({ u: userSettings.userId }).from(userSettings).where(eq(userSettings.userId, userId)).get())) ||
              await appeared(bodyMeasurements, bodyMeasurements.date, "date", bodies.map((r) => r.date)) ||
              await appeared(workoutSessions, workoutSessions.legacyKey, "legacyKey", sessions.map((r) => r.row.legacyKey)) ||
              await appeared(dailyLogs, dailyLogs.date, "date", days.map((r) => r.row.date)) ||
              await appeared(routines, routines.legacyRef, "legacyRef", routineRows.map((r) => r.row.legacyRef)) ||
              await appeared(exercises, exercises.legacyRef, "legacyRef", exerciseRows.map((r) => r.legacyRef)) ||
              await appeared(savedFoods, savedFoods.legacyRef, "legacyRef", savedRows.map((r) => r.legacyRef)) ||
              await appeared(goals, goals.legacyRef, "legacyRef", goalRows.map((r) => r.legacyRef)) ||
              await appeared(nutritionPlans, nutritionPlans.legacyRef, "legacyRef", planRows.map((r) => r.legacyRef)) ||
              await appeared(journalEntries, journalEntries.date, "date", journalRows.map((r) => r.date));
            if (collision) return attempt(false);
          }
          throw error;
        }
        return { already: false, counts };
      };
      return attempt(true);
    },
  };
}
