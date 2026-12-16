import { describe, expect, it } from "vitest";
import { encodeNativeArchive, readNativeArchive } from "../shared/native-backup-archive";
import { NATIVE_HEADER_BYTES, NATIVE_FRAME_MAX, NativeCryptoError } from "../shared/native-backup-crypto";

const phrase = "frase sintética de respaldo";
const bytes = (s: string) => new TextEncoder().encode(s);
async function encoded(chunks: Uint8Array<ArrayBuffer>[] = [bytes("registros"), bytes("fotos")]) {
  const parts: Uint8Array<ArrayBuffer>[] = [];
  for await (const part of encodeNativeArchive(chunks, phrase)) parts.push(part);
  return parts;
}
const ignore = async () => {};

describe("native backup file framing", () => {
  it("recovers exact chunks from a complete file and supports an empty encrypted stream", async () => {
    const output: Uint8Array<ArrayBuffer>[] = [];
    const parts = await encoded();
    const result = await readNativeArchive(new Blob(parts), phrase, async (chunk) => { output.push(chunk); });
    expect(output).toEqual([bytes("registros"), bytes("fotos")]);
    expect(result).toEqual({ chunks: 2, totalBytes: 14 });
    expect(await readNativeArchive(new Blob(await encoded([])), phrase, ignore)).toEqual({ chunks: 0, totalBytes: 0 });
  });

  it("rejects truncation, missing end, trailing bytes and extra frames", async () => {
    const [header, first, second, end] = await encoded();
    for (const parts of [
      [header!, first!, second!],
      [header!, first!, second!, end!.slice(0,-1)],
      [header!, first!, second!, end!, bytes("extra")],
      [header!, first!, second!, end!, end!],
      [header!, first!, end!],
      [header!, second!, first!, end!],
    ]) {
      await expect(readNativeArchive(new Blob(parts), phrase, ignore)).rejects.toThrow(NativeCryptoError);
    }
  });

  it("rejects malformed or oversized frame lengths before reading a frame", async () => {
    const [header, first, second, end] = await encoded();
    for (const length of [0, 16, NATIVE_FRAME_MAX + 18, 0xffffffff]) {
      const bad = first!.slice();
      new DataView(bad.buffer).setUint32(0,length);
      let emitted = 0;
      await expect(readNativeArchive(new Blob([header!,bad,second!,end!]),phrase,async()=>{emitted++;})).rejects.toThrow(NativeCryptoError);
      expect(emitted).toBe(0);
    }
    await expect(readNativeArchive(new Blob([header!.slice(0,NATIVE_HEADER_BYTES-1)]),phrase,ignore)).rejects.toThrow(NativeCryptoError);
  });

  it("rejects wrong phrases and modified ciphertext; consumer failures abort", async () => {
    const [header, first, second, end] = await encoded();
    const file = new Blob([header!,first!,second!,end!]);
    let emitted = 0;
    await expect(readNativeArchive(file,"otra frase sintética",async()=>{emitted++;})).rejects.toThrow(NativeCryptoError);
    const altered = first!.slice();
    altered[altered.length-1] = altered[altered.length-1]! ^ 1;
    await expect(readNativeArchive(new Blob([header!,altered,second!,end!]),phrase,async()=>{emitted++;})).rejects.toThrow(NativeCryptoError);
    expect(emitted).toBe(0);
    await expect(readNativeArchive(file,phrase,async()=>{throw new Error("storage failure");})).rejects.toThrow("storage failure");
  });
});
