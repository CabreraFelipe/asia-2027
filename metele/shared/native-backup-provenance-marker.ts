// Distinct namespace: legacy import APIs accept only 64 lowercase hex digits.
export const NATIVE_PROVENANCE_FORMAT = "metele-native-provenance-v1";
export const LEGACY_IMPORT_FORMAT = "asia84-portable-v1";
export const isNativeProvenanceKey = (value: unknown) => typeof value === "string" && /^native:[0-9a-f]{64}$/.test(value);
