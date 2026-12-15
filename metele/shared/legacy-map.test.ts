import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BackupError, decryptBackup, plainCopy } from "./backup-crypto";
import { fullImportRequest, importRequest } from "./import-schema";
import { mapFullPayload, mapPayload, restSec } from "./legacy-map";

const dir = new URL("../tools/backup-fixtures/out/", import.meta.url);
const manifest = JSON.parse(readFileSync(new URL("manifest.json", dir), "utf8"));
const fixtures = manifest.fixtures as Record<string, { passphrase: string; counts: Record<"weights" | "workoutSessions" | "workoutSets" | "gymSessions", number> }>;
const load = (name: string) => readFileSync(new URL(`${name}.json`, dir), "utf8");

describe.each(Object.entries(fixtures))("fixture %s", (name, f) => {
  it("decrypts and maps to the counts V10.6 reports", async () => {
    const mapped = mapPayload(await decryptBackup(load(name), f.passphrase));
    const classic = mapped.workouts.filter((w) => w.source === "classic");
    expect(mapped.counts.bodyDays).toBe(f.counts.weights);
    expect(classic).toHaveLength(f.counts.workoutSessions);
    expect(classic.flatMap((w) => w.sets).filter((s) => s.kind === "effective")).toHaveLength(f.counts.workoutSets);
    expect(mapped.counts.gymSessions).toBe(f.counts.gymSessions);
    // What the browser sends must pass the server's validation.
    expect(importRequest.safeParse({ format: "asia84-portable-v1", fileSha256: "0".repeat(64), bodies: mapped.bodies, workouts: mapped.workouts }).success).toBe(true);
  }, 30_000);
});

describe("bad input", () => {
  it("rejects a tampered file", async () => {
    await expect(decryptBackup(load("corrupt"), fixtures.small!.passphrase)).rejects.toBeInstanceOf(BackupError);
  }, 30_000);
  it("rejects a wrong passphrase", async () => {
    await expect(decryptBackup(load("small"), "frase-equivocada-123")).rejects.toThrow("La frase no coincide");
  }, 30_000);
  it("rejects a file that is not a backup", async () => {
    await expect(decryptBackup('{"hola":1}', "cualquier-frase-1")).rejects.toBeInstanceOf(BackupError);
  });
});

describe("PRO session copied into classic work (pro826)", () => {
  it("is imported once", () => {
    const pro = { id: "p1", name: "Torso", date: "2026-12-01", start: 0, finish: 60_000, entries: [{ name: "Press", series: [{ kg: 50, reps: 8, done: true }] }] };
    const legacy = { body: {}, work: { "2026-12-01_0": { ex: { Press: [{ kg: 50, reps: 8, done: true }] }, pro826: pro } } };
    const m = mapPayload({ legacy, gym: { sessions: [pro, { ...pro, id: "p2" }] } });
    expect(m.workouts.map((w) => w.legacyKey).sort()).toEqual(["2026-12-01_0", "pro:p2"]);
    expect(m.workouts.find((w) => w.legacyKey === "pro:p2")!.durationSec).toBe(60);
  });
});

describe.each(Object.entries(fixtures))("full mapping of fixture %s", (name, f) => {
  it("counts every area like V10.6 and validates", async () => {
    const c = (manifest.fixtures as Record<string, { counts: Record<string, number> }>)[name]!.counts;
    const m = mapFullPayload(await decryptBackup(load(name), f.passphrase));
    expect(m.counts).toMatchObject({ dietDays: c.dietDays, foodEntries: c.foodEntries, journalEntries: c.journalEntries, recipes: c.recipes, favorites: c.favorites });
    expect(m.photos.filter((p) => p.kind !== "exercise")).toHaveLength(c.photosLegacy! + c.photosBody!);
    const parsed = fullImportRequest.safeParse({ format: "asia84-portable-v1", fileSha256: "0".repeat(64), ...m.request });
    expect(parsed.success, JSON.stringify(parsed.error?.issues.slice(0, 3))).toBe(true);
    // Nothing silently dropped: classic workout extras survive validation.
    const withExtra = m.request.workouts.filter((w) => "extra" in w).length;
    expect(parsed.data!.workouts.filter((w) => w.extra).length).toBe(withExtra);
  }, 30_000);
});

it("carries the V10.6 coach kcal/protein targets into settings", () => {
  const payload = { legacy: { body: {}, diet: {}, work: {}, settings: { coachKcal50: "2100", coachProtein50: 160 } } };
  expect(mapFullPayload(payload).request.settings).toMatchObject({ kcalTarget: 2100, proteinTarget: 160 });
  expect(mapFullPayload({ legacy: { settings: { coachKcal50: 99999 } } }).request.settings.kcalTarget).toBeNull();
});

it("reads V10.6 rest ranges by their low end", () => {
  expect([restSec("2–3 min"), restSec("60–90 s"), restSec("2 min"), restSec(150), restSec("")]).toEqual([120, 60, 120, 150, null]);
});


describe("V10.6 plain Copia file", () => {
  const copy = {
    body: { "2026-12-01": { weight: 80.5 } },
    diet: {},
    work: {},
    settings: { height: 178 },
  };
  it("is recognised without a passphrase and maps like the encrypted backup's legacy part", () => {
    const payload = plainCopy(JSON.stringify(copy));
    expect(payload).toEqual({ legacy: copy });
    expect(mapFullPayload(payload).request.bodies).toHaveLength(1);
  });
  it("never mistakes an encrypted envelope or junk for a plain copy", () => {
    expect(plainCopy(JSON.stringify({ format: "asia84-encrypted-v1", salt: "", iv: "", cipher: "" }))).toBeNull();
    expect(plainCopy("no json")).toBeNull();
    expect(plainCopy(JSON.stringify({ body: {} }))).toBeNull();
  });
});


it("reports incompatible photo entries in all three legacy areas without counting empty optional photos", () => {
  const px = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
  const mapped = mapFullPayload({ legacy: {
    photos: { a: { img: px, date: "2026-12-01" }, b: { img: "data:image/gif;base64,AAAA" }, c: { view: "Frente" } },
    body: { "2026-12-01": { weight: 80, photo: null }, "2026-12-02": { weight: 80, photo: "broken" }, "2026-12-03": { weight: 80, photo: "" } },
    settings: { exercisePhotos104: { Press: px, Remo: 123, Otro: "" } },
  } });
  expect(mapped.photos).toHaveLength(2);
  expect(mapped.omittedPhotos).toBe(4);
  expect(mapped.counts.photos).toBe(2);
});
