import { MEASUREMENT_MODES } from "./gym-measurements";
import { validateNativeSnapshot, SnapshotError, type NativeSnapshot, type SnapshotRow } from "./native-backup-snapshot";
import { MAX_PHOTO_BYTES } from "./progress-photo";
import { NATIVE_PROVENANCE_FORMAT, isNativeProvenanceKey } from "./native-backup-provenance-marker";

type Table = keyof NativeSnapshot["tables"];
type Rule = { required: readonly string[]; integers?: readonly string[]; reals?: readonly string[]; json?: readonly string[]; enums?: Record<string, readonly (string | number)[]>; unique?: readonly (readonly string[])[] };
// Storage-compatible types for active records, profile and provenance. Other
// columns are text, nullable unless required. Historical evidence is not executable.
const rules = {
  users: { required: [], integers: ["preferred_steps_goal"] },
  user_settings: { required: [], integers: ["steps_goal","kcal_target","protein_target","birth_year"], reals: ["height_m","baseline_kg"], json: ["prefs"], enums: { sex: ["m","f"], activity: ["sedentary","light","moderate","high"], goal_direction: ["lose","maintain","gain"] } },
  imports: { required: ["id","format","file_sha256","counts","created_at"], integers: ["created_at"], json: ["counts"], unique: [["file_sha256"]] },
  legacy_blobs: { required: ["id","import_id","key","value"], unique: [["import_id","key"]] },
  body_measurements: { required: ["id","date","weight","created_at"], integers: ["visceral","created_at","health_observed_at"], reals: ["weight","fat","fat_mass","muscle","skeletal","water","protein","bmr","waist","hip","chest","arm","thigh","bmi","bone","body_age","body_score"], unique: [["date"]] },
  daily_logs: { required: ["id","date"], integers: ["steps","energy","recovery","intake_kcal","protein_g"], reals: ["sleep"], json: ["checkin","extra"], enums: { adherence: ["yes","partial","no","vacation"], intake_source: ["foods"] }, unique: [["date"]] },
  exercises: { required: ["id","name"], json: ["muscles"], unique: [["legacy_ref"]] },
  food_entries: { required: ["id","date","position","name"], integers: ["position"], reals: ["kcal","protein","carbs","fat","fiber"] },
  goals: { required: ["id","title","status","is_primary","created_at"], integers: ["is_primary","created_at"], reals:["target_weight_kg"], enums: { is_primary: [0,1] }, unique: [["legacy_ref"]] },
  health_daily: { required: ["id","date","metric","value","source","updated_at"], integers: ["updated_at","observed_at"], reals: ["value"], unique: [["date","metric"]] },
  journal_entries: { required: ["id","date","text"], unique: [["date"]] },
  nutrition_plans: { required: ["id","name"], integers: ["calories","protein","fat"], json: ["shares"], unique: [["legacy_ref"]] },
  photos: { required: ["id","kind","content_type","bytes","sha256","created_at"], integers: ["bytes","created_at"], enums: { kind: ["progress","scale","exercise"], content_type: ["image/png","image/jpeg","image/webp"] } },
  routines: { required: ["id","name","source","position","archived"], integers: ["position","archived"], enums: { source: ["original","custom","pro","app"], archived: [0,1] }, unique: [["legacy_ref"]] },
  routine_items: { required: ["id","routine_id","position","exercise_name","sets"], integers: ["position","sets","rest_sec"], enums: { tracking: MEASUREMENT_MODES } },
  saved_foods: { required: ["id","kind","name","data"], reals: ["servings"], json: ["data"], enums: { kind: ["favorite","recipe"] }, unique: [["legacy_ref"]] },
  workout_sessions: { required: ["id","date","source","revision","created_at"], integers: ["duration_sec","created_at"], json: ["extra"], enums: { source: ["classic","pro","app"] }, unique: [["legacy_key"]] },
  workout_sets: { required: ["id","session_id","exercise_name","exercise_order","set_order","done","kind"], integers: ["exercise_order","set_order","reps","rir","done"], reals: ["kg"], json: ["measurement"], enums: { done: [0,1], kind: ["effective","warmup"] } },
} satisfies Partial<Record<Table, Rule>>;

const fail = (table: Table, key: string) => new SnapshotError(`El respaldo contiene un valor no válido (${table}.${key}). No se recuperó nada.`);
const hash = (value: unknown) => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
function validateRow(table: Table, row: SnapshotRow, rule: Rule) {
  for (const [key, value] of Object.entries(row)) {
    if (value === null) {
      if (rule.required.includes(key)) throw fail(table, key);
      continue;
    }
    if (rule.integers?.includes(key)) {
      if (typeof value !== "number" || !Number.isSafeInteger(value)) throw fail(table, key);
    } else if (rule.reals?.includes(key)) {
      if (typeof value !== "number" || !Number.isFinite(value)) throw fail(table, key);
    } else if (typeof value !== "string") throw fail(table, key);
    if (rule.enums?.[key] && !rule.enums[key]!.includes(value)) throw fail(table, key);
    if (rule.json?.includes(key)) {
      try { JSON.parse(value as string); } catch { throw fail(table, key); }
    }
  }
  if(table==="goals"&&row.target_weight_kg!==null&&(row.kind!=="Peso corporal"||typeof row.target_weight_kg!=="number"||row.target_weight_kg<20||row.target_weight_kg>300||Math.abs(row.target_weight_kg*10-Math.round(row.target_weight_kg*10))>=1e-8)) throw fail(table,"target_weight_kg");
  if (table === "imports") {
    if (row.format === NATIVE_PROVENANCE_FORMAT) {
      if (!isNativeProvenanceKey(row.file_sha256) || row.manifest_sha256 !== null || row.counts !== "{}") throw fail(table, "file_sha256");
    } else if (!hash(row.file_sha256) || (row.manifest_sha256 !== null && !hash(row.manifest_sha256))) throw fail(table, "file_sha256");
  }
  if (table === "photos" && (!hash(row.sha256) || typeof row.bytes !== "number" || row.bytes < 1 || row.bytes > MAX_PHOTO_BYTES)) throw fail(table, "bytes/sha256");
}

// Called before persistence planning. No coercion, no truncation and no rewriting
// of historical JSON. Does not certify domain semantics or destination conflicts.
export function validateNativeRestoreValues(input: unknown): NativeSnapshot {
  const snapshot = validateNativeSnapshot(input);
  for (const [name, rule] of Object.entries(rules) as [keyof typeof rules, Rule][]) {
    const rows = snapshot.tables[name];
    const uniques = (rule.unique ?? []).map(keys => ({ keys, seen: new Set<string>() }));
    const uploadKeys = new Set<string>();
    for (const row of rows) {
      validateRow(name, row, rule);
      for (const { keys, seen } of uniques) {
        const values = keys.map(key => row[key]);
        if (values.includes(null)) continue; // SQLite UNIQUE permits multiple NULLs.
        const key = JSON.stringify(values);
        if (seen.has(key)) throw fail(name, keys.join("/"));
        seen.add(key);
      }
      if (name === "photos") {
        const key = [row.kind, row.date ?? "", row.view ?? "", row.exercise_name ?? "", row.sha256].join("|");
        if (uploadKeys.has(key)) throw fail(name, "identidad de foto");
        uploadKeys.add(key);
      }
    }
  }
  return snapshot;
}
