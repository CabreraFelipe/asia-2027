import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { forUser } from "../worker/data";
import { reserveManifest, ManifestConflict } from "../worker/import-manifest";
import { buildImportManifest } from "../shared/import-manifest";
import { fullImportRequest } from "../shared/import-schema";
import { mapFullPayload } from "../shared/legacy-map";
import { NATIVE_PROVENANCE_FORMAT } from "../shared/native-backup-provenance-marker";
import { login } from "./helpers";

const hash = "e".repeat(64);
const input = () => fullImportRequest.parse({format:"asia84-portable-v1",fileSha256:hash,...mapFullPayload({legacy:{body:{"2026-12-01":{weight:80}},diet:{},work:{},settings:{}}}).request});
const anchor = (userId:string,key:string) => env.DB.prepare("INSERT INTO imports (id,user_id,format,file_sha256,counts) VALUES (?,?,?,?,?)").bind(crypto.randomUUID(),userId,NATIVE_PROVENANCE_FORMAT,key,"{}").run();

describe("native provenance cannot serve as a live legacy import receipt",()=>{
  it("keeps new provenance in a distinct namespace without blocking genuine legacy imports",async()=>{
    const a = await login("native-receipt-namespace");
    await anchor(a.userId,`native:${hash}`);
    expect(await forUser(env,a.userId).importReceipt(hash)).toBeUndefined();
    expect(await forUser(env,a.userId).importReceipt(`native:${hash}`)).toBeUndefined();
    const req=input(), manifest=await buildImportManifest(req,[]);
    expect(await reserveManifest(env,a.userId,hash,manifest)).toEqual({mode:"bound",manifestSha256:manifest.manifestSha256});
    expect((await forUser(env,a.userId).importBackup(req,manifest.manifestSha256)).already).toBe(false);
    expect((await forUser(env,a.userId).importBackup(req,manifest.manifestSha256)).already).toBe(true);
    expect(await forUser(env,a.userId).importReceipt(hash)).toBeDefined();
  });
  it("rejects a malformed colliding provenance anchor rather than claiming an old receipt",async()=>{
    const a=await login("native-receipt-malformed");
    await anchor(a.userId,hash);
    expect(await forUser(env,a.userId).importReceipt(hash)).toBeUndefined();
    await expect(reserveManifest(env,a.userId,hash,await buildImportManifest(input(),[]))).rejects.toThrow(ManifestConflict);
  });
});
