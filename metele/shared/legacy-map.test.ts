import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BackupError, decryptBackup } from "./backup-crypto";
import { importRequest } from "./import-schema";
import { mapPayload } from "./legacy-map";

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
