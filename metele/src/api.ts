export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) { super(message); }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has("content-type")) headers.set("content-type", "application/json");
  const res = await fetch(`/api${path}`, { ...init, headers });
  let body: unknown;
  try { body = await res.json(); }
  catch {
    throw new ApiError(res.ok ? "No recibimos una respuesta válida. Probá de nuevo." : "No se pudo conectar. Probá de nuevo.", res.status);
  }
  if (!res.ok) {
    const error = body && typeof body === "object" ? body as { error?: unknown; code?: unknown } : {};
    throw new ApiError(typeof error.error === "string" ? error.error : "No se pudo conectar. Probá de nuevo.", res.status, typeof error.code === "string" ? error.code : undefined);
  }
  if (body === null || typeof body !== "object") throw new ApiError("No recibimos una respuesta válida. Probá de nuevo.", res.status);
  return body as T;
}
