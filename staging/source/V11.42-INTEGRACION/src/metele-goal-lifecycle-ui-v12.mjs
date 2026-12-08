import {createGoalReportPdfV12} from './metele-goal-pdf-v12.mjs';
import {prepareGoalReviewV12} from './metele-goal-review-v12.mjs';
import {calculateGoalCommitV12} from './metele-goal-commit-v12.mjs';
import {validateGoalHistoryV12} from './metele-goal-history-v12.mjs';
import {validateGym} from '../gym84.mjs';
const host=document.getElementById('goals101'),persist=window.asiaCoachPersist1184;
if(host&&persist&&!document.getElementById('goalLifecycleV12')){
 const n=(tag,text)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;return x},check=(x,m)=>{if(!x)throw Error(m)},apis={goals:window.asiaGoals101,profile:window.asiaExtras830.profile100,validateDiary:d=>window.asiaExtras830.diary(d),running:window.asiaRunning1174,sport:window.asiaSport1177,diet:window.asiaImportedDiet,validateGym};
 const area=n('section'),form=n('div'),preview=n('div'),status=n('p'),history=n('details'),list=n('div');
 area.id='goalLifecycleV12';area.hidden=true;preview.id='goalLifecyclePreviewV12';status.id='goalLifecycleStatusV12';status.setAttribute('role','status');area.append(form,preview,status);host.append(area);
 history.id='goalReportsV12';list.id='goalReportsRowsV12';history.append(n('summary','Informes y extensiones guardados'));host.append(history);
 let generation=0,pending=null,busy=false,saving=false,disposed=false,stamp=null,historyBasis=null;
 const outcomes={achieved:'Alcanzada',partial:'Parcialmente alcanzada','not-achieved':'No alcanzada','not-assessable':'No evaluable'};
 const active=()=>!disposed&&!blocked600&&typeof disk600==='string'&&localStorage.getItem(key)===disk600&&JSON.stringify(data)===disk600&&window.asiaGym84Ready===true&&!window.asiaGym84Active&&!window.asiaGymHasSession532?.()&&!window.asiaClassicRunning532?.();
 const btn=(parent,id,text,fn)=>{const x=n('button',text);x.id=id;x.type='button';x.onclick=()=>{if(!busy&&!disposed)fn()};parent.append(x);return x};
 function invalidate(){generation++;if(pending)persist.discard();pending=null;preview.replaceChildren();}
 function reset(){invalidate();area.hidden=true;form.replaceChildren();status.textContent='';stamp=null;}
 function showReport(parent,r){
  parent.append(n('h4',r.goal.title+' · '+outcomes[r.outcome]),n('p',r.coverage.from+' a '+r.closedOn+' · '+r.coverage.plannedDays+' días'),n('p','Objetivo: '+(r.goal.target||'Sin objetivo descriptivo')),n('p','Reflexión: '+(r.reflection||'Sin reflexión')));
  if(r.goal.deadline)parent.append(n('p','Fecha objetivo: '+r.goal.deadline));
  if(r.goal.motivation)parent.append(n('p','Motivación: '+r.goal.motivation));
  if(r.weight){const x=r.weight;parent.append(n('p','Peso · '+x.observations+' mediciones · '+(x.changeKg===null?'Sin cambio evaluable':'Cambio '+x.changeKg+' kg')));if(x.first)parent.append(n('p','Primer peso: '+x.first.kg+' kg ('+x.first.day+'). Último: '+x.last.kg+' kg ('+x.last.day+').'));}
  const a=r.activity;
  if(a.running){const x=a.running,pace=x.paceSecondsPerKm;parent.append(n('p','Running del período (no atribuido a la meta): '+x.sessions+' registros · '+(x.distanceM===null?'Sin distancia':x.distanceM/1000+' km')),n('p',(x.seconds===null?'Sin duración registrada':'Tiempo acumulado: '+Math.floor(x.seconds/60)+' min '+x.seconds%60+' s')+' · '+(pace===null?'Sin ritmo evaluable':'Ritmo medio: '+Math.floor(pace/60)+':'+String(pace%60).padStart(2,'0')+' min/km')));}
  if(a.strength){const x=a.strength;parent.append(n('p','Fuerza del período: '+x.classic.recordedDays+' días clásicos · '+x.classic.records+' registros clásicos con series marcadas; '+(x.pro===null?'Gym PRO: sin fuente verificada':x.pro.sessions+' sesiones PRO · '+x.pro.days+' días PRO · '+x.pro.effectiveSets+' series efectivas')+'. No se suman ambas fuentes.'));}
  if(a.sport){const x=a.sport;parent.append(n('p','Deporte vinculado: '+x.sessions+' sesiones · '+x.measurements+' mediciones · '+x.profiles+' perfiles vinculados · '+(x.minutes===null?'Sin tiempo registrado':x.minutes+' min registrados')));}
  if(a.nutrition){const x=a.nutrition;parent.append(n('p','Dieta importada del período (no atribuida a la meta): '+(x.scheduled?x.recorded+'/'+x.scheduled+' comidas registradas · '+x.followed+' cumplidas · '+x.partial+' parciales · '+x.skipped+' no realizadas · '+x.unrecorded+' sin registrar':'Sin comidas previstas')),n('p',x.recorded?'Cumplidas entre las registradas: '+x.followed+'/'+x.recorded+'. Las comidas sin registrar no se consideran incumplidas.':'Cumplimiento no evaluable sin registros.'));}
  if(!r.weight&&!a.running&&!a.strength&&!a.sport&&!a.nutrition)parent.append(n('p','No elegiste indicadores para este informe.'));
  parent.append(n('p','Resultado declarado por vos. Los indicadores no determinan automáticamente si alcanzaste la meta.'));
 }
 // UX-024: read-only history projection; existing report and private PDF action are unchanged.
 const historyCount=n('p'),historyNav=n('div'),historyLabel=n('label','Tipo de registro'),historyKind=n('select'),searchLabel=n('label','Buscar por nombre de meta o fecha del registro'),historySearch=n('input');
 historySearch.type='search';historySearch.id='goalReportsSearchV12';searchLabel.htmlFor=historySearch.id;historySearch.placeholder='Ej.: Running, 2026-12';historySearch.maxLength=120;
 const normalizeHistoryText=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 historyCount.id='goalReportsCountV12';historyCount.tabIndex=-1;historyCount.setAttribute('role','status');
 historyKind.id='goalReportsKindV12';historyLabel.htmlFor=historyKind.id;
 for(const [v,t] of [['','Todos'],['closure','Informes de cierre'],['extension','Extensiones']])historyKind.add(new Option(t,v));
 historyKind.value='';historyNav.setAttribute('role','group');historyNav.setAttribute('aria-label','Páginas de informes y extensiones');
 let historyPage=0,historyRows=null,historyView=null,historyMatch=null,historyGoals=null;const historyPageSize=20;
 const historyPrev=btn(historyNav,'goalReportsPrevV12','Más recientes',()=>moveHistory(-1)),historyNext=btn(historyNav,'goalReportsNextV12','Más antiguos',()=>moveHistory(1));
 for(const x of [historyPrev,historyNext])x.setAttribute('aria-controls',list.id);
 const clearHistory=btn(history,'goalReportsClearV12','Limpiar filtros',()=>{if(!host.open||!history.open||clearHistory.disabled)return;historyKind.value=historySearch.value='';historyPage=0;historySearch.focus();renderHistory();});
 for(const x of [historySearch,historyKind,clearHistory])x.setAttribute('aria-controls',list.id);
 for(const x of [historySearch,historyKind])x.setAttribute('aria-describedby',historyCount.id);
 history.append(searchLabel,historySearch,historyLabel,historyKind,historyCount,list,historyNav);
 function releaseHistory(){historyBasis=historyRows=historyView=historyMatch=historyGoals=null;historyPage=0;list.replaceChildren();historyNav.hidden=true;}
 function moveHistory(delta){if(!host.open||!history.open||(delta<0?historyPrev.disabled:historyNext.disabled))return;historyPage+=delta;renderHistory();}
 historyKind.onchange=historySearch.oninput=()=>{historyPage=0;renderHistory();};
 function renderHistory(){if(disposed)return;if(!host.open||!history.open){if(historyRows!==null)releaseHistory();return;}
  const basis=JSON.stringify([data.goalHistoryV12,data.settings?.goals101]);
  if(historyBasis!==basis||historyRows===null){
   const book=validateGoalHistoryV12(data.goalHistoryV12,data.settings?.goals101,apis.goals.validate);
   historyGoals=new Map(apis.goals.validate(data.settings?.goals101).items.map(g=>[g.id,g]));
   historyRows=[...book.entries].reverse().map(e=>({entry:e,text:normalizeHistoryText((e.kind==='closure'?e.report.goal.title:historyGoals.get(e.goalId)?.title??'')+' '+e.day)}));
   historyBasis=basis;historyView=historyMatch=null;
  }
  const kind=historyKind.value,query=normalizeHistoryText(historySearch.value),criteria=JSON.stringify([kind,query]);
  if(historyMatch?.criteria!==criteria){const terms=query.split(/\s+/).filter(Boolean);historyMatch={criteria,rows:historyRows.filter(x=>(!kind||x.entry.kind===kind)&&terms.every(t=>x.text.includes(t))).map(x=>x.entry)};}
  const rows=historyMatch.rows;clearHistory.disabled=!kind&&!historySearch.value;
  const pages=Math.max(1,Math.ceil(rows.length/historyPageSize));historyPage=Math.max(0,Math.min(historyPage,pages-1));
  const start=historyPage*historyPageSize,focused=document.activeElement;
  const summaryText=rows.length?'Registros '+(start+1)+'–'+Math.min(start+historyPageSize,rows.length)+' de '+rows.length+(kind||query?' · '+historyRows.length+' totales':''):(historyRows.length?'No hay registros que coincidan. Probá otros filtros o elegí Limpiar filtros.':'Todavía no hay informes ni extensiones guardados.');if(historyCount.textContent!==summaryText)historyCount.textContent=summaryText;
  historyPrev.disabled=historyPage===0;historyNext.disabled=historyPage===pages-1;historyNav.hidden=pages===1;
  if(focused===historyPrev&&historyPrev.disabled)(historyNext.disabled?historyCount:historyNext).focus();else if(focused===historyNext&&historyNext.disabled)(historyPrev.disabled?historyCount:historyPrev).focus();
  const view=JSON.stringify([criteria,historyPage]);if(historyView===view)return;
  list.replaceChildren();historyView=view;
  for(const e of rows.slice(start,start+historyPageSize)){const item=n('article');item.className='history';item.dataset.goalEvent=e.id;if(e.kind==='closure'){showReport(item,e.report);btn(item,'goalPdf-'+e.id,'Exportar PDF',()=>{const visible=()=>host.open&&history.open&&list.contains(item)&&historyBasis===JSON.stringify([data.goalHistoryV12,data.settings?.goals101]);if(!visible())return;try{check(active(),'Diario no verificado para exportar');const pdf=createGoalReportPdfV12({history:data.goalHistoryV12,book:data.settings?.goals101,validateGoals:apis.goals.validate,eventId:e.id});if(!confirm('¿Exportar este informe privado como PDF? El archivo puede contener información personal.'+(pdf.encodingNotice?' Algunos caracteres se representarán por su código Unicode.':'')))return;if(!visible())return;check(active(),'Diario cambió');dl(pdf.filename,pdf.bytes,'application/pdf');notify('PDF preparado para guardar.');}catch(err){notify(err.message||'No se pudo preparar el PDF');}});}else{const g=historyGoals.get(e.goalId);item.append(n('h4',g.title+' · Extensión'),n('p',e.day+' · '+(e.previousDeadline||'Sin plazo')+' → '+e.newDeadline));}list.append(item)}
 }
 function open(goalId,kind){
  if(busy||disposed)return;reset();try{check(active(),'Guardá tus datos antes de revisar una meta');const g=apis.goals.validate(data.settings?.goals101).items.find(x=>x.id===goalId);check(g&&['Activa','Pausada'].includes(g.status)&&['close','extend'].includes(kind),'Meta no disponible');
  stamp={raw:disk600,today:date()};area.hidden=false;form.append(n('h3',(kind==='extend'?'Extender plazo · ':'Cerrar con informe · ')+g.title));
  const field=(id,label,tag,type)=>{const l=n('label',label),x=n(tag);x.id=id;l.htmlFor=id;if(type)x.type=type;form.append(l,x);return x};
  let deadline,outcome,reflection,weight,include=[];
  if(kind==='extend'){deadline=field('goalLifecycleDeadlineV12','Nueva fecha objetivo','input','date');deadline.min=new Date(Date.parse([date(),g.deadline||date(),g.start].sort().at(-1))+86400000).toISOString().slice(0,10);deadline.value='';}
  else{outcome=field('goalLifecycleOutcomeV12','Resultado declarado','select');outcome.add(new Option('Elegí el resultado',''));for(const [id,label] of Object.entries(outcomes))outcome.add(new Option(label,id));reflection=field('goalLifecycleReflectionV12','Reflexión (opcional)','textarea');reflection.maxLength=500;
   const syncReflection=()=>{const prompts={achieved:'Contanos qué te ayudó a alcanzar tu meta…',partial:'Contanos qué lograste y qué te quedó pendiente…','not-achieved':'Contanos qué dificultades encontraste…','not-assessable':'Contanos por qué no pudiste evaluar el resultado…'};reflection.placeholder=Object.hasOwn(prompts,outcome.value)?prompts[outcome.value]:'Contanos cómo te fue con tu meta…';};outcome.addEventListener('change',syncReflection);syncReflection();
   const choices=n('fieldset');choices.append(n('legend','Indicadores opcionales del informe'));
   for(const [id,label] of [['weight','Peso corporal'],['running','Running'],['strength','Fuerza'],['sport','Deporte'],['nutrition','Seguimiento de dieta importada']]){if(id==='weight'&&g.kind!=='Peso corporal')continue;const l=n('label',label),x=n('input');x.type='checkbox';x.id='goalLifecycleInclude-'+id;l.prepend(x);choices.append(l);if(id==='weight')weight=x;else include.push([id,x]);}form.append(choices);
  }
  form.addEventListener('input',invalidate);form.addEventListener('change',invalidate);
  const review=btn(form,'goalLifecycleReviewV12',kind==='extend'?'Revisar extensión':'Revisar cierre',async()=>{
   if(!active()||stamp?.raw!==disk600||stamp?.today!==date()){reset();return}
   invalidate();busy=true;const mark=++generation,context=stamp;
   const command={id:'goal-event-'+Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join(''),goalId,action:kind==='extend'?{type:'extend',deadline:deadline.value}:{type:'close',outcome:outcome.value,reflection:reflection.value.trim()},include:include.filter(([,x])=>x.checked).map(([id])=>id),includeWeight:weight?.checked===true};
   status.textContent='Revisando…';
   try{const s=await asiaCandidateSession.moduleStore.read('gym');check(Number.isSafeInteger(s?.revision)&&s.revision>=0,'Gym PRO no verificado');const gym=s.revision?validateGym(s.payload):undefined;
    if(mark!==generation||!active()||disk600!==context.raw||date()!==context.today)return;
    const v=prepareGoalReviewV12({diary:data,goalId,today:date(),action:command.action,include:command.include,includeWeight:command.includeWeight,apis,gym});command.view=v;
    if(v.report)showReport(preview,v.report);else preview.append(n('p','Fecha anterior: '+(v.previousDeadline||'Sin plazo')+' · Nueva fecha: '+v.newDeadline));
    if(v.state==='blocked'){for(const b of v.blockers)preview.append(n('p',({'running':'Running','sport':'Deporte','sport-events':'Eventos deportivos'}[b.kind])+': '+b.dates.join(', ')));status.textContent='Resolvé los compromisos futuros vinculados antes del cierre. No se cambió tu planificación.';return}
    const expected=calculateGoalCommitV12(data,command,date(),apis,gym);await persist.review('goalLifecycle',command);
    if(mark!==generation||!active()||disk600!==context.raw||date()!==context.today){persist.discard();return}
    pending={command,expected,context,mark};btn(preview,'goalLifecycleApplyV12',kind==='extend'?'Confirmar extensión':'Confirmar cierre',apply);status.textContent=kind==='extend'?'Extensión lista para confirmar.':'Cierre listo para confirmar.';
   }catch(e){if(mark===generation&&!disposed){invalidate();status.textContent=e.message||'No se pudo verificar la propuesta';}}
   finally{busy=false;review.disabled=false;}
  });
  const cancel=btn(form,'goalLifecycleCancelV12','Cancelar',reset);cancel.onclick=()=>{if(!saving&&!disposed)reset()};area.scrollIntoView({block:'nearest'});
  }catch(e){area.hidden=false;status.textContent=e.message;}
 }
 async function apply(){const p=pending;if(!p||busy||!active()||p.mark!==generation||disk600!==p.context.raw||date()!==p.context.today){invalidate();return}
  pending=null;busy=true;saving=true;const controls=[...host.querySelectorAll('button,input,select,textarea')].map(x=>[x,x.disabled]);for(const [x] of controls)x.disabled=true;let saved=false;
  try{await persist.apply('goalLifecycle',p.command,p.expected);saved=true;if(disposed)return;reset();refresh();renderHistory();history.open=true;}
  catch(e){if(!disposed){invalidate();status.textContent=saved?'Informe guardado. Reabrí el diario.':'No se confirmó el guardado. Volvé a revisar.';}}
  finally{busy=false;saving=false;for(const [x,was] of controls)if(x.isConnected)x.disabled=was;}
 }
 window.asiaGoalLifecycleV12=Object.freeze({open});
 const prior=refresh;refresh=function(){const r=prior.apply(this,arguments);if(!busy&&stamp&&(stamp.raw!==disk600||stamp.today!==date()))reset();renderHistory();return r;};
 history.addEventListener('toggle',()=>{if(history.open)renderHistory();else releaseHistory();});
 host.addEventListener('toggle',()=>{if(!host.open&&!saving)reset();if(host.open)renderHistory();else releaseHistory();});
 window.addEventListener('pagehide',()=>{disposed=true;reset();releaseHistory()},{once:true});renderHistory();
}
