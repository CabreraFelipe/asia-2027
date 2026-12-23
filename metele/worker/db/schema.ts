import type { ExerciseMeasurement, MeasurementMode } from "../../shared/gym-measurements";
import { sql } from "drizzle-orm";
import { check, foreignKey, index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const id = () => text("id").primaryKey();
const createdAt = () =>
  integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch('subsec') * 1000)`);
const owner = () =>
  text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" });

export const users = sqliteTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  googleSub: text("google_sub").unique(),
  name: text("name"),
  preferredName: text("preferred_name"),
  preferredStepsGoal: integer("preferred_steps_goal"),
  avatarId: text("avatar_id"),
  avatarPhoto: text("avatar_photo"),
  createdAt: createdAt(),
});

export const sessions = sqliteTable(
  "sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: owner(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user").on(t.userId)],
);

export const imports = sqliteTable(
  "imports",
  {
    id: id(),
    userId: owner(),
    format: text("format").notNull(),
    fileSha256: text("file_sha256").notNull(),
    manifestSha256: text("manifest_sha256"),
    counts: text("counts", { mode: "json" }).$type<Record<string, number>>().notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("imports_user_file").on(t.userId, t.fileSha256)],
);

export const bodyMeasurements = sqliteTable(
  "body_measurements",
  {
    id: id(),
    userId: owner(),
    date: text("date").notNull(),
    weight: real("weight").notNull(),
    fat: real("fat"),
    fatMass: real("fat_mass"),
    muscle: real("muscle"),
    skeletal: real("skeletal"),
    visceral: integer("visceral"),
    water: real("water"),
    protein: real("protein"),
    bmr: real("bmr"),
    waist: real("waist"),
    hip: real("hip"),
    chest: real("chest"),
    arm: real("arm"),
    thigh: real("thigh"),
    bmi: real("bmi"),
    bone: real("bone"),
    bodyAge: real("body_age"),
    bodyScore: real("body_score"),
    // Non-null only for a timed weigh-in created or updated by health ingest.
    healthObservedAt: integer("health_observed_at"),
    importId: text("import_id").references(() => imports.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("body_user_date").on(t.userId, t.date)],
);

export const workoutSessions = sqliteTable(
  "workout_sessions",
  {
    id: id(),
    userId: owner(),
    date: text("date").notNull(),
    name: text("name"),
    source: text("source", { enum: ["classic", "pro", "app"] }).notNull(),
    // Original key in the V10.6 backup ("YYYY-MM-DD_slot" or PRO session id); makes re-import idempotent.
    legacyKey: text("legacy_key"),
    durationSec: integer("duration_sec"),
    revision: text("revision").notNull().default("initial"),
    // V10.6 extras kept verbatim (cardio fields, sub53, effort43, watchId43).
    extra: text("extra", { mode: "json" }).$type<Record<string, unknown>>(),
    importId: text("import_id").references(() => imports.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("workouts_user_date").on(t.userId, t.date), uniqueIndex("workouts_user_legacy").on(t.userId, t.legacyKey)],
);

// A receipt survives deletion of the workout, so a delayed retry cannot recreate it.
export const workoutReceipts = sqliteTable(
  "workout_receipts",
  {
    id: id(),
    userId: owner(),
    operationId: text("operation_id").notNull(),
    sessionId: text("session_id").notNull(),
    payloadHash: text("payload_hash").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("workout_receipts_user_operation").on(t.userId, t.operationId)],
);

export const workoutSets = sqliteTable(
  "workout_sets",
  {
    id: id(),
    userId: owner(),
    sessionId: text("session_id")
      .notNull()
      .references(() => workoutSessions.id, { onDelete: "cascade" }),
    exerciseName: text("exercise_name").notNull(),
    exerciseId: text("exercise_id").references(() => exercises.id, { onDelete: "set null" }),
    exerciseOrder: integer("exercise_order").notNull(),
    setOrder: integer("set_order").notNull(),
    kg: real("kg"),
    reps: integer("reps"),
    rir: integer("rir"),
    done: integer("done", { mode: "boolean" }).notNull(),
    kind: text("kind", { enum: ["effective", "warmup"] }).notNull(),
    measurement: text("measurement", { mode: "json" }).$type<ExerciseMeasurement>(),
  },
  (t) => [index("sets_session").on(t.sessionId), index("sets_exercise_user").on(t.exerciseId, t.userId)],
);

export const auditLog = sqliteTable("audit_log", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id"),
  action: text("action").notNull(),
  detail: text("detail", { mode: "json" }),
  createdAt: createdAt(),
});

const importRef = () => text("import_id").references(() => imports.id, { onDelete: "set null" });
const json = <T>(name: string) => text(name, { mode: "json" }).$type<T>();

export const userSettings = sqliteTable("user_settings", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  displayName: text("display_name"),
  personalContext: text("personal_context"),
  motivation: text("motivation"),
  heightM: real("height_m"),
  baselineKg: real("baseline_kg"),
  stepsGoal: integer("steps_goal"),
  kcalTarget: integer("kcal_target"),
  proteinTarget: integer("protein_target"),
  prefs: json<Record<string, unknown>>("prefs"),
  // Profile for the base target (shared/meta.ts).
  sex: text("sex", { enum: ["m", "f"] }),
  birthYear: integer("birth_year"),
  activity: text("activity", { enum: ["sedentary", "light", "moderate", "high"] }),
  goalDirection: text("goal_direction", { enum: ["lose", "maintain", "gain"] }),
});

// Account-local authorization; never exported or restored from a backup.
export const coachConsent = sqliteTable("coach_consent", {
  userId: text("user_id").primaryKey().notNull().references(() => users.id, { onDelete: "cascade" }),
  revision: text("revision").notNull(),
  profile: integer("profile", { mode: "boolean" }).notNull(),
  weight: integer("weight", { mode: "boolean" }).notNull(),
  nutrition: integer("nutrition", { mode: "boolean" }).notNull(),
  activity: integer("activity", { mode: "boolean" }).notNull(),
  proposalId: text("proposal_id"),
}, (t) => [check("coach_consent_flags", sql`${t.profile} IN (0,1) AND ${t.weight} IN (0,1) AND ${t.nutrition} IN (0,1) AND ${t.activity} IN (0,1)`)]);

// Operational AI reservations, never transferred by backup.
export const coachAttempts = sqliteTable("coach_attempts", {
  id: id().notNull(), userId: owner(), day: text("day").notNull(), requestKey: text("request_key").notNull(),
  state: text("state", { enum: ["reserved","finished"] }).notNull(), createdAt: integer("created_at").notNull(),
}, (t) => [uniqueIndex("coach_attempt_request").on(t.userId,t.requestKey), index("coach_attempt_user_day").on(t.userId,t.day), index("coach_attempt_day").on(t.day), check("coach_attempt_state",sql`${t.state} IN ('reserved','finished')`)]);

// Account-independent aggregate maintained by the migration's INSERT trigger.
export const coachDailyUsage = sqliteTable("coach_daily_usage", {
  day: text("day").primaryKey().notNull(), attempts: integer("attempts").notNull(),
}, (t) => [check("coach_daily_usage_nonnegative",sql`${t.attempts} >= 0`)]);

// Every coach review: the AI's proposal after the code's bounds, and what the person did with it.
export const coachProposals = sqliteTable(
  "coach_proposals",
  {
    id: id(),
    userId: owner(),
    createdAt: createdAt(),
    day: text("day").notNull(), // UTC day, for the daily limits
    kcal: integer("kcal").notNull(),
    protein: integer("protein").notNull(),
    reason: text("reason").notNull(),
    adjusted: integer("adjusted", { mode: "boolean" }).notNull(), // the code moved the AI's numbers into bounds
    status: text("status", { enum: ["pending", "applied", "dismissed", "undone"] }).notNull(),
    prevKcal: integer("prev_kcal"),
    prevProtein: integer("prev_protein"),
  },
  (t) => [index("coach_user_day").on(t.userId, t.day), index("coach_day").on(t.day)],
);

export const goals = sqliteTable(
  "goals",
  {
    id: id(),
    userId: owner(),
    legacyRef: text("legacy_ref"),
    title: text("title").notNull(),
    kind: text("kind"),
    target: text("target"),
    targetWeightKg: real("target_weight_kg"),
    motivation: text("motivation"),
    startDate: text("start_date"),
    deadline: text("deadline"),
    status: text("status").notNull(),
    closedOn: text("closed_on"),
    result: text("result"),
    isPrimary: integer("is_primary", { mode: "boolean" }).notNull().default(false),
    importId: importRef(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("goals_user_legacy").on(t.userId, t.legacyRef)],
);

export const nutritionPlans = sqliteTable(
  "nutrition_plans",
  {
    id: id(),
    userId: owner(),
    legacyRef: text("legacy_ref"),
    name: text("name").notNull(),
    kind: text("kind"),
    created: text("created"),
    review: text("review"),
    calories: integer("calories"),
    protein: integer("protein"),
    fat: integer("fat"),
    shares: json<number[]>("shares"),
    importId: importRef(),
  },
  (t) => [uniqueIndex("plans_user_legacy").on(t.userId, t.legacyRef)],
);

export const dailyLogs = sqliteTable(
  "daily_logs",
  {
    id: id(),
    userId: owner(),
    date: text("date").notNull(),
    adherence: text("adherence", { enum: ["yes", "partial", "no", "vacation"] }),
    steps: integer("steps"),
    energy: integer("energy"),
    sleep: real("sleep"),
    recovery: integer("recovery"),
    notes: text("notes"),
    intakeKcal: integer("intake_kcal"),
    proteinG: integer("protein_g"),
    // Independent of the imported declaration and historical evaluation.
    intakeSource: text("intake_source", { enum: ["foods"] }),
    checkin: json<Record<string, number>>("checkin"),
    // Every other V10.6 diet-day field, verbatim, until a screen uses it.
    extra: json<Record<string, unknown>>("extra"),
    importId: importRef(),
  },
  (t) => [uniqueIndex("daily_user_date").on(t.userId, t.date)],
);

export const foodEntries = sqliteTable(
  "food_entries",
  {
    id: id(),
    userId: owner(),
    date: text("date").notNull(),
    position: integer("position").notNull(),
    meal: text("meal"),
    name: text("name").notNull(),
    basis: text("basis"),
    kcal: real("kcal"),
    protein: real("protein"),
    carbs: real("carbs"),
    fat: real("fat"),
    fiber: real("fiber"),
    barcode: text("barcode"),
    source: text("source"),
    origin: text("origin"),
  },
  (t) => [index("food_user_date").on(t.userId, t.date)],
);

export const savedFoods = sqliteTable(
  "saved_foods",
  {
    id: id(),
    userId: owner(),
    legacyRef: text("legacy_ref"),
    kind: text("kind", { enum: ["favorite", "recipe"] }).notNull(),
    name: text("name").notNull(),
    servings: real("servings"),
    // favorite: one food row; recipe: { ingredients: food rows[] }
    data: json<Record<string, unknown>>("data").notNull(),
    importId: importRef(),
  },
  (t) => [uniqueIndex("saved_user_legacy").on(t.userId, t.legacyRef)],
);

export const exercises = sqliteTable(
  "exercises",
  {
    id: id(),
    userId: owner(),
    legacyRef: text("legacy_ref"),
    name: text("name").notNull(),
    technique: text("technique"),
    video: text("video"),
    imageRef: text("image_ref"),
    muscles: json<string[]>("muscles"),
    importId: importRef(),
  },
  (t) => [uniqueIndex("exercises_user_legacy").on(t.userId, t.legacyRef), index("exercises_user_name").on(t.userId, t.name)],
);

export const routines = sqliteTable(
  "routines",
  {
    id: id(),
    userId: owner(),
    legacyRef: text("legacy_ref"),
    name: text("name").notNull(),
    cardio: text("cardio"),
    source: text("source", { enum: ["original", "custom", "pro", "app"] }).notNull(),
    position: integer("position").notNull(),
    archived: integer("archived", { mode: "boolean" }).notNull().default(false),
    importId: importRef(),
  },
  (t) => [uniqueIndex("routines_user_legacy").on(t.userId, t.legacyRef)],
);

export const routineItems = sqliteTable(
  "routine_items",
  {
    id: id(),
    userId: owner(),
    routineId: text("routine_id")
      .notNull()
      .references(() => routines.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    exerciseName: text("exercise_name").notNull(),
    exerciseId: text("exercise_id").references(() => exercises.id, { onDelete: "set null" }),
    tracking: text("tracking").$type<MeasurementMode>(),
    sets: integer("sets").notNull(),
    reps: text("reps"),
    restSec: integer("rest_sec"),
    group: text("group"),
    note: text("note"),
  },
  (t) => [index("items_routine").on(t.routineId), index("items_exercise_user").on(t.exerciseId, t.userId)],
);

export const photos = sqliteTable(
  "photos",
  {
    id: id(),
    userId: owner(),
    date: text("date"),
    view: text("view"),
    kind: text("kind", { enum: ["progress", "scale", "exercise"] }).notNull(),
    exerciseName: text("exercise_name"),
    r2Key: text("r2_key").notNull(),
    contentType: text("content_type").notNull(),
    bytes: integer("bytes").notNull(),
    sha256: text("sha256").notNull(),
    // kind|date|view|exercise|sha256: the same image used on two days is two photos, one R2 object.
    uploadKey: text("upload_key").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("photos_user_upload").on(t.userId, t.uploadKey), index("photos_user_date").on(t.userId, t.date), uniqueIndex("photos_user_photo").on(t.userId, t.id)],
);

// Backup progress is distinct from the records receipt. A reserved slot is not a confirmed photo.
export const importPhotoAttempts = sqliteTable("import_photo_attempts", {
  userId: owner(),
  fileSha256: text("file_sha256").notNull(),
  total: integer("total").notNull(),
}, (t) => [
  primaryKey({ columns: [t.userId, t.fileSha256] }),
  uniqueIndex("import_photo_attempts_total").on(t.userId, t.fileSha256, t.total),
  check("import_photo_file_hash", sql`length(${t.fileSha256}) = 64 AND ${t.fileSha256} NOT GLOB '*[^0-9a-f]*'`),
  check("import_photo_total", sql`typeof(${t.total}) = 'integer' AND ${t.total} BETWEEN 1 AND 4294967295`),
]);

export const importPhotoProgress = sqliteTable("import_photo_progress", {
  userId: text("user_id").notNull(),
  fileSha256: text("file_sha256").notNull(),
  total: integer("total").notNull(),
  position: integer("position").notNull(),
  identitySha256: text("identity_sha256").notNull(),
  photoId: text("photo_id"),
}, (t) => [
  primaryKey({ columns: [t.userId, t.fileSha256, t.position] }),
  foreignKey({ columns: [t.userId, t.fileSha256, t.total], foreignColumns: [importPhotoAttempts.userId, importPhotoAttempts.fileSha256, importPhotoAttempts.total], name: "import_photo_progress_attempt_fk" }).onDelete("cascade"),
  foreignKey({ columns: [t.userId, t.photoId], foreignColumns: [photos.userId, photos.id], name: "import_photo_progress_photo_fk" }).onDelete("cascade"),
  index("import_photo_progress_photo").on(t.userId, t.photoId),
  check("import_photo_position", sql`typeof(${t.position}) = 'integer' AND ${t.position} >= 0 AND ${t.position} < ${t.total}`),
  check("import_photo_identity", sql`length(${t.identitySha256}) = 64 AND ${t.identitySha256} NOT GLOB '*[^0-9a-f]*'`),
]);

// The immutable manifest binds validated mapped records to ordered photo identities.
export const importManifests = sqliteTable("import_manifests", {
  userId: owner(),
  fileSha256: text("file_sha256").notNull(),
  recordsSha256: text("records_sha256").notNull(),
  manifestSha256: text("manifest_sha256").notNull(),
  photoIdentities: text("photo_identities", { mode: "json" }).$type<string[]>().notNull(),
}, (t) => [
  primaryKey({ columns: [t.userId, t.fileSha256] }),
  check("manifest_file_hash", sql`length(${t.fileSha256}) = 64 AND ${t.fileSha256} NOT GLOB '*[^0-9a-f]*'`),
  check("manifest_records_hash", sql`length(${t.recordsSha256}) = 64 AND ${t.recordsSha256} NOT GLOB '*[^0-9a-f]*'`),
  check("manifest_hash", sql`length(${t.manifestSha256}) = 64 AND ${t.manifestSha256} NOT GLOB '*[^0-9a-f]*'`),
  check("manifest_photo_array", sql`CASE WHEN json_valid(${t.photoIdentities}) THEN json_type(${t.photoIdentities}) = 'array' AND json_array_length(${t.photoIdentities}) <= 20000 ELSE 0 END`),
]);

export const journalEntries = sqliteTable(
  "journal_entries",
  {
    id: id(),
    userId: owner(),
    date: text("date").notNull(),
    text: text("text").notNull(),
    importId: importRef(),
  },
  (t) => [uniqueIndex("journal_user_date").on(t.userId, t.date)],
);

export const healthDaily = sqliteTable(
  "health_daily",
  {
    id: id(),
    userId: owner(),
    date: text("date").notNull(),
    metric: text("metric").notNull(),
    value: real("value").notNull(),
    unit: text("unit"),
    source: text("source").notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
    observedAt: integer("observed_at"),
  },
  (t) => [uniqueIndex("health_user_date_metric").on(t.userId, t.date, t.metric)],
);

export const healthTokens = sqliteTable("health_tokens", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  createdAt: createdAt(),
});

// Anything from the V10.6 backup with no table yet (coach history, layout prefs, PRO plan...), kept verbatim.
export const legacyBlobs = sqliteTable(
  "legacy_blobs",
  {
    id: id(),
    userId: owner(),
    importId: text("import_id")
      .notNull()
      .references(() => imports.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    value: text("value").notNull(),
  },
  (t) => [uniqueIndex("blobs_import_key").on(t.importId, t.key)],
);

 // Operational freshness and transition receipts. Never restore as authority.
export const coachContextRevisions = sqliteTable("coach_context_revisions", {
  userId: text("user_id").primaryKey().notNull().references(()=>users.id,{onDelete:"cascade"}),
  revision: text("revision").notNull(),
});
export const coachProposalVersions = sqliteTable("coach_proposal_versions", {
  id: text("id").primaryKey().notNull().references(()=>coachProposals.id,{onDelete:"cascade"}),
  userId: owner(), version: integer("version").notNull(), domain: text("domain").notNull(), origin: text("origin").notNull(),
  contextRevision: text("context_revision").notNull(), contextDay: text("context_day").notNull(), consentRevision: text("consent_revision").notNull(),
  operationId: text("operation_id"), appliedRevision: text("applied_revision"), previousSource: text("previous_source"), previousPrefsNull: integer("previous_prefs_null"),
},t=>[index("coach_versions_user").on(t.userId)]);

// Account-bound operational audit, never imported as authority or exported in snapshots.
export const coachEvents=sqliteTable("coach_events",{
  proposalId:text("proposal_id").notNull().references(()=>coachProposalVersions.id,{onDelete:"cascade"}),
  userId:owner(),domain:text("domain").notNull(),event:text("event").notNull(),actor:text("actor").notNull(),createdAt:createdAt(),
},t=>[primaryKey({columns:[t.proposalId,t.event]}),index("coach_events_user").on(t.userId),check("coach_event_type",sql`${t.event} IN ('proposed','applied','dismissed','undone')`),check("coach_event_actor",sql`${t.actor} IN ('system','account')`)]);
