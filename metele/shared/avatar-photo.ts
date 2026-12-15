import { z } from "zod";

export const AVATAR_SIZE = 256;
export const MAX_AVATAR_BYTES = 64 * 1024;
const PREFIX = "data:image/jpeg;base64,";
export const MAX_AVATAR_URL = PREFIX.length + Math.ceil(MAX_AVATAR_BYTES / 3) * 4;
export type AvatarSelection = { avatarId: string | null; avatarPhoto: string | null };

// Bounded JPEG envelope and frame check, not a full image decoder.
// The UI re-encodes the crop locally. No external URLs or executable image formats.
export function validAvatarPhoto(value: unknown): value is string {
  if (typeof value !== "string" || value.length > MAX_AVATAR_URL || !value.startsWith(PREFIX)) return false;
  const b64 = value.slice(PREFIX.length);
  if (b64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) return false;
  try {
    const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
    if (bytes.length < 32 || bytes.length > MAX_AVATAR_BYTES || bytes[0] !== 255 || bytes[1] !== 216 || bytes.at(-2) !== 255 || bytes.at(-1) !== 217) return false;
    const word = (i: number) => bytes[i]! * 256 + bytes[i+1]!;
    let frame = false;
    for (let i = 2; i < bytes.length - 2;) {
      if (bytes[i++] !== 255) return false;
      while (bytes[i] === 255) i++;
      const marker = bytes[i++];
      if (marker === undefined || i + 2 > bytes.length) return false;
      const length = word(i);
      if (length < 2 || i + length > bytes.length - 2) return false;
      if (marker === 0xc0 || marker === 0xc2) {
        if (frame || length < 8 || bytes[i+2] !== 8 || word(i+3) !== AVATAR_SIZE || word(i+5) !== AVATAR_SIZE) return false;
        frame = true;
      } else if (marker === 0xda) {
        return frame && length >= 6 && i + length < bytes.length - 2;
      } else if (![0xe0, 0xe2, 0xdb, 0xc4, 0xdd, 0xee].includes(marker)) {
        // Disallow EXIF, comments and unexpected pre-scan metadata/markers.
        return false;
      }
      i += length;
    }
  } catch { return false; }
  return false;
}

// Canvas JPEGs can include browser-added metadata (e.g. APP1 on mobile).
// Normalize the pre-scan envelope locally; keep the server's strict size/frame checks.
export function prepareAvatarPhoto(value: string): string | null {
  if (validAvatarPhoto(String(value))) return value;
  if (!value.startsWith(PREFIX) || value.length > 2_000_000) return null;
  const b64 = value.slice(PREFIX.length);
  if (b64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) return null;
  try {
    const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
    if (bytes.length < 32 || bytes[0] !== 255 || bytes[1] !== 216 || bytes.at(-2) !== 255 || bytes.at(-1) !== 217) return null;
    const parts: Uint8Array[] = [bytes.subarray(0, 2)];
    for (let i = 2; i < bytes.length - 2;) {
      const start = i;
      if (bytes[i++] !== 255) return null;
      while (bytes[i] === 255) i++;
      const marker = bytes[i++];
      if (marker === undefined || i + 2 > bytes.length) return null;
      const length = bytes[i]! * 256 + bytes[i + 1]!;
      const end = i + length;
      if (length < 2 || end > bytes.length - 2) return null;
      if (marker === 0xda) {
        parts.push(bytes.subarray(start));
        const size = parts.reduce((n, part) => n + part.length, 0);
        if (size > MAX_AVATAR_BYTES) return null;
        let binary = "";
        for (const part of parts) {
          for (let offset = 0; offset < part.length; offset += 8192) binary += String.fromCharCode(...part.subarray(offset, offset + 8192));
        }
        const result = PREFIX + btoa(binary);
        return validAvatarPhoto(result) ? result : null;
      }
      // Keep JFIF, ICC and Adobe color interpretation; remove other APP and COM segments.
      if (!(marker === 0xfe || (marker >= 0xe0 && marker <= 0xef && ![0xe0, 0xe2, 0xee].includes(marker)))) {
        parts.push(bytes.subarray(start, end));
      }
      i = end;
    }
  } catch { return null; }
  return null;
}

export const avatarPhotoInput = z.object({ avatarPhoto: z.string().refine(validAvatarPhoto) }).strict();
