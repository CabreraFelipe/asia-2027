-- Updating only the gym schedule must not invalidate a Nutrition Coach review.
-- Keep the existing guard for every other profile/target/preference change.
DROP TRIGGER coach_revision_user_settings_update;
--> statement-breakpoint
CREATE TRIGGER coach_revision_user_settings_update AFTER UPDATE ON user_settings
WHEN (OLD.user_id IS NOT NEW.user_id OR OLD.sex IS NOT NEW.sex OR OLD.birth_year IS NOT NEW.birth_year OR OLD.height_m IS NOT NEW.height_m OR OLD.activity IS NOT NEW.activity OR OLD.goal_direction IS NOT NEW.goal_direction OR OLD.kcal_target IS NOT NEW.kcal_target OR OLD.protein_target IS NOT NEW.protein_target OR
  CASE WHEN (CASE WHEN json_valid(OLD.prefs) THEN json_type(OLD.prefs,'$.meteleGymPlanV1') IS NOT NULL ELSE 0 END) OR (CASE WHEN json_valid(NEW.prefs) THEN json_type(NEW.prefs,'$.meteleGymPlanV1') IS NOT NULL ELSE 0 END)
    THEN (CASE WHEN json_valid(OLD.prefs) THEN CASE WHEN json_type(OLD.prefs)='object' THEN NULLIF(json_remove(OLD.prefs,'$.meteleGymPlanV1'),'{}') ELSE OLD.prefs END ELSE OLD.prefs END) IS NOT (CASE WHEN json_valid(NEW.prefs) THEN CASE WHEN json_type(NEW.prefs)='object' THEN NULLIF(json_remove(NEW.prefs,'$.meteleGymPlanV1'),'{}') ELSE NEW.prefs END ELSE NEW.prefs END)
    ELSE OLD.prefs IS NOT NEW.prefs END)
BEGIN
  UPDATE coach_context_revisions SET revision=lower(hex(randomblob(16))) WHERE user_id IN (OLD.user_id,NEW.user_id);
END;
