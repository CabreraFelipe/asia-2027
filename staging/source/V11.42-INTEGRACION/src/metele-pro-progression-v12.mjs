// MET-004: read-only adapter for existing PRO history, not a second progression algorithm.
// No technique confirmation exists in PRO records. Never synthesize it from notes or RIR.
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const check=(ok,m)=>{if(!ok)throw Error(m)};
export function reviewProProgressionV12({gym,validateGym,classicGym,date,routineId,entryId,diet,increment=2.5}={}){
 check(day(date)&&typeof validateGym==='function'&&typeof classicGym==='function','Fuente o fecha no verificable');
 const state=validateGym(gym),routine=state.routines.find(r=>r.id===routineId),entry=routine?.entries.find(e=>e.id===entryId);
 check(entry,'Ejercicio de rutina no disponible');
 const from=new Date(Date.parse(date)-42*86400000).toISOString().slice(0,10);
 const candidates=state.sessions.filter(s=>s.routineId===routineId&&s.date>=from&&s.date<date&&s.entries.some(e=>e.id===entryId)).sort((a,b)=>b.date.localeCompare(a.date)||b.finish-a.finish);
 const rows=candidates.slice(0,3).map(s=>{
  const e=s.entries.find(e=>e.id===entryId);
  const effective=e.series.filter(t=>t.kind==='effective');
  return {date:s.date,exerciseId:e.exerciseId,range:e.reps,count:e.sets,discomfort:e.discomfort,sets:effective.map(t=>({kg:t.kg,reps:t.reps,rir:t.rir,done:t.done}))};
 });
 const output=(reason,decision=null)=>({kind:decision?.kind==='reduce'?'reduce':'hold',target:null,reason,rows,source:'PRO',technique:null});
 if(!rows.length)return output('Sin sesiones PRO recientes de esta rutina y ejercicio.');
 if(new Set(candidates.map(s=>s.date)).size!==candidates.length)return output('Hay más de una sesión comparable en un día; revisá el historial sin fusionar registros.');
 if(rows.some(e=>e.exerciseId!==entry.exerciseId||e.range!==entry.reps||e.count!==entry.sets))return output('Cambió la variante, el rango o el número de series. No se comparan configuraciones diferentes.');
 if(rows[0].discomfort!==0)return output('Molestia registrada o sin evaluar en la última sesión. No se propone una progresión.');
 if(!rows[0].sets.some(t=>t.done))return output('Última sesión sin series efectivas completadas para este ejercicio. Revisá el registro antes de comparar cargas.');
 if(rows[0].sets.some(t=>!t.done))return output('Última sesión con series efectivas incompletas. Revisá el registro antes de comparar cargas.');
 const work=Object.fromEntries(rows.map(row=>[row.date+'_0',{ex:{[entry.id]:row.sets.map(t=>({kg:t.kg,reps:t.reps,rir828:t.rir,done:t.done}))}}]));
 const decision=classicGym({work,diet:diet??{},settings:{goals101:{version:1}}},date,0,[entry.id,entry.sets,entry.reps],increment);
 // Reuse classic validation of comparability, repetitions and RIR. Never expose
 // its target: calendar/technique confirmation for this PRO routine is absent.
 if(decision.kind==='reduce')return output(decision.reason,decision);
 return output('Revisá las series efectivas y el RIR registrado. Gym PRO no conserva confirmación estructurada de técnica; no se propone aumentar carga ni repeticiones.',decision);
}


// Presentation rows are reusable by existing authorized Gym/history surfaces.
// Never label absent RIR or discomfort as normal, and do not expose notes.
export function proProgressionRowsV12(review){
 check(review?.source==='PRO'&&Array.isArray(review.rows)&&review.target===null,'Revisión PRO inválida');
 const show=v=>v===null||v===undefined?'Sin registro':String(v);
 return review.rows.map(row=>({
  date:row.date,
  series:row.sets.map(t=>t.done?show(t.kg)+' kg × '+show(t.reps)+' · RIR '+show(t.rir):'Serie sin completar'),
  discomfort:row.discomfort===null?'Molestia: sin registro':'Molestia: '+row.discomfort+'/10',
  technique:'Técnica: sin confirmación estructurada'
 }));
}
