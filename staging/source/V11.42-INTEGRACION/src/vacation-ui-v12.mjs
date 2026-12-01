// Candidate-only replacement inside the existing Home vacation card.
import {vacationBook,vacationCalendarPreview,vacationDayV12,vacationTodayV12,vacationRoutineV12} from './personal-vacations-v12.mjs';
import {calculateVacationChangeV12} from './vacation-persistence-v12.mjs';
const host=document.getElementById('vacation44'),legacy=document.getElementById('vacationLegacy44'),persist=window.asiaCoachPersist1184;
if(host&&legacy&&persist&&!document.getElementById('vacationEditorV12')){
 const n=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e},copy=x=>JSON.parse(JSON.stringify(x)),dayAdd=(d,k)=>new Date(Date.parse(d)+k*86400000).toISOString().slice(0,10);
 const intro=n('p','Descansá o adaptá tu actividad durante un viaje. Tu planificación habitual se conserva.'),rows=n('div'),editor=n('div'),status=n('p'),preview=n('div'),dailyPanel=n('div');
 editor.id='vacationEditorV12';rows.id='vacationPeriodsV12';status.id='vacationStatusV12';status.setAttribute('role','status');preview.id='vacationPreviewV12';
 intro.className='meta';status.className='meta';host.insertBefore(intro,legacy);dailyPanel.id='vacationDailyV12';dailyPanel.hidden=true;host.append(rows,dailyPanel,editor,preview,status);
 let command=null,pending=null,busy=false,saving=false,disposed=false,renderBasis='',generation=0,dailyGeneration=0,dailyBasis='';
 const active=()=>!disposed&&!blocked600&&localStorage.getItem(key)===disk600;
 const currentBook=()=>vacationBook(data.personalVacationsV12,{legacy:data.settings?.goals101?.version===1});
 function btn(parent,id,title,action){const x=n('button',title);x.id=id;x.type='button';x.onclick=()=>{if(!saving&&!disposed)action()};parent.append(x);return x}
 function invalidate(){generation++;const hadReview=!!pending||busy&&!saving;pending=null;if(hadReview)persist.discard();preview.replaceChildren();status.textContent='';}
 function reset(){if(saving&&!disposed)return;invalidate();command=null;editor.replaceChildren();status.textContent='';}

 function clearDaily(){dailyGeneration++;dailyBasis='';dailyPanel.replaceChildren();dailyPanel.hidden=true;}
 const dailyContext=()=>JSON.stringify([disk600,date()]);
 const reasons={'recorded':'Ya hay actividad registrada.', 'gym-pro':'Hay una sesión Gym PRO activa, prevista o registrada.', 'gym-pro-unavailable':'No se pudo verificar Gym PRO.', 'sport-event':'Hay un evento deportivo cercano.', 'weekly-capacity':'El límite semanal está reservado por actividad prevista o registrada.', 'adjacent-activity':'Se reserva descanso tras actividad prevista o registrada.', 'travel-route-review':'Revisá que exista una ruta segura.', 'travel-space-review':'Confirmá un espacio deportivo seguro.', 'sport-profile-review':'Revisá el perfil y las condiciones de seguridad del deporte.'};
 function openDaily(p,day){if(!active())return;clearDaily();dailyBasis=dailyContext();dailyPanel.hidden=false;
  const future=day>date(),result=n('p'),space=n('input'),label=n('label','Confirmo que dispongo de espacio deportivo seguro para este día');
  result.id='vacationDailyResultV12';result.setAttribute('role','status');space.id='vacationSafeSpaceV12';space.type='checkbox';space.style.width='auto';label.prepend(space);
  dailyPanel.append(n('strong',(future?'Vista previa · ':'Orientación · ')+day),n('p','Lectura puntual, no sustituye ni ejecuta tu planificación. Revisá nuevamente antes de entrenar.'));
  if(p.approach==='maintain'&&p.disciplines.includes('sport'))dailyPanel.append(label);
  const details=n('div');details.id='vacationRoutineV12';
  const familiar=n('input'),familiarLabel=n('label','Confirmo que conozco la técnica, tengo un espacio seguro y puedo realizar actividad suave sin síntomas preocupantes');familiar.type='checkbox';familiar.id='vacationFamiliarV12';familiar.style.width='auto';familiarLabel.prepend(familiar);
  const materialFields=[];if(p.approach==='maintain'){dailyPanel.append(familiarLabel);const materials=n('fieldset');materials.append(n('legend','Material efectivamente disponible hoy'));
   for(const [key,title] of [['bands','Bandas'],['dumbbells','Mancuernas'],['gym','Gimnasio'],['cones','Conos'],['safe-running-route','Ruta segura']])if(p.equipment.includes(key)){const input=n('input'),l=n('label',title);input.type='checkbox';input.style.width='auto';input.id='vacationMaterial-'+key;l.prepend(input);materials.append(l);materialFields.push([key,input])}
   if(materialFields.length)dailyPanel.append(materials);
  }
  const resetDetails=()=>{dailyGeneration++;details.replaceChildren();result.textContent='Revisá nuevamente con el contexto actualizado.';};
  space.onchange=familiar.onchange=resetDetails;for(const [,input] of materialFields)input.onchange=resetDetails;
  const reviewDay=btn(dailyPanel,'vacationDailyReviewV12','Revisar orientación',async()=>{
   if(!active()||dailyBasis!==dailyContext()){clearDaily();return;}
   const mark=++dailyGeneration,before=dailyContext(),safeSportSpace=space.checked,familiarAndSafe=familiar.checked,confirmedEquipment=materialFields.filter(([,input])=>input.checked).map(([key])=>key);details.replaceChildren();result.textContent='Revisando actividad…';
   try{const projection=vacationDayV12(data.personalVacationsV12,day,{legacy:data.settings?.goals101?.version===1});
    if(!projection||projection.id!==p.id)throw Error('Período cambió');
    let gym;
    if(projection.phase==='active'&&!projection.rest){try{const s=await asiaCandidateSession.moduleStore.read('gym');if(Number.isSafeInteger(s?.revision)&&s.revision>=0)gym=s.revision===0?{active:null,sessions:[],planned:[]}:s.payload}catch{}}
    if(mark!==dailyGeneration||!active()||before!==dailyContext()){if(mark===dailyGeneration)clearDaily();return;}
    const guidance=vacationTodayV12(data,{strength:window.asiaSchedule829,running:window.asiaRunning1174,sport:window.asiaSport1177},day,{gym,safeSportSpace});
    const labels={rest:'Descanso programado. Conservá tu planificación habitual.',return:'Regreso: retomá tu planificación habitual sin compensar sesiones omitidas.',outside:'No hay período aplicable.',protected:'Día protegido. '+(reasons[guidance.reason]??'No hay alternativa verificada.'),'no-alternative':'No hay alternativa compatible verificada.'};
    const summary=guidance.state==='optional'?'Actividad opcional · '+guidance.suggestion.minutes+' min · '+guidance.suggestion.description:labels[guidance.state];
    result.textContent=summary+(guidance.capacity?' · Días previos reservados: '+guidance.capacity.reservedDays+'/'+guidance.capacity.weeklyLimit+'.':'');
    if(guidance.state==='optional'){const routine=vacationRoutineV12(data,{strength:window.asiaSchedule829,running:window.asiaRunning1174,sport:window.asiaSport1177,gym:window.asiaGym826},day,{gym,safeSportSpace,familiarAndSafe,confirmedEquipment});
     if(routine.state==='preview'){details.append(n('h3','Alternativa para revisar'),n('p','Hasta '+Math.ceil(routine.budgetSeconds/60)+' min · actividad suave y opcional. No se inicia una sesión ni se guarda actividad.'),n('p','3 min de entrada en calor suave'));const units={'seconds':'s','seconds-per-side':'s por lado','reps':'repeticiones','reps-per-side':'repeticiones por lado'};for(const step of routine.steps)details.append(n('p',step.name+' · '+step.sets+' × '+step.value+' '+units[step.unit]+' · descanso '+step.rest+' s'+(step.equipment.length?' · '+step.equipment.map(x=>({'bands':'Bandas','dumbbells':'Mancuernas','cones':'Conos','safe-running-route':'Ruta segura'}[x]??x)).join(', '):' · sin material')),n('p',step.technique));details.append(n('p','3 min de vuelta a la calma. No busques el fallo ni compenses sesiones omitidas. Suspendé si aparece dolor o malestar.'));}
     else details.append(n('p','No hay una rutina compatible verificada con el material y las condiciones confirmadas. No se genera una alternativa por defecto.'));
    }
   }catch{if(mark===dailyGeneration&&active()&&before===dailyContext())result.textContent='No se pudo verificar la orientación. No se propone actividad.';else if(mark===dailyGeneration)clearDaily();}
  });
  btn(dailyPanel,'vacationDailyCloseV12','Cerrar orientación',clearDaily);dailyPanel.append(result,details);reviewDay.className='secondary';
 }
 function renderRows(force=false){if(disposed)return;if(dailyBasis&&dailyBasis!==dailyContext())clearDaily();const book=currentBook(),today=date(),basis=JSON.stringify([book,today,legacy.hidden]);if(!force&&basis===renderBasis)return;renderBasis=basis;rows.replaceChildren();
  const periods=[...book.periods].sort((a,b)=>a.start.localeCompare(b.start));if(!periods.length&&legacy.hidden)rows.append(n('p','No tenés vacaciones configuradas.'));
  for(const p of periods){const card=n('div'),state=p.cancelled?'Canceladas':today<p.start?'Programadas':today<=p.end?'Activas':'Finalizadas';card.className='history';card.append(n('strong',p.title+' · '+state),n('p',p.start+' – '+p.end+' · Regreso: '+dayAdd(p.end,1)),n('p',(p.approach==='rest'?'Descanso completo':'Actividad opcional · '+p.daysPerWeek+' días/semana · '+p.minutes+' min')+' · '+(p.nutrition==='flexible'?'Nutrición flexible':'Nutrición habitual')));
   if(!p.cancelled&&today<=dayAdd(p.end,1)){const day=today<p.start?p.start:today;btn(card,'vacDay-'+p.id,today<p.start?'Vista previa del primer día':'Orientación del día',()=>openDaily(p,day));}
   if(!p.cancelled&&p.start>today){btn(card,'vacEdit-'+p.id,'Editar',()=>startForm(p));btn(card,'vacCancel-'+p.id,'Cancelar período',()=>{reset();command={kind:'cancel',id:p.id};status.textContent='Revisá la cancelación. Se conserva el historial.';btn(editor,'vacReviewV12','Revisar cancelación',review)})}rows.append(card)}
  const add=btn(rows,'vacCreateV12','Configurar vacaciones',()=>startForm());add.className='secondary';
 }
 function startForm(existing){if(busy||!active())return;reset();const start=dayAdd(date(),1);
  command={kind:existing?'edit':'create',period:existing?copy(existing):{id:'vac-'+Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join(''),title:'Vacaciones',start,end:start,approach:'rest',disciplines:[],minutes:20,daysPerWeek:0,equipment:[],nutrition:'flexible',cancelled:false}};
  const p=command.period;
  const field=(id,label,type,value,set,choices)=>{const l=n('label',label),x=n(choices?'select':'input');x.id=id;l.htmlFor=id;if(choices){for(const [v,t] of choices){const o=n('option',t);o.value=v;x.append(o)}}else x.type=type;x.value=String(value);x.oninput=()=>{invalidate();set(x.value)};l.append(x);editor.append(l);return x};
  const title=field('vacTitleV12','Nombre','text',p.title,v=>p.title=v.trim());title.maxLength=60;
  const begin=field('vacStartV12','Desde','date',p.start,v=>p.start=v);begin.min=start;
  const end=field('vacEndV12','Hasta (inclusive)','date',p.end,v=>p.end=v);end.min=start;
  const approach=field('vacApproachV12','Durante el período','',p.approach,v=>{p.approach=v;if(v==='rest')p.daysPerWeek=0;else if(!p.daysPerWeek)p.daysPerWeek=2;days.value=String(p.daysPerWeek);days.disabled=v==='rest'},[['rest','Descanso'],['maintain','Mantener actividad']]);
  const days=field('vacDaysV12','Días por semana','number',p.daysPerWeek,v=>p.daysPerWeek=Number(v));days.min='0';days.max='4';days.step='1';days.disabled=p.approach==='rest';
  const minutes=field('vacMinutesV12','Minutos por actividad','number',p.minutes,v=>p.minutes=Number(v));minutes.min='10';minutes.max='45';minutes.step='1';
  const checks=(name,choices,prop)=>{const group=n('fieldset');group.append(n('legend',name));for(const [v,t] of choices){const l=n('label',t),x=n('input');x.type='checkbox';x.checked=p[prop].includes(v);x.style.width='auto';x.onchange=()=>{invalidate();p[prop]=x.checked?[...p[prop],v]:p[prop].filter(i=>i!==v)};l.prepend(x);group.append(l)}editor.append(group)};
  checks('Disciplinas',[['strength','Fuerza'],['running','Running'],['sport','Deporte'],['mobility','Movilidad']],'disciplines');
  checks('Material y entorno',[['bands','Bandas'],['dumbbells','Mancuernas'],['gym','Gimnasio'],['cones','Conos'],['safe-running-route','Ruta segura para correr']],'equipment');
  field('vacNutritionV12','Nutrición','',p.nutrition,v=>p.nutrition=v,[['flexible','Flexible'],['unchanged','Habitual']]);
  btn(editor,'vacReviewV12','Revisar propuesta',review);btn(editor,'vacDiscardV12','Descartar',reset);
 }
 async function review(){if(busy||!command||!active())return;invalidate();busy=true;const mark=generation,before=disk600,c=copy(command);status.textContent='Revisando…';
  try{const calculated=calculateVacationChangeV12(data,c,date(),{validateBook:vacationBook,validateDiary:d=>window.asiaExtras830.diary(d)});let calendar=null;
   if(c.kind!=='cancel'){let gym;try{const s=await asiaCandidateSession.moduleStore.read('gym');if(Number.isSafeInteger(s?.revision)&&s.revision>=0)gym=s.revision===0?{active:null,sessions:[],planned:[]}:s.payload}catch{}
    calendar=vacationCalendarPreview(c.period,data,{strength:window.asiaSchedule829,running:window.asiaRunning1174,sport:window.asiaSport1177},date(),{gym});}
   if(mark!==generation||!active()||disk600!==before)throw Error('Cambió la revisión');
   const proposal={command:c,view:calculated.book};await persist.review('vacationPeriod',proposal);
   if(mark!==generation||!active()||disk600!==before){persist.discard();return}
   pending={proposal,expected:JSON.parse(calculated.diary),before};preview.replaceChildren();preview.append(n('strong',c.kind==='cancel'?'Confirmar cancelación':'Vista previa · sin modificar el plan'));
   if(calendar){preview.append(n('p',calendar.suggestions.length?'Alternativas opcionales:':'Sin alternativas compatibles verificadas.'));for(const row of calendar.suggestions)preview.append(n('p',row.day+' · '+row.minutes+' min · '+row.description));if(calendar.protectedDays.length)preview.append(n('p',calendar.protectedDays.length+' días protegidos; no se reemplaza actividad existente.'))}
   preview.append(n('p','Se guardan las preferencias del período. No se ejecuta automáticamente la adaptación del calendario ni se programan avisos.'));
   btn(preview,'vacApplyV12','Confirmar y guardar',apply);status.textContent='Propuesta lista para revisar.';
  }catch{if(mark===generation){persist.discard();pending=null;preview.replaceChildren();status.textContent='No se pudo revisar. Comprobá las fechas, períodos superpuestos y preferencias.'}}
  finally{busy=false}
 }
 async function apply(){if(busy||!pending||!active())return;const p=pending;if(disk600!==p.before){invalidate();status.textContent='El diario cambió. Revisá nuevamente.';return}
  busy=true;saving=true;pending=null;const mark=generation,controls=[...host.querySelectorAll('#vacationEditorV12 input,#vacationEditorV12 select,#vacationEditorV12 button,#vacationPreviewV12 button,#vacationPeriodsV12 button')].map(x=>[x,x.disabled]);for(const [x] of controls)x.disabled=true;
  let saved=false;
  try{await persist.apply('vacationPeriod',p.proposal,p.expected);saved=true;if(mark!==generation||disposed)return;saving=false;reset();renderRows(true);refresh();status.textContent='Período guardado en este dispositivo.'}
  catch{if(!disposed){saving=false;invalidate();status.textContent=saved?'Período guardado. Reabrí el diario para actualizar la pantalla.':'Guardado no confirmado. Revisá nuevamente antes de intentar otra vez.'}}
  finally{busy=false;saving=false;for(const [x,disabled] of controls)if(x.isConnected)x.disabled=disabled}
 }
 const prior=window.asiaRenderExtras44;window.asiaRenderExtras44=function(...args){const r=prior.apply(this,args);renderRows();return r};
 window.addEventListener('pagehide',()=>{disposed=true;clearDaily();reset();rows.replaceChildren()});
 renderRows(true);
}
