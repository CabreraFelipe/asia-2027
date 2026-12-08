// MET-006: closed-week comparison with the native daily recovery rules.
// Read-only; no inferred recovery, readiness score, device reads or activity prescriptions.
const check=(ok,m)=>{if(!ok)throw Error(m)};
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const add=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10);
const keys=['sleep','recovery','fatigue'];
export function weeklyRecoveryV12({diary,end,today,recoveryApi}={}){
 check(day(end)&&day(today)&&end<today&&new Date(end+'T00:00:00Z').getUTCDay()===0,'Elegí una semana cerrada');
 check(diary&&typeof diary==='object'&&typeof recoveryApi?.build==='function','Fuente de recuperación no disponible');
 function summarize(offset){
  const dates=Array.from({length:7},(_,i)=>add(end,i-6-offset));
  const rows=dates.map(date=>{
   // Only the manual wellbeing fields from the existing recovery engine;
   // empty muscle mapping/work avoids counting gym or wearable activity again.
   const w=recoveryApi.build({diet:diary.diet??{}},date,today,{}).wellbeing;
   check(w&&keys.every(k=>w[k]===null||typeof w[k]==='number'&&Number.isFinite(w[k])),'Bienestar no verificable');
   return {date,sleep:w.sleep,recovery:w.recovery,fatigue:w.fatigue};
  });
  const metrics=Object.fromEntries(keys.map(k=>{
   const values=rows.map(x=>x[k]).filter(x=>x!==null);
   return [k,{days:values.length,mean:values.length?values.reduce((a,b)=>a+b,0)/values.length:null}];
  }));
  return {from:dates[0],to:dates[6],metrics};
 }
 const current=summarize(0),previous=summarize(7);
 const comparison=Object.fromEntries(keys.map(k=>{
  const a=current.metrics[k],b=previous.metrics[k];
  // A strict complete-week comparison avoids assuming that absent days
  // were equivalent, or comparing different samples of weekdays.
  return [k,a.days===7&&b.days===7?{delta:a.mean-b.mean,reason:null}:{delta:null,reason:'Faltan registros diarios en una o ambas semanas'}];
 }));
 return {current,previous,comparison,descriptiveOnly:true};
}


// Plain-text rows for the existing weekly report and its print/PDF view.
export function recoveryComparisonRowsV12(report,format){
 check(report?.descriptiveOnly===true&&typeof format==='function','Comparación inválida');
 const show=(m,unit)=>m.mean===null?'Sin registros (0/7 días)':format(m.mean,1)+' '+unit+' ('+m.days+'/7 días)';
 return [['Sueño','sleep','h'],['Recuperación percibida','recovery','/5'],['Fatiga percibida','fatigue','/5']].map(([label,k,unit])=>{
  const d=report.comparison[k].delta;
  const change=d===null?'No comparable: cobertura incompleta':Math.abs(d)<=Number.EPSILON*24*4?'Sin cambio registrado':Math.abs(d)<.05?(d>0?'Aumento':'Descenso')+' inferior a '+format(.05,2)+' '+unit:'Cambio: '+(d>0?'+':'')+format(d,1)+' '+unit;
  return [label,'Anterior: '+show(report.previous.metrics[k],unit)+' · Actual: '+show(report.current.metrics[k],unit)+' · '+change];
 });
}
