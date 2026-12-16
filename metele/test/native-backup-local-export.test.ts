import { describe, expect, it } from "vitest";
import { NATIVE_SNAPSHOT_TABLES, NATIVE_SNAPSHOT_VERSION, SnapshotError, type NativeSnapshot, type SnapshotRow } from "../shared/native-backup-snapshot";
import { readNativeBackup } from "../shared/native-backup-payload";
import { buildNativeBackup } from "../shared/native-backup-local-export";

function row(table: keyof NativeSnapshot["tables"], fields: SnapshotRow = {}): SnapshotRow {
  const spec = NATIVE_SNAPSHOT_TABLES.find((item) => item.table === table)!;
  return { ...Object.fromEntries(spec.columns.map((key) => [key, null])), ...fields };
}

function fixture(): NativeSnapshot {
  const tables: NativeSnapshot["tables"] = {
    audit_log: [],
    body_measurements: [],
    coach_proposals: [],
    daily_logs: [],
    exercises: [],
    food_entries: [],
    goals: [],
    health_daily: [],
    imports: [],
    journal_entries: [],
    legacy_blobs: [],
    nutrition_plans: [],
    photos: [],
    routine_items: [],
    routines: [],
    saved_foods: [],
    user_settings: [],
    users: [],
    workout_sessions: [],
    workout_sets: [],
    workout_receipts: [],
    import_photo_attempts: [],
    import_photo_progress: [],
    import_manifests: [],
  };
  tables.users.push(row("users", { preferred_name: "Prueba" }));
  tables.workout_sessions.push(row("workout_sessions", { id: "s1", duration_sec: 0, extra: '{"test": 1.25}' }));
  tables.workout_sets.push(row("workout_sets", { id: "set1", session_id: "s1", kg: 12.75, rir: null }));
  return { version: NATIVE_SNAPSHOT_VERSION, tables };
}


const phrase = "frase sintética de respaldo";
const photo = new Uint8Array([1, 2, 3, 4]);
async function withPhotos() {
  const s = fixture();
  const sha256 = [...new Uint8Array(await crypto.subtle.digest("SHA-256", photo))].map(b => b.toString(16).padStart(2, "0")).join("");
  s.tables.photos.push(row("photos", { id: "a", sha256, bytes: photo.length, content_type: "image/png", view: "front" }));
  s.tables.photos.push(row("photos", { id: "b", sha256, bytes: photo.length, content_type: "image/png", view: "side" }));
  return s;
}
async function collect(parts: AsyncIterable<Uint8Array<ArrayBuffer>>) {
  const result: Uint8Array<ArrayBuffer>[] = [];
  for await (const p of parts) result.push(p);
  return result;
}
const photos = [{ id: "a", bytes: photo }, { id: "b", bytes: photo }];
const ignore = async () => {};


describe("local native backup orchestration", () => {
  it("returns an encrypted complete Blob only after a second matching capture", async () => {
    const s = await withPhotos();
    const calls: string[] = [];
    const blob = await buildNativeBackup({
      snapshot: async () => { calls.push("snapshot"); return s; },
      photo: async (id, size, type) => {
        calls.push(id);
        expect(size).toBe(photo.length);
        expect(type).toBe("image/png");
        return photo;
      },
    }, phrase);
    expect(calls).toEqual(["snapshot", "a", "b", "snapshot"]);
    const received: string[] = [];
    expect(await readNativeBackup(blob, phrase, async (meta, bytes) => {
      received.push(meta.id);
      expect(bytes).toEqual(photo);
    })).toEqual(s);
    expect(received).toEqual(["a", "b"]);
  });
  it("detects changes even without photos or when the source mutates the same object", async () => {
    const s = fixture();
    let calls = 0;
    await expect(buildNativeBackup({
      snapshot: async () => {
        if (++calls === 2) s.tables.users[0]!.preferred_name = "Cambio";
        return s;
      },
      photo: async () => { throw new Error("unexpected photo"); },
    }, phrase)).rejects.toThrow("Tus datos cambiaron");
    expect(calls).toBe(2);
  });
  it("rejects missing or damaged photos and cancellation before completion", async () => {
    const s = await withPhotos();
    await expect(buildNativeBackup({
      snapshot: async () => s,
      photo: async () => { throw new Error("missing photo"); },
    }, phrase)).rejects.toThrow("missing photo");
    await expect(buildNativeBackup({
      snapshot: async () => s, photo: async () => new Uint8Array([4, 3, 2, 1]),
    }, phrase)).rejects.toThrow(SnapshotError);
    const controller = new AbortController();
    await expect(buildNativeBackup({
      snapshot: async () => s,
      photo: async () => { controller.abort(); return photo; },
    }, phrase, controller.signal)).rejects.toThrow("Cancelaste");
  });
  it("rejects an oversized declared export before requesting photos", async () => {
    const s = fixture();
    for (let i = 0; i < 9; i++) s.tables.photos.push(row("photos", {
      id: String(i), bytes: 4 * 1024 * 1024, content_type: "image/png", sha256: "a".repeat(64),
    }));
    let requests = 0;
    await expect(buildNativeBackup({
      snapshot: async () => s, photo: async () => { requests++; return photo; },
    }, phrase)).rejects.toThrow("demasiado grande");
    expect(requests).toBe(0);
  });
});
