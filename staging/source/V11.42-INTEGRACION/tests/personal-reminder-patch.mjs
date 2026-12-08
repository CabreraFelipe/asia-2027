// Copy-only patch for the V10.6 reminder engines. Legacy schedule remains intact.
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Marcador de recordatorio inesperado');return s.replace(a,()=>b)};
export function personalReminders(source){
 source=once(source,"function localClock(now){","function localClock(now,zone='America/Montevideo'){");
 source=once(source,"timeZone:'America/Montevideo',year:","timeZone:zone,year:");
 source=once(source,"function clean(raw){return {",`function validZone(zone){if(typeof zone!=='string'||zone.length>100||!(zone==='UTC'||/^[A-Za-z_]+(?:\\/[A-Za-z0-9_+-]+)+$/.test(zone)))return false;try{new Intl.DateTimeFormat('en',{timeZone:zone});return true}catch{return false}}
function zoneFor(data){const z=data?.settings?.reminders821?.zone;return data?.settings?.goals101?.version!==1&&validZone(z)?z:'America/Montevideo'}
function resolveLocal(day,time,zone){const wall=day+'T'+time,base=Date.parse(wall+':00Z'),offsets=new Set();for(let h=-36;h<=36;h+=6){const probe=base+h*3600000,p=localClock(new Date(probe),zone);offsets.add(Date.parse(p.day+'T'+p.time+':00Z')-probe)}return [...offsets].map(x=>base-x).filter(ms=>{const p=localClock(new Date(ms),zone);return p.day+'T'+p.time===wall}).sort((a,b)=>a-b)}
function clean(raw){return {...(validZone(raw?.zone)?{zone:raw.zone}:{}),`);
 source=once(source,"const {day,time}=localClock(now),p=clean(","const {day,time}=localClock(now,zoneFor(data)),p=clean(");
 source=once(source,"const api={plan,clean,localClock,timeOK,","const api={plan,clean,localClock,timeOK,validZone,zoneFor,resolveLocal,");
 source=once(source,"const controls={},status=",`const zoneLabel=make('label','Zona horaria de tus avisos (IANA, por ejemplo America/Montevideo)');const zoneInput=make('input');zoneInput.id='reminderZoneV12';zoneInput.type='text';zoneInput.autocomplete='off';zoneInput.maxLength=100;zoneInput.placeholder='America/Montevideo';zoneLabel.append(zoneInput);cfg.append(zoneLabel);const zoneHelp=make('p','El calendario histórico conserva Uruguay. En cuentas personales elegí la zona de tus avisos; guardar no activa envíos push.','meta');cfg.append(zoneHelp);
const controls={},status=`);
 source=once(source,"function fill(){const p=clean(data.settings?.reminders821);","function fill(){const p=clean(data.settings?.reminders821);zoneInput.value=zoneFor(data);zoneInput.disabled=data.settings?.goals101?.version===1;");
 source=once(source,"if(keys.some(k=>!timeOK(controls[k].time.value)))","if(!zoneInput.disabled&&!validZone(zoneInput.value.trim())){status.textContent='Ingresá una zona horaria válida, por ejemplo America/Montevideo.';return;}if(keys.some(k=>!timeOK(controls[k].time.value)))");
 source=once(source,"const p=clean(data.settings?.reminders821);for(const k of keys){p.enabled","const p=clean(data.settings?.reminders821);if(!zoneInput.disabled)p.zone=zoneInput.value.trim();for(const k of keys){p.enabled");
 source=once(source,"function navigate(id,p){if(!allowed())return;if(localClock(new Date()).day!==p.day)","function navigate(id,p){if(!allowed())return;if(localClock(new Date(),zoneFor(data)).day!==p.day)");
 // The second occurrence is the weekly review guard.
 source=once(source,"function review(p,mark){if(localClock(new Date()).day!==p.day)","function review(p,mark){if(localClock(new Date(),zoneFor(data)).day!==p.day)");
 source=once(source,"d=localClock(now).day,prefs=","d=localClock(now,zoneFor(data)).day,prefs=");
 source=once(source,"${p.time} (Uruguay)","${p.time} (${zoneFor(data)})");
 source=once(source,"Preferencias guardadas localmente. Si hay una agenda activa, se intentará renovar al conectar; consultá la nube.","Guardaste tus preferencias en este dispositivo. Eso no confirma que los avisos estén programados ni que vayas a recibir notificaciones.");

 source=once(source,"d>='2026-11-30'&&d<='2027-03-08'","d>='1900-01-01'&&d<='2199-12-31'");
 source=once(source,"if(prefs.enabled.trend)trend=window.asiaProgress818?.stall887?.(data,d,72);","if(prefs.enabled.trend&&data.settings?.goals101?.version===1&&window.asiaSchedule829.referenceAt(d,data.settings))trend=window.asiaProgress818?.stall887?.(data,d,72);");
 source=once(source,"p.generic?'Calendario del aviso genérico 08:00: día elegible. No verifica entrega ni suscripción.':'Calendario del aviso genérico 08:00: día no elegible.'","data.settings?.goals101?.version!==1?'Tus avisos dependen de tus preferencias. No se aplica el calendario de avisos de referencia.':p.generic?'Calendario del aviso genérico 08:00: día elegible. No verifica entrega ni suscripción.':'Calendario del aviso genérico 08:00: día no elegible.'");
 source=once(source,"Horarios en Uruguay. Elegí qué mostrar al abrir la app y qué programar en la nube. Los nuevos avisos de check-in, estrategias y tendencias son optativos y solo locales; no se envían a Cloudflare ni activan IA. Para el pesaje push también debe estar marcada la opción de agenda inferior. Guardá y verificá la nube.","Elegí qué avisos querés ver en la app y cuáles querés programar para recibir notificaciones. El registro de bienestar, las estrategias y las tendencias son opcionales y solo se muestran en la app; no se envían a Cloudflare ni activan IA. Si querés recibir avisos de pesaje, marcá también la opción de pesaje en la agenda. Guardá tus preferencias y verificá el estado de la programación.");
 source=once(source,"Revisá todos los horarios.","Revisá los horarios: cada aviso necesita una hora válida.");
 source=once(source,"No se guardaron las preferencias.","No pudimos confirmar el guardado de tus preferencias.");
 source=once(source,"Sin recordatorios locales previstos o habilitados.","No tenés recordatorios locales previstos o habilitados. Si querés recibirlos en la app, revisá tus preferencias.");
 source=once(source,"${p.items.filter(i=>i.status==='pending').length} avisos para revisar.","${p.items.filter(i=>i.status==='pending').length} ${p.items.filter(i=>i.status==='pending').length===1?'aviso':'avisos'} para revisar.");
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
 source=once(source,"const start=planner.localClock(now).day,events=[];","const personal=source?.settings?.goals101?.version!==1,zone=personal?planner.zoneFor(source):'America/Montevideo',start=planner.localClock(now,zone).day,events=[];");
 source=once(source,"(extended&&includeWeight?115:14)","(!personal&&extended&&includeWeight?115:14)");
 source=once(source,"if(day>'2027-03-08')break;","if(!personal&&day>'2027-03-08')break;");
 source=once(source,"const p=planner.plan(source,new Date(day+'T00:00:00-03:00'),{cloud:true});","const sample=personal?planner.resolveLocal(day,'12:00',zone):[Date.parse(day+'T00:00:00-03:00')];if(sample.length!==1)continue;const p=planner.plan(source,new Date(sample[0]),{cloud:true});");
 source=once(source,"const due=Date.parse(day+'T'+item.time+':00-03:00');","const matches=personal?planner.resolveLocal(day,item.time,zone):[Date.parse(day+'T'+item.time+':00-03:00')];if(matches.length!==1)continue;const due=matches[0];");
 source=once(source,"(extended&&item.id==='weight'&&day<='2027-03-08')","(!personal&&extended&&item.id==='weight'&&day<='2027-03-08')");
 source=once(source,"timeZone:'America/Montevideo',day:'2-digit',month:'2-digit',hour:","timeZone:legacy.zoneFor(data),day:'2-digit',month:'2-digit',hour:");
 source=once(source,"timeZone:'America/Montevideo',day:'2-digit',month:'2-digit',year:","timeZone:legacy.zoneFor(data),day:'2-digit',month:'2-digit',year:");
 source=once(source,"+' · Uruguay':'Sin agenda pendiente'","+' · '+legacy.zoneFor(data):'Sin agenda pendiente'");
 source=once(source,"Cambio pendiente: pulsá Renovar agenda.","Cambio pendiente: tocá Renovar agenda para aplicar tus preferencias.");
 source=once(source,"No hay avisos futuros en el período programable.","No hay avisos futuros en este borrador. Revisá los horarios y los tipos de aviso que habilitaste.");
 source=once(source,"Suscripción push activa y permiso concedido en este dispositivo. No confirma recepción.","La suscripción está activa y diste permiso en este dispositivo. Eso no confirma que hayas recibido un aviso.");
 return once(source,"+' (Uruguay). Programá","+' ('+legacy.zoneFor(data)+'). Programá");
}
