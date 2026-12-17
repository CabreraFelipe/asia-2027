-- Operational, account-bound metadata. No activation of historical proposals.
-- Revisions exist only after a review is requested; ordinary accounts incur no extra row write.
CREATE TABLE coach_context_revisions (
  user_id text PRIMARY KEY NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  revision text NOT NULL
);
--> statement-breakpoint
CREATE TABLE coach_proposal_versions (
  id text PRIMARY KEY NOT NULL REFERENCES coach_proposals(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  version integer NOT NULL,
  domain text NOT NULL,
  origin text NOT NULL,
  context_revision text NOT NULL,
  context_day text NOT NULL,
  consent_revision text NOT NULL,
  operation_id text,
  applied_revision text,
  previous_source text,
  previous_prefs_null integer
);
--> statement-breakpoint
CREATE INDEX coach_versions_user ON coach_proposal_versions(user_id);
--> statement-breakpoint
CREATE TRIGGER coach_revision_user_settings_insert AFTER INSERT ON user_settings
WHEN (1)
BEGIN
  UPDATE coach_context_revisions SET revision=lower(hex(randomblob(16))) WHERE user_id IN (NEW.user_id);
END;
--> statement-breakpoint
CREATE TRIGGER coach_revision_user_settings_update AFTER UPDATE ON user_settings
WHEN (1) AND (OLD.user_id IS NOT NEW.user_id OR OLD.sex IS NOT NEW.sex OR OLD.birth_year IS NOT NEW.birth_year OR OLD.height_m IS NOT NEW.height_m OR OLD.activity IS NOT NEW.activity OR OLD.goal_direction IS NOT NEW.goal_direction OR OLD.kcal_target IS NOT NEW.kcal_target OR OLD.protein_target IS NOT NEW.protein_target OR OLD.prefs IS NOT NEW.prefs)
BEGIN
  UPDATE coach_context_revisions SET revision=lower(hex(randomblob(16))) WHERE user_id IN (OLD.user_id,NEW.user_id);
END;
--> statement-breakpoint
CREATE TRIGGER coach_revision_user_settings_delete AFTER DELETE ON user_settings
WHEN (1)
BEGIN
  UPDATE coach_context_revisions SET revision=lower(hex(randomblob(16))) WHERE user_id IN (OLD.user_id);
END;
--> statement-breakpoint
CREATE TRIGGER coach_revision_nutrition_plans_insert AFTER INSERT ON nutrition_plans
WHEN (1)
BEGIN
  UPDATE coach_context_revisions SET revision=lower(hex(randomblob(16))) WHERE user_id IN (NEW.user_id);
END;
--> statement-breakpoint
CREATE TRIGGER coach_revision_nutrition_plans_update AFTER UPDATE ON nutrition_plans
WHEN (1) AND (OLD.user_id IS NOT NEW.user_id OR OLD.id IS NOT NEW.id OR OLD.name IS NOT NEW.name OR OLD.kind IS NOT NEW.kind OR OLD.created IS NOT NEW.created OR OLD.review IS NOT NEW.review OR OLD.calories IS NOT NEW.calories OR OLD.protein IS NOT NEW.protein OR OLD.fat IS NOT NEW.fat OR OLD.shares IS NOT NEW.shares)
BEGIN
  UPDATE coach_context_revisions SET revision=lower(hex(randomblob(16))) WHERE user_id IN (OLD.user_id,NEW.user_id);
END;
--> statement-breakpoint
CREATE TRIGGER coach_revision_nutrition_plans_delete AFTER DELETE ON nutrition_plans
WHEN (1)
BEGIN
  UPDATE coach_context_revisions SET revision=lower(hex(randomblob(16))) WHERE user_id IN (OLD.user_id);
END;
--> statement-breakpoint
CREATE TRIGGER coach_revision_body_measurements_insert AFTER INSERT ON body_measurements
WHEN ((NEW.date<=date('now','-3 hours')))
BEGIN
  UPDATE coach_context_revisions SET revision=lower(hex(randomblob(16))) WHERE user_id IN (NEW.user_id);
END;
--> statement-breakpoint
CREATE TRIGGER coach_revision_body_measurements_update AFTER UPDATE ON body_measurements
WHEN ((OLD.date<=date('now','-3 hours')) OR (NEW.date<=date('now','-3 hours'))) AND (OLD.user_id IS NOT NEW.user_id OR OLD.date IS NOT NEW.date OR OLD.weight IS NOT NEW.weight)
BEGIN
  UPDATE coach_context_revisions SET revision=lower(hex(randomblob(16))) WHERE user_id IN (OLD.user_id,NEW.user_id);
END;
--> statement-breakpoint
CREATE TRIGGER coach_revision_body_measurements_delete AFTER DELETE ON body_measurements
WHEN ((OLD.date<=date('now','-3 hours')))
BEGIN
  UPDATE coach_context_revisions SET revision=lower(hex(randomblob(16))) WHERE user_id IN (OLD.user_id);
END;
--> statement-breakpoint
CREATE TRIGGER coach_revision_daily_logs_insert AFTER INSERT ON daily_logs
WHEN ((NEW.date<date('now','-3 hours')))
BEGIN
  UPDATE coach_context_revisions SET revision=lower(hex(randomblob(16))) WHERE user_id IN (NEW.user_id);
END;
--> statement-breakpoint
CREATE TRIGGER coach_revision_daily_logs_update AFTER UPDATE ON daily_logs
WHEN ((OLD.date<date('now','-3 hours')) OR (NEW.date<date('now','-3 hours'))) AND (OLD.user_id IS NOT NEW.user_id OR OLD.date IS NOT NEW.date OR OLD.intake_kcal IS NOT NEW.intake_kcal OR OLD.protein_g IS NOT NEW.protein_g OR OLD.intake_source IS NOT NEW.intake_source OR OLD.import_id IS NOT NEW.import_id OR OLD.adherence IS NOT NEW.adherence OR OLD.steps IS NOT NEW.steps)
BEGIN
  UPDATE coach_context_revisions SET revision=lower(hex(randomblob(16))) WHERE user_id IN (OLD.user_id,NEW.user_id);
END;
--> statement-breakpoint
CREATE TRIGGER coach_revision_daily_logs_delete AFTER DELETE ON daily_logs
WHEN ((OLD.date<date('now','-3 hours')))
BEGIN
  UPDATE coach_context_revisions SET revision=lower(hex(randomblob(16))) WHERE user_id IN (OLD.user_id);
END;
--> statement-breakpoint
CREATE TRIGGER coach_revision_food_entries_insert AFTER INSERT ON food_entries
WHEN ((NEW.date<date('now','-3 hours')))
BEGIN
  UPDATE coach_context_revisions SET revision=lower(hex(randomblob(16))) WHERE user_id IN (NEW.user_id);
END;
--> statement-breakpoint
CREATE TRIGGER coach_revision_food_entries_update AFTER UPDATE ON food_entries
WHEN ((OLD.date<date('now','-3 hours')) OR (NEW.date<date('now','-3 hours'))) AND (OLD.user_id IS NOT NEW.user_id OR OLD.date IS NOT NEW.date OR OLD.kcal IS NOT NEW.kcal OR OLD.protein IS NOT NEW.protein)
BEGIN
  UPDATE coach_context_revisions SET revision=lower(hex(randomblob(16))) WHERE user_id IN (OLD.user_id,NEW.user_id);
END;
--> statement-breakpoint
CREATE TRIGGER coach_revision_food_entries_delete AFTER DELETE ON food_entries
WHEN ((OLD.date<date('now','-3 hours')))
BEGIN
  UPDATE coach_context_revisions SET revision=lower(hex(randomblob(16))) WHERE user_id IN (OLD.user_id);
END;
--> statement-breakpoint
CREATE TRIGGER coach_revision_health_daily_insert AFTER INSERT ON health_daily
WHEN ((NEW.metric='step_count' AND NEW.date<date('now','-3 hours')))
BEGIN
  UPDATE coach_context_revisions SET revision=lower(hex(randomblob(16))) WHERE user_id IN (NEW.user_id);
END;
--> statement-breakpoint
CREATE TRIGGER coach_revision_health_daily_update AFTER UPDATE ON health_daily
WHEN ((OLD.metric='step_count' AND OLD.date<date('now','-3 hours')) OR (NEW.metric='step_count' AND NEW.date<date('now','-3 hours'))) AND (OLD.user_id IS NOT NEW.user_id OR OLD.date IS NOT NEW.date OR OLD.metric IS NOT NEW.metric OR OLD.value IS NOT NEW.value)
BEGIN
  UPDATE coach_context_revisions SET revision=lower(hex(randomblob(16))) WHERE user_id IN (OLD.user_id,NEW.user_id);
END;
--> statement-breakpoint
CREATE TRIGGER coach_revision_health_daily_delete AFTER DELETE ON health_daily
WHEN ((OLD.metric='step_count' AND OLD.date<date('now','-3 hours')))
BEGIN
  UPDATE coach_context_revisions SET revision=lower(hex(randomblob(16))) WHERE user_id IN (OLD.user_id);
END;
--> statement-breakpoint
CREATE TRIGGER coach_revision_legacy_blobs_insert AFTER INSERT ON legacy_blobs
WHEN ((NEW.key='legacy'))
BEGIN
  UPDATE coach_context_revisions SET revision=lower(hex(randomblob(16))) WHERE user_id IN (NEW.user_id);
END;
--> statement-breakpoint
CREATE TRIGGER coach_revision_legacy_blobs_update AFTER UPDATE ON legacy_blobs
WHEN ((OLD.key='legacy') OR (NEW.key='legacy')) AND (OLD.user_id IS NOT NEW.user_id OR OLD.import_id IS NOT NEW.import_id OR OLD.key IS NOT NEW.key OR OLD.value IS NOT NEW.value)
BEGIN
  UPDATE coach_context_revisions SET revision=lower(hex(randomblob(16))) WHERE user_id IN (OLD.user_id,NEW.user_id);
END;
--> statement-breakpoint
CREATE TRIGGER coach_revision_legacy_blobs_delete AFTER DELETE ON legacy_blobs
WHEN ((OLD.key='legacy'))
BEGIN
  UPDATE coach_context_revisions SET revision=lower(hex(randomblob(16))) WHERE user_id IN (OLD.user_id);
END;
