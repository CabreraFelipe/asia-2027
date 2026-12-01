// Local preview of an explicit Metele CSV template. No vendor inference,
// persistence, account identity, provider grants or external communication.
import {projectHealthSources} from './health-sources.mjs';
const check=(v,m)=>{if(!v)throw Error(m)};
const own=(o,k)=>Object.hasOwn(o,k);
const specs=Object.freeze({
 step_count:{count:['count',1]},
 walking_running_distance:{km:['km',1],m:['km',0.001]},
 active_energy:{kcal:['kcal',1]},
 basal_energy_burned:{kcal:['kcal',1]},
 sleep:{h:['h',1],min:['h',1/60]}
});
export const HEALTH_FILE_TEMPLATE_V12='day,metric,value,unit\n';
const MAX_BYTES=512000,MAX_ROWS=5000;
// This restricted template intentionally contains no free-text fields, so no
// quoted CSV, locale-dependent decimal marks, timestamps or formulas.
function decode(bytes){
 check(bytes instanceof Uint8Array&&bytes.byteLength>0&&bytes.byteLength<=MAX_BYTES,'Tamaño de archivo no permitido');
 let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{throw Error('El archivo debe ser UTF-8')}
 check(!/[\u0000-\u0009\u000B\u000C\u000E-\u001F\u007F]/.test(text)&&!/\r(?!\n)/.test(text),'Formato de archivo no permitido');
 const lines=text.replace(/\r\n/g,'\n').split('\n');if(lines.at(-1)==='')lines.pop();
 check(lines[0]==='day,metric,value,unit'&&lines.length>1&&lines.length<=MAX_ROWS+1,'Plantilla o cantidad de filas inválida');
 return lines.slice(1);
}
export function previewHealthFileV12({bytes,source,from,to,today,reviewedDailyTotals=false}={}){
 check(reviewedDailyTotals===true,'Confirmá que el archivo contiene totales diarios sin solapamientos');
 check(source?.provider==='file'&&source?.status==='active','Fuente de archivo no disponible');
 projectHealthSources({sources:[source],records:[],from,to,today});
 const map=new Map(),duplicates=new Set();let duplicateCount=0;
 for(const [index,line] of decode(bytes).entries()){
  const cols=line.split(',');const error='Fila '+(index+2)+': formato, permiso o unidad inválidos';
  check(cols.length===4&&cols.every(x=>x===x.trim()&&x.length>0&&x.length<=80),error);
  const [day,metric,value,unit]=cols;
  check(/^\d{4}-\d{2}-\d{2}$/.test(day)&&day>=from&&day<=to&&own(specs,metric)&&source.metrics.includes(metric)&&own(specs[metric],unit)&&/^(?:0|[1-9]\d*)(?:\.\d{1,6})?$/.test(value),error);
  const [units,factor]=specs[metric][unit],qty=Number(value)*factor;
  const row={day,metric,qty,units};const key=JSON.stringify([day,metric]),prior=map.get(key);
  if(prior){check(prior.qty===qty&&prior.units===units,'Totales diarios contradictorios en fila '+(index+2));duplicateCount++;duplicates.add(key);continue}
  map.set(key,row);
 }
 const records=[...map.values()].sort((a,b)=>a.day.localeCompare(b.day)||a.metric.localeCompare(b.metric));
 // Projection is used only for validation, not as a source of real revisions.
 // The placeholders never leave this function or become stored records.
 projectHealthSources({sources:[source],records:records.map(r=>({...r,sourceId:source.id,revision:1,updatedAt:1})),from,to,today});
 return {version:1,kind:'file-preview',source:{id:source.id,provider:'file',label:source.label},coverage:{from,to},records,duplicateCount,duplicateGroups:duplicates.size,changesOriginal:false,requiresReview:true};
}
