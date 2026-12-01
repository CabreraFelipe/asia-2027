-- Proposed only. Not in the deployment migration manifest.
-- One bounded encrypted snapshot per authorized source. No raw measurements.
CREATE TABLE health_sources_v12 (
 account_id TEXT NOT NULL REFERENCES accounts_v11(account_id),
 source_id TEXT NOT NULL CHECK(length(source_id)=39),
 provider TEXT NOT NULL CHECK(provider IN ('apple-export','healthkit','health-connect')),
 label TEXT NOT NULL CHECK(length(label) BETWEEN 1 AND 80),
 metrics_json TEXT NOT NULL,
 grant_revision INTEGER NOT NULL CHECK(grant_revision>0),
 grant_expires_ms INTEGER NOT NULL CHECK(grant_expires_ms>0),
 revoked_ms INTEGER CHECK(revoked_ms IS NULL OR revoked_ms>0),
 revision INTEGER NOT NULL DEFAULT 0 CHECK(revision>=0),
 envelope TEXT,
 PRIMARY KEY(account_id,source_id),
 CHECK((revision=0 AND envelope IS NULL) OR (revision>0 AND envelope IS NOT NULL AND length(envelope) BETWEEN 1 AND 500000))
);
