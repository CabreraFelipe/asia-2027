-- Nullable catalog links. Preserve every legacy name and record; no backfill.
ALTER TABLE workout_sets ADD COLUMN exercise_id text REFERENCES exercises(id) ON DELETE SET NULL;
--> statement-breakpoint
ALTER TABLE routine_items ADD COLUMN exercise_id text REFERENCES exercises(id) ON DELETE SET NULL;
--> statement-breakpoint
CREATE INDEX sets_exercise_user ON workout_sets(exercise_id,user_id);
--> statement-breakpoint
CREATE INDEX items_exercise_user ON routine_items(exercise_id,user_id);
--> statement-breakpoint
CREATE TRIGGER workout_sets_exercise_owner_insert BEFORE INSERT ON workout_sets
WHEN NEW.exercise_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM exercises WHERE id=NEW.exercise_id AND user_id=NEW.user_id
)
BEGIN
  SELECT RAISE(ABORT,'exercise reference outside account');
END;
--> statement-breakpoint
CREATE TRIGGER workout_sets_exercise_owner_update BEFORE UPDATE OF exercise_id,user_id ON workout_sets
WHEN NEW.exercise_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM exercises WHERE id=NEW.exercise_id AND user_id=NEW.user_id
)
BEGIN
  SELECT RAISE(ABORT,'exercise reference outside account');
END;
--> statement-breakpoint
CREATE TRIGGER routine_items_exercise_owner_insert BEFORE INSERT ON routine_items
WHEN NEW.exercise_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM exercises WHERE id=NEW.exercise_id AND user_id=NEW.user_id
)
BEGIN
  SELECT RAISE(ABORT,'exercise reference outside account');
END;
--> statement-breakpoint
CREATE TRIGGER routine_items_exercise_owner_update BEFORE UPDATE OF exercise_id,user_id ON routine_items
WHEN NEW.exercise_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM exercises WHERE id=NEW.exercise_id AND user_id=NEW.user_id
)
BEGIN
  SELECT RAISE(ABORT,'exercise reference outside account');
END;
--> statement-breakpoint
CREATE TRIGGER exercises_preserve_owner BEFORE UPDATE OF user_id ON exercises
WHEN NEW.user_id IS NOT OLD.user_id AND (
  EXISTS (SELECT 1 FROM workout_sets WHERE exercise_id=OLD.id)
  OR EXISTS (SELECT 1 FROM routine_items WHERE exercise_id=OLD.id)
)
BEGIN
  SELECT RAISE(ABORT,'exercise has linked records');
END;
