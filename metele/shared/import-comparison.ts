export type ImportRow = Record<string, unknown>;
export type ImportComparison = "matched" | "conflict" | "unverified";

// Compare JSON values without relying on object property insertion order.
// Limit depth to avoid treating a malformed or excessively nested value as verified.
export function canonical(value: unknown, depth = 0): string {
  if (depth > 64) throw new Error("comparison depth");
  if (value === null || typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number" && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((item) => canonical(item, depth + 1)).join(",")}]`;
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    const row = value as ImportRow;
    return `{${Object.keys(row).sort().map((key) => `${JSON.stringify(key)}:${canonical(row[key], depth + 1)}`).join(",")}}`;
  }
  throw new Error("uncomparable value");
}

function project(stored: ImportRow, keys: string[]) {
  return Object.fromEntries(keys.map((key) => {
    if (!Object.hasOwn(stored, key)) throw new Error("missing column");
    return [key, stored[key]];
  }));
}

// Equality is limited to mapped fields (not the raw legacy backup or new-app metadata).
// Child rows are compared as multisets, retaining their explicit position/order fields.
export function compareImportRow(incoming: object, stored: ImportRow, children?: { incoming: object[]; stored: ImportRow[] | undefined }): ImportComparison {
  try {
    if (canonical(incoming) !== canonical(project(stored, Object.keys(incoming)))) return "conflict";
    if (!children) return "matched";
    if (!children.stored) return "unverified";
    if (children.incoming.length !== children.stored.length) return "conflict";
    if (!children.incoming.length) return "matched";
    const keys = Object.keys(children.incoming[0]!);
    if (children.incoming.some((row) => canonical(Object.keys(row).sort()) !== canonical([...keys].sort()))) return "unverified";
    const expected = children.incoming.map((row) => canonical(row)).sort();
    const actual = children.stored.map((row) => canonical(project(row, keys))).sort();
    return expected.every((row, i) => row === actual[i]) ? "matched" : "conflict";
  } catch {
    return "unverified";
  }
}
