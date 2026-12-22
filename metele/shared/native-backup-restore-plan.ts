import { GYM_PLAN_KEY, gymPlanOf, remapGymPlan } from "./gym-plan";
import { remapSnapshotRoutineOrigin, snapshotRoutineOrigin } from "./gym-routine-origin";
import { validateNativeSnapshot, SnapshotError, type SnapshotRow } from "./native-backup-snapshot";

// Intermediate logical plan only. No database writes, no account credentials.
// Fresh rows receive fresh IDs; only verified existing catalog matches keep a destination ID.
// Historical receipts stay inert.
const ACTIVE = [
  "body_measurements", "daily_logs", "exercises", "food_entries", "goals", "health_daily",
  "journal_entries", "nutrition_plans", "photos", "routines", "routine_items", "saved_foods",
  "workout_sessions", "workout_sets",
] as const;
const PROVENANCE = ["imports", "legacy_blobs"] as const;
const HISTORY = ["audit_log", "coach_proposals", "workout_receipts", "import_photo_attempts", "import_photo_progress", "import_manifests"] as const;
type ActiveTable = typeof ACTIVE[number];
type ProvenanceTable = typeof PROVENANCE[number];
type IdTable = ActiveTable | ProvenanceTable;
type HistoryTable = typeof HISTORY[number];
const ID_TABLES = [...ACTIVE, ...PROVENANCE] as const;
const invalid = () => new SnapshotError("El respaldo contiene identidades o referencias no válidas.");
function id(value: unknown): string {
  if (typeof value !== "string" || !value.length || value.length > 1024 || value.includes("\u0000")) throw invalid();
  return value;
}

// Existing matches are internal, previously verified by the guarded selected restore.
export function planNativeRestore(input: unknown, allocate: () => string = () => crypto.randomUUID(), existingExerciseIds: ReadonlyMap<string,string> = new Map(), existingRoutineIds: ReadonlyMap<string,string> = new Map()) {
  const source = validateNativeSnapshot(input);
  const maps = new Map<IdTable, Map<string, string>>();
  // Reject destination ID reuse even across tables. Source IDs are table-scoped.
  const originals = new Set<string>();
  for (const table of ID_TABLES) for (const row of source.tables[table]) originals.add(id(row.id));
  const exerciseSources = new Set(source.tables.exercises.map(row => row.id));
  const routineSources = new Set(source.tables.routines.map(row => row.id));
  const allocated = new Set<string>();
  for (const [matches, sourceIds] of [[existingExerciseIds, exerciseSources], [existingRoutineIds, routineSources]] as const) {
    for (const [from, to] of matches) {
      const target = id(to);
      if (!sourceIds.has(id(from)) || allocated.has(target)) throw invalid();
      allocated.add(target);
    }
  }
  // A matched routine placeholder does not authorize changing its child items.
  if (source.tables.routine_items.some(row => existingRoutineIds.has(String(row.routine_id)))) throw invalid();
  for (const table of ID_TABLES) {
    const map = new Map<string, string>();
    maps.set(table, map);
    for (const row of source.tables[table]) {
      const old = id(row.id);
      const verified = table === "exercises" ? existingExerciseIds.get(old) : table === "routines" ? existingRoutineIds.get(old) : undefined;
      if(verified!==undefined){map.set(old,id(verified));continue;}
      const fresh = id(allocate());
      if (allocated.has(fresh) || originals.has(fresh)) throw invalid();
      allocated.add(fresh);
      map.set(old, fresh);
    }
  }
  const mapped = (table: IdTable, value: unknown): string => {
    const result = maps.get(table)?.get(id(value));
    if (!result) throw invalid();
    return result;
  };
  function remap(table: IdTable, row: SnapshotRow): SnapshotRow {
    const copy: SnapshotRow = { ...row, id: mapped(table, row.id) };
    if (Object.hasOwn(row, "import_id")) {
      // Logical provenance link only: must resolve to an inert provenance record
      // or another explicitly designed FK target before persistence is possible.
      copy.import_id = row.import_id === null ? null : mapped("imports", row.import_id);
    }
    if (table === "legacy_blobs" && copy.import_id === null) throw invalid();
    if (table === "workout_sets") copy.session_id = mapped("workout_sessions", row.session_id);
    if (table === "workout_sessions") {
      const origin = snapshotRoutineOrigin(row);
      if (typeof origin === "string") copy.extra = remapSnapshotRoutineOrigin(row, mapped("routines", origin));
    }
    if (table === "routine_items") copy.routine_id = mapped("routines", row.routine_id);
    if ((table === "workout_sets" || table === "routine_items") && row.exercise_id !== null) copy.exercise_id = mapped("exercises", row.exercise_id);
    return copy;
  }
  const records = Object.fromEntries(ACTIVE.map(table => [table, source.tables[table].filter(row => (table !== "exercises" || !existingExerciseIds.has(String(row.id))) && (table !== "routines" || !existingRoutineIds.has(String(row.id)))).map(row => remap(table, row))])) as Record<ActiveTable, SnapshotRow[]>;
  const provenance = Object.fromEntries(PROVENANCE.map(table => [table, source.tables[table].map(row => remap(table, row))])) as Record<ProvenanceTable, SnapshotRow[]>;
  const history = Object.fromEntries(HISTORY.map(table => [table, source.tables[table].map(row => ({ ...row }))])) as Record<HistoryTable, SnapshotRow[]>;
  // Keep original historical evidence separately; never insert it into live
  // receipt, coach, audit or progress tables. Source-to-new maps are internal.
  const photoLinks = source.tables.photos.map(row => ({ sourceId: id(row.id), destinationId: mapped("photos", row.id) }));
  return {
    records, provenance, history, photoLinks, existingExerciseIds:new Map(existingExerciseIds), existingRoutineIds:new Map(existingRoutineIds),
    profile: { ...source.tables.users[0]! },
    settings: source.tables.user_settings.map(row => {
      const copy={...row};
      // dietaPlanId is a logical reference, not a portable destination ID.
      // Preserve unrelated JSON and legacy dangling references; remap only
      // when the exact source plan is part of this restore.
      if(typeof copy.prefs==="string") {
        const prefs:unknown=JSON.parse(copy.prefs);
        const gymPlan = gymPlanOf(prefs);
        if(prefs && typeof prefs==="object" && !Array.isArray(prefs) && "dietaPlanId" in prefs && typeof prefs.dietaPlanId==="string") {
          const fresh=maps.get("nutrition_plans")?.get(prefs.dietaPlanId);
          if(fresh) copy.prefs=JSON.stringify({...prefs,dietaPlanId:fresh});
        }
        // A new operational revision invalidates any pre-restore assignment.
        if (gymPlan) copy.prefs=JSON.stringify({ ...JSON.parse(copy.prefs), [GYM_PLAN_KEY]: { ...remapGymPlan(gymPlan, id => mapped("routines", id)), revision: crypto.randomUUID() } });
      }
      return copy;
    }),
    // Explicit: intermediate result is not authorization to apply or a complete
    // domain validation. The database writer must enforce collisions and scope.
  };
}
