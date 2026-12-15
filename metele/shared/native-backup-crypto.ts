// Native backup encryption primitive, independent of the legacy JSON envelope.
// Each archive has a fresh salt/key and nonce prefix. Frames must be consumed in order.
// This is NOT the file parser: the caller must enforce exact frame boundaries and EOF,
// discard partial output on every error, and never restore from provisional plaintext.
export const NATIVE_FRAME_MAX = 4 * 1024 * 1024;
export const NATIVE_ARCHIVE_MAX = 256 * 1024 * 1024;
export const NATIVE_FRAME_COUNT_MAX = 65_536;
export const NATIVE_HEADER_BYTES = 32;
const MAGIC = new TextEncoder().encode("METELE01");
const TAG_BYTES = 16;
const ITERATIONS = 600_000;

export class NativeCryptoError extends Error {}
const invalid = () => new NativeCryptoError("El respaldo está dañado, incompleto o la frase no coincide.");

function checkHeader(header: Uint8Array) {
  if (header.length !== NATIVE_HEADER_BYTES || !MAGIC.every((v, i) => header[i] === v)) throw invalid();
}
async function derive(header: Uint8Array<ArrayBuffer>, phrase: string, usage: KeyUsage) {
  const bytes = new TextEncoder().encode(phrase);
  if (bytes.length === 0 || bytes.length > 1024) throw new NativeCryptoError("La frase del respaldo no es válida.");
  try {
    const material = await crypto.subtle.importKey("raw", bytes, "PBKDF2", false, ["deriveKey"]);
    return await crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: header.slice(8, 24), iterations: ITERATIONS, hash: "SHA-256" },
      material, { name: "AES-GCM", length: 256 }, false, [usage],
    );
  } finally {
    bytes.fill(0);
  }
}

// AAD binds the full versioned header, sequence number and frame kind.
// A unique nonce within this key is prefix || unsigned big-endian sequence number.
function params(header: Uint8Array<ArrayBuffer>, index: number, kind: number): AesGcmParams {
  const iv = new Uint8Array(12);
  iv.set(header.subarray(24, 32));
  new DataView(iv.buffer).setUint32(8, index);
  const aad = new Uint8Array(NATIVE_HEADER_BYTES + 5);
  aad.set(header);
  new DataView(aad.buffer).setUint32(NATIVE_HEADER_BYTES, index);
  aad[NATIVE_HEADER_BYTES + 4] = kind;
  return { name: "AES-GCM", iv, additionalData: aad, tagLength: 128 };
}

function sequence() {
  let index = 0, total = 0, busy = false, closed = false, failed = false;
  return {
    begin(kind: number, length: number) {
      if (busy || closed || failed) throw invalid();
      if ((kind !== 0 && kind !== 1) || (kind === 1 && length !== 0) ||
          (kind === 0 && (length < 1 || length > NATIVE_FRAME_MAX || index >= NATIVE_FRAME_COUNT_MAX || total + length > NATIVE_ARCHIVE_MAX))) {
        failed = true;
        throw invalid();
      }
      busy = true;
      return index;
    },
    success(kind: number, length: number) {
      total += length;
      index++;
      closed = kind === 1;
      busy = false;
    },
    fail() { failed = true; busy = false; },
    complete() {
      if (!closed || failed || busy) throw invalid();
    },
  };
}

export async function createNativeCipher(phrase: string) {
  if (Array.from(phrase).length < 12) throw new NativeCryptoError("Elegí una frase de al menos 12 caracteres.");
  const header = new Uint8Array(NATIVE_HEADER_BYTES);
  header.set(MAGIC);
  crypto.getRandomValues(header.subarray(8));
  const key = await derive(header, phrase, "encrypt");
  const state = sequence();
  async function seal(kind: number, data: Uint8Array<ArrayBuffer>) {
    const index = state.begin(kind, data.length);
    try {
      const encrypted = new Uint8Array(await crypto.subtle.encrypt(params(header, index, kind), key, data));
      const frame = new Uint8Array(1 + encrypted.length);
      frame[0] = kind;
      frame.set(encrypted, 1);
      state.success(kind, data.length);
      return frame;
    } catch {
      state.fail();
      throw invalid();
    }
  }
  return {
    header: header.slice(),
    write: (data: Uint8Array<ArrayBuffer>) => seal(0, data),
    finish: () => seal(1, new Uint8Array(0)),
  };
}

export async function createNativeDecipher(input: Uint8Array<ArrayBuffer>, phrase: string) {
  checkHeader(input);
  const header = input.slice();
  const key = await derive(header, phrase, "decrypt");
  const state = sequence();
  return {
    // null represents authenticated end of archive, not an empty data frame.
    async read(frame: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer> | null> {
      if (frame.length < 1 + TAG_BYTES || frame.length > 1 + TAG_BYTES + NATIVE_FRAME_MAX) {
        state.fail();
        throw invalid();
      }
      const kind = frame[0]!;
      const length = frame.length - 1 - TAG_BYTES;
      const index = state.begin(kind, length);
      try {
        const data = new Uint8Array(await crypto.subtle.decrypt(params(header, index, kind), key, frame.subarray(1)));
        state.success(kind, data.length);
        return kind === 1 ? null : data;
      } catch {
        state.fail();
        throw invalid();
      }
    },
    // Invoke only once actual EOF is verified; decrypted data remains provisional until then.
    assertComplete: () => state.complete(),
  };
}
