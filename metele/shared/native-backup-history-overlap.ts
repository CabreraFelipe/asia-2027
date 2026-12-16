import { NATIVE_SNAPSHOT_TABLES, type NativeSnapshot, type SnapshotRow } from "./native-backup-snapshot";
import { NATIVE_HISTORY_VERSION, NATIVE_PROVENANCE_FORMAT } from "./native-backup-provenance";

type Evidence={table:string;position:number;original:SnapshotRow};
const ARCHIVED=new Set(["imports","audit_log","coach_proposals","workout_receipts","import_photo_attempts","import_photo_progress","import_manifests"]);
function signature(table:string,original:unknown):string|undefined {
  if(!ARCHIVED.has(table)||!original||typeof original!=="object"||Array.isArray(original)) return undefined;
  const spec=NATIVE_SNAPSHOT_TABLES.find(item=>item.table===table);
  if(!spec) return undefined;
  const row=original as Record<string,unknown>;
  if(Object.keys(row).length!==spec.columns.length||!spec.columns.every(key=>Object.hasOwn(row,key)&&(row[key]===null||typeof row[key]==="string"||(typeof row[key]==="number"&&Number.isFinite(row[key]))))) return undefined;
  return JSON.stringify([table,spec.columns.map(key=>row[key])]);
}

// Detect possible overlap, never claim that matching historical contents are
// the same logical event. In particular audit rows have no portable ID.
// Only inert evidence under native-format anchors is interpreted as a candidate;
// even that is untrusted evidence, not proof of origin or a live receipt.
export function possibleNativeHistoryOverlap(evidence:readonly Evidence[],sourceBlobs:readonly SnapshotRow[],destination:NativeSnapshot) {
  const nativeAnchors=new Set(destination.tables.imports.filter(row=>row.format===NATIVE_PROVENANCE_FORMAT).map(row=>row.id));
  const incoming=new Set(evidence.map(item=>signature(item.table,item.original)).filter((key):key is string=>key!==undefined));
  const blobs=new Set(sourceBlobs.map(row=>JSON.stringify([row.key,row.value])));
  const overlapping=new Set<string>();
  for(const row of destination.tables.legacy_blobs) {
    if(!nativeAnchors.has(row.import_id)) continue;
    if(blobs.has(JSON.stringify([row.key,row.value]))) overlapping.add("legacy_blobs");
    if(typeof row.key!=="string"||!row.key.startsWith("native-history-v1:evidence:")||typeof row.value!=="string") continue;
    let parsed:unknown;
    try {parsed=JSON.parse(row.value);} catch {continue;}
    if(!parsed||typeof parsed!=="object"||Array.isArray(parsed)) continue;
    const wrapper=parsed as Record<string,unknown>;
    if(wrapper.version!==NATIVE_HISTORY_VERSION||wrapper.kind!=="evidence"||!wrapper.record||typeof wrapper.record!=="object"||Array.isArray(wrapper.record)) continue;
    const record=wrapper.record as Record<string,unknown>;
    if(typeof record.table!=="string"||typeof record.position!=="number"||!Number.isSafeInteger(record.position)||record.position<0) continue;
    const key=signature(record.table,record.original);
    if(key!==undefined&&incoming.has(key)) overlapping.add(record.table);
  }
  return [...overlapping].sort();
}
