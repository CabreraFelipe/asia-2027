// Copy-only patch for the V10.6 reminder engines. Legacy schedule remains intact.
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Marcador de recordatorio inesperado');return s.replace(a,()=>b)};
export function personalReminders(source){
 source=once(source,"d>='2026-11-30'&&d<='2027-03-08'","d>='1900-01-01'&&d<='2199-12-31'");
 source=once(source,"if(prefs.enabled.trend)trend=window.asiaProgress818?.stall887?.(data,d,72);","if(prefs.enabled.trend&&data.settings?.goals101?.version===1&&window.asiaSchedule829.referenceAt(d,data.settings))trend=window.asiaProgress818?.stall887?.(data,d,72);");
 source=once(source,"p.generic?'Calendario del aviso genérico 08:00: día elegible. No verifica entrega ni suscripción.':'Calendario del aviso genérico 08:00: día no elegible.'","data.settings?.goals101?.version!==1?'Tus avisos dependen de tus preferencias. No se aplica el calendario de avisos de referencia.':p.generic?'Calendario del aviso genérico 08:00: día elegible. No verifica entrega ni suscripción.':'Calendario del aviso genérico 08:00: día no elegible.'");
 const a=" if(inPeriod&&(!vac||generic))add('weight'";
 const branch=` if(data?.settings?.goals101?.version!==1){
  const start=data?.settings?.personalCalendar1173,own=dateOK(start)&&day>=start;
  const routine=own?a.routine:null;
  add('weight',a.weight,'Revisá el registro de peso.');
  add('diet',a.dietComplete,'Revisá el diario nutricional.');
  if(own&&Number.isInteger(routine))add('gym',a.matching,'Revisá la rutina prevista.');
  if(weekday(day)===1)add('weekly',p.reviewed.includes(day),p.reviewed.includes(day)?'Marcaste el informe como revisado.':'Revisá los siete días cerrados anteriores cuando quieras.');
  if(!context.cloud){
   const c=data?.diet?.[day]?.checkin89,answered=['energy','hunger','rest','stress','soreness'].filter(k=>Number.isInteger(c?.[k])&&c[k]>=1&&c[k]<=5).length;
   add('checkin',answered>0,'Registro de bienestar opcional.');
   if(Number.isSafeInteger(context.pendingStrategies)&&context.pendingStrategies>0)add('strategy',false,'Hay estrategias con revisión prevista o vencida.');
  }
  return {day,time,phase:own&&a.phase==='active'?'active':'outside',items,routine,generic:false,settings:p};
 }
`;
 return once(source,a,branch+a);
}
export function personalAgenda(source){
 return once(once(once(source,"const start=planner.localClock(now).day,events=[];","const start=planner.localClock(now).day,events=[],personal=source?.settings?.goals101?.version!==1;"),"(extended&&includeWeight?115:14)","(!personal&&extended&&includeWeight?115:14)"),"if(day>'2027-03-08')break;","if(!personal&&day>'2027-03-08')break;");
}
