import {projectHealthSources} from './health-sources.mjs';
import {mergeDailyHealthV12} from './health-daily-adapter-v12.mjs';
export function createHealthIngestionV12({enabled=false,authenticate,readAuthorizedSnapshot,seal,commitAuthorized,today}={}){
 const check=(v,m)=>{if(!v)throw Error(m)},exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
 const integer=x=>Number.isSafeInteger(x)&&x>=0;
 const valid=s=>s?.ok===true&&s.syntheticOnly===false&&typeof s.accountId==="string"&&/^acct_[a-f0-9]{32}$/.test(s.accountId)&&typeof s.csrf==="string"&&s.csrf.length>=16;
 check(enabled===true&&[authenticate,readAuthorizedSnapshot,seal,commitAuthorized,today].every(x=>typeof x==="function"),"Ingestión no habilitada");
 // Internal service: the HTTP/device adapter must verify the request and consent first.
 return async function ingest(request,input){
  check(exact(input,["sourceId","from","to","batch"])&&typeof input.sourceId==="string"&&/^health_[a-f0-9]{32}$/.test(input.sourceId),"Solicitud inválida");
  const payload=JSON.parse(JSON.stringify(input));
  const currentDay=today();
  projectHealthSources({sources:[],records:[],from:payload.from,to:payload.to,today:currentDay});
  const session=await authenticate(request);check(valid(session),"Sesión inválida");
  const {accountId,csrf}=session;
  const verify=async()=>{const s=await authenticate(request);check(valid(s)&&s.accountId===accountId&&s.csrf===csrf,"Cambió la sesión")};
  const snapshot=await readAuthorizedSnapshot({accountId,sourceId:payload.sourceId});
  check(exact(snapshot,["accountId","source","grantRevision","revision","records"])&&snapshot.accountId===accountId&&snapshot.source?.id===payload.sourceId&&snapshot.source.status==="active"&&integer(snapshot.grantRevision)&&snapshot.grantRevision>0&&integer(snapshot.revision)&&snapshot.revision<Number.MAX_SAFE_INTEGER,"Fuente no autorizada");
  const safe=JSON.parse(JSON.stringify(snapshot));
  const merged=mergeDailyHealthV12({source:safe.source,previous:safe.records,batch:payload.batch,from:payload.from,to:payload.to,today:currentDay});
  await verify();
  const context=Object.freeze({accountId,sourceId:payload.sourceId,grantRevision:safe.grantRevision,expectedRevision:safe.revision,nextRevision:safe.revision+(merged.changed?1:0)});
  // No plaintext measurements pass to commitAuthorized. The production sealer
  // must authenticate ciphertext against the account/source/revision context.
  const sealed=merged.changed?await seal({context,records:merged.records}):null;
  if(merged.changed)check(typeof sealed==="string"&&sealed.length>0&&sealed.length<=16000000,"Cifrado no confirmado");
  await verify();
  // The real repository MUST atomically recheck the live grant, owner and CAS.
  // For no-op replays it must still verify the grant and revision, without writes.
  const committed=await commitAuthorized({context,sealed});
  check(committed===true,"Conflicto o autorización revocada");
  await verify();
  return {changed:merged.changed,added:merged.added,revision:context.nextRevision};
 };
}
