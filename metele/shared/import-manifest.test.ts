import { describe, expect, it } from "vitest";
import { sha256Hex } from "./backup-crypto";
import { fullImportRequest, type PhotoUpload } from "./import-schema";
import { mapFullPayload } from "./legacy-map";
import { buildImportManifest, identifyPhoto, manifestIdentity, photoIdentity, recordsIdentity } from "./import-manifest";

const photo: PhotoUpload = { kind: "progress", date: "2026-12-01", view: "Frente", exerciseName: null, dataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=" };
const records = (weight = 80, fileSha256 = "a".repeat(64)) => fullImportRequest.parse({
  format: "asia84-portable-v1", fileSha256,
  ...mapFullPayload({ legacy: { body: { "2026-12-01": { weight } }, diet: {}, work: {}, settings: {} } }).request,
});

describe("versioned mapped import manifest", () => {
  it("binds mapped values, not the declared raw-file hash or object key order", async () => {
    const a = records();
    const original = await recordsIdentity(a);
    expect(await recordsIdentity(records(80, "b".repeat(64)))).toBe(original);
    const reordered = Object.fromEntries(Object.entries(a).reverse()) as typeof a;
    expect(await recordsIdentity(reordered)).toBe(original);
    expect(await recordsIdentity(records(81))).not.toBe(original);
    const changed = structuredClone(a);
    changed.blobs[0]!.value += " ";
    expect(await recordsIdentity(changed)).not.toBe(original);
  });

  it("keeps the 046 slot hash exactly compatible", async () => {
    const raw = Uint8Array.from(atob(photo.dataUrl.split(",")[1]!), (ch) => ch.charCodeAt(0));
    const sha = [...new Uint8Array(await crypto.subtle.digest("SHA-256", raw))].map((b) => b.toString(16).padStart(2, "0")).join("");
    expect(await identifyPhoto(photo)).toBe(await sha256Hex(JSON.stringify([photo.kind, photo.date, photo.view, photo.exerciseName, sha, "image/png", raw.length])));
    expect(await identifyPhoto(photo)).toBe(await photoIdentity(photo, sha, "image/png", raw.length));
    expect(await identifyPhoto({ ...photo, view: "Perfil" })).not.toBe(await identifyPhoto(photo));
    await expect(identifyPhoto({ ...photo, dataUrl: "data:image/png;base64,AAAA" })).rejects.toThrow("La foto no es válida.");
  });

  it("binds order, multiplicity, and completeness of photos to the records", async () => {
    const other = { ...photo, date: "2026-12-02" };
    const req = records();
    const original = await buildImportManifest(req, [photo, other, photo]);
    expect(original.photoIdentities).toHaveLength(3);
    expect(original.photoIdentities[0]).toBe(original.photoIdentities[2]);
    expect(original.manifestSha256).toBe(await manifestIdentity(original.recordsSha256, original.photoIdentities));
    for (const changed of [[other, photo, photo], [photo, other], [photo, photo, photo], []]) {
      expect((await buildImportManifest(req, changed)).manifestSha256).not.toBe(original.manifestSha256);
    }
    expect((await buildImportManifest(records(81), [photo, other, photo])).manifestSha256).not.toBe(original.manifestSha256);
  });
});
