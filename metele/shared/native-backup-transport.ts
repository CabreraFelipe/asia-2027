import { NATIVE_SNAPSHOT_FILE_MAX } from "./native-backup-payload";
import type { NativeExportSource } from "./native-backup-local-export";
import { MAX_PHOTO_BYTES } from "./progress-photo";

type RequestBackup = (path: string, signal?: AbortSignal) => Promise<Response>;
export class BackupTransportError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) { super(message); }
}
const invalid = () => new BackupTransportError("No pudimos confirmar la información del respaldo. Volvé a intentar.", 0);

async function readBounded(response: Response, max: number, signal?: AbortSignal, exact?: number) {
  const body = response.body;
  if (!body) throw invalid();
  const reader = body.getReader();
  const parts: Uint8Array[] = [];
  let total = 0;
  let done = false;
  try {
    const declared = response.headers.get("content-length");
    if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > max ||
      (exact !== undefined && Number(declared) !== exact))) throw invalid();
    while (true) {
      if (signal?.aborted) throw invalid();
      const result = await reader.read();
      if (signal?.aborted) throw invalid();
      if (result.done) { done = true; break; }
      total += result.value.length;
      if (total > max) throw invalid();
      if (result.value.length) parts.push(result.value);
    }
    if (exact !== undefined && total !== exact) throw invalid();
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const part of parts) { bytes.set(part, offset); offset += part.length; }
    return bytes;
  } finally {
    if (!done) await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

async function checked(request: RequestBackup, path: string, signal?: AbortSignal) {
  const response = await request(path, signal);
  if (response.ok) return response;
  let code: string | undefined;
  try {
    const parsed = JSON.parse(new TextDecoder().decode(await readBounded(response, 4096, signal))) as { code?: unknown };
    if (typeof parsed?.code === "string") code = parsed.code;
  } catch { /* Do not trust or display arbitrary server response text. */ }
  const message = response.status === 401 ? "Tu sesión venció. Volvé a entrar." :
    code === "account_changed" ? "La cuenta cambió. Volvé a abrir metele." :
    code === "backup_data_review" ? "Hay datos antiguos que requieren revisión antes de crear la copia. Tus registros originales siguen intactos." :
    response.status === 413 ? "El respaldo supera el límite de esta versión." :
    response.status === 404 ? "Falta información del respaldo. No se descargó ningún archivo." :
    "No pudimos preparar el respaldo. Volvé a intentar.";
  throw new BackupTransportError(message, response.status, code);
}

// Request is scoped to one account by the browser adapter. Only bounded responses
// are retained; the password is not part of the request interface.
export function nativeExportSource(request: RequestBackup): NativeExportSource {
  return {
    async snapshot(signal) {
      const response = await checked(request, "/backup/native/snapshot", signal);
      if (response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") {
        await response.body?.cancel().catch(() => {});
        throw invalid();
      }
      const bytes = await readBounded(response, NATIVE_SNAPSHOT_FILE_MAX, signal);
      const text = new TextDecoder().decode(bytes);
      const encoded = new TextEncoder().encode(text);
      if (encoded.length !== bytes.length || encoded.some((byte, i) => byte !== bytes[i])) throw invalid();
      try { return JSON.parse(text) as unknown; } catch { throw invalid(); }
    },
    async photo(id, expectedBytes, expectedType, signal) {
      if (!id || !Number.isInteger(expectedBytes) || expectedBytes < 1 || expectedBytes > MAX_PHOTO_BYTES ||
          !["image/png", "image/jpeg", "image/webp"].includes(expectedType)) throw invalid();
      const response = await checked(request, "/backup/native/photo/" + encodeURIComponent(id), signal);
      if (response.headers.get("content-type") !== expectedType) {
        await response.body?.cancel().catch(() => {});
        throw invalid();
      }
      return readBounded(response, expectedBytes, signal, expectedBytes);
    },
  };
}
