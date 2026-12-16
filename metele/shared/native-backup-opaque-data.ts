import { SnapshotError, type NativeSnapshot } from "./native-backup-snapshot";

// V10.6 inspected opaque diary fields for credential keys. The later legacy
// importer accepts arbitrary JSON strings; restore the fail-closed check for
// native backup. This is a conservative screen, not a secret detector for prose.
const forbiddenKey = /token|secret|password|passphrase|api.?key|authorization|vapid|credential|private.?key/i;
const unsafeKey = (key: string) => ["__proto__", "constructor", "prototype"].includes(key) || forbiddenKey.test(key);
const knownCoach = new Set(["asia-coach-v50","asia-coach-memory-v55","asia-chat-v4","asia-weekly-ai-v4"]);
export class NativeOpaqueDataError extends SnapshotError {}
const invalid = () => new NativeOpaqueDataError("Hay datos antiguos que podrían contener claves de acceso o no se pueden revisar. No se completó el respaldo. Conservá tus datos originales.");

export function checkNativeOpaqueData(snapshot: NativeSnapshot) {
  let visited = 0;
  function parse(raw: string): unknown {
    try { return JSON.parse(raw); } catch { throw invalid(); }
  }
  function scan(value: unknown, depth = 0) {
    if (++visited > 300_000 || depth > 24) throw invalid();
    if (value === null || typeof value === "boolean") return;
    if (typeof value === "number") {
      if (!Number.isFinite(value)) throw invalid();
      return;
    }
    if (typeof value === "string") {
      // Explicit credential-like strings only. No arbitrary hex/hash blocking.
      if (/^\s*Bearer\s+\S+/i.test(value) || /-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(value) || /^sk-[A-Za-z0-9_-]{12,}$/.test(value)) throw invalid();
      return;
    }
    if (typeof value !== "object") throw invalid();
    for (const [key, child] of Object.entries(value)) {
      if (unsafeKey(key)) throw invalid();
      // Original coach844 values are JSON serialized inside the outer JSON.
      if (knownCoach.has(key) && typeof child === "string") scan(parse(child), depth + 1);
      else scan(child, depth + 1);
    }
  }
  for (const row of snapshot.tables.legacy_blobs) {
    if (typeof row.key !== "string" || unsafeKey(row.key) || typeof row.value !== "string") throw invalid();
    scan(parse(row.value));
  }
  for (const [table, fields] of [
    ["daily_logs", ["checkin","extra"]],
    ["workout_sessions", ["extra"]],
    ["saved_foods", ["data"]],
    ["user_settings", ["prefs"]],
    ["imports", ["counts"]],
  ] as const) {
    for (const row of snapshot.tables[table]) for (const field of fields) {
      const value = row[field];
      if (value === null) continue;
      if (typeof value !== "string") throw invalid();
      scan(parse(value));
    }
  }
}
