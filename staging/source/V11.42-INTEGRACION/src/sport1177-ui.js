// Sports UI: manual entry, review and explicit single diary save.
(()=>{'use strict';
const A=window.asiaSport1177,R=window.asiaRunning1174,S=window.asiaSchedule829,G=window.asiaGoals101,el=id=>document.getElementById(id),n=(tag,t)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;return e},uid=p=>p+'-'+Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
const panel=n('details');panel.id='sport1177';panel.className='card sectionfold';panel.append(n('summary','Rendimiento deportivo'),n('p','Perfil por deporte, planificación complementaria y registro. No es IA ni un programa de competición completo. La planificación manual revisa la agenda PRO y usa guardado cifrado coordinado local; revisá también los entrenamientos de equipo y otros dispositivos.'));el('home42').append(panel);
const status=n('p');status.id='sportStatus1177';status.setAttribute('role','status');
const field=(parent,id,label,type,value='',options=[])=>{const x=n(type==='select'?'select':'input'),l=n('label',label);x.id='sp1177-'+id;l.htmlFor=x.id;if(type==='select')for(const v of options)x.add(new Option(v,v));else{x.type=type;if(type==='number'){x.inputMode=id==='metricValue'?'decimal':'numeric';x.step=id==='metricValue'?'any':'1'}}x.value=value;parent.append(l,x);if(type==='number'){const error=n('p','');error.id=x.id+'-numericError';error.hidden=true;x.setAttribute('aria-describedby',error.id);x.numericFeedback=message=>{error.textContent=message;error.hidden=!message;if(message)x.setAttribute('aria-invalid','true');else x.removeAttribute('aria-invalid');};x.addEventListener('input',()=>x.numericFeedback(''));parent.append(error);}return x};
let sportFlight=false;
const btn=(parent,id,t,fn)=>{const b=n('button',t);b.type='button';b.id=id;b.style.minHeight='44px';b.style.minWidth='44px';b.style.maxWidth='100%';b.style.whiteSpace='normal';b.style.overflowWrap='anywhere';b.onclick=async()=>{if(sportFlight)return;sportFlight=true;panel.setAttribute('aria-busy','true');try{const result=fn();if(result&&typeof result.then==='function')await result}catch(e){status.textContent=e.message}finally{sportFlight=false;panel.setAttribute('aria-busy','false')}};parent.append(b);return b};
async function proCheck(rows){const store=typeof asiaCandidateSession!=='undefined'?asiaCandidateSession.moduleStore:null;if(!store)throw Error('No se pudo verificar Gym PRO');return A.proCalendarGuard(await store.read('gym'),rows);}
function requireStable(expected){if(busy()||basis()!==expected)throw Error('Cambió el diario o la sesión activa. Revisá nuevamente.');}
const checks=(parent,id,values)=>values.map((v,i)=>{const x=field(parent,id+i,v,'checkbox');return [x,v]});
const checked=rows=>rows.filter(([x])=>x.checked).map(([,v])=>v),num=x=>x.validity?.badInput||x.value===''?NaN:Number(x.value),book=()=>G.validate(data.settings?.goals101),record=()=>A.validate(data.sport1177,book());
function readSportQuantity(x,min,max,message,{integer=true,optional=false,positive=false}={}){
 if(optional&&x.value===''&&!x.validity?.badInput){x.numericFeedback?.('');return null;}
 const v=num(x);
 if(!Number.isFinite(v)||v<min||v>max||(integer&&!Number.isInteger(v))||(positive&&v<=0)){x.numericFeedback?.(message);x.focus();throw Error(message);}
 x.numericFeedback?.('');return v;
}
function optionalSportRpe(x){return readSportQuantity(x,1,10,'Revisá el esfuerzo percibido: ingresá un entero de 1 a 10 o dejalo vacío.',{optional:true});}
function metricSportValue(x,kind){const u=A.metricKinds[kind];if(!u)return num(x);const max=u==='s'?3600:u==='cm'?500:50000;return readSportQuantity(x,0,max,'Medición deportiva inválida: ingresá un resultado mayor a 0 y hasta '+max+' '+u+'.',{integer:false,positive:true});}
function busy(){return blocked600||localStorage.getItem(key)!==disk600||window.asiaGym84Ready!==true||window.asiaGym84Active===true||window.asiaGymHasSession532?.()||window.asiaClassicRunning532?.()}
function save(next,settings=data.settings){if(busy())throw Error('Finalizá la sesión activa o recargá los datos.');A.validate(next,G.validate(settings.goals101));A.assertCalendar(next,settings,data.running1174,S,R);const old=data;data={...data,settings,sport1177:next};if(!persist()){data=old;throw Error('No se guardó. Se conserva la configuración anterior.')}refresh();render();}
function open(){tab('home');panel.open=true;panel.scrollIntoView({block:'start'});render()}
window.asiaOpenSport1177=open;
const profileBox=n('details');profileBox.append(n('summary','Meta y perfil deportivo'));panel.append(profileBox);
const goal=field(profileBox,'goal','Meta existente o nueva','select','',['']),title=field(profileBox,'title','Nombre de nueva meta','text'),sport=field(profileBox,'sport','Deporte','select','',['',...A.sports]),other=field(profileBox,'other','Otro deporte','text'),position=field(profileBox,'position','Posición/rol (opcional)','text'),level=field(profileBox,'level','Experiencia deportiva','select','',['',...A.levels]),strength=field(profileBox,'strength','Experiencia de fuerza','select','',['',...A.levels]),plyo=field(profileBox,'plyo','Experiencia de pliometría','select','',['',...A.levels]),context=field(profileBox,'context','Contexto','select','',['','Recreativo','Competitivo']),location=field(profileBox,'location','Ubicación','select','',['',...A.locations]),surface=field(profileBox,'surface','Superficie','select','',['',...A.surfaces]),minutes=field(profileBox,'minutes','Tiempo por sesión (20–90 min)','number'),symptoms=field(profileBox,'symptoms','Síntomas preocupantes','select','',['',...A.symptoms]),safe=field(profileBox,'safe','Confirmo espacio/superficie seguros','checkbox');
profileBox.append(n('p','Capacidades a priorizar (en el orden de esta lista)'));const priorities=checks(profileBox,'cap',A.capacities);
const known=field(profileBox,'known','Confirmo material disponible (ninguno si no marco elementos)','checkbox');const equipment=checks(profileBox,'eq',A.equipment);
btn(profileBox,'sportSaveProfile1177','Guardar perfil',()=>{const old=book(),id=goal.value||uid('goal');let g=old;if(!goal.value){g=G.upsert(old,{id,title:title.value.trim(),kind:'Rendimiento deportivo',target:'',motivation:'',start:date(),deadline:'',status:'Activa',closedOn:'',result:''},date());if(!old.items.length)g=G.select(g,id)}const p={id:uid('sportprofile'),goalId:id,created:date(),sport:sport.value,other:sport.value==='Otro'?other.value.trim():'',position:position.value.trim(),level:level.value,strength:strength.value,plyometrics:plyo.value,context:context.value,priorities:checked(priorities),location:location.value,surface:surface.value,inventory:known.checked?checked(equipment):null,minutes:readSportQuantity(minutes,20,90,'Perfil deportivo inválido: ingresá entre 20 y 90 minutos enteros.'),symptoms:symptoms.value,safeSpace:safe.checked};const next=A.put(data.sport1177,'profiles',p,g,date());if(!confirm('¿Guardar esta versión del perfil deportivo? Se conservan los perfiles y planes anteriores.'+(hasSportEntryDraft()?' Se descartarán los datos de registro sin guardar al cambiar al nuevo perfil.':'')))return;save(next,{...data.settings,goals101:g});profile.value=p.id;acceptSportProfile();render();status.textContent='Perfil guardado.';});
const profile=field(panel,'profile','Perfil para planificar/registrar','select','',['']);
const eventBox=n('details');eventBox.append(n('summary','Partidos y entrenamiento de equipo'));panel.append(eventBox);
const eventDay=field(eventBox,'eventDay','Fecha','date',date()),eventType=field(eventBox,'eventType','Tipo','select','',['',...A.eventTypes]),eventMinutes=field(eventBox,'eventMinutes','Duración prevista o real (min)','number'),eventNotes=field(eventBox,'eventNotes','Notas','text');
btn(eventBox,'sportSaveEvent1177','Guardar evento',()=>{const row={id:uid('sportevent'),profileId:profile.value,day:eventDay.value,type:eventType.value,minutes:readSportQuantity(eventMinutes,5,360,'Evento deportivo inválido: ingresá entre 5 y 360 minutos enteros.'),notes:eventNotes.value.trim()};const next=A.put(data.sport1177,'events',row,book(),date());if(!confirm('¿Guardar evento? Si coincide con una sesión deportiva prevista, primero revisá ese plan.'))return;save(next);eventMinutes.value=eventNotes.value='';status.textContent='Evento guardado.';});
const planBox=n('details');planBox.append(n('summary','Generar bloque deportivo (hasta 4 semanas)'),n('p','Progresión técnica conservadora; sin sprints máximos ni cargas automáticas. La agenda evita coincidencias con fuerza clásica, Running y eventos declarados.'));panel.append(planBox);
const start=field(planBox,'start','Inicio','date',date()),end=field(planBox,'end','Fin','date',A.add(date(),13)),replace=field(planBox,'replace','Reemplazar tramo futuro (opcional)','select','',['']),days=checks(planBox,'day',['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado']);
const units={seconds:'s','seconds-per-side':'s por lado',reps:'reps','reps-per-side':'reps por lado',contacts:'contactos',metres:'m'};const preview=n('div');preview.id='sportPreview1177';let proposal=null,snapshot='',proSnapshot='',coordinatedPlan=null;
const input=()=>({profileId:profile.value,start:start.value,end:end.value,days:days.flatMap(([x],i)=>x.checked?[i]:[]),replaces:replace.value||null}),basis=()=>JSON.stringify([data.settings,data.running1174,data.sport1177,data.work,date()]);
btn(planBox,'sportReview1177','Revisar bloque',async()=>{proposal=null;preview.replaceChildren();if(busy())throw Error('Finalizá la sesión activa o recargá');const expected=basis(),form=input();const p=A.draft(form,data.sport1177,book(),data.settings,data.running1174,date(),S,R,data.work),pro=await proCheck(p.rows);requireStable(expected);if(JSON.stringify(form)!==JSON.stringify(input()))throw Error('Cambió el formulario');const request={draft:p,key:uid('sportplan'),view:{rows:p.rows}};await window.asiaCoachPersist1184.review('sport',request);requireStable(expected);if(JSON.stringify(form)!==JSON.stringify(input()))throw Error('Cambió el formulario');coordinatedPlan=request;proposal=p;snapshot=expected;proSnapshot=pro;for(const r of p.rows){const box=n('div');box.className='history';box.append(n('strong',r.day+' · '+r.minutes+' min'),n('p','Calentamiento 8 min · recuperación 4 min'));for(const d of r.drills){const e=A.find(d.exerciseId);box.append(n('p',e.name+' · '+d.sets+' × '+d.value+' '+units[d.unit]+' · pausa '+d.rest+' s. '+e.technique));}preview.append(box)}status.textContent='Borrador sin guardar. Trabajo técnico de base; no implica entrenar todas las capacidades seleccionadas ni alcanzar velocidad máxima.';});
btn(planBox,'sportApply1177','Aceptar bloque',async()=>{if(!proposal||basis()!==snapshot||busy())throw Error('Revisá nuevamente la propuesta');const reviewed=proposal,{rows,...p}=reviewed;if(JSON.stringify(p)!==JSON.stringify(input()))throw Error('Revisá los cambios');if(!confirm('¿Activar el bloque deportivo revisado? No cambia registros anteriores.'))return;const pro=await proCheck(rows);requireStable(snapshot);if(pro!==proSnapshot||proposal!==reviewed||JSON.stringify(p)!==JSON.stringify(input()))throw Error('Cambió Gym PRO o el formulario. Revisá nuevamente.');if(!coordinatedPlan||coordinatedPlan.draft!==reviewed)throw Error('Revisá nuevamente el guardado');const next={...data,sport1177:A.activate(data.sport1177,reviewed,coordinatedPlan.key,book(),data.settings,data.running1174,date(),S,R,data.work)};await window.asiaCoachPersist1184.apply('sport',coordinatedPlan,next);proposal=null;coordinatedPlan=null;preview.replaceChildren();refresh();render();status.textContent='Bloque deportivo guardado.';});
btn(planBox,'sportReject1177','Descartar borrador',()=>{window.asiaCoachPersist1184.discard();coordinatedPlan=null;proposal=null;preview.replaceChildren();status.textContent='Borrador descartado. Sin cambios.';});planBox.append(preview);
const reduceBox=n('details');reduceBox.append(n('summary','Reducir carga de un bloque futuro'),n('p','Si necesitás recuperar o liberar días, conservá solo sesiones o ejercicios de menor impacto ya prescritos. No se agregan ejercicios ni dosis. Se verifica la agenda PRO local de las sesiones restantes. Revisá los partidos y otros dispositivos. Si hay síntomas preocupantes, no entrenes sin valoración.'));panel.append(reduceBox);
const reducePlan=field(reduceBox,'reducePlan','Bloque vigente','select','',['']),reduceStart=field(reduceBox,'reduceStart','Desde (fecha futura)','date',A.add(date(),1)),reduceDays=checks(reduceBox,'reduceDay',['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado']),lowOnly=field(reduceBox,'reduceLow','Retirar ejercicios de impacto moderado','checkbox'),reduceConfirm=field(reduceBox,'reduceConfirm','Confirmo que el perfil, material, espacio y síntomas siguen vigentes','checkbox');
const reducePreview=n('div');reducePreview.id='sportReduction1192';let reduction=null,reductionBasis='',reductionPro='',coordinatedReduction=null;
const reduceInput=()=>({planId:reducePlan.value,start:reduceStart.value,days:reduceDays.flatMap(([x],i)=>x.checked?[i]:[]),lowOnly:lowOnly.checked});
function clearReduction(){reduction=null;coordinatedReduction=null;reducePreview.replaceChildren();}
function syncReductionDays(){const p=record().plans[reducePlan.value];for(const [i,[x]] of reduceDays.entries()){x.checked=!!p?.days.includes(i);x.disabled=!p?.days.includes(i)}clearReduction();}
reducePlan.onchange=syncReductionDays;
btn(reduceBox,'sportReviewReduction1192','Revisar reducción',async()=>{clearReduction();if(busy()||!reduceConfirm.checked)throw Error('Finalizá la sesión activa y confirmá vigencia del perfil');const expected=basis(),form=reduceInput();const r=A.draftReduction(form,data.sport1177,book(),data.settings,data.running1174,date(),S,R,data.work),pro=await proCheck(r.plan.rows);requireStable(expected);if(!reduceConfirm.checked||JSON.stringify(form)!==JSON.stringify(reduceInput()))throw Error('Cambió el formulario');const request={draft:r,key:uid('sportplan'),view:{rows:r.plan.rows}};await window.asiaCoachPersist1184.review('sportReduction',request);requireStable(expected);if(!reduceConfirm.checked||JSON.stringify(form)!==JSON.stringify(reduceInput()))throw Error('Cambió el formulario');coordinatedReduction=request;reduction=r;reductionBasis=expected;reductionPro=pro;
 reducePreview.append(n('h3','Antes y después · sin guardar'),n('p',r.before.length+' → '+r.plan.rows.length+' sesiones; '+r.before.reduce((a,x)=>a+x.drills.length,0)+' → '+r.plan.rows.reduce((a,x)=>a+x.drills.length,0)+' ejercicios previstos. Duración de las sesiones restantes sin cambios; no se estima una nueva carga.'));
 for(const old of r.before){const after=r.plan.rows.find(x=>x.day===old.day);reducePreview.append(n('strong',old.day),n('p','Antes: '+old.drills.map(d=>A.find(d.exerciseId).name).join(', ')),n('p','Después: '+(after?after.drills.map(d=>A.find(d.exerciseId).name).join(', '):'Descanso / sin sesión deportiva prescrita')));}
 status.textContent='Reducción revisada. Sin guardar.';
});
btn(reduceBox,'sportApplyReduction1192','Aceptar reducción',async()=>{if(busy()||!reduceConfirm.checked||!reduction||reductionBasis!==basis()||JSON.stringify(reduction.input)!==JSON.stringify(reduceInput()))throw Error('Revisá nuevamente la reducción');const reviewed=reduction;if(!confirm('¿Aplicar la reducción futura? Se conserva el bloque original y los registros.'))return;const pro=await proCheck(reviewed.plan.rows);requireStable(reductionBasis);if(pro!==reductionPro||reduction!==reviewed||!reduceConfirm.checked||JSON.stringify(reviewed.input)!==JSON.stringify(reduceInput()))throw Error('Cambió Gym PRO o el formulario. Revisá nuevamente.');if(!coordinatedReduction||coordinatedReduction.draft!==reviewed)throw Error('Revisá nuevamente el guardado');const next={...data,sport1177:A.activateReduction(data.sport1177,reviewed,coordinatedReduction.key,book(),data.settings,data.running1174,date(),S,R,data.work)};await window.asiaCoachPersist1184.apply('sportReduction',coordinatedReduction,next);clearReduction();refresh();render();status.textContent='Reducción deportiva guardada.';});
btn(reduceBox,'sportRejectReduction1192','Descartar reducción',()=>{window.asiaCoachPersist1184.discard();clearReduction();status.textContent='Reducción descartada. Sin cambios.';});reduceBox.append(reducePreview);
const log=n('details');log.append(n('summary','Registrar sesión realizada'));panel.append(log);
const logDay=field(log,'logDay','Fecha','date',date()),logPlan=field(log,'logPlan','Plan asociado (opcional)','select','',['']),logMinutes=field(log,'logMinutes','Duración real (min)','number'),rpe=field(log,'rpe','Esfuerzo 1–10 (opcional)','number'),notes=field(log,'notes','Notas','text'),completed=n('div');log.append(completed);
let drillBasis=null,acceptedLogDay=logDay.value,acceptedLogPlan=logPlan.value;
function logDrills(){
 const p=record().plans[logPlan.value],row=p?.profileId===profile.value?p.rows.find(r=>r.day===logDay.value):null;
 const nextBasis=JSON.stringify([profile.value,logPlan.value,logDay.value,row?.drills??null]);
 acceptedLogDay=logDay.value;acceptedLogPlan=logPlan.value;
 if(nextBasis===drillBasis)return;
 drillBasis=nextBasis;completed.replaceChildren();
 if(row)for(const d of row.drills){const label=n('label'),x=n('input');x.type='checkbox';x.value=d.exerciseId;label.append(x,n('span',A.find(d.exerciseId).name));completed.append(label);}
}
function changeLogContext(){
 if(logDay.value===acceptedLogDay&&logPlan.value===acceptedLogPlan)return;
 if(completed.querySelector('input:checked')&&!confirm('¿Cambiar la fecha o el plan? Vas a perder la selección de ejercicios realizados. La duración, el esfuerzo y las notas se conservan.')){logDay.value=acceptedLogDay;logPlan.value=acceptedLogPlan;return;}
 logDrills();
}
logPlan.onchange=logDay.onchange=changeLogContext;
btn(log,'sportSaveSession1177','Guardar sesión',()=>{const row={id:uid('sportsession'),profileId:profile.value,planId:logPlan.value||null,day:logDay.value,minutes:readSportQuantity(logMinutes,1,360,'Registro deportivo inválido: ingresá entre 1 y 360 minutos enteros.'),rpe:optionalSportRpe(rpe),notes:notes.value.trim(),completed:[...completed.querySelectorAll('input:checked')].map(x=>x.value)};save(A.put(data.sport1177,'sessions',row,book(),date()));logMinutes.value=rpe.value=notes.value='';for(const x of completed.querySelectorAll('input'))x.checked=false;status.textContent='Sesión deportiva guardada.';});
const metrics=n('details');metrics.append(n('summary','Mediciones de rendimiento'),n('p','Ingresá solo resultados reales, sin necesidad de hacer pruebas máximas. Usá el mismo protocolo para comparar.'));panel.append(metrics);
// MET-013: optional contextual help, no reads or writes.
{
 const help=n('details');help.id="sportHelpV12";
 help.append(n('summary',"Ayuda · mediciones comparables"),n('p',"Protocolo: describí cómo mediste, por ejemplo distancia, método de cronometraje y condiciones, para repetir la prueba de manera comparable."),n('p',"En un sprint, menos segundos representa un tiempo menor. En un salto vertical, más centímetros representa una altura mayor."),n('p',"Mejor intento y última marca pueden ser distintos. Una diferencia entre dos fechas no demuestra por sí sola una tendencia."));metrics.append(help);
}
const metricDay=field(metrics,'metricDay','Fecha','date',date()),kind=field(metrics,'metric','Prueba','select','',['',...Object.keys(A.metricKinds)]),val=field(metrics,'metricValue','Resultado (unidad indicada)','number'),unit=n('p','Elegí una prueba para ver su unidad.');unit.id='sportMetricUnit1177';unit.setAttribute('role','status');val.setAttribute('aria-describedby',unit.id+' '+val.id+'-numericError');metrics.append(unit);const protocol=field(metrics,'protocol','Protocolo y condiciones','text'),metricSurface=field(metrics,'metricSurface','Superficie','select','',['',...A.surfaces]),side=field(metrics,'side','Lado','select','',['','No aplica','Izquierda','Derecha']);
// UX-018: changing the test must never silently discard an entered result.
let selectedMetricKind=kind.value;
const hasMetricResult=()=>val.value!==''||!!val.validity?.badInput||protocol.value!==''||side.value!=='';
function syncMetricPrompt(){const u=Object.hasOwn(A.metricKinds,kind.value)?A.metricKinds[kind.value]:null;unit.textContent=u?'Unidad: '+u:'Elegí una prueba para ver su unidad.';protocol.placeholder=kind.value==='Equilibrio unilateral'?'Ej.: ojos abiertos, apoyo en un pie':u==='cm'?'Ej.: método de medición, posición inicial':u==='m'?'Ej.: nombre del test y condiciones':u==='s'?'Ej.: método de cronometraje, tipo de salida':'Elegí una prueba para ver un ejemplo.';}
syncMetricPrompt();
function acceptMetricKind(){selectedMetricKind=kind.value;syncMetricPrompt();val.value='';val.numericFeedback?.('');side.value='';protocol.value='';}
kind.onchange=()=>{if(kind.value===selectedMetricKind)return;if(hasMetricResult()&&!confirm('¿Cambiar de prueba? Vas a perder el resultado, el protocolo y el lado que hayas ingresado sin guardar.')){kind.value=selectedMetricKind;return;}acceptMetricKind();};
btn(metrics,'sportSaveMetric1177','Guardar medición',()=>{save(A.put(data.sport1177,'metrics',{id:uid('sportmetric'),profileId:profile.value,day:metricDay.value,kind:kind.value,unit:A.metricKinds[kind.value],value:metricSportValue(val,kind.value),protocol:protocol.value.trim(),surface:metricSurface.value,side:side.value},book(),date()));val.value='';status.textContent='Medición deportiva guardada.';});
const comparisonBox=n('div');comparisonBox.id='sportComparisons1191';metrics.append(comparisonBox);
function renderComparisons(b,g){
 // UX-003: render only the open measurement view, keeping unchanged cards and draft controls.
 if(!panel.open||!metrics.open){releaseComparisons();return;}
 const selectedProfile=profile.value,asOf=date();
 // Both callers supply record()/book(), which validate the complete state.
 const signature=JSON.stringify([selectedProfile,asOf,b.profiles[selectedProfile]??null,Object.values(b.metrics).filter(m=>m.profileId===selectedProfile&&m.day<=asOf)]);
 if(renderComparisons.basis===signature)return;
 const rows=A.metricComparisons(b,g,selectedProfile,asOf,{includeDaily:true});
 comparisonBox.replaceChildren(n('h3','Ficha de rendimiento · Marcas comparables'),n('p','Solo mismo perfil, prueba, protocolo escrito, superficie y lado. Compará únicamente condiciones realmente equivalentes. Mejor intento por fecha; no aumenta la carga automáticamente.'));
 const keyOf=r=>JSON.stringify([r.kind,r.unit,r.protocol,r.surface,r.side]);
 if(!rows.length)comparisonBox.append(n('p',!b.profiles[selectedProfile]?'Elegí un perfil deportivo para consultar sus mediciones.':'Todavía no hay mediciones comparables para este perfil. Registrá una medición con su protocolo y condiciones.'));
 else {const kinds=new Set(rows.map(r=>r.kind)).size,total=rows.reduce((sum,r)=>sum+r.count,0);comparisonBox.append(n('p',kinds+(kinds===1?' tipo de prueba':' tipos de prueba')+' · '+rows.length+(rows.length===1?' grupo de condiciones':' grupos de condiciones')+' · '+total+(total===1?' intento registrado.':' intentos registrados.')));}
 const missing=Object.keys(A.metricKinds).filter(k=>!rows.some(r=>r.kind===k));
 if(rows.length&&missing.length)comparisonBox.append(n('p','Sin registros en: '+missing.join(', ')+'. No son pruebas obligatorias.'));
 for(const [index,r] of rows.entries()){
  const card=n('div');card.className='history';const fmt=v=>Number(v.toFixed(4)).toLocaleString('es-UY',{maximumFractionDigits:4})+' '+r.unit;
  card.append(n('strong',r.kind+' · '+r.side),n('p',r.protocol+' · '+r.surface+' · '+r.count+(r.count===1?' intento en ':' intentos en ')+r.days+(r.days===1?' fecha':' fechas')),n('p','Mejor marca: '+fmt(r.best)+' · '+r.bestDay+(r.bestDays>1?' (igualada en '+r.bestDays+' fechas)':'')+' · Última fecha '+r.lastDay+': '+fmt(r.latest)));
  if(r.improvement===null)card.append(n('p','Sin comparación temporal: registrá otra medición en una fecha distinta y en las mismas condiciones.'));
  else {const delta=Math.abs(r.improvement),direction=r.improvement===0?'Sin cambio':r.lower?(r.improvement>0?'Tiempo menor':'Tiempo mayor'):(r.improvement>0?'Marca mayor':'Marca menor');const difference=r.improvement===0?'':delta<.0001?': diferencia inferior a 0,0001 '+r.unit:': '+fmt(delta);card.append(n('p','Primera fecha '+r.firstDay+': '+fmt(r.first)+' · '+direction+difference));card.append(n('p','Diferencia observada entre los mejores intentos de ambas fechas; no demuestra por sí sola una tendencia ni un cambio real del rendimiento.'));}
  // MET-027: show the same daily bests as the summary; render at most 20 dates on demand.
  const evolution=n('details'),timeline=n('div');evolution.append(n('summary','Ver evolución por fecha'),timeline);card.append(evolution);
  let page=0;const pageSize=20,active=()=>panel.open&&metrics.open&&evolution.open&&comparisonBox.contains(card)&&profile.value===selectedProfile&&date()===asOf;
  const renderDaily=()=>{
   if(!active())return;
   const daily=r.daily,pages=Math.ceil(daily.length/pageSize);page=Math.min(Math.max(0,page),pages-1);
   timeline.replaceChildren(n('p','Mejor intento de cada fecha, en las mismas condiciones. No se estiman valores entre fechas.'));
   const table=n('table'),head=n('thead'),header=n('tr'),body=n('tbody');table.append(head,body);head.append(header);
   for(const label of ['Fecha','Mejor marca ('+r.unit+')','Intentos']){const th=n('th',label);th.scope='col';header.append(th)}
   for(const d of daily.slice(Math.max(0,daily.length-(page+1)*pageSize),daily.length-page*pageSize).reverse()){const tr=n('tr');tr.append(n('td',d.day),n('td',String(d.best).replace('.',',')),n('td',String(d.attempts)));body.append(tr)}
   timeline.append(table);
   const count=n('p','Fechas '+(page*pageSize+1)+'–'+Math.min((page+1)*pageSize,daily.length)+' de '+daily.length);count.setAttribute('role','status');count.tabIndex=-1;timeline.append(count);
   if(pages>1){const nav=n('div');timeline.append(nav);const move=(delta)=>{if(!active()||!timeline.contains(nav)||page+delta<0||page+delta>=pages)return;page+=delta;renderDaily();const next=timeline.children[timeline.children.length-1];const target=next.children[delta<0?0:1];(target.disabled?next.children[delta<0?1:0]:target).focus();};
    const prev=btn(nav,'sportDailyPrevV12-'+index,'Más recientes',()=>move(-1)),next=btn(nav,'sportDailyNextV12-'+index,'Más antiguas',()=>move(1));prev.disabled=page===0;next.disabled=page===pages-1;}
  };
  evolution.ontoggle=()=>{if(!evolution.open){timeline.replaceChildren();page=0;}else renderDaily();};
  // MET-021: copy only conditions to the native form, never a recorded result.
  btn(card,'sportRepeatMetricV12-'+index,'Repetir estas condiciones',()=>{
   if(!panel.open||!metrics.open||!comparisonBox.contains(card)||profile.value!==selectedProfile)return;
   const current=A.metricComparisons(record(),book(),selectedProfile,date()).find(x=>keyOf(x)===keyOf(r));
   if(!current)throw Error('Las condiciones ya no están disponibles. Actualizá las mediciones.');
   if((hasMetricResult()||metricSurface.value!=='')&&!confirm('¿Preparar una nueva medición? Vas a perder los datos de la medición que todavía no guardaste. Las mediciones guardadas se conservan.'))return;
   kind.value=current.kind;acceptMetricKind();protocol.value=current.protocol;metricSurface.value=current.surface;side.value=current.side;metricDay.value=date();val.value='';
   status.textContent='Condiciones copiadas. Revisá fecha y protocolo, realizá la medición e ingresá el resultado real. No se guardó nada.';val.focus();
  });
  comparisonBox.append(card);
 }
 renderComparisons.basis=signature;
}
function releaseComparisons(){if(renderComparisons.basis!==undefined){renderComparisons.basis=undefined;comparisonBox.replaceChildren();}}
metrics.ontoggle=()=>{if(panel.open&&metrics.open)renderComparisons(record(),book());else releaseComparisons();};
const catalogBox=n('details');catalogBox.append(n('summary','Biblioteca de rendimiento · fichas técnicas iniciales'));panel.append(catalogBox);for(const e of A.catalog){const d=n('details');d.append(n('summary',e.name),n('p',e.capacities.join(' · ')+' · '+(e.equipment.join(', ')||'Sin material')+' · '+e.technique));catalogBox.append(d);}
const history=n('div');history.id='sportHistory1177';panel.append(history,status);
const historyFilters=n('details');historyFilters.append(n('summary','Filtrar registros deportivos'));
const historyFrom=field(historyFilters,'historyFrom','Desde (opcional)','date'),historyTo=field(historyFilters,'historyTo','Hasta (opcional)','date'),historyProfile=field(historyFilters,'historyProfile','Perfil deportivo','select','',['']),historyKind=field(historyFilters,'historyKind','Tipo de registro','select','',['','Evento','Previsto','Realizado','Medición']),historySearch=field(historyFilters,'historySearch','Buscar prueba, ejercicio o nota','search');
historySearch.maxLength=150;
const historyInputs=[historyFrom,historyTo,historyProfile,historyKind,historySearch];
const historyCount=n('p');historyCount.id='sportHistoryCountV12';historyCount.setAttribute('role','status');historyCount.tabIndex=-1;
// UX-002: bound visible cards without removing any records or changing the filter semantics.
const sportHistoryPageSize=20,sportHistoryPages={future:0,past:0};
// UX-002/003: reuse derived rows until the validated record or profile labels change.
// Keep the full signature (not object identity) so in-place edits also invalidate it.
let historyIndex=null,historyFiltered=null,historyFrame=null,historyView=null;
const resetHistoryPages=()=>{sportHistoryPages.future=sportHistoryPages.past=0;};
function cancelHistoryFrame(){if(historyFrame!==null){cancelAnimationFrame(historyFrame);historyFrame=null;}}
function releaseSportHistory(){cancelHistoryFrame();historyIndex=historyFiltered=historyView=null;while(history.children.length>3)history.lastElementChild.remove();historyCount.textContent='';}
const historyChanged=()=>{if(!panel.open)return;cancelHistoryFrame();resetHistoryPages();renderSportHistory(record(),book(),date());};
for(const x of historyInputs){x.onchange=historyChanged;x.setAttribute('aria-describedby',historyCount.id);x.setAttribute('aria-controls',history.id);}
historySearch.oninput=()=>{
 if(!panel.open)return;resetHistoryPages();
 if(historyFrame===null)historyFrame=requestAnimationFrame(()=>{historyFrame=null;if(panel.open)renderSportHistory(record(),book(),date());});
};
const historyClear=btn(historyFilters,'sportHistoryClearV12','Limpiar filtros',()=>{if(!panel.open)return;for(const x of historyInputs)x.value='';historySearch.focus();historyChanged()});historyClear.setAttribute('aria-controls',history.id);
function renderSportHistory(b,g,today){
 if(!panel.open)return;cancelHistoryFrame();
 const goalTitles=new Map(g.items.map(x=>[x.id,x.title]));
 const profileChoices=Object.keys(b.profiles).map(id=>{const p=b.profiles[id];return [id,(p.sport==='Otro'?p.other:p.sport)+' · '+(goalTitles.get(p.goalId)||'Meta deportiva')];});
 const profileBasis=JSON.stringify(profileChoices),selectedProfile=historyProfile.value;
 const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es-UY').trim();
 const indexBasis=JSON.stringify([b,profileChoices]);
 if(historyIndex?.basis!==indexBasis){
  const labels=new Map(profileChoices),rows=[];
  const add=(day,kind,profileId,headline,details=[])=>{const label=labels.get(profileId);rows.push({day,kind,profileId,headline,details,label,search:normalize([headline,label,...details].join(' '))});};
  for(const e of Object.values(b.events))add(e.day,'event',e.profileId,'Evento · '+e.type+' · '+e.minutes+' min (duración indicada)',e.notes?[e.notes]:[]);
  for(const r of A.effective(b))add(r.day,'planned',r.profileId,'Deportivo · Previsto · '+r.minutes+' min',r.drills.map(d=>A.find(d.exerciseId).name));
  for(const s of Object.values(b.sessions))add(s.day,'recorded',s.profileId,'Realizado · '+s.minutes+' min',[...(s.rpe===null?[]:['Esfuerzo percibido: '+s.rpe+'/10']),...(s.completed.length?['Ejercicios registrados: '+s.completed.map(id=>A.find(id).name).join(', ')]:[]),...(s.notes?[s.notes]:[])]);
  for(const m of Object.values(b.metrics))add(m.day,'measurement',m.profileId,m.kind+' · '+m.value+' '+m.unit,[m.protocol+' · '+m.surface+' · '+m.side]);
  const order=(a,b)=>a.day.localeCompare(b.day)||a.kind.localeCompare(b.kind)||a.headline.localeCompare(b.headline)||a.profileId.localeCompare(b.profileId);
  historyIndex={basis:indexBasis,rows:rows.sort(order),pastOrder:[...rows].sort((a,b)=>b.day.localeCompare(a.day)||order(a,b))};
  historyFiltered=null;
 }
 const rows=historyIndex.rows;
 if(historyProfile.sportChoicesV12!==profileBasis){historyProfile.replaceChildren(new Option('Todos los perfiles',''),...profileChoices.map(([id,label])=>new Option(label,id)));historyProfile.sportChoicesV12=profileBasis;}
 historyProfile.value=Object.hasOwn(b.profiles,selectedProfile)?selectedProfile:'';
 if(selectedProfile!==historyProfile.value)sportHistoryPages.future=sportHistoryPages.past=0;
 const from=historyFrom.value,to=historyTo.value,kinds={Evento:'event',Previsto:'planned',Realizado:'recorded','Medición':'measurement'},kind=historyKind.value;
 const validDay=d=>!d||/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>='1900-01-01'&&d<='2199-12-31'&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;

 const query=normalize(historySearch.value);
 // Keep the filter controls mounted so typing does not lose focus.
 if(!history.contains(historyFilters))history.append(n('h3','Agenda y registros deportivos'),historyFilters,historyCount);
 const issues=[];
 if(!validDay(from)||historyFrom.validity?.badInput)issues.push([historyFrom,'Ingresá una fecha de inicio válida.']);
 if(!validDay(to)||historyTo.validity?.badInput)issues.push([historyTo,'Ingresá una fecha de fin válida.']);
 if(from&&to&&validDay(from)&&validDay(to)&&!historyFrom.validity?.badInput&&!historyTo.validity?.badInput&&from>to)issues.push([historyTo,'La fecha de fin no puede ser anterior a la de inicio.']);
 if(kind&&!Object.hasOwn(kinds,kind))issues.push([historyKind,'Elegí un tipo de registro válido.']);
 const invalid=new Set(issues.map(([x])=>x));
 for(const x of historyInputs){if(invalid.has(x))x.setAttribute('aria-invalid','true');else x.removeAttribute('aria-invalid');}
 if(issues.length){
  historyView=null;while(history.children.length>3)history.lastElementChild.remove();
  sportHistoryPages.future=sportHistoryPages.past=0;historyCount.textContent='Revisá los filtros: '+issues.map(([,message])=>message).join(' ');return;
 }
 const filterBasis=JSON.stringify([from,to,historyProfile.value,kind,query,today]);
 if(historyFiltered?.basis!==filterBasis){
  const match=r=>(!from||r.day>=from)&&(!to||r.day<=to)&&(!historyProfile.value||r.profileId===historyProfile.value)&&(!kind||r.kind===kinds[kind])&&(!query||r.search.includes(query));
  historyFiltered={basis:filterBasis,future:rows.filter(r=>r.day>today&&match(r)),past:historyIndex.pastOrder.filter(r=>r.day<=today&&match(r))};
 }
 const count=historyFiltered.future.length+historyFiltered.past.length;
 const filtered=historyInputs.some(x=>x.value);
 const summaryText=!rows.length?'Todavía no registraste actividades ni mediciones deportivas.':filtered?count+' de '+rows.length+' registros coincidentes'+(!count?'. Probá otros filtros o elegí Limpiar filtros.':''):rows.length+' registros deportivos';
 if(historyCount.textContent!==summaryText)historyCount.textContent=summaryText;
 for(const key of ['future','past'])sportHistoryPages[key]=Math.min(Math.max(0,sportHistoryPages[key]),Math.max(0,Math.ceil(historyFiltered[key].length/sportHistoryPageSize)-1));
 const view={match:historyFiltered,future:sportHistoryPages.future,past:sportHistoryPages.past,filtered};
 if(historyView?.match===view.match&&historyView.future===view.future&&historyView.past===view.past&&historyView.filtered===view.filtered)return;
 while(history.children.length>3)history.lastElementChild.remove();
 function group(key,title,items,empty){
  history.append(n('h4',title));
  const pages=Math.max(1,Math.ceil(items.length/sportHistoryPageSize));
  const page=sportHistoryPages[key]=Math.max(0,Math.min(sportHistoryPages[key],pages-1)),offset=page*sportHistoryPageSize;
  if(!items.length){history.append(n('p',empty));return;}
  for(const r of items.slice(offset,offset+sportHistoryPageSize)){const item=n('div');item.className='history';item.dataset.sportDay=r.day;item.dataset.sportKind=r.kind;item.append(n('strong',r.day+' · '+r.headline),n('p',r.label),...r.details.map(t=>n('p',t)));history.append(item);}
  if(pages>1){
   const nav=n('div');nav.setAttribute('role','group');nav.setAttribute('aria-label','Páginas de '+title.toLocaleLowerCase('es-UY'));
   const summary=n('p',(offset+1)+'–'+Math.min(offset+sportHistoryPageSize,items.length)+' de '+items.length+' · página '+(page+1)+' de '+pages);summary.setAttribute('role','status');nav.append(summary);
   const move=(delta)=>{if(!panel.open||historyFrame!==null||!history.contains(nav)||sportHistoryPages[key]!==page)return;const nextPage=page+delta;if(nextPage<0||nextPage>=pages)return;const hadFocus=nav.contains(document.activeElement);sportHistoryPages[key]=nextPage;renderSportHistory(record(),book(),date());if(hadFocus){const preferred=document.getElementById('sportHistory-'+key+'-'+(delta<0?'prev':'next')),alternate=document.getElementById('sportHistory-'+key+'-'+(delta<0?'next':'prev'));const target=preferred&&!preferred.disabled?preferred:alternate&&!alternate.disabled?alternate:historyCount;target.focus();}};
   const prev=btn(nav,'sportHistory-'+key+'-prev','Anterior',()=>move(-1)),next=btn(nav,'sportHistory-'+key+'-next','Siguiente',()=>move(1));prev.disabled=page===0;next.disabled=page===pages-1;
   history.append(nav);
  }
 }
 group('future','Próximas actividades',historyFiltered.future,filtered?'No hay actividades futuras que coincidan con los filtros.':'No hay actividades futuras previstas.');
 group('past','Hoy e historial',historyFiltered.past,filtered?'No hay registros de hoy o anteriores que coincidan con los filtros.':'Todavía no hay registros de hoy o anteriores.');
 historyView=view;
}
function options(x,rows,blank){const selected=x.value,signature=JSON.stringify([blank,rows]);if(x.sportOptionsV12===signature)return;x.replaceChildren(new Option(blank,''),...rows.map(([k,v])=>new Option(v,k)));x.sportOptionsV12=signature;if([...x.options].some(o=>o.value===selected))x.value=selected;}
let selectedSportProfile=profile.value;
function hasSportEntryDraft(){return [eventMinutes,eventNotes,logMinutes,rpe,notes,val,protocol,metricSurface,side,logPlan].some(x=>x.value!==''||x.validity?.badInput)||!!completed.querySelector('input:checked');}
function acceptSportProfile(){if(profile.value===selectedSportProfile)return;selectedSportProfile=profile.value;eventMinutes.value=eventNotes.value=logMinutes.value=rpe.value=notes.value=val.value=protocol.value=metricSurface.value=side.value='';logPlan.value='';for(const x of [eventMinutes,logMinutes,rpe,val])x.numericFeedback?.('');drillBasis=null;}
function render(){const b=record(),g=book();options(goal,g.items.filter(x=>x.kind==='Rendimiento deportivo'&&x.status==='Activa').map(x=>[x.id,x.title]),'Nueva meta');options(profile,Object.values(b.profiles).map(p=>[p.id,(p.sport==='Otro'?p.other:p.sport)+' · '+p.location+' · '+p.created+' · '+(g.items.find(x=>x.id===p.goalId)?.title||'')]),'Elegí perfil');if(profile.value!==selectedSportProfile){const hadDraft=hasSportEntryDraft();acceptSportProfile();if(hadDraft)status.textContent='El perfil anterior ya no está disponible. Se descartaron los datos de registro sin guardar.';}options(replace,Object.values(b.plans).filter(p=>b.profiles[p.profileId]?.goalId===b.profiles[profile.value]?.goalId).map(p=>[p.id,p.start+' a '+p.end]),'Nuevo bloque');options(logPlan,Object.values(b.plans).filter(p=>p.profileId===profile.value).map(p=>[p.id,p.start+' a '+p.end]),'Sin plan');const previousReduction=reducePlan.value;options(reducePlan,Object.values(b.plans).filter(p=>p.profileId===profile.value&&p.end>date()&&!Object.values(b.plans).some(q=>q.replaces===p.id)).map(p=>[p.id,p.start+' a '+p.end]),'Elegí bloque');if(previousReduction!==reducePlan.value)syncReductionDays();logDrills();renderComparisons(b,g);renderSportHistory(b,g,date());}
profile.onchange=()=>{if(profile.value===selectedSportProfile)return;if(hasSportEntryDraft()&&!confirm('¿Cambiar de perfil? Vas a perder los datos de registro que todavía no guardaste. Tus registros guardados se conservan.')){profile.value=selectedSportProfile;return;}acceptSportProfile();render();};panel.ontoggle=()=>{if(panel.open)render();else{releaseSportHistory();releaseComparisons();}};const prior=refresh;refresh=function(){const v=prior.apply(this,arguments);if(panel.open)render();return v};render();
})();
