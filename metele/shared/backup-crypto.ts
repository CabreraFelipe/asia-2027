// Reads V10.6 "Respaldo integral cifrado" files (backup844.mjs / model84.mjs) with WebCrypto.
// Runs in the browser so the passphrase never leaves the device.
export const MAX_ENVELOPE_CHARS = 42_000_000;

export class BackupError extends Error {}

const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

export async function sha256Hex(text: string): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}

// V10.6 "Copia" button: the plain diary ({ body, diet, work, settings }), the same object the encrypted backup carries as `legacy`.
export function plainCopy(text: string): { legacy: Record<string, unknown> } | null {
  let j: unknown;
  try {
    j = JSON.parse(text);
  } catch {
    return null;
  }
  const o = j as Record<string, unknown> | null;
  const isObj = (v: unknown) => typeof v === "object" && v !== null && !Array.isArray(v);
  return isObj(o) && !("format" in o!) && ["body", "diet", "work", "settings"].every((k) => isObj(o![k])) ? { legacy: o! } : null;
}

export async function decryptBackup(envelopeText: string, passphrase: string): Promise<unknown> {
  if (envelopeText.length > MAX_ENVELOPE_CHARS) throw new BackupError("El archivo es demasiado grande.");
  let env: { format?: unknown; salt?: unknown; iv?: unknown; cipher?: unknown };
  try {
    env = JSON.parse(envelopeText);
  } catch {
    throw new BackupError("El archivo no es una copia de seguridad compatible.");
  }
  if (env?.format !== "asia84-encrypted-v1" || typeof env.salt !== "string" || typeof env.iv !== "string" || typeof env.cipher !== "string")
    throw new BackupError("El archivo no es una copia de seguridad cifrada compatible.");
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: b64(env.salt), iterations: 600_000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"],
  );
  let plain: ArrayBuffer;
  try {
    plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(env.iv) }, key, b64(env.cipher));
  } catch {
    throw new BackupError("La frase no coincide o el archivo está dañado.");
  }
  const inner = JSON.parse(new TextDecoder().decode(plain)) as { payload?: unknown; sha256?: unknown };
  if (typeof inner?.sha256 !== "string" || (await sha256Hex(JSON.stringify(inner.payload))) !== inner.sha256)
    throw new BackupError("El respaldo no pasó la verificación de integridad.");
  const payload = inner.payload as { format?: unknown };
  if (payload?.format !== "asia84-portable-v1") throw new BackupError("Versión de respaldo no soportada.");
  return payload;
}
