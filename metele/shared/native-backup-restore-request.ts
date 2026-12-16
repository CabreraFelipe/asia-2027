import { selectNativeMerge } from "./native-backup-merge-selection";
import { SnapshotError, type NativeSnapshot, type SnapshotRow } from "./native-backup-snapshot";
import { validateNativeRestoreValues } from "./native-backup-restore-values";
import { checkNativeOpaqueData } from "./native-backup-opaque-data";
import { validNativePhotoBytes } from "./progress-photo";

const MAGIC=new TextEncoder().encode("METREST1");
const PREFIX=12;
// Conservative temporary request budget, separate from the downloadable archive.
// The server must enforce it before buffering. Not a physical-device guarantee.
export const NATIVE_RESTORE_REQUEST_MAX=16*1024*1024;
const HEADER_MAX=8*1024*1024;
const PHOTO_COUNT_MAX=64;
export class NativeRestoreBudgetError extends SnapshotError {
  constructor(readonly limit:"header"|"photos"|"total") {
    super(limit==="header"?"Los datos de la copia y de tu cuenta superan juntos el límite de recuperación de esta versión. Elegir menos fotos no reduce ese límite. Conservá tu copia.":limit==="photos"?"La selección supera el máximo de 64 fotos por recuperación. Probá una selección más chica.":"La selección supera el límite de 16 MiB por recuperación. Probá recuperar menos categorías por vez.");
  }
}
type Selection=Parameters<typeof selectNativeMerge>[2];
export type RestoreRequest={version:"metele-native-restore-request-v1";operationId:string;source:NativeSnapshot;reviewed:NativeSnapshot;selection:Selection;includeHistory:boolean};
type PhotoBytes=ReadonlyMap<string,Uint8Array<ArrayBuffer>>;
const invalid=()=>new SnapshotError("No pudimos comprobar la solicitud de recuperación.");
const record=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==="object"&&Object.getPrototypeOf(v)===Object.prototype;
function exact(v:Record<string,unknown>,keys:string[]){return Object.keys(v).length===keys.length&&keys.every(key=>Object.hasOwn(v,key));}

function validateRequest(value:unknown){
  if(!record(value)||!exact(value,["version","operationId","source","reviewed","selection","includeHistory"])||value.version!=="metele-native-restore-request-v1"||typeof value.operationId!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value.operationId)||typeof value.includeHistory!=="boolean"||!Array.isArray(value.selection)||!value.selection.every(item=>record(item)&&exact(item,["table","sourceId"])&&typeof item.table==="string"&&typeof item.sourceId==="string")) throw invalid();
  const source=validateNativeRestoreValues(value.source),reviewed=validateNativeRestoreValues(value.reviewed);
  checkNativeOpaqueData(source);checkNativeOpaqueData(reviewed);
  const request:RestoreRequest={version:value.version,operationId:value.operationId,source,reviewed,selection:value.selection as Selection,includeHistory:value.includeHistory};
  const plan=selectNativeMerge(source,reviewed,request.selection,request.includeHistory);
  const photos=plan.selectedSnapshot.tables.photos;
  if(photos.length>PHOTO_COUNT_MAX)throw new NativeRestoreBudgetError("photos");
  return {request,photos};
}
async function verify(bytes:Uint8Array<ArrayBuffer>,row:SnapshotRow){
  if(bytes.length!==row.bytes||!validNativePhotoBytes(bytes,row.content_type))throw invalid();
  const digest=await crypto.subtle.digest("SHA-256",bytes);
  if([...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,"0")).join("")!==row.sha256)throw invalid();
}

// Plaintext only in memory and for future authenticated same-origin HTTPS POST.
// Not a backup file. Never persist or log the payload. No phrase, credentials,
// destination identity or storage keys accepted in the request envelope.
function measureRequest(input:RestoreRequest){
  const header=new TextEncoder().encode(JSON.stringify(input));
  if(header.length<1)throw invalid();
  if(header.length>HEADER_MAX)throw new NativeRestoreBudgetError("header");
  const {photos}=validateRequest(JSON.parse(new TextDecoder().decode(header)));
  const total=PREFIX+header.length+photos.reduce((sum,row)=>sum+Number(row.bytes),0);
  if(total>NATIVE_RESTORE_REQUEST_MAX)throw new NativeRestoreBudgetError("total");
  return {header,photos,total};
}
// The same calculation is used by the UI and encoder, before reading selected
// photo bytes. This is a transport budget, not a guarantee of D1 or device capacity.
export function nativeRestoreRequestBudget(input:RestoreRequest){
  const {header,photos,total}=measureRequest(input);
  return {headerBytes:header.length,photoCount:photos.length,totalBytes:total};
}
export async function encodeNativeRestoreRequest(input:RestoreRequest,bytes:PhotoBytes){
  const {header,photos}=measureRequest(input);
  if(bytes.size!==photos.length)throw invalid();
  const prefix=new Uint8Array(PREFIX);
  prefix.set(MAGIC);new DataView(prefix.buffer).setUint32(8,header.length);
  const parts:Uint8Array<ArrayBuffer>[]=[prefix,header];
  let total=PREFIX+header.length;
  for(const row of photos){
    const original=bytes.get(String(row.id));
    if(!original||original.length!==row.bytes)throw invalid();
    total+=original.length;
    if(total>NATIVE_RESTORE_REQUEST_MAX)throw invalid();
    const copy=original.slice();
    await verify(copy,row);parts.push(copy);
  }
  return new Blob(parts,{type:"application/octet-stream"});
}

export async function decodeNativeRestoreRequest(blob:Blob){
  if(blob.size<PREFIX||blob.size>NATIVE_RESTORE_REQUEST_MAX)throw invalid();
  const prefix=new Uint8Array(await blob.slice(0,PREFIX).arrayBuffer());
  if(!MAGIC.every((byte,i)=>prefix[i]===byte))throw invalid();
  const length=new DataView(prefix.buffer).getUint32(8);
  if(length<1||length>HEADER_MAX||PREFIX+length>blob.size)throw invalid();
  const header=new Uint8Array(await blob.slice(PREFIX,PREFIX+length).arrayBuffer());
  let parsed:unknown;
  try{
    const decoded=new TextDecoder().decode(header),encoded=new TextEncoder().encode(decoded);
    if(encoded.length!==header.length||encoded.some((byte,i)=>byte!==header[i]))throw invalid();
    parsed=JSON.parse(decoded);
  }catch{throw invalid();}
  const {request,photos}=validateRequest(parsed);
  let offset=PREFIX+length;
  if(offset+photos.reduce((sum,row)=>sum+Number(row.bytes),0)!==blob.size)throw invalid();
  const bytes=new Map<string,Uint8Array<ArrayBuffer>>();
  for(const row of photos){
    const end=offset+Number(row.bytes);
    const photo=new Uint8Array(await blob.slice(offset,end).arrayBuffer());
    await verify(photo,row);bytes.set(String(row.id),photo);offset=end;
  }
  return {request,bytes};
}
