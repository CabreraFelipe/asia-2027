-- Proposed; excluded from deployment manifest. No implicit enrollment.
CREATE TABLE coach_grants_v12 (
 account_id TEXT PRIMARY KEY NOT NULL REFERENCES accounts_v11(account_id),
 granted_ms INTEGER NOT NULL CHECK(granted_ms>0),
 expires_ms INTEGER NOT NULL CHECK(expires_ms>granted_ms),
 revoked_ms INTEGER CHECK(revoked_ms IS NULL OR revoked_ms>=granted_ms)
);
