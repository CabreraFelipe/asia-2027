import { describe, expect, it } from "vitest";
import { createNativeCipher, createNativeDecipher, NativeCryptoError, NATIVE_FRAME_MAX } from "../shared/native-backup-crypto";

const phrase = "frase sintética de prueba";
const bytes = (s: string) => new TextEncoder().encode(s);

async function fixture() {
  const writer = await createNativeCipher(phrase);
  return { header: writer.header, a: await writer.write(bytes("registros")), b: await writer.write(bytes("fotos")), end: await writer.finish() };
}

describe("native backup authenticated frames", () => {
  it("round-trips exact ordered bytes and requires authenticated end", async () => {
    const f = await fixture();
    const reader = await createNativeDecipher(f.header, phrase);
    expect(await reader.read(f.a)).toEqual(bytes("registros"));
    expect(await reader.read(f.b)).toEqual(bytes("fotos"));
    expect(() => reader.assertComplete()).toThrow(NativeCryptoError);
    expect(await reader.read(f.end)).toBeNull();
    expect(() => reader.assertComplete()).not.toThrow();
    await expect(reader.read(f.a)).rejects.toThrow(NativeCryptoError);
  });
  it("rejects wrong phrase, altered data and altered header", async () => {
    const f = await fixture();
    const wrong = await createNativeDecipher(f.header, "otra frase sintética");
    await expect(wrong.read(f.a)).rejects.toThrow(NativeCryptoError);
    const altered = f.a.slice();
    altered[altered.length - 1] = altered[altered.length - 1]! ^ 1;
    const reader = await createNativeDecipher(f.header, phrase);
    await expect(reader.read(altered)).rejects.toThrow(NativeCryptoError);
    await expect(reader.read(f.a)).rejects.toThrow(NativeCryptoError);
    const header = f.header.slice();
    header[24] = header[24]! ^ 1;
    const other = await createNativeDecipher(header, phrase);
    await expect(other.read(f.a)).rejects.toThrow(NativeCryptoError);
  });
  it("rejects reordering, duplication, omitted data and truncated frames", async () => {
    const f = await fixture();
    const reordered = await createNativeDecipher(f.header, phrase);
    await expect(reordered.read(f.b)).rejects.toThrow(NativeCryptoError);
    const duplicated = await createNativeDecipher(f.header, phrase);
    await duplicated.read(f.a);
    await expect(duplicated.read(f.a)).rejects.toThrow(NativeCryptoError);
    const omitted = await createNativeDecipher(f.header, phrase);
    await omitted.read(f.a);
    await expect(omitted.read(f.end)).rejects.toThrow(NativeCryptoError);
    const truncated = await createNativeDecipher(f.header, phrase);
    await expect(truncated.read(f.a.slice(0, -1))).rejects.toThrow(NativeCryptoError);
  });
  it("creates independent headers and rejects invalid sizes or reuse after finish", async () => {
    const a = await createNativeCipher(phrase), b = await createNativeCipher(phrase);
    expect(a.header).not.toEqual(b.header);
    await expect(a.write(new Uint8Array(NATIVE_FRAME_MAX + 1))).rejects.toThrow(NativeCryptoError);
    await expect(a.finish()).rejects.toThrow(NativeCryptoError);
    await b.write(bytes("dato"));
    await b.finish();
    await expect(b.write(bytes("extra"))).rejects.toThrow(NativeCryptoError);
    await expect(createNativeCipher("corta")).rejects.toThrow(NativeCryptoError);
  });
});
