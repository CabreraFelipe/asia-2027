import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { NATIVE_SNAPSHOT_TABLES, NATIVE_SNAPSHOT_VERSION } from "../shared/native-backup-snapshot";

// Every exclusion is deliberate. Do not add an exclusion simply to make
// a new migration pass. New data needs an export AND restore policy.
const omitted: Record<string, readonly string[]> = {
  audit_log: ["id", "user_id", "detail"], // detail remains pending security classification
  users: ["id", "email", "google_sub", "name", "created_at"], // identity, not preferences
  photos: ["user_id", "r2_key", "upload_key"], // destination-owned paths and derived keys
};
const excluded: Record<string, readonly string[]> = {
  coach_events: ["proposal_id","user_id","domain","event","actor","created_at"], // source-account operational transitions, no transferable authority; proposals and their final values remain in snapshot
  sessions: ["token_hash", "user_id", "expires_at", "created_at"],
  health_tokens: ["user_id", "token_hash", "created_at"],
  coach_context_revisions: ["user_id","revision"], // operational freshness token, not transferable
  coach_proposal_versions: ["id","user_id","version","domain","origin","context_revision","context_day","consent_revision","operation_id","applied_revision","previous_source","previous_prefs_null"], // active write authorization and undo receipt, never transferred
  coach_daily_usage: ["day", "attempts"], // anonymous aggregate operational consumption
  coach_attempts: ["id", "user_id", "day", "request_key", "state", "created_at"], // operational quota/idempotency, never restored
  coach_consent: ["user_id", "revision", "profile", "weight", "nutrition", "activity", "proposal_id"], // active permission, never transferred by backup
};
const infrastructure = new Set(["d1_migrations", "_cf_KV", "__drizzle_migrations", "sqlite_sequence"]);

describe("native backup schema coverage", () => {
  it("requires every application table in the migrated database to be classified", async () => {
    const result = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all<{ name: string }>();
    const actual = result.results.map(row => row.name).filter(name => !infrastructure.has(name));
    const expected = [...NATIVE_SNAPSHOT_TABLES.map(spec => spec.table), ...Object.keys(excluded)];
    expect(new Set(expected).size).toBe(expected.length);
    expect(actual.sort()).toEqual(expected.sort());
  });

  it("requires every persisted column to be included or explicitly excluded", async () => {
    for (const spec of NATIVE_SNAPSHOT_TABLES) {
      const result = await env.DB.prepare(`PRAGMA table_info("${spec.table}")`).all<{ name: string }>();
      const expected = [...spec.columns, ...(omitted[spec.table] ?? [spec.owner])];
      expect(new Set(expected).size, spec.table).toBe(expected.length);
      expect(result.results.map(row => row.name).sort(), spec.table).toEqual(expected.sort());
    }
    for (const [table, columns] of Object.entries(excluded)) {
      const result = await env.DB.prepare(`PRAGMA table_info("${table}")`).all<{ name: string }>();
      expect(result.results.map(row => row.name).sort(), table).toEqual([...columns].sort());
    }
    expect(NATIVE_SNAPSHOT_VERSION).toBe("metele-native-snapshot-v4");
  });
});
