import { NATIVE_SNAPSHOT_TABLES, SnapshotError, validateNativeSnapshot } from "../shared/native-backup-snapshot";

const quote=(name:string)=>'"'+name.replaceAll('"','""')+'"';
const MAX_GUARD_TABLE_BYTES=1024*1024;
const MAX_GUARD_BYTES=8*1024*1024;

// D1 limits expression-tree depth to 100. A flat AND chain is parsed as
// left-deep, including the depth of every correlated subquery. Balance both
// levels of comparisons rather than weakening the guard or splitting commits.
function allTrue(parts:readonly string[]):string {
  if(parts.length===0) return "1";
  if(parts.length===1) return parts[0]!;
  const half=Math.floor(parts.length/2);
  return "(" + allTrue(parts.slice(0,half)) + " AND " + allTrue(parts.slice(half)) + ")";
}

// A read-only preview is not authorization to write later. Compare the exact
// owner-scoped projections again as the first statement of the final batch.
// The ordered row numbers preserve duplicates and the audit-log sequence;
// JSON array values preserve NULL, numeric values and the original JSON text.
// No credentials are projected or compared. R2 bytes require a separate check.
export function nativeRestoreUnchangedGuard(db:D1Database,userId:string,input:unknown) {
  if(!userId) throw new SnapshotError("No se pudo verificar la cuenta.");
  const snapshot=validateNativeSnapshot(input);
  const args:string[]=[userId];
  const checks:string[]=[];
  const encoder=new TextEncoder();
  let total=0;
  for(const spec of NATIVE_SNAPSHOT_TABLES) {
    const serialized=JSON.stringify(snapshot.tables[spec.table].map(row=>spec.columns.map(key=>row[key])));
    const size=encoder.encode(serialized).byteLength;
    total+=size;
    if(size>MAX_GUARD_TABLE_BYTES||total>MAX_GUARD_BYTES) throw new SnapshotError("La cuenta supera el límite de revisión de esta etapa.");
    args.push(serialized);
    const parameter="?"+args.length;
    const owner=quote(spec.owner), table=quote(spec.table);
    const fields=spec.columns.map(quote).join(",");
    const order=spec.order.map(quote).join(",");
    const equal=allTrue(spec.columns.map((key,i)=>`actual.${quote(key)} IS json_extract(expected.value,'$[${i}]')`));
    checks.push(`(SELECT COUNT(*) FROM ${table} WHERE ${owner}=?1)=json_array_length(${parameter})`);
    checks.push(`NOT EXISTS (SELECT 1 FROM (SELECT ${fields},row_number() OVER (ORDER BY ${order})-1 AS _native_row FROM ${table} WHERE ${owner}=?1) AS actual LEFT JOIN json_each(${parameter}) AS expected ON expected.key=actual._native_row WHERE expected.key IS NULL OR NOT (${equal}))`);
  }
  // NULL violates audit_log.action NOT NULL: the entire batch must roll back.
  // Never execute this guard independently of the authorized writes.
  return db.prepare(`INSERT INTO audit_log (user_id,action) VALUES (?1,CASE WHEN ${allTrue(checks)} THEN 'backup.native.merge' ELSE NULL END)`).bind(...args);
}
