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
--> statement-breakpoint
CREATE TABLE coach_daily_usage (
  day text PRIMARY KEY NOT NULL,
  attempts integer NOT NULL CONSTRAINT coach_daily_usage_nonnegative CHECK (attempts >= 0)
);
--> statement-breakpoint
CREATE TRIGGER coach_attempt_count AFTER INSERT ON coach_attempts
BEGIN
  INSERT INTO coach_daily_usage(day,attempts) VALUES (NEW.day,1)
  ON CONFLICT(day) DO UPDATE SET attempts=attempts+1;
END;
--> statement-breakpoint
-- Seed proposals already present on deployment day; subsequent restored
-- historical proposals must not count as new AI calls.
INSERT INTO coach_attempts(id,user_id,day,request_key,state,created_at)
SELECT id,user_id,day,'legacy:' || id,'finished',created_at
FROM coach_proposals WHERE day=date('now');
