import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { decryptBackup, sha256Hex } from "../shared/backup-crypto";
import { mapFullPayload } from "../shared/legacy-map";
import { fullImportRequest, type PhotoUpload } from "../shared/import-schema";
import { buildImportManifest } from "../shared/import-manifest";
import edge from "../tools/backup-fixtures/out/edge.json";
import full from "../tools/backup-fixtures/out/full.json";
import manifest from "../tools/backup-fixtures/out/manifest.json";
import { app } from "../worker/index";
import { captureNativeSnapshot } from "../worker/native-backup-snapshot";
import { captureNativePhotos } from "../worker/native-backup-photos";

const ORIGIN = "http://localhost";
let n = 0;
async function login() {
  const res = await app.request(`${ORIGIN}/api/auth/dev`, { method: "POST", headers: { Origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify({ email: `full-${++n}@test.example` }) }, env);
  const cookie = res.headers.get("set-cookie")!.split(";")[0]!;
  return (path: string, init: RequestInit = {}) =>
    app.request(`${ORIGIN}${path}`, { ...init, headers: { cookie, Origin: ORIGIN, "content-type": "application/json", ...init.headers } }, env);
}

const count = async (sql: string, userEmail: string) =>
  (await env.DB.prepare(`SELECT count(*) AS n FROM ${sql} WHERE user_id = (SELECT id FROM users WHERE email = ?)`).bind(userEmail).first<{ n: number }>())!.n;

describe.each([["full", full], ["edge", edge]] as const)("V10.6 fixture %s end to end", (name, envelope) => {
  it("decrypts, imports everything and keeps it after a re-import", async () => {
    const f = manifest.fixtures[name];
    const text = JSON.stringify(envelope);
    const mapped = mapFullPayload(await decryptBackup(text, f.passphrase));
    const api = await login();
    const email = `full-${n}@test.example`;
    for (const p of mapped.photos) expect((await api("/api/photos", { method: "POST", body: JSON.stringify(p) })).status).toBe(200);
    const res = await api("/api/import", { method: "POST", body: JSON.stringify({ format: "asia84-portable-v1", fileSha256: await sha256Hex(text), ...mapped.request }) });
    expect(res.status).toBe(200);

    expect(await count("body_measurements", email)).toBe(f.counts.weights);
    expect(await count("daily_logs", email)).toBe(f.counts.dietDays);
    expect(await count("food_entries", email)).toBe(f.counts.foodEntries);
    expect(await count("workout_sessions", email)).toBe(f.counts.workoutSessions + f.counts.gymSessions);
    expect(await count("journal_entries", email)).toBe(f.counts.journalEntries);
    expect(await count("routines", email)).toBe(4 + f.counts.customRoutines + (f.counts.gymRoutines - 4));
    expect(await count("saved_foods", email)).toBe(f.counts.recipes + f.counts.favorites);
    expect(await count("photos", email)).toBe(mapped.photos.length);
    expect(mapped.photos.filter((p) => p.kind !== "exercise")).toHaveLength(f.counts.photosLegacy + f.counts.photosBody);
    expect(await count("legacy_blobs", email)).toBeGreaterThan(0);

    // Uploading the same photos again and re-importing the same file changes nothing.
    for (const p of mapped.photos) expect(await (await api("/api/photos", { method: "POST", body: JSON.stringify(p) })).json()).toMatchObject({ already: true });
    const again = await api("/api/import", { method: "POST", body: JSON.stringify({ format: "asia84-portable-v1", fileSha256: await sha256Hex(text), ...mapped.request }) });
    expect(await again.json()).toMatchObject({ already: true });
    expect(await count("food_entries", email)).toBe(f.counts.foodEntries);
  }, 60_000);
});

describe("photos are private", () => {
  it("another account cannot list or fetch them", async () => {
    const a = await login();
    const b = await login();
    const px = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
    const { id } = await (await a("/api/photos", { method: "POST", body: JSON.stringify({ kind: "progress", date: "2026-12-01", view: "Frente", exerciseName: null, dataUrl: px }) })).json<{ id: string }>();
    expect((await a(`/api/photos/${id}`)).status).toBe(200);
    expect((await b(`/api/photos/${id}`)).status).toBe(404);
    expect(await (await b("/api/photos")).json()).toEqual({ photos: [] });
  });
});


describe("photo upload integrity", () => {
  const px = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
  const payload = { kind: "progress", date: "2026-12-01", view: "Frente", exerciseName: null, dataUrl: px };

  it("rejects wrong MIME, malformed base64 and truncated files without storing rows", async () => {
    const api = await login();
    for (const dataUrl of [px.replace("image/png", "image/jpeg"), "data:image/png;base64,A", "data:image/png;base64,AAAA", px.slice(0, -8)]) {
      expect((await api("/api/photos", { method: "POST", body: JSON.stringify({ ...payload, dataUrl }) })).status).toBe(400);
    }
    expect(await (await api("/api/photos")).json()).toEqual({ photos: [] });
  });

  it("limits oversized requests before JSON parsing", async () => {
    const api = await login();
    expect((await api("/api/photos", { method: "POST", body: "x".repeat(6 * 1024 * 1024 + 1) })).status).toBe(413);
    expect(await (await api("/api/photos")).json()).toEqual({ photos: [] });
  });

  it("repairs missing or damaged objects using the exact original bytes without duplicating records", async () => {
    const api = await login();
    const other = await login();
    const send = (view = payload.view) => api("/api/photos", { method: "POST", body: JSON.stringify({ ...payload, view }) });
    const first = await send();
    expect(first.status).toBe(200);
    const { id } = await first.json<{ id: string }>();
    const second = await send("Perfil");
    expect(second.status).toBe(200);
    const { id: secondId } = await second.json<{ id: string }>();
    expect(secondId).not.toBe(id);
    const snapshot = async () => (await env.DB.prepare("SELECT * FROM photos WHERE id IN (?,?) ORDER BY id").bind(id, secondId).all()).results;
    const before = await snapshot();
    const row = await env.DB.prepare("SELECT r2_key FROM photos WHERE id=?").bind(id).first<{ r2_key: string }>();
    const key = row!.r2_key;
    const original = Uint8Array.from(atob(px.split(",")[1]!), (ch) => ch.charCodeAt(0));
    const verify = async () => {
      for (const photoId of [id, secondId]) {
        const r = await api(`/api/photos/${photoId}`);
        expect(r.status).toBe(200);
        expect(new Uint8Array(await r.arrayBuffer())).toEqual(original);
      }
      expect(await snapshot()).toEqual(before);
      expect((await other(`/api/photos/${id}`)).status).toBe(404);
    };
    await env.PHOTOS.delete(key);
    expect((await api(`/api/photos/${id}`)).status).toBe(404);
    expect(await (await send()).json()).toMatchObject({ id, already: true, repaired: true });
    await verify();
    const damaged = original.slice();
    damaged[damaged.length - 1] = damaged[damaged.length - 1]! ^ 1;
    await env.PHOTOS.put(key, damaged, { httpMetadata: { contentType: "image/png" } });
    expect(await (await send("Perfil")).json()).toMatchObject({ id: secondId, already: true, repaired: true });
    await verify();
    await env.PHOTOS.put(key, original, { httpMetadata: { contentType: "application/octet-stream" } });
    expect(await (await send()).json()).toMatchObject({ id, already: true, repaired: true });
    await verify();
    expect(await (await send()).json()).toEqual({ id, already: true });
  });

  it("rejects contradictory photo metadata rather than claiming an unrelated object was imported", async () => {
    const api = await login();
    const send = () => api("/api/photos", { method: "POST", body: JSON.stringify(payload) });
    const { id } = await (await send()).json<{ id: string }>();
    await env.DB.prepare("UPDATE photos SET view=? WHERE id=?").bind("Otra", id).run();
    expect((await send()).status).toBe(409);
    expect((await env.DB.prepare("SELECT view FROM photos WHERE id=?").bind(id).first<{ view: string }>())?.view).toBe("Otra");
  });

  it("concurrent identical uploads converge on one id and preserve bytes", async () => {
    const api = await login();
    const send = () => api("/api/photos", { method: "POST", body: JSON.stringify(payload) });
    const responses = await Promise.all([send(), send()]);
    expect(responses.map((r) => r.status)).toEqual([200, 200]);
    const results = await Promise.all(responses.map((r) => r.json<{ id: string; already: boolean }>()));
    expect(results[0]!.id).toBe(results[1]!.id);
    expect(results.map((r) => r.already).sort()).toEqual([false, true]);
    const retrieved = await api(`/api/photos/${results[0]!.id}`);
    expect(retrieved.headers.get("cache-control")).toBe("no-store");
    expect(new Uint8Array(await retrieved.arrayBuffer())).toEqual(Uint8Array.from(atob(px.split(",")[1]!), (ch) => ch.charCodeAt(0)));
    expect((await (await api("/api/photos")).json<{ photos: unknown[] }>()).photos).toHaveLength(1);
  });
});

describe("durable import receipts", () => {
  const payload = async () => {
    const text = JSON.stringify(edge);
    const mapped = mapFullPayload(await decryptBackup(text, manifest.fixtures.edge.passphrase));
    return { format: "asia84-portable-v1", fileSha256: await sha256Hex(text), ...mapped.request };
  };

  it("returns only the authenticated account's original records receipt", async () => {
    const a = await login();
    const b = await login();
    const body = await payload();
    const url = `/api/import/${body.fileSha256}`;
    expect(await (await a(url)).json()).toEqual({ receipt: null });
    expect((await a("/api/import/not-a-hash")).status).toBe(400);
    const saved = await a("/api/import", { method: "POST", body: JSON.stringify(body) });
    expect(saved.status).toBe(200);
    const report = await saved.json<{ counts: Record<string, number> }>();
    const found = await a(url);
    expect(found.headers.get("cache-control")).toBe("no-store");
    expect(await found.json()).toEqual({ receipt: { counts: report.counts } });
    expect(await (await b(url)).json()).toEqual({ receipt: null });
    expect((await app.request(ORIGIN + url, {}, env)).status).toBe(401);
  });

  it("concurrent imports of the same file return one original receipt and preserve rows", async () => {
    const a = await login();
    const email = `full-${n}@test.example`;
    const body = await payload();
    const send = () => a("/api/import", { method: "POST", body: JSON.stringify(body) });
    const responses = await Promise.all([send(), send()]);
    expect(responses.map((r) => r.status)).toEqual([200, 200]);
    const reports = await Promise.all(responses.map((r) => r.json<{ already: boolean; counts: Record<string, number> }>()));
    expect(reports.map((r) => r.already).sort()).toEqual([false, true]);
    expect(reports[0]!.counts).toEqual(reports[1]!.counts);
    expect(await count("imports", email)).toBe(1);
    expect(await count("body_measurements", email)).toBe(body.bodies.length);
    expect(await count("food_entries", email)).toBe(body.dailyLogs.reduce((sum, day) => sum + day.foods.length, 0));
    expect(await count("legacy_blobs", email)).toBe(body.blobs.length);
  });
});

describe("durable backup photo progress", () => {
  const px = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
  const fileSha256 = "a".repeat(64);
  const path = `/api/import/${fileSha256}/photos`;
  const photo = { kind: "progress", date: "2026-12-01", view: "Frente", exerciseName: null, dataUrl: px };

  it("records each slot only after successful upload, without crossing account boundaries", async () => {
    const a = await login();
    const b = await login();
    const send = (position: number, total = 2, value = photo) => a("/api/photos", { method: "POST", body: JSON.stringify({ ...value, importContext: { fileSha256, total, position } }) });
    expect(await (await a(path)).json()).toEqual({ progress: null });
    expect((await send(0, 2, { ...photo, dataUrl: "data:image/png;base64,AAAA" })).status).toBe(400);
    expect(await (await a(path)).json()).toEqual({ progress: null });
    expect((await send(2)).status).toBe(400);
    const first = await send(0);
    expect(first.status).toBe(200);
    const { id } = await first.json<{ id: string }>();
    expect(await (await a(path)).json()).toEqual({ progress: { total: 2, confirmed: 1 } });
    expect(await (await b(path)).json()).toEqual({ progress: null });
    expect((await app.request(ORIGIN + path, {}, env)).status).toBe(401);
    expect((await a(path)).headers.get("cache-control")).toBe("no-store");
    expect((await send(0, 2, { ...photo, view: "Perfil" })).status).toBe(409);
    expect((await send(1, 3)).status).toBe(409);
    expect((await (await a("/api/photos")).json<{ photos: unknown[] }>()).photos).toHaveLength(1);
    const second = await send(1);
    expect(await second.json()).toMatchObject({ id, already: true });
    expect(await (await a(path)).json()).toEqual({ progress: { total: 2, confirmed: 2 } });
    expect(await (await a(`/api/import/${fileSha256}`)).json()).toEqual({ receipt: null });
  });

  it("an unconfirmed claim is not counted and concurrent exact retries confirm a single slot", async () => {
    const api = await login();
    const send = () => api("/api/photos", { method: "POST", body: JSON.stringify({ ...photo, importContext: { fileSha256, total: 1, position: 0 } }) });
    const first = await send();
    expect(first.status).toBe(200);
    const { id } = await first.json<{ id: string }>();
    await env.DB.prepare("UPDATE import_photo_progress SET photo_id=NULL WHERE photo_id=?").bind(id).run();
    expect(await (await api(path)).json()).toEqual({ progress: { total: 1, confirmed: 0 } });
    const row = await env.DB.prepare("SELECT r2_key FROM photos WHERE id=?").bind(id).first<{ r2_key: string }>();
    await env.PHOTOS.delete(row!.r2_key);
    const replies = await Promise.all([send(), send()]);
    expect(replies.map((r) => r.status)).toEqual([200, 200]);
    for (const r of replies) expect(await r.json()).toMatchObject({ id, already: true });
    expect(await (await api(path)).json()).toEqual({ progress: { total: 1, confirmed: 1 } });
    expect((await api(`/api/photos/${id}`)).status).toBe(200);
    expect((await (await api("/api/photos")).json<{ photos: unknown[] }>()).photos).toHaveLength(1);
  });
});

describe("bound import manifest API", () => {
  const photo: PhotoUpload = { kind: "progress", date: "2026-12-01", view: "Frente", exerciseName: null, dataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=" };
  const req = (weight = 80) => fullImportRequest.parse({ format: "asia84-portable-v1", fileSha256: "d".repeat(64), ...mapFullPayload({ legacy: { body: { "2026-12-01": { weight } }, diet: {}, work: {}, settings: {} } }).request });
  const send = (api: Awaited<ReturnType<typeof login>>, path: string, value: unknown) => api(path, { method: "POST", body: JSON.stringify(value) });

  it("binds records and photos; rejects bypasses, altered content and missing slots", async () => {
    const a = await login(), b = await login();
    const input = req();
    const path = `/api/import/${input.fileSha256}/manifest`;
    const manifest = await buildImportManifest(input, [photo]);
    expect((await send(a, path, { ...manifest, manifestSha256: "0".repeat(64) })).status).toBe(409);
    expect(await (await send(a, path, manifest)).json()).toEqual({ mode: "bound", manifestSha256: manifest.manifestSha256 });
    expect((await send(a, path, await buildImportManifest(req(90), [photo]))).status).toBe(409);
    expect((await send(a, "/api/import", input)).status).toBe(409);
    const linked = { ...input, manifestSha256: manifest.manifestSha256 };
    expect((await send(a, "/api/import", linked)).status).toBe(409);
    const context = { fileSha256: input.fileSha256, total: 1, position: 0 };
    expect((await send(a, "/api/photos", { ...photo, view: "Perfil", importContext: context })).status).toBe(409);
    expect((await send(a, "/api/photos", { ...photo, importContext: { ...context, total: 2 } })).status).toBe(409);
    expect((await (await a("/api/photos")).json<{ photos: unknown[] }>()).photos).toHaveLength(0);
    expect((await send(a, "/api/photos", { ...photo, importContext: context })).status).toBe(200);
    expect((await send(a, "/api/import", { ...req(90), manifestSha256: manifest.manifestSha256 })).status).toBe(409);
    expect((await send(b, "/api/import", linked)).status).toBe(409);
    const saved = await send(a, "/api/import", linked);
    expect(saved.status).toBe(200);
    const report = await saved.json<{ counts: Record<string, number> }>();
    expect(await (await a(`/api/import/${input.fileSha256}`)).json()).toEqual({ receipt: { counts: report.counts, manifestSha256: manifest.manifestSha256 } });
    expect(await (await send(a, "/api/import", linked)).json()).toEqual({ already: true, counts: report.counts });
    expect((await send(a, "/api/import", input)).status).toBe(409);
    expect((await send(a, "/api/import", { ...req(90), manifestSha256: manifest.manifestSha256 })).status).toBe(409);
    expect(await (await a("/api/history")).json()).toMatchObject({ bodies: [{ date: "2026-12-01", weight: 80 }] });
    expect(await (await b("/api/history")).json()).toEqual({ bodies: [], workouts: [] });
  });

  it("does not retrofit a manifest onto historical receipts and supports zero photos", async () => {
    const a = await login(), b = await login();
    const input = req(), path = `/api/import/${input.fileSha256}/manifest`, manifest = await buildImportManifest(input, []);
    expect((await send(a, "/api/import", input)).status).toBe(200);
    expect(await (await send(a, path, manifest)).json()).toEqual({ mode: "historical" });
    expect((await send(a, "/api/import", { ...input, manifestSha256: manifest.manifestSha256 })).status).toBe(409);
    const same = await Promise.all([send(b, path, manifest), send(b, path, manifest)]);
    expect(same.map((r) => r.status)).toEqual([200, 200]);
    for (const r of same) expect(await r.json()).toEqual({ mode: "bound", manifestSha256: manifest.manifestSha256 });
    expect((await send(b, "/api/import", { ...input, manifestSha256: manifest.manifestSha256 })).status).toBe(200);
  });
});

describe("native backup verified photo capture", () => {
  const photo = { kind: "progress", date: "2026-12-01", view: "Frente", exerciseName: null, dataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=" };
  const seed = async () => {
    const api = await login();
    const { userId } = await (await api("/api/me")).json<{ userId: string }>();
    for (const view of ["Frente", "Perfil"]) {
      expect((await api("/api/photos", { method: "POST", body: JSON.stringify({ ...photo, view }) })).status).toBe(200);
    }
    return { api, userId, snapshot: await captureNativeSnapshot(env.DB, userId) };
  };

  it("preserves logical multiplicity with exact bytes and no R2 path in the output", async () => {
    const { userId, snapshot } = await seed();
    const original = Uint8Array.from(atob(photo.dataUrl.split(",")[1]!), c => c.charCodeAt(0));
    const ids: string[] = [];
    const result = await captureNativePhotos(env, userId, snapshot, async (meta, bytes) => {
      ids.push(meta.id);
      expect(Object.keys(meta).sort()).toEqual(["bytes", "content_type", "id", "sha256"]);
      expect(bytes).toEqual(original);
    });
    expect(result).toEqual({ photos: 2, totalBytes: 2 * original.length });
    expect(new Set(ids).size).toBe(2);
  });

  it("rejects missing, corrupt or foreign objects without emitting their bytes", async () => {
    const { userId, snapshot } = await seed();
    const other = await login();
    const { userId: otherId } = await (await other("/api/me")).json<{ userId: string }>();
    let emitted = 0;
    const consume = async () => { emitted++; };
    await expect(captureNativePhotos(env, otherId, snapshot, consume)).rejects.toThrow("no pertenece a esta cuenta");
    const row = await env.DB.prepare("SELECT r2_key FROM photos WHERE user_id=? LIMIT 1").bind(userId).first<{ r2_key: string }>();
    await env.PHOTOS.delete(row!.r2_key);
    await expect(captureNativePhotos(env, userId, snapshot, consume)).rejects.toThrow("Falta un archivo");
    const damaged = Uint8Array.from(atob(photo.dataUrl.split(",")[1]!), c => c.charCodeAt(0));
    damaged[damaged.length - 1] = damaged[damaged.length - 1]! ^ 1;
    await env.PHOTOS.put(row!.r2_key, damaged, { httpMetadata: { contentType: "image/png" } });
    await expect(captureNativePhotos(env, userId, snapshot, consume)).rejects.toThrow("verificación de integridad");
    expect(emitted).toBe(0);
  });

  it("exports only verified photo bytes for the authenticated expected account", async () => {
    const { api, userId, snapshot } = await seed();
    const other = await login();
    const { userId: otherId } = await (await other("/api/me")).json<{ userId: string }>();
    const path = "/api/backup/native/photo/" + snapshot.tables.photos[0]!.id;
    expect((await api(path)).status).toBe(409);
    expect((await api(path, { headers: { "x-metele-account": otherId } })).status).toBe(409);
    expect((await other(path, { headers: { "x-metele-account": otherId } })).status).toBe(404);
    const response = await api(path, { headers: { "x-metele-account": userId } });
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("content-type")).toBe("image/png");
    const original = Uint8Array.from(atob(photo.dataUrl.split(",")[1]!), c => c.charCodeAt(0));
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(original);
    const row = await env.DB.prepare("SELECT r2_key FROM photos WHERE user_id=? LIMIT 1").bind(userId).first<{ r2_key: string }>();
    const damaged = original.slice();
    damaged[damaged.length - 1] = damaged[damaged.length - 1]! ^ 1;
    await env.PHOTOS.put(row!.r2_key, damaged, { httpMetadata: { contentType: "image/png" } });
    expect((await api(path, { headers: { "x-metele-account": userId } })).status).toBe(409);
    await env.PHOTOS.delete(row!.r2_key);
    expect((await api(path, { headers: { "x-metele-account": userId } })).status).toBe(409);
  });

  it("rejects completion if the account changes during extraction", async () => {
    const { userId, snapshot } = await seed();
    await expect(captureNativePhotos(env, userId, snapshot, async () => {
      await env.DB.prepare("UPDATE users SET preferred_name=? WHERE id=?").bind("Cambio concurrente",userId).run();
    })).rejects.toThrow("Tus datos cambiaron");
  });
});
