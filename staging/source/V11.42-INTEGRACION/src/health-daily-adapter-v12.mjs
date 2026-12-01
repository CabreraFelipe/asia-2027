// Internal daily-total adapter contract; not a native SDK or provider endpoint.
import {projectHealthSources} from './health-sources.mjs';
export function normalizeDailyHealthV12({source,batch,from,to,today}={}){
 const check=(v,m)=>{if(!v)throw Error(m)};
 const exact=(o,keys)=>o&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
 check(source?.status==="active"&&["apple-export","healthkit","health-connect"].includes(source.provider),"Fuente no habilitada");
 projectHealthSources({sources:[source],records:[],from,to,today});
 check(exact(batch,["version","aggregation","records"])&&batch.version===1&&batch.aggregation==="daily-total"&&Array.isArray(batch.records)&&batch.records.length<=5000,"Lote diario inválido");
 // The caller must verify actual daily aggregation and metric semantics before constructing this internal contract.
 const specs={step_count:{count:["count",1]},walking_running_distance:{km:["km",1],m:["km",0.001]},active_energy:{kcal:["kcal",1]},basal_energy_burned:{kcal:["kcal",1]},sleep:{h:["h",1],min:["h",1/60]},resting_heart_rate:{bpm:["bpm",1]},apple_exercise_time:{min:["min",1],s:["min",1/60]}};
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
