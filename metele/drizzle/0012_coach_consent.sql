CREATE TABLE coach_consent (
  user_id text PRIMARY KEY NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  revision text NOT NULL,
  profile integer NOT NULL,
  weight integer NOT NULL,
  nutrition integer NOT NULL,
  activity integer NOT NULL,
  proposal_id text,
  CONSTRAINT coach_consent_flags CHECK (profile IN (0,1) AND weight IN (0,1) AND nutrition IN (0,1) AND activity IN (0,1))
);
