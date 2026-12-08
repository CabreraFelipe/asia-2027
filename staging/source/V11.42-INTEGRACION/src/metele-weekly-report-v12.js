// The report retains legacy metrics only for the original reference account.
// Personal accounts get their own observed data without reference calendar assumptions.
function weekReport(proSummary=null){const input=$('weeklyDate'),today=date(),selected=validDate(input.value)?input.value:today,end=mon(selected);input.value=end;input.max=mon(today);
 const review=window.asiaProgress818.weekly887(data,end,today,window.asiaSchedule829.planned);if(!review){$('weeklyView').textContent='Este control todavía no está cerrado. Elegí el lunes actual o uno anterior.';return '';}
 const {current:c,weightChange}=review,r=c.report,start=c.start,metric=(m,u,n=1)=>m.value===null?'Sin datos':fmt(m.value,n)+' '+u+' · '+m.count+'/'+r.days+' días',ad=c.adherence,weight=entries(data.body).filter(([d,b])=>d>=start&&d<=c.end&&valid(b?.weight)&&b.weight>=20&&b.weight<=300);
 const legacy=data.settings?.goals101?.version===1,book=window.asiaExtras830.goals101(data.settings?.goals101),g=book.items.find(x=>x.id===book.primary),m=g?.kind==='Peso corporal'&&g.status==='Activa'?/^(\d{2,3}(?:[.,]\d{1,2})?)\s*kg$/i.exec(g.target.trim()):null,target=m?Number(m[1].replace(',','.')):null,goal=target>=20&&target<=300?target:null;
 const cards=(items)=>'<div class="weeklyCardsV12">'+items.map(([label,value,sub])=>'<div class="weeklyMetricV12"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong><span>'+esc(sub)+'</span></div>').join('')+'</div>';
 const table=(rows)=>'<table class="v4table weeklyTableV12"><tbody>'+rows.map(([k,v])=>'<tr><th scope="row">'+esc(k)+'</th><td>'+esc(v)+'</td></tr>').join('')+'</tbody></table>';
 const delta=weightChange===null?'—':(weightChange>0?'+':'')+fmt(weightChange,2)+' kg',sessions=c.sessions.length,series=c.sessions.reduce((n,w)=>n+w.sets,0);
 let report='<article class="weeklyReportV12"><div class="weeklyBrandV12">metele<span>.</span></div><p class="weeklyEyebrowV12">TU SEMANA EN PERSPECTIVA</p><h1>Informe semanal</h1><p class="meta">'+esc(labelDate(start))+' a '+esc(labelDate(c.end))+' · 7 días cerrados</p><h2>En pocas palabras</h2><p>'+esc(sessions?'Registraste '+sessions+(sessions===1?' sesión con series':' sesiones con series')+' durante la semana.':'No registraste sesiones con series durante esta semana.')+' '+esc(r.weight.count?'Tenés '+r.weight.count+(r.weight.count===1?' pesaje registrado.':' pesajes para revisar tu evolución.'):'No registraste tu peso durante esta semana.')+' La ausencia de datos no significa incumplimiento.</p>';
 report+=cards([['Peso medio',r.weight.value===null?'—':fmt(r.weight.value,2)+' kg',r.weight.count+'/7 días con peso'],['Cambio semanal',delta,weightChange===null?'Necesitás al menos 3 pesajes en cada semana':'Frente a la semana anterior'],['Entrenamiento',String(sessions),series+(series===1?' serie válida':' series válidas')]]);
 report+='<h2>Movimiento y entrenamiento</h2>'+table([['Rutinas previstas con series',c.planned?c.matched+'/'+c.planned:'Sin previstas'],['Otras sesiones con series',String(c.optional)],['Pasos promedio',metric(r.steps,'pasos',0)],['Minutos de cardio',c.cardio.value===null?'Sin datos':fmt(c.cardio.value,0)+' min · '+c.cardio.count+' sesiones con dato']]);
 if(c.sessions.length)report+='<h3>Sesiones registradas</h3>'+table(c.sessions.map(w=>[w.day+' · '+(routines[w.routine]?.name||'Rutina '+(w.routine+1)),w.sets+' series · '+(w.matching?'prevista':'otra / opcional')]));
 // The native Running domain already separates surfaces and uses exact metres/seconds.
 // No merging with classic cardio, gym or wearable activity: sources may overlap.
 if(window.asiaRunning1174&&typeof window.asiaRunning1174.metrics==='function'&&typeof window.asiaRunning1174.validate==='function'){
  try{
   const running=window.asiaRunning1174.validate(data.running1174,book),stats=window.asiaRunning1174.metrics(running,c.end);
   const duration=seconds=>Math.floor(seconds/60)+' min '+String(seconds%60).padStart(2,'0')+' s';
   const pace=seconds=>seconds===null?'Sin datos':Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+' min/km';
   report+='<h3>Running · registros propios</h3>'+table([['Sesiones registradas',String(stats.sessions)],['Distancia registrada',stats.sessions?fmt(stats.distanceM/1000,2)+' km':'Sin registros'],['Tiempo registrado',stats.sessions?duration(stats.seconds):'Sin registros'],['Mayor distancia registrada',stats.sessions?fmt(stats.longestM/1000,2)+' km':'Sin registros']]);
   if(!stats.sessions)report+='<p>No registraste carreras durante esta semana. Si corriste, podés registrarlas en Running para que aparezcan en el informe.</p>';
   if(stats.sessions)report+=table(Object.entries(stats.byMode).filter(([,v])=>v.sessions>0).map(([mode,v])=>[mode,v.sessions+(v.sessions===1?' sesión · ':' sesiones · ')+fmt(v.distanceM/1000,2)+' km · '+pace(v.pace)]));
   report+='<p class="tiny">Ritmo por modalidad, ponderado por distancia. Running se muestra por separado: puede coincidir con cardio, Gym o dispositivos. No se suman sus tiempos.</p>';
  }catch{report+='<h3>Running</h3><p>Registros no verificables en este informe. No podemos confirmar si registraste carreras durante esta semana.</p>';}
 }
 if(proSummary?.kind==='verified'&&proSummary.start===start&&proSummary.end===c.end){
  report+='<h3>Gym PRO · sesiones finalizadas</h3>'+table([['Sesiones PRO registradas',String(proSummary.sessions)],['Días con sesiones PRO',proSummary.days+'/7'],['Series efectivas PRO',String(proSummary.effectiveSets)]])+'<p class="tiny">No se suman a las sesiones clásicas: pueden corresponder al mismo entrenamiento. Se excluyen series de calentamiento y sesiones activas.</p>';
 }else if(proSummary?.kind==='unavailable')report+='<h3>Gym PRO</h3><p>No se pudo verificar esta fuente para el período. No se interpreta como ausencia de sesiones.</p>';
 report+='<p class="tiny">Una sesión con series no equivale a una sesión completa. Pasos: registro guardado de Apple Salud o manual, sin sumar ambas fuentes.</p><h2>Nutrición y recuperación</h2>'+table([['Calorías medias (días completos)',metric(r.kcal,'kcal',0)],['Proteína media (días completos)',metric(r.protein,'g')],['Sueño promedio',metric(r.sleep,'h')],['Recuperación promedio',metric(c.recovery,'/5')],['Fatiga percibida promedio',c.fatigue?metric(c.fatigue,'/5'):'Sin datos']])+'<p class="tiny">Sueño, recuperación y fatiga se muestran con su cobertura individual. Sin registro no significa descanso ni buena recuperación. No se calcula un puntaje de preparación.</p>';
 // Compare only complete manual weeks with the native recovery domain.
 if(typeof weeklyRecoveryEngineV12!=='undefined'&&typeof weeklyRecoveryNativeV12!=='undefined'){
  try{
   const recovery=weeklyRecoveryEngineV12.weeklyRecoveryV12({diary:data,end:c.end,today,recoveryApi:weeklyRecoveryNativeV12});
   report+='<h3>Comparación semanal de recuperación</h3>'+table(weeklyRecoveryEngineV12.recoveryComparisonRowsV12(recovery,fmt))+'<p class="tiny">Comparación solo con 7/7 días válidos en ambas semanas, por indicador. No es un puntaje de preparación ni determina cambios de carga.</p>';
  }catch{report+='<h3>Comparación semanal de recuperación</h3><p>No se pudo verificar el período.</p>';}
 }
 if(legacy)report+='<h3>Evaluación nutricional</h3>'+table([['Cumplimiento',ad.yes+' cumplidos · '+ad.partial+' parciales · '+ad.no+' no cumplidos'],['Cobertura',c.evaluated+'/'+c.eligible+' elegibles · '+c.pending+' pendientes · '+c.legacyCount+' sin evaluación verificable'],['Metas históricas',c.historicalGoals+'/'+c.evaluated+' con metas guardadas']])+'<p class="tiny">'+c.vacation+' días de vacaciones y '+c.outside+' fuera del calendario del programa; se mantienen sus reglas de evaluación históricas.</p>';
 else{
  if(c.evaluated>0||c.legacyCount>0)report+='<h3>Evaluación nutricional</h3>'+table([
   ['Días evaluados',String(c.evaluated)],
   ['Cumplidos',String(ad.yes)],['Parciales',String(ad.partial)],['No cumplidos',String(ad.no)],
   ['Registros sin evaluación verificable',String(c.legacyCount)],
   ['Días sin evaluación registrada',String(c.outside)]
  ])+'<p class="tiny">Se muestran las evaluaciones guardadas con objetivos verificables. Los demás registros se conservan y no cuentan como incumplidos.</p>';
  report+='<p class="tiny">Los promedios describen días completos registrados. En esta vista no se recalcula el cumplimiento de objetivos nutricionales.</p>';
 }
 // Imported-menu adherence describes self-reported meals, never estimated intake or legacy targets.
 if(data.importedDietV12!==undefined){
  const imported=window.asiaImportedDiet.dietAdherence(data.importedDietV12,start,c.end,today);
  if(imported.scheduled>0)report+='<h3 id="weeklyImportedDietV12">Dieta importada · seguimiento</h3>'+table([
   ['Cobertura de registros',imported.recorded+'/'+imported.scheduled+' comidas previstas'],
   ['Cumplidas',String(imported.followed)],['Parciales',String(imported.partial)],['No realizadas',String(imported.skipped)],['Sin registrar',String(imported.unrecorded)],
   ['Cumplidas entre las registradas',imported.recorded?imported.followed+'/'+imported.recorded+' ('+fmt(imported.followedRate*100,0)+' %)':'No evaluable sin registros']
  ])+'<p class="tiny">Las comidas sin registrar no se consideran incumplidas. Este seguimiento no estima calorías ni modifica las ingestas registradas.</p>';
 }
 report+='<h2>Evolución corporal</h2>'+chart('Peso medido',weight.map(([d,v])=>[d,v.weight]),'kg',null);
 if(!weight.length)report+='<p>Si querés seguir tu evolución corporal, registrá tu peso en los días que te resulten útiles. No hace falta completar datos que no mediste.</p>';
 else if(weight.length===1)report+='<p>Tenés una medición de peso en este período. No alcanza para estimar una tendencia.</p>';
 if(goal!==null&&r.weight.value!==null)report+='<p class="tiny">'+esc('Referencia actual (no histórica): '+fmt(goal,2)+' kg · diferencia de la media semanal: '+fmt(r.weight.value-goal,2)+' kg.')+'</p>';
 const recent=entries(data.body).filter(([d])=>d>=start&&d<=c.end),comp=fields.map(([k,n,u,step,min,max])=>{const pts=recent.filter(([,v])=>valid(v?.[k])&&v[k]>=min&&v[k]<=max);if(!pts.length)return '';const first=pts[0],last=pts.at(-1);return '<tr><th scope="row">'+esc(n)+' ('+esc(u)+')</th><td>'+esc(first[0])+'<br>'+fixed(first[1][k])+'</td><td>'+esc(last[0])+'<br>'+fixed(last[1][k])+'</td><td>'+(first[0]!==last[0]?fixed(last[1][k]-first[1][k]):'—')+'</td></tr>'}).join('');
 if(comp)report+='<h3>Composición corporal estimada</h3><table class="v4table weeklyTableV12"><thead><tr><th>Indicador</th><th>Inicial</th><th>Final</th><th>Δ</th></tr></thead><tbody>'+comp+'</tbody></table>';
 report+='<h2>Para la próxima semana</h2>';
 const reflection=data.diet?.[end]?.weeklyReview896;if(reflection?.priority)report+='<p><strong>Tu prioridad:</strong> '+esc(reflection.priority)+'</p>';if(reflection?.note)report+='<p class="weeklySavedAI">'+esc(reflection.note)+'</p>';
 if(!reflection?.priority&&!reflection?.note)report+='<p>Revisá qué registros te resultaron útiles y qué querés seguir observando.</p>';
 report+='<p class="tiny">Evitá ajustar la alimentación o la carga de entrenamiento por una sola medición. Datos descriptivos; no constituyen diagnóstico. La bioimpedancia es aproximada.</p>';
 const saved=window.asiaWeeklyAI;if(saved&&saved.control===end)report+='<h2>Análisis de IA guardado</h2><p class="tiny">'+esc(saved.at)+' · previo, puede no reflejar correcciones posteriores.</p><div class="weeklySavedAI">'+esc(saved.text)+'</div>';
 report+='</article>';$('weeklyView').innerHTML=report;return report}


