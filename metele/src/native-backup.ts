import { ACCOUNT_HEADER } from "../shared/account";
import { encodeNativeRestoreRequest, type RestoreRequest } from "../shared/native-backup-restore-request";

import { buildNativeBackup } from "../shared/native-backup-local-export";
import { BackupTransportError, nativeExportSource } from "../shared/native-backup-transport";
import { ACCOUNT_INVALIDATED, accountApi } from "./account";

// Future profile action: no download or persistent storage here. The caller owns
// cancellation on account changes, unmount and logout, and must discard stale Blobs.
export async function prepareNativeBackup(userId: string, phrase: string, signal?: AbortSignal) {
  if (!userId) throw new Error("No se pudo verificar la cuenta.");
  const source = nativeExportSource((path, requestSignal) => fetch("/api" + path, {
    method: "GET", headers: { [ACCOUNT_HEADER]: userId }, credentials: "same-origin",
    cache: "no-store", redirect: "error", signal: requestSignal,
  }));
  try {
    return await buildNativeBackup(source, phrase, signal);
  } catch (error) {
    if (error instanceof BackupTransportError && (error.status === 401 || error.code === "account_changed")) {
      window.dispatchEvent(new CustomEvent(ACCOUNT_INVALIDATED, { detail: userId }));
    }
    throw error;
  }
}


// Explicit read-only comparison; the local backup and its phrase are never
// sent to the server. Fetch the current account projection with the same
// bounded transport used for export.
export async function readNativeComparisonAccount(userId:string,signal?:AbortSignal) {
  if(!userId) throw new Error("No se pudo verificar la cuenta.");
  const source=nativeExportSource((path,requestSignal)=>fetch("/api"+path,{
    method:"GET",headers:{[ACCOUNT_HEADER]:userId},credentials:"same-origin",
    cache:"no-store",redirect:"error",signal:requestSignal,
  }));
  try {return await source.snapshot(signal);}
  catch(error) {
    if(error instanceof BackupTransportError&&(error.status===401||error.code==="account_changed")) window.dispatchEvent(new CustomEvent(ACCOUNT_INVALIDATED,{detail:userId}));
    throw error;
  }
}


export type NativeRecoveryConfirmation={records:number;profile:boolean;selectedGroups:number;historyPending:Record<string,number>;historyArchived?:Record<string,number>};
function countMap(value:unknown):value is Record<string,number>{
  return value!==null&&typeof value==="object"&&!Array.isArray(value)&&Object.values(value).every(n=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=0);
}
// The exact operation and Blob are retained only in memory for an uncertain
// response. No automatic retry and no password in either request.
export async function prepareNativeRecovery(request:RestoreRequest,bytes:ReadonlyMap<string,Uint8Array<ArrayBuffer>>){
  return encodeNativeRestoreRequest(request,bytes);
}
export async function confirmNativeRecovery(userId:string,body:Blob,expected:{groups:number;rows:number;profile:boolean;history:boolean;historyCounts:Record<string,number>},signal?:AbortSignal){
  const value=await accountApi<NativeRecoveryConfirmation>(userId,"/backup/native/restore",{
    method:"POST",headers:{"content-type":"application/octet-stream"},body,signal,
    cache:"no-store",credentials:"same-origin",redirect:"error",
  });
  const equalCounts=(a:Record<string,number>,b:Record<string,number>)=>Object.keys(a).length===Object.keys(b).length&&Object.entries(b).every(([key,count])=>a[key]===count);
  const pending=expected.history?Object.fromEntries(Object.keys(expected.historyCounts).map(key=>[key,0])):expected.historyCounts;
  if(value.records!==expected.rows||value.selectedGroups!==expected.groups||value.profile!==expected.profile||!countMap(value.historyPending)||!equalCounts(value.historyPending,pending)||(expected.history?(!countMap(value.historyArchived)||!equalCounts(value.historyArchived,expected.historyCounts)):value.historyArchived!==undefined)){
    throw new Error("No pudimos comprobar la confirmación. Conservá la copia y reintentá el mismo intento.");
  }
  return value;
}
