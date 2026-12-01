// Internal daily-total adapter contract; not a native SDK or provider endpoint.
import {projectHealthSources} from './health-sources.mjs';
export function normalizeDailyHealthV12({source,batch,from,to,today}={}){
 const check=(v,m)=>{if(!v)throw Error(m)};
 const exact=(o,keys)=>o&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
 check(source?.status==="active"&&["apple-export","healthkit","health-connect"].includes(source.provider),"Fuente no habilitada");
 projectHealthSources({sources:[source],records:[],from,to,today});
 check(exact(batch,["version","aggregation","records"])&&batch.version===1&&batch.aggregation==="daily-total"&&Array.isArray(batch.records)&&batch.records.length<=5000,"Lote diario inválido");
 // The caller must verify actual daily aggregation and metric semantics before constructing this internal contract.
 const specs={step_count:{count:["count",1]},walking_running_distance:{km:["km",1],m:["km",0.001]},active_energy:{kcal:["kcal",1]},basal_energy_burned:{kcal:["kcal",1]},sleep:{h:["h",1],min:["h",1/60]},apple_exercise_time:{min:["min",1],s:["min",1/60]}};
 const unique=new Map();
 for(const raw of batch.records){
  check(exact(raw,["day","metric","value","unit","revision","updatedAt"]),"Medición inválida");
  check(typeof raw.day==="string"&&raw.day>=from&&raw.day<=to&&source.metrics.includes(raw.metric),"Fecha o permiso fuera de alcance");
  check(raw.metric!=="apple_exercise_time"||source.provider!=="health-connect","Métrica exclusiva Apple");
  const spec=Object.hasOwn(specs,raw.metric)?specs[raw.metric]:null;
  check(spec&&Object.hasOwn(spec,raw.unit)&&typeof raw.value==="number"&&Number.isFinite(raw.value)&&raw.value>=0,"Unidad o métrica no soportada");
  const [units,factor]=spec[raw.unit],qty=raw.value*factor;
  const record={sourceId:source.id,day:raw.day,metric:raw.metric,qty,units,revision:raw.revision,updatedAt:raw.updatedAt};
  const key=JSON.stringify([record.day,record.metric,record.revision]),old=unique.get(key);
  check(!old||(old.qty===record.qty&&old.updatedAt===record.updatedAt),"Revisión contradictoria");
  if(!old)unique.set(key,record);
 }
 const records=[...unique.values()].sort((a,b)=>a.day.localeCompare(b.day)||a.metric.localeCompare(b.metric)||a.revision-b.revision);
 projectHealthSources({sources:[source],records,from,to,today});
 return records;
}

// Pure merge of one trusted source. No network, storage, account authorization or deletion.
export function mergeDailyHealthV12({source,previous,batch,from,to,today}={}){
 const incoming=normalizeDailyHealthV12({source,batch,from,to,today});
 if(!Array.isArray(previous)||previous.length>30000||previous.some(r=>r?.sourceId!==source.id))throw Error("Historial de otra fuente o inválido");
 projectHealthSources({sources:[source],records:previous,from,to,today});
 const map=new Map();let added=0;
 for(const [rows,isIncoming] of [[previous,false],[incoming,true]]){
  for(const r of rows){
   const key=JSON.stringify([r.day,r.metric,r.revision]),old=map.get(key);
   if(old&&(old.qty!==r.qty||old.units!==r.units||old.updatedAt!==r.updatedAt))throw Error("Conflicto de revisión histórica");
   if(!old){map.set(key,{...r});if(isIncoming)added++}
  }
 }
 if(map.size>30000)throw Error("Límite de historial: requiere almacenamiento segmentado");
 const records=[...map.values()].sort((a,b)=>a.day.localeCompare(b.day)||a.metric.localeCompare(b.metric)||a.revision-b.revision);
 return {records,added,changed:added!==0};
}
