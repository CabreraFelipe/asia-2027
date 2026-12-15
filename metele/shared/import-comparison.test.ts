import { describe, expect, it } from "vitest";
import { compareImportRow } from "./import-comparison";

describe("mapped import comparison", () => {
  it("compares nested objects by content, not key order or new-app metadata", () => {
    expect(compareImportRow({ value: { b: 2, a: 1 }, zero: 0 }, { zero: 0, value: { a: 1, b: 2 }, id: "existing" })).toBe("matched");
    expect(compareImportRow({ zero: 0 }, { zero: null })).toBe("conflict");
    expect(compareImportRow({ data: [1, 2] }, { data: [2, 1] })).toBe("conflict");
  });
  it("compares children as multisets including their explicit position", () => {
    const incoming = [{ position: 0, value: 1 }, { position: 1, value: 2 }];
    const stored = [{ ...incoming[1], id: "b" }, { ...incoming[0], id: "a" }];
    expect(compareImportRow({ date: "day" }, { date: "day" }, { incoming, stored })).toBe("matched");
    expect(compareImportRow({}, {}, { incoming, stored: [{ position: 0, value: 2 }, { position: 1, value: 1 }] })).toBe("conflict");
    expect(compareImportRow({}, {}, { incoming, stored: stored.slice(0, 1) })).toBe("conflict");
    expect(compareImportRow({}, {}, { incoming: [], stored })).toBe("conflict");
  });
  it("does not claim equivalence when a field or child collection is missing", () => {
    expect(compareImportRow({ x: null }, {})).toBe("unverified");
    expect(compareImportRow({}, {}, { incoming: [], stored: undefined })).toBe("unverified");
    expect(compareImportRow({ x: 0 }, { x: Number.NaN })).toBe("unverified");
  });
});
