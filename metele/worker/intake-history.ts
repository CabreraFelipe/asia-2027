import { and, eq, sql } from "drizzle-orm";
import { legacyBlobs } from "./db/schema";
import { db } from "./session";

type Declaration = { importId: string | null; intakeKcal: number | null; proteinG: number | null };

// Recover precision only when the original, linked declaration explains the old rounding.
// Never substitute a different observation, coerce an empty/boolean value, or write back.
function verified(stored: number | null, raw: unknown): number | null {
  if (stored === null || !Number.isSafeInteger(stored) || stored < 0) return stored;
  const n = typeof raw === "number" ? raw : typeof raw === "string" && /^\+?\d+(?:[.,]\d+)?$/.test(raw.trim())
    ? Number(raw.trim().replace(",", ".")) : NaN;
  return Number.isFinite(n) && n >= 0 && Math.round(n) === stored ? n : stored;
}

export async function withVerifiedDeclaration<T extends Declaration>(env: Env, userId: string, date: string, log: T | null | undefined): Promise<T | null | undefined> {
  if (!log?.importId || (log.intakeKcal == null && log.proteinG == null)) return log;
  // Only the two scalar values cross the DB boundary, never the entire historical diary.
  // Validated calendar dates are supplied by both callers. JSON paths are still bound parameters.
  const scalar = (field: "intakeKcal" | "proteinG") => {
    const path = '$.diet."' + date + '".' + field;
    return sql<unknown>`case when json_valid(${legacyBlobs.value}) then
      case when json_type(${legacyBlobs.value}, ${path}) in ('integer','real','text')
        then json_extract(${legacyBlobs.value}, ${path}) end end`;
  };
  const original = await db(env).select({ kcal: scalar("intakeKcal"), protein: scalar("proteinG") })
    .from(legacyBlobs).where(and(eq(legacyBlobs.userId, userId), eq(legacyBlobs.importId, log.importId), eq(legacyBlobs.key, "legacy"))).get();
  if (!original) return log;
  return { ...log, intakeKcal: verified(log.intakeKcal, original.kcal), proteinG: verified(log.proteinG, original.protein) };
}
