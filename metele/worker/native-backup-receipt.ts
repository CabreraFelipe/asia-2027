import { SnapshotError } from "../shared/native-backup-snapshot";

const ACTION="backup.native.receipt";
const VERSION="metele-native-receipt-v1";
const validId=(id:unknown)=>typeof id==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
const validHash=(hash:unknown)=>typeof hash==="string"&&/^[0-9a-f]{64}$/.test(hash);
const invalid=()=>new SnapshotError("No pudimos comprobar la confirmación de la recuperación.");
export type NativeRestoreOperation={operationId:string;requestHash:string};
export type NativeRestoreResult={records:number;profile:boolean};

export async function nativeRestoreOperation(operationId:string,exactRequest:string):Promise<NativeRestoreOperation> {
  if(!validId(operationId)) throw invalid();
  const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(exactRequest));
  return {operationId:operationId.toLowerCase(),requestHash:[...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,"0")).join("")};
}
const where="user_id=?1 AND action=?2 AND CASE WHEN json_valid(detail) THEN json_extract(detail,'$.operationId') ELSE NULL END=?3";
function check(userId:string,op:NativeRestoreOperation) {
  if(!userId||!validId(op.operationId)||!validHash(op.requestHash)) throw invalid();
}

// This is a historical commit confirmation, NOT proof that all records still
// exist or that R2 bytes remain available. Audit detail is excluded from backup;
// restoring an old audit event never creates a live receipt in a new account.
export async function readNativeRestoreReceipt(db:D1Database,userId:string,op:NativeRestoreOperation):Promise<NativeRestoreResult|null> {
  check(userId,op);
  const {results}=await db.prepare(`SELECT detail FROM audit_log WHERE ${where} LIMIT 2`).bind(userId,ACTION,op.operationId).all<{detail:string}>();
  if(!results.length) return null;
  if(results.length!==1) throw invalid();
  let parsed:unknown;
  try {parsed=JSON.parse(results[0]!.detail);} catch {throw invalid();}
  if(parsed===null||typeof parsed!=="object"||Array.isArray(parsed)) throw invalid();
  const row=parsed as Record<string,unknown>;
  if(row.version!==VERSION||row.operationId!==op.operationId||!validHash(row.requestHash)||typeof row.records!=="number"||!Number.isSafeInteger(row.records)||row.records<0||typeof row.profile!=="boolean") throw invalid();
  if(row.requestHash!==op.requestHash) throw new SnapshotError("Este intento corresponde a otra recuperación. Revisá la copia de nuevo.");
  return {records:row.records,profile:row.profile};
}

// Append only to the final data batch. The operation cannot be acknowledged
// unless the same transaction committed, and concurrent duplicates roll back.
export function nativeRestoreReceiptInsert(db:D1Database,userId:string,op:NativeRestoreOperation,result:NativeRestoreResult) {
  check(userId,op);
  if(!Number.isSafeInteger(result.records)||result.records<0||typeof result.profile!=="boolean") throw invalid();
  const detail=JSON.stringify({version:VERSION,...op,...result});
  return db.prepare(`INSERT INTO audit_log (user_id,action,detail) VALUES (?1,CASE WHEN NOT EXISTS (SELECT 1 FROM audit_log WHERE ${where}) THEN ?2 ELSE NULL END,?4)`)
    .bind(userId,ACTION,op.operationId,detail);
}
