// In-memory review receipt: no write capability. All read snapshots are supplied
// by the caller; this module cannot prove authentication or original capture.
import {previewStageTransitionV12} from './metele-stage-review-v12.mjs';
const check=(x,m)=>{if(!x)throw Error(m)};
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const revision=n=>Number.isSafeInteger(n)&&n>=0;
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const invalid='Cambió la cuenta, el respaldo o la revisión. Volvé a revisar.';
export async function openStageReviewReceiptV12({readSnapshot,backup,passphrase,cut,today,context,apis,policy}={}){
 check(typeof readSnapshot==='function'&&typeof apis?.validatePayload==='function'&&typeof apis?.decrypt==='function'&&typeof apis?.checksum==='function'&&typeof policy?.validAccount==='function','Revisión de respaldo no disponible.');
 check(context?.backupReviewed===true,'Revisá primero el respaldo cifrado.');
 const frozenContext=structuredClone(context);
 async function capture(){
  const v=structuredClone(await readSnapshot());
  check(exact(v,['accountId','revisions','payload'])&&policy.validAccount(v.accountId)&&exact(v.revisions,['local','modules','remote','gym'])&&Object.values(v.revisions).every(revision),'Estado de revisión no verificable.');
  const payload=apis.validatePayload(v.payload,policy),hasGym=Object.hasOwn(payload.modules,'gym');
  check(hasGym?v.revisions.gym>0:v.revisions.gym===0,'Revisión Gym PRO incoherente.');
  const raw=payload.entries.find(e=>e[0]==='asia2027-v1')?.[1];check(typeof raw==='string','No hay diario en el respaldo.');
  const gym={revision:v.revisions.gym,payload:hasGym?payload.modules.gym:null};
  return {accountId:v.accountId,revisions:v.revisions,payload,diary:JSON.parse(raw),gym};
 }
 const initial=await capture();
 // Reuse the existing integral sync backup envelope, not an invented format.
 // This validates a candidate-account backup only, not an original V10.6 device.
 let restored;
 try{restored=await apis.decrypt(backup,passphrase)}
 finally{passphrase=undefined}
 check(exact(restored,['format','accountId','payload'])&&restored.format==='asia-v1136-sync-v1'&&restored.accountId===initial.accountId,'Respaldo incompatible o de otra cuenta.');
 const original=apis.validatePayload(restored.payload,policy);restored=null;
 check(equal(original,initial.payload),'El respaldo no coincide con todo el contenido revisado.');
 const basis=s=>apis.checksum({accountId:s.accountId,revisions:s.revisions,payload:s.payload});
 let fingerprint=await basis(initial);
 const current=await capture();check(await basis(current)===fingerprint,invalid);
 let view=previewStageTransitionV12({diary:current.diary,cut,today,context:frozenContext,gym:current.gym,apis});
 const stop=()=>{fingerprint=null;view=null};
 return Object.freeze({
  read(){check(fingerprint!==null,invalid);return {kind:'stage-review-receipt',review:structuredClone(view),backupMatchesReviewedPayload:true,sourceCaptureVerified:false,accountAuthenticationVerified:false,canApply:false,migrationAuthorized:false}},
  cancel:stop,
  async recheck({today:now,context:nextContext}={}){
   try{
    check(fingerprint!==null&&now===today&&equal(frozenContext,nextContext),invalid);
    const snapshot=await capture(),hash=await basis(snapshot);
    check(fingerprint!==null&&hash===fingerprint,invalid);
    const next=previewStageTransitionV12({diary:snapshot.diary,cut,today:now,context:frozenContext,gym:snapshot.gym,apis});
    check(equal(next,view),invalid);
    return true;
   }catch(e){stop();throw e}
  }
 });
}
