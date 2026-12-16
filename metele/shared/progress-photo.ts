// Bounded image container checks, not a complete image decoder.
export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
export const MAX_PHOTO_URL = "data:image/jpeg;base64,".length + Math.ceil(MAX_PHOTO_BYTES / 3) * 4;
export const MAX_PHOTO_REQUEST = 6 * 1024 * 1024;

type PhotoType = "image/jpeg" | "image/png" | "image/webp";
const dimensions = (w: number, h: number) => w > 0 && h > 0 && w <= 8192 && h <= 8192 && w * h <= 40_000_000;

function validContainer(bytes: Uint8Array, type: PhotoType): boolean {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ascii = (i: number, s: string) => [...s].every((ch, j) => bytes[i + j] === ch.charCodeAt(0));
  if (type === "image/png") {
    if (bytes.length < 45 || ![137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v)) return false;
    if (view.getUint32(8) !== 13 || !ascii(12, "IHDR") || !dimensions(view.getUint32(16), view.getUint32(20))) return false;
    let data = false;
    for (let i = 8; i + 12 <= bytes.length;) {
      const n = view.getUint32(i);
      if (n > bytes.length - i - 12) return false;
      if (ascii(i + 4, "IDAT") && n > 0) data = true;
      if (ascii(i + 4, "IEND")) return data && n === 0 && i + 12 === bytes.length;
      i += n + 12;
    }
    return false;
  }
  if (type === "image/jpeg") {
    if (bytes.length < 32 || bytes[0] !== 255 || bytes[1] !== 216 || bytes.at(-2) !== 255 || bytes.at(-1) !== 217) return false;
    let frame = false;
    for (let i = 2; i + 4 < bytes.length;) {
      if (bytes[i++] !== 255) return false;
      while (bytes[i] === 255) i++;
      const marker = bytes[i++]!;
      if (i + 2 > bytes.length) return false;
      const n = view.getUint16(i);
      if (n < 2 || i + n > bytes.length - 2) return false;
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
        if (frame || n < 8 || !dimensions(view.getUint16(i + 5), view.getUint16(i + 3))) return false;
        frame = true;
      }
      if (marker === 0xda) return frame && n >= 6 && i + n < bytes.length - 2;
      i += n;
    }
    return false;
  }
  if (bytes.length < 26 || !ascii(0, "RIFF") || !ascii(8, "WEBP") || view.getUint32(4, true) !== bytes.length - 8) return false;
  let image = false;
  const u24 = (i: number) => bytes[i]! + bytes[i + 1]! * 256 + bytes[i + 2]! * 65536;
  for (let i = 12; i < bytes.length;) {
    if (i + 8 > bytes.length) return false;
    const n = view.getUint32(i + 4, true);
    const start = i + 8;
    if (n + (n % 2) > bytes.length - start) return false;
    if (ascii(i, "VP8X")) {
      if (n !== 10 || !dimensions(u24(start + 4) + 1, u24(start + 7) + 1)) return false;
    } else if (ascii(i, "VP8 ")) {
      if (n < 10 || (bytes[start]! & 1) !== 0 || bytes[start + 3] !== 0x9d || bytes[start + 4] !== 1 || bytes[start + 5] !== 0x2a) return false;
      if (!dimensions(view.getUint16(start + 6, true) & 0x3fff, view.getUint16(start + 8, true) & 0x3fff)) return false;
      image = true;
    } else if (ascii(i, "VP8L")) {
      if (n < 5 || bytes[start] !== 0x2f) return false;
      const packed = view.getUint32(start + 1, true);
      if ((packed >>> 29) !== 0 || !dimensions((packed & 0x3fff) + 1, ((packed >>> 14) & 0x3fff) + 1)) return false;
      image = true;
    }
    i = start + n + (n % 2);
  }
  return image;
}

// Binary backup readers use the same bounded container validation as uploads.
export function validNativePhotoBytes(bytes: Uint8Array, type: unknown): boolean {
  return (type === "image/jpeg" || type === "image/png" || type === "image/webp") &&
    bytes.length > 0 && bytes.length <= MAX_PHOTO_BYTES && validContainer(bytes, type);
}

// Uint8Array.from allocates a new ArrayBuffer, as required by browser WebCrypto.
export function decodePhoto(value: string): { type: PhotoType; bytes: Uint8Array<ArrayBuffer> } | null {
  if (value.length > MAX_PHOTO_URL) return null;
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match || match[2]!.length % 4 !== 0) return null;
  try {
    const type = match[1] as PhotoType;
    const bytes = Uint8Array.from(atob(match[2]!), (ch) => ch.charCodeAt(0));
    return validNativePhotoBytes(bytes, type) ? { type, bytes } : null;
  } catch { return null; }
}
