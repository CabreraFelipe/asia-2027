-- Operational transition history only. No backfill, no prompts, no authority.
CREATE TABLE coach_events (
  proposal_id text NOT NULL REFERENCES coach_proposal_versions(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  domain text NOT NULL,
  event text NOT NULL,
  actor text NOT NULL,
  created_at integer NOT NULL DEFAULT (unixepoch('subsec') * 1000),
  PRIMARY KEY(proposal_id,event),
  CONSTRAINT coach_event_type CHECK (event IN ('proposed','applied','dismissed','undone')),
  CONSTRAINT coach_event_actor CHECK (actor IN ('system','account'))
);
--> statement-breakpoint
CREATE INDEX coach_events_user ON coach_events(user_id);
--> statement-breakpoint
CREATE TRIGGER coach_event_proposed AFTER INSERT ON coach_proposal_versions
BEGIN
  INSERT INTO coach_events(proposal_id,user_id,domain,event,actor)
  SELECT NEW.id,NEW.user_id,NEW.domain,'proposed','system'
  WHERE EXISTS (SELECT 1 FROM coach_proposals WHERE id=NEW.id AND user_id=NEW.user_id AND status='pending');
END;
--> statement-breakpoint
CREATE TRIGGER coach_event_transition AFTER UPDATE OF status ON coach_proposals
WHEN OLD.status IS NOT NEW.status AND NEW.status IN ('applied','dismissed','undone')
BEGIN
  INSERT INTO coach_events(proposal_id,user_id,domain,event,actor)
  SELECT NEW.id,NEW.user_id,v.domain,NEW.status,CASE WHEN NEW.status='dismissed' THEN 'system' ELSE 'account' END
  FROM coach_proposal_versions v WHERE v.id=NEW.id AND v.user_id=NEW.user_id
  ON CONFLICT(proposal_id,event) DO NOTHING;
END;
