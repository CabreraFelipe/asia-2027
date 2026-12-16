import { ACCOUNT_HEADER } from "../shared/account";
import { buildNativeBackup } from "../shared/native-backup-local-export";
import { BackupTransportError, nativeExportSource } from "../shared/native-backup-transport";
import { ACCOUNT_INVALIDATED } from "./account";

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