// Only called for an explicit preview or print request. No cached PRO payload.
async function weeklyWithProV12(loadGym=()=>import('./gym84.mjs')){
 const session=typeof asiaCandidateSession==='undefined'?null:asiaCandidateSession;
 if(!session||blocked600||typeof disk600!=='string'||localStorage.getItem(key)!==disk600||JSON.stringify(data)!==disk600)return false;
 const html=weekReport();if(!html)return false;
 const input=$('weeklyDate'),view=$('weeklyView'),control=input.value,today=date(),raw=disk600;
 const guard=()=>session&&session===asiaCandidateSession&&!blocked600&&typeof raw==='string'&&disk600===raw&&localStorage.getItem(key)===raw&&JSON.stringify(data)===raw&&date()===today&&input.value===control&&$('weeklyView')===view&&view.isConnected&&view.innerHTML===rendered;
 const rendered=view.innerHTML;
 if(!guard())return false;
 let summary={kind:'unavailable'};
 try{
  const {validateGym}=await loadGym();
  if(!guard())return false;
  const value=await session.moduleStore.read('gym');
  if(!guard())return false;
  if(!Number.isSafeInteger(value?.revision)||value.revision<0)throw Error('Fuente no verificada');
  const review=window.asiaProgress818.weekly887(data,control,today,window.asiaSchedule829.planned);
  if(!review)return false;
  const {start,end}=review.current;
  const gym=value.revision?validateGym(value.payload):null;
  const rows=(gym?.sessions??[]).filter(s=>s.date>=start&&s.date<=end);
  // Re-read the revision to reject concurrent changes before publication.
  const fresh=await session.moduleStore.read('gym');
  if(!guard())return false;
  if(fresh?.revision!==value.revision||JSON.stringify(fresh.payload)!==JSON.stringify(value.payload))return false;
  summary={kind:'verified',start,end,sessions:rows.length,days:new Set(rows.map(s=>s.date)).size,effectiveSets:rows.reduce((n,s)=>n+s.entries.reduce((m,e)=>m+e.series.filter(t=>t.kind==='effective'&&t.done===true).length,0),0)};
 }catch{if(!guard())return false}
 if(!guard())return false;
 return !!weekReport(summary);
}
