// Read-only inventory of Gym configuration and active-session sources.
// Callers must establish account scope before supplying snapshots; no storage access.
import {inventoryGymHistoryV12} from './metele-gym-history-inventory-v12.mjs';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const clone=x=>structuredClone(x);
const check=(ok,message)=>{if(!ok)throw Error(message)};
const fields={exerciseLibrary104:'library104',exercisePhotos104:'photos104',routines826:'templates',schedule829:'clean',programmes102:'programmes'};
function activeSource(read,source,issues){
 if(!obj(read)||read.status==='unavailable'){
  issues.push({kind:'active-unavailable',source});
  return {source,status:'unavailable',raw:null,record:null};
 }
 check(read.status==='verified'&&(read.raw===null||typeof read.raw==='string'),'Lectura de sesión clásica inválida');
 if(read.raw===null)return {source,status:'absent',raw:null,record:null};
 let record;
 try{record=JSON.parse(read.raw)}catch{issues.push({kind:'active-invalid',source});return {source,status:'invalid',raw:read.raw,record:null};}
 if(record===null)return {source,status:'stored-null',raw:read.raw,record:null};
 const valid=obj(record)&&typeof record.key==='string'&&Number.isFinite(record.start)&&(record.start>0||record.start===0&&(Object.hasOwn(record,'baseline')||record.baselineUnavailable===true))&&Number.isInteger(record.index);
 if(!valid)issues.push({kind:'active-invalid',source});
 return {source,status:valid?'present':'invalid',raw:read.raw,record:clone(record)};
}
export function inventoryGymConfigurationV12({diary,gymRead,validateGym,legacyRules,scheduleRules,legacyActiveReads}={}){
 const history=inventoryGymHistoryV12({diary,gymRead,validateGym});
 check(obj(diary.settings??{}),'Configuraciones clásicas no verificables');
 const settings=diary.settings??{},issues=[...history.issues],classic={};
 for(const [key,method] of Object.entries(fields)){
  const owner=key==='schedule829'||key==='programmes102'?scheduleRules:legacyRules;
  check(typeof owner?.[method]==='function','Regla de configuración no disponible: '+key);
  const present=Object.hasOwn(settings,key);
  let status=present?'verified':'absent';
  if(present){
   try{
    // The classic readers use nullish defaults. An explicitly present null
    // is not evidence of an empty/verified configuration at cutover.
    check(settings[key]!==null&&settings[key]!==undefined,'Configuración presente sin valor');
    owner[method](clone(settings));
   }catch{status='invalid';issues.push({kind:'configuration-invalid',key});}
  }
  classic[key]={status,raw:present?clone(settings[key]):null};
 }
 const activeSources=['localStorage','sessionStorage'].map(source=>activeSource(legacyActiveReads?.[source],source,issues));
 const present=activeSources.filter(s=>s.status==='present');
 if(present.length>1)issues.push({kind:'classic-active-multiple-sources'});
 if(present.length&&history.active)issues.push({kind:'cross-model-active-conflict'});
 for(const s of present){
  const row=history.legacy.find(r=>r.key===s.record.key);
  if(!row||!row.validKey)issues.push({kind:'classic-active-history-unresolved',source:s.source,key:s.record.key});
 }
 // Preserve the full validated PRO snapshot, including settings extensions,
 // library, routines, plan and rest. Revision zero must not seed defaults.
 const pro=gymRead.revision===0?null:clone(gymRead.payload);
 return {history,classic,activeSources,pro,issues,configurationRevision:gymRead.revision,
  activeReconciled:false,readOnly:true};
}
