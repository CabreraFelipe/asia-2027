// Read-only optional period indicators. No automatic inference of goal outcome.
export function goalActivityReportV12({goal,closedOn,diary,book,api,gym,include=[]}={}){
 const check=(v,m)=>{if(!v)throw Error(m)},day=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 check(goal&&day(goal.start)&&day(closedOn)&&goal.start<=closedOn&&book?.items?.some(g=>g.id===goal.id&&g.start===goal.start),"Período o meta inválidos");
 check(Array.isArray(include)&&new Set(include).size===include.length&&include.every(k=>["running","strength","sport","nutrition"].includes(k)),"Indicadores inválidos");
 const within=d=>day(d)&&d>=goal.start&&d<=closedOn;
 const out={version:1,scope:{from:goal.start,to:closedOn},running:null,strength:null,sport:null};
 if(include.includes("running")){
  check(typeof api?.running?.validate==="function","Validador Running no disponible");
  const b=api.running.validate(diary?.running1174,book),rows=Object.values(b.sessions).filter(s=>within(s.day));
  const distanceM=rows.reduce((sum,s)=>sum+s.distanceM,0),seconds=rows.reduce((sum,s)=>sum+s.seconds,0);
  out.running={attribution:"period-only",sessions:rows.length,distanceM:rows.length?distanceM:null,seconds:rows.length?seconds:null,paceSecondsPerKm:distanceM>0?Math.round(seconds*1000/distanceM):null};
 }
 if(include.includes("strength")){
  const raw=diary?.work??{};check(raw&&typeof raw==="object"&&!Array.isArray(raw),"Diario inválido");
  const classic=Object.entries(raw).filter(([k,w])=>within(k.slice(0,10))&&w?.ex&&Object.values(w.ex).some(sets=>Array.isArray(sets)&&sets.some(s=>s?.done===true)));
  const classicDays=new Set(classic.map(([k])=>k.slice(0,10)));
  let pro=null;
  if(gym!==undefined){
   check(typeof api?.validateGym==="function","Validador Gym PRO no disponible");
   const verified=api.validateGym(gym),rows=verified.sessions.filter(s=>within(s.date));
   pro={sessions:rows.length,days:new Set(rows.map(s=>s.date)).size,effectiveSets:rows.reduce((sum,s)=>sum+s.entries.reduce((a,e)=>a+e.series.filter(t=>t.kind==="effective"&&t.done===true).length,0),0)};
  }
  out.strength={attribution:"period-only",classic:{recordedDays:classicDays.size,records:classic.length},pro,combinedTotal:null,reason:"Sources may overlap; no cross-source sum"};
 }
 if(include.includes("sport")){
  check(typeof api?.sport?.validate==="function","Validador deportivo no disponible");
  const b=api.sport.validate(diary?.sport1177,book),profiles=new Set(Object.values(b.profiles).filter(p=>p.goalId===goal.id).map(p=>p.id));
  const rows=Object.values(b.sessions).filter(s=>profiles.has(s.profileId)&&within(s.day));
  const measurements=Object.values(b.metrics).filter(m=>profiles.has(m.profileId)&&within(m.day));
  out.sport={attribution:"linked-profiles",profiles:profiles.size,sessions:rows.length,minutes:rows.length?rows.reduce((sum,s)=>sum+s.minutes,0):null,measurements:measurements.length};
 }
 if(include.includes("nutrition")){
  check(typeof api?.diet?.dietAdherenceForPeriod==="function","Validador de dieta no disponible");
  const x=api.diet.dietAdherenceForPeriod(diary?.importedDietV12,goal.start,closedOn,closedOn);
  out.version=2;
  out.nutrition={attribution:"period-only",scheduled:x.scheduled,recorded:x.recorded,followed:x.followed,partial:x.partial,skipped:x.skipped,unrecorded:x.unrecorded};
 }
 return out;
}
