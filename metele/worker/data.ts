// The only way routes touch personal tables: every query is bound to one userId.
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { ImportRequest } from "../shared/import-schema";
import { auditLog, bodyMeasurements, imports, workoutSessions, workoutSets } from "./db/schema";
import { db } from "./session";

// D1 caps bound parameters per statement at 100.
const chunk = <T>(rows: T[], cols: number) => {
  const size = Math.max(1, Math.floor(100 / cols));
  return Array.from({ length: Math.ceil(rows.length / size) }, (_, i) => rows.slice(i * size, i * size + size));
};

export function forUser(env: Env, userId: string) {
  const d = db(env);
  return {
    async history() {
      const bodies = await d
        .select({ date: bodyMeasurements.date, weight: bodyMeasurements.weight })
        .from(bodyMeasurements)
        .where(eq(bodyMeasurements.userId, userId))
        .orderBy(desc(bodyMeasurements.date));
      const sessions = await d
        .select()
        .from(workoutSessions)
        .where(eq(workoutSessions.userId, userId))
        .orderBy(desc(workoutSessions.date));
      const sets = sessions.length
        ? await d
            .select()
            .from(workoutSets)
            .where(eq(workoutSets.userId, userId))
            .orderBy(asc(workoutSets.exerciseOrder), asc(workoutSets.setOrder))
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

    async importBackup(req: ImportRequest) {
      const prior = await d
        .select({ id: imports.id, counts: imports.counts })
        .from(imports)
        .where(and(eq(imports.userId, userId), eq(imports.fileSha256, req.fileSha256)))
        .get();
      if (prior) return { already: true, counts: prior.counts };

      const haveDates = new Set(
        (await d.select({ date: bodyMeasurements.date }).from(bodyMeasurements).where(eq(bodyMeasurements.userId, userId))).map((r) => r.date),
      );
      const keys = req.workouts.map((w) => w.legacyKey);
      const haveKeys = new Set<string>();
      for (const part of chunk(keys, 2))
        for (const r of await d
          .select({ k: workoutSessions.legacyKey })
          .from(workoutSessions)
          .where(and(eq(workoutSessions.userId, userId), inArray(workoutSessions.legacyKey, part))))
          if (r.k) haveKeys.add(r.k);

      const importId = crypto.randomUUID();
      // ponytail: existing rows win (no overwrite). A per-field merge comes when manual entry exists.
      const bodies = req.bodies.filter((b) => !haveDates.has(b.date)).map((b) => ({ ...b, id: crypto.randomUUID(), userId, importId }));
      const sessions = req.workouts.filter((w) => !haveKeys.has(w.legacyKey));
      const sessionRows = sessions.map(({ sets: _, ...w }) => ({ ...w, id: crypto.randomUUID(), userId, importId }));
      const setRows = sessions.flatMap((w, i) => w.sets.map((s) => ({ ...s, id: crypto.randomUUID(), userId, sessionId: sessionRows[i]!.id })));
      const counts = {
        bodyDays: bodies.length,
        workoutSessions: sessions.filter((w) => w.source === "classic").length,
        gymSessions: sessions.filter((w) => w.source === "pro").length,
        workoutSets: setRows.length,
        skippedBodyDays: req.bodies.length - bodies.length,
        skippedWorkouts: req.workouts.length - sessions.length,
      };

      const ops: BatchItem<"sqlite">[] = [
        d.insert(imports).values({ id: importId, userId, format: req.format, fileSha256: req.fileSha256, counts }),
        ...chunk(bodies, 23).map((p) => d.insert(bodyMeasurements).values(p)),
        ...chunk(sessionRows, 10).map((p) => d.insert(workoutSessions).values(p)),
        ...chunk(setRows, 11).map((p) => d.insert(workoutSets).values(p)),
        d.insert(auditLog).values({ userId, action: "import.backup", detail: { importId, counts } }),
      ];
      await d.batch(ops as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]]); // one transaction: all or nothing
      return { already: false, counts };
    },
  };
}
