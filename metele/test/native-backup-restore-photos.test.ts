import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { prepareNativeRestorePhoto, stageNativeRestorePhoto } from "../worker/native-backup-restore-photos";
import { login } from "./helpers";

const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
async function fixture() {
  const bytes = Uint8Array.from(atob(png), c => c.charCodeAt(0));
  const sha256 = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map(b => b.toString(16).padStart(2,"0")).join("");
  return { bytes, row: { id:"original-photo", content_type:"image/png", sha256, bytes:bytes.length } };
}

describe("native restore photo staging", () => {
  it("preserves exact bytes under destination ownership, with repeatable staging and no visible photo rows", async () => {
    const a = await login("stage-photo-a"), b = await login("stage-photo-b");
    const {row,bytes} = await fixture();
    const original = await stageNativeRestorePhoto(env.PHOTOS,a.userId,row,bytes);
    const first = await stageNativeRestorePhoto(env.PHOTOS,b.userId,row,bytes);
    const again = await stageNativeRestorePhoto(env.PHOTOS,b.userId,row,bytes);
    expect(first).toEqual(again);
    expect(first.key).not.toBe(original.key);
    expect(first.key).toBe(`u/${b.userId}/${row.sha256}.png`);
    expect(new Uint8Array(await (await env.PHOTOS.get(first.key))!.arrayBuffer())).toEqual(bytes);
    expect(new Uint8Array(await (await env.PHOTOS.get(original.key))!.arrayBuffer())).toEqual(bytes);
    const result = await env.DB.prepare("SELECT COUNT(*) AS n FROM photos WHERE user_id IN (?,?)").bind(a.userId,b.userId).first<{n:number}>();
    expect(result?.n).toBe(0);
  });
  it("rejects inconsistent length, digest and invalid image containers before writing", async () => {
    const a = await login("stage-invalid-photo");
    const {row,bytes} = await fixture();
    await expect(stageNativeRestorePhoto(env.PHOTOS,a.userId,{...row,bytes:bytes.length+1},bytes)).rejects.toThrow();
    await expect(stageNativeRestorePhoto(env.PHOTOS,a.userId,{...row,sha256:"a".repeat(64)},bytes)).rejects.toThrow();
    const bad = new Uint8Array([1,2,3,4]);
    const sha256 = [...new Uint8Array(await crypto.subtle.digest("SHA-256",bad))].map(b=>b.toString(16).padStart(2,"0")).join("");
    await expect(stageNativeRestorePhoto(env.PHOTOS,a.userId,{...row,bytes:4,sha256},bad)).rejects.toThrow();
    expect((await env.PHOTOS.list({prefix:`u/${a.userId}/`})).objects).toHaveLength(0);
  });
  it("never overwrites a conflicting pre-existing object", async () => {
    const a = await login("stage-conflicting-photo");
    const {row,bytes} = await fixture();
    const {key,type} = await prepareNativeRestorePhoto(a.userId,row,bytes);
    const corrupt = bytes.slice();
    corrupt[corrupt.length-1] = corrupt[corrupt.length-1]! ^ 1;
    await env.PHOTOS.put(key,corrupt,{httpMetadata:{contentType:type}});
    await expect(stageNativeRestorePhoto(env.PHOTOS,a.userId,row,bytes)).rejects.toThrow();
    expect(new Uint8Array(await (await env.PHOTOS.get(key))!.arrayBuffer())).toEqual(corrupt);
  });
});
