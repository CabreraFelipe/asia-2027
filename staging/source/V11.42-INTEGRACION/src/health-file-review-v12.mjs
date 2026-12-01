import {previewHealthFileV12} from './health-file-preview-v12.mjs';
export const HEALTH_FILE_METRICS_V12=Object.freeze(['step_count','walking_running_distance','active_energy','basal_energy_burned','sleep']);
export function createHealthFileReviewV12({isCurrent,makeId}={}){
 if(typeof isCurrent!=='function'||typeof makeId!=='function')throw Error('Contexto no disponible');
 let generation=0,closed=false,preview=null;
 const clear=()=>{generation++;preview=null;};
 async function review({file,from,to,today,metrics,confirmed}={}){
  clear();const mark=generation,valid=()=>!closed&&mark===generation&&isCurrent()===true;
  if(!valid()||confirmed!==true||!Array.isArray(metrics)||!metrics.length||new Set(metrics).size!==metrics.length||!metrics.every(x=>HEALTH_FILE_METRICS_V12.includes(x)))throw Error('Elegí indicadores y confirmá los totales diarios.');
  if(!file||!Number.isSafeInteger(file.size)||file.size<1||file.size>512000||typeof file.arrayBuffer!=='function')throw Error('Seleccioná un CSV de hasta 512 KB.');
  const source={id:makeId(),provider:'file',status:'active',label:'Archivo en revisión',metrics:[...metrics]},bytes=new Uint8Array(await file.arrayBuffer());
  try{
   if(!valid())return null;
   if(bytes.byteLength!==file.size)throw Error('El archivo cambió durante la lectura.');
   const result=previewHealthFileV12({bytes,source,from,to,today,reviewedDailyTotals:true});
   if(!valid())return null;
   // The preview ID is ephemeral, not a persisted source or grant.
   preview={...result,source:{provider:'file',label:'Archivo en revisión'}};
   return structuredClone(preview);
  }finally{bytes.fill(0)}
 }
 return Object.freeze({review,clear,read(){if(closed||isCurrent()!==true){clear();return null}return preview===null?null:structuredClone(preview)},close(){closed=true;clear()}});
}
