import { NATIVE_HISTORY_VERSION, NATIVE_PROVENANCE_FORMAT, type prepareNativeProvenance } from "./native-backup-provenance";
import { NATIVE_SNAPSHOT_TABLES, SnapshotError, type NativeSnapshot, type SnapshotRow } from "./native-backup-snapshot";

type Provenance = Awaited<ReturnType<typeof prepareNativeProvenance>>;
const HISTORY_TABLES = ["imports","legacy_blobs","audit_log","coach_proposals","workout_receipts","import_photo_attempts","import_photo_progress","import_manifests"] as const;

// Exact ordered historical projections, including repeated equal audit rows.
// This marks a complete historical collection, not individual logical events.
// No inference that partly overlapping histories or different generations match.
export async function nativeHistoryKey(snapshot:NativeSnapshot):Promise<string|undefined> {
  if(!HISTORY_TABLES.some(table=>snapshot.tables[table].length)) return undefined;
  const payload=HISTORY_TABLES.map(table=>{
    const spec=NATIVE_SNAPSHOT_TABLES.find(item=>item.table===table)!;
    return [table,snapshot.tables[table].map(row=>spec.columns.map(key=>row[key]))];
  });
  const bytes=new TextEncoder().encode(JSON.stringify(["metele-native-history-collection-v1",payload]));
  const digest=await crypto.subtle.digest("SHA-256",bytes);
  return "native:"+[...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,"0")).join("");
}
export async function packageNativeHistory(snapshot: NativeSnapshot, provenance: Provenance, collectionKey?:string) {
  const anchors: SnapshotRow[] = [], blobs: SnapshotRow[] = [];
  if (!provenance.evidence.length) {
    if(collectionKey) throw new SnapshotError("No pudimos conservar el historial completo.");
    return { anchors, blobs };
  }
  const used = new Set<string>();
  for (const rows of Object.values(snapshot.tables)) for (const row of rows) if (typeof row.id === "string") used.add(row.id);
  for (const link of provenance.links) used.add(link.destinationId);
  const allocate = () => {
    const id = crypto.randomUUID();
    if (used.has(id)) throw new SnapshotError("Identidad de historial repetida.");
    used.add(id);
    return id;
  };
  const id = allocate(), encoder = new TextEncoder();
  const digest = [...new Uint8Array(await crypto.subtle.digest("SHA-256",encoder.encode(`metele-native-history-v1:${id}`)))].map(b=>b.toString(16).padStart(2,"0")).join("");
  const key = collectionKey ?? `native:${digest}`;
  if (snapshot.tables.imports.some(row=>row.file_sha256===key) || provenance.anchors.some(row=>row.file_sha256===key)) throw new SnapshotError("Identidad de historial repetida.");
  anchors.push({id,format:NATIVE_PROVENANCE_FORMAT,file_sha256:key,counts:"{}",manifest_sha256:null,created_at:Date.now()});
  // Flat archive records, never nest older archive blobs or execute historical operations.
  for (const [kind,rows] of [["evidence",provenance.evidence],["link",provenance.links]] as const) {
    for (const [index,row] of rows.entries()) {
      const value = JSON.stringify({version:NATIVE_HISTORY_VERSION,kind,record:row});
      if (encoder.encode(value).byteLength > 1024*1024) throw new SnapshotError("El historial supera el límite de esta etapa.");
      blobs.push({id:allocate(),import_id:id,key:`native-history-v1:${kind}:${index}`,value});
    }
  }
  return { anchors, blobs };
}
