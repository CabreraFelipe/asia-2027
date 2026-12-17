CREATE TABLE coach_attempts (
  id text PRIMARY KEY NOT NULL,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day text NOT NULL,
  request_key text NOT NULL,
  state text NOT NULL,
  created_at integer NOT NULL,
  CONSTRAINT coach_attempt_state CHECK (state IN ('reserved','finished'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX coach_attempt_request ON coach_attempts(user_id,request_key);
--> statement-breakpoint
CREATE INDEX coach_attempt_user_day ON coach_attempts(user_id,day);
--> statement-breakpoint
CREATE INDEX coach_attempt_day ON coach_attempts(day);
