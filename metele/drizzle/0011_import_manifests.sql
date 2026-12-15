ALTER TABLE imports ADD COLUMN manifest_sha256 text;
--> statement-breakpoint
CREATE TABLE import_manifests (
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  file_sha256 text NOT NULL,
  records_sha256 text NOT NULL,
  manifest_sha256 text NOT NULL,
  photo_identities text NOT NULL,
  PRIMARY KEY (user_id,file_sha256),
  CONSTRAINT manifest_file_hash CHECK (length(file_sha256) = 64 AND file_sha256 NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT manifest_records_hash CHECK (length(records_sha256) = 64 AND records_sha256 NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT manifest_hash CHECK (length(manifest_sha256) = 64 AND manifest_sha256 NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT manifest_photo_array CHECK (CASE WHEN json_valid(photo_identities) THEN json_type(photo_identities) = 'array' AND json_array_length(photo_identities) <= 20000 ELSE 0 END)
);
--> statement-breakpoint
CREATE TRIGGER import_manifest_reservation_guard
BEFORE INSERT ON import_manifests
WHEN EXISTS (SELECT 1 FROM imports i WHERE i.user_id=NEW.user_id AND i.file_sha256=NEW.file_sha256)
 OR EXISTS (SELECT 1 FROM json_each(NEW.photo_identities) j WHERE j.type <> 'text' OR length(j.value) <> 64 OR j.value GLOB '*[^0-9a-f]*')
 OR EXISTS (SELECT 1 FROM import_photo_attempts a WHERE a.user_id=NEW.user_id AND a.file_sha256=NEW.file_sha256 AND a.total <> json_array_length(NEW.photo_identities))
 OR EXISTS (SELECT 1 FROM import_photo_progress p WHERE p.user_id=NEW.user_id AND p.file_sha256=NEW.file_sha256 AND p.identity_sha256 IS NOT json_extract(NEW.photo_identities,'$[' || p.position || ']'))
BEGIN
  SELECT RAISE(ABORT,'import_manifest_reservation_conflict');
END;
--> statement-breakpoint
CREATE TRIGGER import_manifest_immutable
BEFORE UPDATE ON import_manifests
BEGIN
  SELECT RAISE(ABORT,'import_manifest_immutable');
END;
--> statement-breakpoint
CREATE TRIGGER import_manifest_attempt_guard
BEFORE INSERT ON import_photo_attempts
WHEN EXISTS (SELECT 1 FROM import_manifests m WHERE m.user_id=NEW.user_id AND m.file_sha256=NEW.file_sha256 AND NEW.total <> json_array_length(m.photo_identities))
BEGIN
  SELECT RAISE(ABORT,'import_manifest_photo_total_conflict');
END;
--> statement-breakpoint
CREATE TRIGGER import_manifest_slot_guard
BEFORE INSERT ON import_photo_progress
WHEN EXISTS (SELECT 1 FROM import_manifests m WHERE m.user_id=NEW.user_id AND m.file_sha256=NEW.file_sha256 AND NEW.identity_sha256 IS NOT json_extract(m.photo_identities,'$[' || NEW.position || ']'))
BEGIN
  SELECT RAISE(ABORT,'import_manifest_photo_identity_conflict');
END;
--> statement-breakpoint
CREATE TRIGGER import_manifest_receipt_guard
BEFORE INSERT ON imports
WHEN EXISTS (
  SELECT 1 FROM import_manifests m
  WHERE m.user_id=NEW.user_id AND m.file_sha256=NEW.file_sha256 AND (
    NEW.manifest_sha256 IS NOT m.manifest_sha256
    OR json_array_length(m.photo_identities) <> (
      SELECT count(*) FROM import_photo_progress p
      WHERE p.user_id=m.user_id AND p.file_sha256=m.file_sha256 AND p.photo_id IS NOT NULL
        AND p.total=json_array_length(m.photo_identities)
        AND p.identity_sha256=json_extract(m.photo_identities,'$[' || p.position || ']')
    )
  )
)
OR (NEW.manifest_sha256 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM import_manifests m WHERE m.user_id=NEW.user_id AND m.file_sha256=NEW.file_sha256))
BEGIN
  SELECT RAISE(ABORT,'import_manifest_receipt_conflict');
END;
