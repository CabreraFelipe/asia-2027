import { sql } from "drizzle-orm";
import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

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
    importId: text("import_id").references(() => imports.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("workouts_user_date").on(t.userId, t.date), uniqueIndex("workouts_user_legacy").on(t.userId, t.legacyKey)],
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
    exerciseOrder: integer("exercise_order").notNull(),
    setOrder: integer("set_order").notNull(),
    kg: real("kg"),
    reps: integer("reps"),
    rir: integer("rir"),
    done: integer("done", { mode: "boolean" }).notNull(),
    kind: text("kind", { enum: ["effective", "warmup"] }).notNull(),
  },
  (t) => [index("sets_session").on(t.sessionId)],
);

export const auditLog = sqliteTable("audit_log", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id"),
  action: text("action").notNull(),
  detail: text("detail", { mode: "json" }),
  createdAt: createdAt(),
});
