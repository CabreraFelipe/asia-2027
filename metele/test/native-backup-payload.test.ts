import { describe, expect, it } from "vitest";
import { NATIVE_SNAPSHOT_TABLES, NATIVE_SNAPSHOT_VERSION, SnapshotError, type NativeSnapshot, type SnapshotRow } from "../shared/native-backup-snapshot";
import { encodeNativeBackup, readNativeBackup } from "../shared/native-backup-payload";
import { encodeNativeArchive } from "../shared/native-backup-archive";
import { NativeCryptoError } from "../shared/native-backup-crypto";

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

describe("native backup payload", () => {
  it("round-trips records and preserves separate photos with identical bytes", async () => {
    const s = await withPhotos();
    const parts = await collect(encodeNativeBackup(s, photos, phrase));
    const received: { id: string; bytes: Uint8Array<ArrayBuffer> }[] = [];
    const result = await readNativeBackup(new Blob(parts), phrase, async (meta, bytes) => { received.push({ id: meta.id, bytes }); });
    expect(result).toEqual(s);
    expect(received).toEqual(photos);
  });
  it("supports accounts without photos", async () => {
    const s = fixture();
    const parts = await collect(encodeNativeBackup(s, [], phrase));
    expect(await readNativeBackup(new Blob(parts), phrase, async () => { throw new Error("unexpected photo"); })).toEqual(s);
  });
  it("rejects missing, extra, reordered or changed photos during encoding", async () => {
    const s = await withPhotos();
    for (const input of [photos.slice(0, 1), [...photos, photos[0]!], [...photos].reverse(), [{ id: "a", bytes: new Uint8Array([4, 3, 2, 1]) }, photos[1]!]]) {
      await expect(collect(encodeNativeBackup(s, input, phrase))).rejects.toThrow(SnapshotError);
    }
  });
  it("rejects authenticated but semantically incomplete or mismatched content", async () => {
    const s = await withPhotos();
    const json = new TextEncoder().encode(JSON.stringify(s));
    const header = new Uint8Array(12);
    header.set(new TextEncoder().encode("METDATA1"));
    new DataView(header.buffer).setUint32(8, json.length);
    for (const chunks of [[header, json, photo], [header, json, new Uint8Array([4, 3, 2, 1]), photo], [header, json, photo, photo, photo]]) {
      const parts = await collect(encodeNativeArchive(chunks, phrase));
      await expect(readNativeBackup(new Blob(parts), phrase, ignore)).rejects.toThrow(SnapshotError);
    }
  });
  it("rejects malformed UTF-8 even if replacement characters would produce valid JSON", async () => {
    const s = fixture();
    s.tables.users[0]!.preferred_name = "X";
    const json = new TextEncoder().encode(JSON.stringify(s));
    const position = json.indexOf(88);
    expect(position).toBeGreaterThan(0);
    json[position] = 255;
    const header = new Uint8Array(12);
    header.set(new TextEncoder().encode("METDATA1"));
    new DataView(header.buffer).setUint32(8, json.length);
    const parts = await collect(encodeNativeArchive([header, json], phrase));
    await expect(readNativeBackup(new Blob(parts), phrase, ignore)).rejects.toThrow(SnapshotError);
  });
  it("never returns a snapshot if the encrypted end is missing or staging fails", async () => {
    const s = await withPhotos();
    const parts = await collect(encodeNativeBackup(s, photos, phrase));
    await expect(readNativeBackup(new Blob(parts.slice(0, -1)), phrase, ignore)).rejects.toThrow(NativeCryptoError);
    await expect(readNativeBackup(new Blob(parts), phrase, async () => { throw new Error("stage failed"); })).rejects.toThrow("stage failed");
  });
});

it("reads a genuinely encrypted v1 archive without inventing a numerical weight and round-trips v3",async()=>{
  const current=fixture();
  current.tables.goals.push(row("goals",{id:"old",title:"Meta anterior",kind:"Peso corporal",target:"Bajar 10 kg",status:"Activa",is_primary:1,created_at:1796083200123}));
  const old={version:"metele-native-snapshot-v1",tables:{...current.tables,goals:current.tables.goals.map(g=>Object.fromEntries(Object.entries(g).filter(([k])=>k!=="target_weight_kg"))),workout_sets:current.tables.workout_sets.map(({exercise_id,measurement,...r})=>r),routine_items:current.tables.routine_items.map(({exercise_id,tracking,...r})=>r)}};
  const json=new TextEncoder().encode(JSON.stringify(old)),header=new Uint8Array(12);
  header.set(new TextEncoder().encode("METDATA1"));
  new DataView(header.buffer).setUint32(8,json.length);
  const encrypted=await collect(encodeNativeArchive([header,json],phrase));
  const normalized=await readNativeBackup(new Blob(encrypted),phrase,ignore);
  expect(normalized).toEqual(current);
  expect(normalized.tables.goals[0]).toMatchObject({target:"Bajar 10 kg",target_weight_kg:null});
  normalized.tables.goals[0]!.target_weight_kg=74.5;
  expect(await readNativeBackup(new Blob(await collect(encodeNativeBackup(normalized,[],phrase))),phrase,ignore)).toEqual(normalized);
});
