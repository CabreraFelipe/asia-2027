import type { planNativeRestore } from "./native-backup-restore-plan";
import { validateNativeRestoreValues } from "./native-backup-restore-values";
import { SnapshotError, type SnapshotRow } from "./native-backup-snapshot";

import { NATIVE_PROVENANCE_FORMAT } from "./native-backup-provenance-marker";
export { NATIVE_PROVENANCE_FORMAT } from "./native-backup-provenance-marker";
export const NATIVE_HISTORY_VERSION = "metele-native-history-v1";
type Plan = ReturnType<typeof planNativeRestore>;
type HistoryRow = { table: string; position: number; original: SnapshotRow };
const digest = async (value: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)))].map(b=>b.toString(16).padStart(2,"0")).join("");

// The existing relational schema requires an imports parent for import_id.
// Create a new provenance-only anchor, NOT a receipt of the old import.
// Keep the original hash, counts and status exclusively in inert evidence.
// A future writer must exclude these anchors from every live receipt lookup.
export async function prepareNativeProvenance(input: unknown, plan: Plan) {
  const snapshot = validateNativeRestoreValues(input);
  const originals = snapshot.tables.imports;
  if (originals.length !== plan.provenance.imports.length) throw new SnapshotError("Procedencia de respaldo no válida.");
  const sourceHashes = new Set(originals.map(row=>row.file_sha256));
  const newHashes = new Set<string>();
  const anchors: SnapshotRow[] = [];
  const links: { table: string; sourceId: string; destinationId: string }[] = [];
  const evidence: HistoryRow[] = [];
  for (const [i, original] of originals.entries()) {
    const mapped = plan.provenance.imports[i]!;
    if (typeof original.id !== "string" || typeof mapped.id !== "string" ||
        original.id === mapped.id || Object.keys(original).some(key=>key !== "id" && original[key] !== mapped[key])) {
      throw new SnapshotError("Procedencia de respaldo no válida.");
    }
    const hash = `native:${await digest(`metele-native-provenance-v1:${mapped.id}`)}`;
    if (sourceHashes.has(hash) || newHashes.has(hash)) throw new SnapshotError("Identidad de procedencia repetida.");
    newHashes.add(hash);
    anchors.push({id:mapped.id,format:NATIVE_PROVENANCE_FORMAT,file_sha256:hash,manifest_sha256:null,counts:"{}",created_at:original.created_at!});
    links.push({table:"imports",sourceId:original.id,destinationId:mapped.id});
    evidence.push({table:"imports",position:i,original:{...original}});
  }
  for (const [table, rows] of Object.entries(plan.history)) {
    const originalRows = snapshot.tables[table as keyof typeof plan.history];
    if (rows.length !== originalRows.length) throw new SnapshotError("Historial de respaldo no válido.");
    for (const [position,row] of originalRows.entries()) {
      // Rebuild the evidence from the source, not from caller-supplied modified history.
      evidence.push({table,position,original:{...row}});
    }
  }
  for (const [table, rows] of Object.entries({...plan.records,legacy_blobs:plan.provenance.legacy_blobs})) {
    // Verified existing catalog or routine matches are not new writes or provenance.
    const originals = snapshot.tables[table as keyof typeof snapshot.tables].filter(row => (table !== "exercises" || !plan.existingExerciseIds.has(String(row.id))) && (table !== "routines" || !plan.existingRoutineIds.has(String(row.id))));
    if (rows.length !== originals.length) throw new SnapshotError("Vínculos de respaldo no válidos.");
    for (const [i,row] of originals.entries()) {
      const mapped = rows[i]!;
      if (typeof row.id !== "string" || typeof mapped.id !== "string" || row.id === mapped.id) throw new SnapshotError("Vínculo de respaldo no válido.");
      links.push({table,sourceId:row.id,destinationId:mapped.id});
    }
  }
  // Internal plan only. No persistence, no live receipt or proposal creation.
  // Archive and link maps need a bounded, versioned storage/re-export contract.
  return { version:NATIVE_HISTORY_VERSION, anchors, evidence, links };
}
