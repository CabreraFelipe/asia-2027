// Server-only repository, not mounted. Production encryption is a separate dependency.
export function createHealthRepositoryV12({db,open,now=Date.now}={}){
 const check=(v,m)=>{if(!v)throw Error(m)};
 const account=x=>typeof x==="string"&&/^acct_[a-f0-9]{32}$/.test(x),source=x=>typeof x==="string"&&/^health_[a-f0-9]{32}$/.test(x);
 const integer=x=>Number.isSafeInteger(x)&&x>=0;
 const clock=()=>{const t=now();check(integer(t)&&t>0,"Reloj inválido");return t};
 check(typeof db?.prepare==="function"&&typeof open==="function"&&typeof now==="function","Repositorio no disponible");
 const select="SELECT account_id,source_id,provider,label,metrics_json,grant_revision,revision,envelope FROM health_sources_v12 WHERE account_id=? AND source_id=? AND revoked_ms IS NULL AND grant_expires_ms>?";
 async function readAuthorizedSnapshot({accountId,sourceId}){
  check(account(accountId)&&source(sourceId),"Identidad inválida");
  const row=await db.prepare(select).bind(accountId,sourceId,clock()).first();
  if(!row)return null;
  check(row.account_id===accountId&&row.source_id===sourceId&&integer(row.revision)&&integer(row.grant_revision)&&row.grant_revision>0,"Identidad o revisión inválida");
  const records=row.revision===0?[]:await open({accountId,sourceId,revision:row.revision,envelope:row.envelope});
  check(Array.isArray(records)&&records.length<=30000,"Historial inválido");
  // Recheck live grant and revision after decryption.
  const current=await db.prepare(select).bind(accountId,sourceId,clock()).first();
  if(!current||current.grant_revision!==row.grant_revision||current.revision!==row.revision)return null;
  return {accountId,source:{id:sourceId,provider:row.provider,status:"active",metrics:JSON.parse(row.metrics_json),label:row.label},grantRevision:row.grant_revision,revision:row.revision,records};
 }
 async function commitAuthorized({context,sealed}){
  const {accountId,sourceId,grantRevision,expectedRevision,nextRevision}=context??{};
  check(account(accountId)&&source(sourceId)&&integer(grantRevision)&&grantRevision>0&&integer(expectedRevision)&&integer(nextRevision),"Contexto inválido");
  const values=[accountId,sourceId,grantRevision,expectedRevision,clock()];
  const where="account_id=? AND source_id=? AND grant_revision=? AND revision=? AND revoked_ms IS NULL AND grant_expires_ms>?";
  if(sealed===null){
   check(nextRevision===expectedRevision,"Reintento inválido");
   const row=await db.prepare("SELECT revision FROM health_sources_v12 WHERE "+where).bind(...values).first();
   return row?.revision===expectedRevision;
  }
  check(nextRevision===expectedRevision+1&&typeof sealed==="string"&&sealed.length>=1&&sealed.length<=500000&&/^[\x20-\x7e]+$/.test(sealed),"Envoltura o revisión inválida");
  const r=await db.prepare("UPDATE health_sources_v12 SET envelope=?,revision=? WHERE "+where).bind(sealed,nextRevision,...values).run();
  check(r?.success===true&&[0,1].includes(r.meta?.changes),"Escritura no confirmada");
  return r.meta.changes===1;
 }
 return Object.freeze({readAuthorizedSnapshot,commitAuthorized});
}
