import type { Context } from "hono";
import { ACCOUNT_HEADER } from "../shared/account";
import { decodeNativeRestoreRequest,NATIVE_RESTORE_REQUEST_MAX } from "../shared/native-backup-restore-request";
import { SnapshotError, hasLinkedExercises } from "../shared/native-backup-snapshot";
import { NativeOpaqueDataError } from "../shared/native-backup-opaque-data";
import { NativeRestoreStaleReview, restoreSelectedNativeRecords } from "./native-backup-initial-restore";
import type { AppEnv } from "./session";

class RequestLimit extends Error {}
async function boundedBody(request:Request){
  const declared=request.headers.get("content-length");
  if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>NATIVE_RESTORE_REQUEST_MAX))throw new RequestLimit();
  const reader=request.body?.getReader();
  if(!reader)throw new SnapshotError("Falta la solicitud de recuperación.");
  const parts:Uint8Array<ArrayBuffer>[]=[];
  let total=0,complete=false;
  try{
    while(true){
      const chunk=await reader.read();
      if(chunk.done){complete=true;break;}
      total+=chunk.value.length;
      if(total>NATIVE_RESTORE_REQUEST_MAX)throw new RequestLimit();
      parts.push(new Uint8Array(chunk.value));
    }
    if(declared!==null&&Number(declared)!==total)throw new SnapshotError("La solicitud está incompleta.");
    return new Blob(parts,{type:"application/octet-stream"});
  }finally{
    if(!complete)await reader.cancel().catch(()=>{});
    reader.releaseLock();
    parts.length=0;
  }
}

// Registered after sameOrigin and requireUser. The cookie selects the owner;
// the reviewed projection is untrusted until compared atomically by the writer.
export async function postNativeRestore(c:Context<AppEnv>){
  const userId=c.get("userId");
  if(c.req.header(ACCOUNT_HEADER)!==userId)return c.json({error:"La cuenta cambió. Volvé a abrir metele.",code:"account_changed"},409);
  if(c.req.header("Content-Type")!=="application/octet-stream")return c.json({error:"Formato de recuperación no válido."},415);
  try{
    const {request,bytes}=await decodeNativeRestoreRequest(await boundedBody(c.req.raw));
    // Stage 081: link-aware storage and backup are validated internally.
    // Do not introduce linked data into live accounts until all Gym editors
    // preserve identity (including old-client saves and session receipts).
    if(hasLinkedExercises(request.source)||hasLinkedExercises(request.reviewed)) {
      return c.json({error:"Esta copia incluye ejercicios vinculados. Conservá la copia hasta actualizar metele.",code:"exercise_links_not_active"},409);
    }
    const result=await restoreSelectedNativeRecords(c.env.DB,userId,request.source,request.reviewed,request.selection,{bucket:c.env.PHOTOS,bytes},request.operationId,request.includeHistory);
    return c.json({records:result.records,profile:result.profile,selectedGroups:result.selectedGroups,historyPending:result.historyPending,historyArchived:result.historyArchived});
  }catch(error){
    if(error instanceof RequestLimit)return c.json({error:"La recuperación supera el límite de esta versión."},413);
    if(error instanceof NativeOpaqueDataError)return c.json({error:"Hay datos que requieren revisión antes de recuperar la copia."},409);
    if(error instanceof NativeRestoreStaleReview)return c.json({error:error.message,code:"restore_review_stale"},409);
    if(error instanceof SnapshotError)return c.json({error:error.message},409);
    // Do not expose or log request bodies, storage keys, or database failures.
    return c.json({error:"No pudimos confirmar la recuperación. Conservá la copia y reintentá el mismo intento.",code:"restore_unconfirmed"},500);
  }
}
