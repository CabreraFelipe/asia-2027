import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { nativeExportSource, BackupTransportError } from "../shared/native-backup-transport";
import { buildNativeBackup } from "../shared/native-backup-local-export";
import { readNativeBackup } from "../shared/native-backup-payload";
import { login } from "./helpers";

const phrase = "frase sintética de respaldo";
const photo = { kind: "progress", date: "2026-12-01", view: "Frente", exerciseName: null, dataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=" };

describe("native backup transport", () => {
  it("builds and verifies a complete encrypted backup through authenticated local API requests", async () => {
    const a = await login("native-transport"), b = await login("other-transport");
    expect((await a.api("/api/photos", { method: "POST", body: JSON.stringify(photo) })).status).toBe(200);
    expect((await b.api("/api/photos", { method: "POST", body: JSON.stringify({ ...photo, view: "Perfil" }) })).status).toBe(200);
    const paths: string[] = [];
    const source = nativeExportSource(async (path, signal) => {
      paths.push(path);
      return a.api("/api" + path, { headers: { "x-metele-account": a.userId }, signal });
    });
    const file = await buildNativeBackup(source, phrase);
    const seen: string[] = [];
    const result = await readNativeBackup(file, phrase, async (meta, bytes) => {
      seen.push(meta.id);
      expect(bytes).toEqual(Uint8Array.from(atob(photo.dataUrl.split(",")[1]!), c => c.charCodeAt(0)));
    });
    expect(result.tables.photos).toHaveLength(1);
    expect(result.tables.photos[0]?.view).toBe("Frente");
    expect(paths).toEqual(["/backup/native/snapshot", "/backup/native/photo/" + seen[0], "/backup/native/snapshot"]);
    expect(paths.join(" ")).not.toContain(phrase);
  });

  it("rejects mismatched accounts and expired sessions", async () => {
    const a = await login("native-session-a"), b = await login("native-session-b");
    const wrong = nativeExportSource(async path => a.api("/api" + path, { headers: { "x-metele-account": b.userId } }));
    await expect(wrong.snapshot()).rejects.toMatchObject({ status: 409, code: "account_changed" });
    await a.api("/api/auth/logout", { method: "POST" });
    await expect(wrong.snapshot()).rejects.toMatchObject({ status: 401 });
  });

  it("rejects wrong MIME, short or oversized bodies and misleading lengths", async () => {
    const source = (body: Uint8Array<ArrayBuffer>, type: string, length?: string) => nativeExportSource(async () =>
      new Response(body, { headers: { "content-type": type, ...(length ? { "content-length": length } : {}) } }));
    for (const s of [
      source(new Uint8Array(4), "image/jpeg"),
      source(new Uint8Array(3), "image/png"),
      source(new Uint8Array(5), "image/png"),
      source(new Uint8Array(4), "image/png", "5"),
    ]) await expect(s.photo("id", 4, "image/png")).rejects.toThrow(BackupTransportError);
    await expect(source(new Uint8Array([255]), "application/json").snapshot()).rejects.toThrow(BackupTransportError);
  });
});

describe("native backup sensitive-data review", () => {
  it("blocks opaque credential fields before returning any snapshot and does not alter either account", async () => {
    const a = await login("native-review-a"), b = await login("native-review-b");
    const extra = '{"apiKey":"synthetic-test"}';
    await env.DB.prepare("INSERT INTO workout_sessions (id,user_id,date,source,extra) VALUES (?,?,?,?,?)")
      .bind(crypto.randomUUID(),a.userId,"2026-12-01","app",extra).run();
    const source = nativeExportSource(async (path,signal)=>a.api("/api"+path,{headers:{"x-metele-account":a.userId},signal}));
    await expect(buildNativeBackup(source,phrase)).rejects.toMatchObject({status:409,code:"backup_data_review"});
    const raw = await a.api("/api/backup/native/snapshot",{headers:{"x-metele-account":a.userId}});
    expect(raw.status).toBe(409);
    expect(await raw.text()).not.toContain("synthetic-test");
    const after = await env.DB.prepare("SELECT extra FROM workout_sessions WHERE user_id=?").bind(a.userId).first<{extra:string}>();
    expect(after?.extra).toBe(extra);
    const safe = await b.api("/api/backup/native/snapshot",{headers:{"x-metele-account":b.userId}});
    expect(safe.status).toBe(200);
  });
});
