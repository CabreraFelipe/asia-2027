// Optional manual onboarding, using the existing goal, training, running and nutrition engines.
(()=>{'use strict';
const O=window.asiaOnboard1176,api={G:window.asiaGoals101,S:window.asiaSchedule829,T:window.asiaTraining102,R:window.asiaRunning1174,N:window.asiaNutrition103,gym:window.asiaGym826},el=id=>document.getElementById(id),n=(tag,t)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;return e},uid=p=>p+'-'+Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
const panel=n('details');panel.id='onboard1176';panel.className='card sectionfold';panel.append(n('summary','Configurar un plan personal'),n('p','Camino manual opcional: elegí tu meta, entrenamiento y estrategia nutricional. No se cambian datos antes de confirmar. La planificación clásica y Running se coordinan y se verifica la agenda PRO local al revisar y guardar. El Coach IA todavía no está habilitado para generar este plan.'));
el('home42').append(panel);
const message=n('p');message.id='onboardStatus1176';message.setAttribute('role','status');
const field=(parent,id,label,type,value='',values=[])=>{const l=n('label',label),x=n(type==='select'?'select':'input');x.id='ob1176-'+id;l.htmlFor=x.id;if(type==='select')for(const v of values)x.add(new Option(v,v));else{x.type=type;if(type==='number'){const decimal=id==='distance'||id==='time';x.inputMode=decimal?'decimal':'numeric';x.step=decimal?'any':'1'}}x.value=value;parent.append(l,x);if(type==='number'){const error=n('p','');error.id=x.id+'-numericError';error.hidden=true;x.setAttribute('aria-describedby',error.id);x.numericFeedback=message=>{error.textContent=message;error.hidden=!message;if(message)x.setAttribute('aria-invalid','true');else x.removeAttribute('aria-invalid');};x.addEventListener('input',()=>x.numericFeedback(''));parent.append(error);}return x};
let flight=false;
const btn=(id,t,fn)=>{const b=n('button',t);b.id=id;b.type='button';b.style.minHeight='44px';b.style.minWidth='44px';b.style.maxWidth='100%';b.style.whiteSpace='normal';b.style.overflowWrap='anywhere';b.onclick=async()=>{if(flight)return;flight=true;panel.setAttribute('aria-busy','true');try{const result=fn();if(result&&typeof result.then==='function')await result}catch(e){message.textContent=e.message}finally{flight=false;panel.setAttribute('aria-busy','false')}};panel.append(b);return b};
const value=x=>x.value.trim();
const goalSection=n('div');goalSection.append(n('h3','1. Elegí tu meta'),n('p','Podés guardar solo una meta, sin crear rutinas ni configurar nutrición.'));panel.append(goalSection);
const title=field(goalSection,'title','Nombre de la meta','text'),kind=field(goalSection,'kind','Tipo de meta','select','',['',...window.asiaExtras830.goalKinds101.filter(k=>k!=='Otro'),'Otro']),target=field(goalSection,'target','Objetivo concreto (opcional)','text'),motivation=field(goalSection,'why','Motivación (opcional)','text'),start=field(goalSection,'start','Inicio','date',date()),deadline=field(goalSection,'deadline','Fecha objetivo (opcional)','date');
const primary=field(goalSection,'primary','Elegir como meta principal','checkbox');
const trainingSection=n('div');trainingSection.append(n('h3','2. Elegí cómo entrenar'));panel.append(trainingSection);
const personal=field(trainingSection,'personal','Activar calendario propio desde el inicio (solo si todavía no existe)','checkbox'),mode=field(trainingSection,'mode','Entrenamiento','select','Solo meta',['Solo meta','Fuerza','Running','Híbrido']);
const modeHelp=n('p');modeHelp.id='onboardModeHelpV12';modeHelp.setAttribute('role','status');mode.setAttribute('aria-describedby',modeHelp.id);trainingSection.append(modeHelp);
const blockDates=n('div');trainingSection.append(blockDates);const end=field(blockDates,'end','Último día previsto del bloque','date',O.add(date(),27));
const strength=n('details');strength.append(n('summary','Fuerza · configuración'));trainingSection.append(strength);
const name=field(strength,'strengthName','Nombre del programa','text','Mi plan personal'),objective=field(strength,'objective','Objetivo','select','',['',...api.S.objectives]),equipment=field(strength,'equipment','Equipo','select','',['',...api.S.equipment]),strengthMinutes=field(strength,'strengthMinutes','Tiempo disponible (min)','number');
const choose=(parent,prefix)=>{const inputs=[];for(const [i,t] of ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'].entries()){const x=field(parent,prefix+i,t,'checkbox');inputs.push(x)}return ()=>inputs.flatMap((x,i)=>x.checked?[i]:[])};
const strengthDays=choose(strength,'sd');
const run=n('details');run.append(n('summary','Running · punto de partida'));trainingSection.append(run);
const distance=field(run,'distance','Distancia objetivo (km; 0 = tiempo o bienestar)','number'),time=field(run,'time','Tiempo objetivo (min, opcional)','number'),weekly=field(run,'weekly','Minutos de carrera por semana recientes','number'),longest=field(run,'longest','Rodaje reciente más largo (min)','number'),level=field(run,'level','Experiencia','select','',['',...api.R.levels]),surface=field(run,'surface','Modalidad','select','',['',...api.R.modes]),available=field(run,'available','Máximo de minutos por sesión','number'),symptoms=field(run,'symptoms','¿Síntomas preocupantes?','select','',['','Sin síntomas preocupantes','Sí / no estoy seguro']),progress=field(run,'progress','Progresión suave opcional','checkbox');
const runningDays=choose(run,'rd');
panel.append(n('h3','3. Nutrición (opcional)'));
const nutrition=n('details');nutrition.append(n('summary','Nutrición · opcional'),n('p','No calculamos un déficit ni asumimos tus macros. Ingresá valores propios revisados; si necesitás estimar el gasto, usá Dieta.'));panel.append(nutrition);
const action=field(nutrition,'nutritionAction','Acción','select','Sin estrategia',['Sin estrategia','Guardar','Guardar y aplicar']);
const nutritionActionHelp=n('p');nutritionActionHelp.id='onboardNutritionActionHelpV12';nutritionActionHelp.setAttribute('role','status');action.setAttribute('aria-describedby',nutritionActionHelp.id);nutrition.append(nutritionActionHelp);
const nutritionFields=n('div');nutrition.append(nutritionFields);const kcal=field(nutritionFields,'kcal','Energía diaria (kcal)','number'),protein=field(nutritionFields,'protein','Proteína (g)','number'),fat=field(nutritionFields,'fat','Grasas orientativas (g)','number'),nutKind=field(nutritionFields,'nutKind','Objetivo nutricional','select','',['',...window.asiaExtras830.nutritionKinds103]),shares=['Desayuno','Almuerzo','Merienda','Cena'].map((t,i)=>field(nutritionFields,'share'+i,t+' (%)','number'));
// UX-017: presentation only; hidden choices retain local drafts and input() still selects active disciplines.
function syncOnboardSections(openNew=false){
 const f=mode.value==='Fuerza'||mode.value==='Híbrido',r=mode.value==='Running'||mode.value==='Híbrido';
 if(openNew&&f&&strength.hidden)strength.open=true;if(openNew&&r&&run.hidden)run.open=true;
 strength.hidden=!f;run.hidden=!r;blockDates.hidden=!(f||r);nutritionFields.hidden=action.value==='Sin estrategia';
 const nutritionContext=action.value==='Guardar y aplicar'?'Guardá la estrategia y aplicala a tu alimentación al confirmar.':action.value==='Guardar'?'Guardá la estrategia para consultarla después, sin aplicarla ahora.':'No hace falta configurar una estrategia nutricional.';if(nutritionActionHelp.textContent!==nutritionContext)nutritionActionHelp.textContent=nutritionContext;
 const context=mode.value==='Híbrido'?'Configurá fuerza y Running, con días diferentes para evitar coincidencias.':f?'Configurá el programa de fuerza.':r?'Configurá tu objetivo de carrera y experiencia reciente.':'No hace falta configurar sesiones de entrenamiento.';
 modeHelp.textContent=context+(r&&kind.value!=='Running'?' Para incluir Running, elegí una meta de tipo Running.':'');
}
syncOnboardSections();
const preview=n('div');preview.id='onboardPreview1176';let proposal=null,rawAtReview='',reviewBasis=null,reviewDate='',generation=0,reviewing=false;
// Validate raw quantities before converting to integer metres/seconds.
function onboardNumericError(x,message){x.numericFeedback?.(message);const section=x.closest?.('details');if(section)section.open=true;x.focus?.();throw Error(message);}
function readOnboardQuantity(x,label,min,max,{optional=false,integer=true}={}){
 if(optional&&x.value===''&&!x.validity?.badInput){x.numericFeedback?.('');return null;}
 const v=x.value===''||x.validity?.badInput?NaN:Number(x.value);
 if(!Number.isFinite(v)||v<min||v>max||(integer&&!Number.isInteger(v)))onboardNumericError(x,'Revisá '+label+': ingresá un '+(integer?'entero':'número')+' entre '+min+' y '+max+(optional?' o dejalo vacío':'')+'.');
 x.numericFeedback?.('');return v;
}
function readOnboardRunningV12(distance,time){
 const km=readOnboardQuantity(distance,'la distancia (km)',0,200,{integer:false}),minutes=readOnboardQuantity(time,'el tiempo objetivo (min)',1,10080,{optional:true,integer:false});
 return {distanceM:Math.round(km*1000),targetSeconds:minutes===null?null:Math.round(minutes*60)};
}
function input(){const f=mode.value==='Fuerza'||mode.value==='Híbrido',r=mode.value==='Running'||mode.value==='Híbrido';return {goal:{title:value(title),kind:kind.value,target:value(target),motivation:value(motivation),start:start.value,deadline:deadline.value},primary:primary.checked,personalStart:personal.checked?start.value:null,strength:f?{config:{name:value(name),objective:objective.value,equipment:equipment.value,minutes:readOnboardQuantity(strengthMinutes,'el tiempo de fuerza (min)',30,120),start:start.value,end:end.value,days:strengthDays()},templates:null}:null,running:r?{...readOnboardRunningV12(distance,time),raceDate:deadline.value,start:start.value,end:end.value,days:runningDays(),weeklyMinutes:readOnboardQuantity(weekly,'los minutos semanales recientes',0,600),longestMinutes:readOnboardQuantity(longest,'el rodaje más largo (min)',0,240),profile:{level:level.value,surface:surface.value,availableMinutes:readOnboardQuantity(available,'los minutos disponibles',10,240),progress:progress.checked,symptoms:symptoms.value}}:null,nutrition:action.value==='Sin estrategia'?null:{apply:action.value==='Guardar y aplicar',plan:{name:'Estrategia '+value(title).slice(0,65),kind:nutKind.value,review:'',calories:readOnboardQuantity(kcal,'la energía diaria (kcal)',1200,4500),protein:readOnboardQuantity(protein,'la proteína (g)',40,250),fat:readOnboardQuantity(fat,'las grasas (g)',20,150),shares:shares.map((x,i)=>readOnboardQuantity(x,['el desayuno','el almuerzo','la merienda','la cena'][i]+' (%)',5,85))}}}}
function busy(){return blocked600||localStorage.getItem(key)!==disk600||window.asiaGym84Ready!==true||window.asiaGym84Active===true||window.asiaGymHasSession532?.()||window.asiaClassicRunning532?.()||el('routine').disabled}
function showHybridWeeks(training,run){
 const section=n('section');
 section.id='onboardHybridWeeks';
 section.append(n('h4','Semanas del borrador híbrido'),n('p','Solo sesiones previstas en este borrador; no son entrenamientos realizados ni toda tu agenda.'));
 const sessions=new Map(),weeks=new Map();
 function addSession(day,discipline,label){
  if(!sessions.has(day))sessions.set(day,[]);
  sessions.get(day).push({discipline,label});
 }
 const routines=new Map(training.templates.map(t=>[t.weekday,t.routine.name]));
 for(let day=training.config.start;day<=training.config.end;day=O.add(day,1)){
  const routine=routines.get(new Date(day).getUTCDay());
  if(routine)addSession(day,'strength','Fuerza · '+routine);
 }
 for(const row of run.rows)addSession(row.day,'running','Running · '+row.type+' · '+row.minutes+' min');
 for(const day of [...sessions.keys()].sort()){
  const monday=O.add(day,-((new Date(day).getUTCDay()+6)%7));
  if(!weeks.has(monday))weeks.set(monday,[]);
  weeks.get(monday).push({day,sessions:sessions.get(day)});
 }
 const format=new Intl.DateTimeFormat('es-UY',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
 const fullDate=new Intl.DateTimeFormat('es-UY',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
 for(const [monday,rows] of weeks){
  const week=n('details'),all=rows.flatMap(r=>r.sessions);
  const strength=all.filter(s=>s.discipline==='strength').length,running=all.filter(s=>s.discipline==='running').length;
  week.open=monday===weeks.keys().next().value;
  week.append(n('summary','Semana del '+fullDate.format(new Date(monday))+' al '+fullDate.format(new Date(O.add(monday,6)))+' · '+strength+' fuerza / '+running+' Running'));
  const list=n('ul');week.append(list);
  const renderWeek=()=>{
   if(!week.open){if(list.children.length)list.replaceChildren();return;}
   if(list.children.length)return;
   for(const {day,sessions:entries} of rows){
    const item=n('li'),stamp=n('time',format.format(new Date(day)));stamp.dateTime=day;
    item.append(stamp,' · '+entries.map(s=>s.label).join(' / '));list.append(item);
   }
  };
  week.ontoggle=renderWeek;renderWeek();section.append(week);
 }
 preview.append(section);
}
function show(p){const v=p.view;preview.replaceChildren(n('h3','Revisar antes de aplicar'),n('p',v.goal.title+' · '+v.goal.kind+' · '+v.goal.start+' · '+(v.goal.deadline||'Sin plazo')));if(p.draft.personalStart)preview.append(n('p','Calendario propio desde '+p.draft.personalStart+'; se conservan rutinas y registros anteriores.'));
 if(v.training&&v.run)showHybridWeeks(v.training,v.run);
 if(v.training)for(const t of v.training.templates){const box=n('div');box.className='history';box.append(n('strong',t.routine.name+' · '+['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'][t.weekday]));for(const e of t.routine.entries)box.append(n('p',e.exercise+' · '+e.sets+' × '+e.min+'–'+e.max+' · '+e.rest+' s'));preview.append(box)}
 if(v.run)preview.append(n('h3','Running'),...v.run.rows.map(r=>n('p',r.day+' · '+r.type+' · '+r.minutes+' min')));
 if(v.nutrition){const a=p.draft.nutrition.plan;preview.append(n('p',(p.draft.nutrition.apply?'Aplicar':'Guardar')+' estrategia · '+a.calories+' kcal · '+a.protein+' g proteína · '+a.fat+' g grasas · '+v.nutrition.carbs+' g carbohidratos estimados · '+a.shares.join(' / ')+' %'))}
}
function invalidate(messageText){
 generation++;proposal=null;rawAtReview='';reviewBasis=null;reviewDate='';preview.replaceChildren();applyButton.disabled=true;
 if(messageText)message.textContent=messageText;
}
btn('onboardReview1176','Revisar plan',async()=>{
 invalidate();if(busy())throw Error('Esperá la carga de Gym o finalizá la sesión activa.');
 const raw=input(),basis=disk600,day=date(),mark=generation;reviewing=true;message.textContent='Revisando plan…';
 try{
  const p=O.review(data,raw,{goal:uid('goal'),program:uid('prog'),running:uid('runplan'),nutrition:uid('nut')},day,api,window.asiaGoals50());await window.asiaCoachPersist1184.review('onboard',p);
  if(mark!==generation)return;
  if(busy()||basis!==disk600||day!==date()||JSON.stringify(raw)!==JSON.stringify(input()))throw Error('Cambió el diario o formulario');
  proposal=p;rawAtReview=JSON.stringify(raw);reviewBasis=basis;reviewDate=day;show(p);applyButton.disabled=false;message.textContent='Propuesta sin guardar. Podés cambiar los datos y volver a revisar.';
 }finally{reviewing=false;}
});
const applyButton=btn('onboardApply1176','Aceptar y aplicar plan',async()=>{
 if(!proposal||rawAtReview!==JSON.stringify(input())||reviewBasis!==disk600||reviewDate!==date()){invalidate();throw Error('Revisá el plan actualizado.');}
 if(busy())throw Error('Finalizá la sesión activa o recargá los datos.');
 if(!confirm('¿Aplicar el plan completo revisado? No se alteran registros anteriores ni permisos.'))return;
 const p=proposal,next=O.apply(data,p,date(),api,window.asiaGoals50());await window.asiaCoachPersist1184.apply('onboard',p,next);invalidate();message.textContent='Plan personal guardado.';refresh();
});applyButton.disabled=true;
btn('onboardReject1176','Descartar propuesta',()=>{window.asiaCoachPersist1184.discard();invalidate('Propuesta descartada. Sin cambios guardados.');});
panel.append(preview,message);
function edited(e){if(!e.target.matches('input,select,textarea'))return;if(e.target===mode||e.target===action||e.target===kind)syncOnboardSections(e.target===mode);if(proposal||reviewing)invalidate('Cambiaste el formulario. Revisá nuevamente antes de aplicar.');}
panel.addEventListener('input',edited);panel.addEventListener('change',edited);
// Explicit form-only handoff from the initial conversation. Never saves or generates a plan.
window.asiaOnboardDraft11991=Object.freeze({loadGoal(g,parameters=null){
 if(panel.hidden||flight||busy())throw Error('Asistente manual no disponible');
 if(!g||Object.keys(g).length!==3||typeof g.title!=='string'||!g.title.trim()||g.title.length>80||typeof g.target!=='string'||g.target.length>120||!window.asiaExtras830.goalKinds101.includes(g.kind))throw Error('Meta no compatible');
 const validated=parameters===null?null:window.asiaIntakeParams11992.validate(g,parameters,date(),{kinds:window.asiaExtras830.goalKinds101,objectives:api.S.objectives,equipment:api.S.equipment,levels:api.R.levels,surfaces:api.R.modes,nutritionKinds:window.asiaExtras830.nutritionKinds103,previewNutrition:api.N.preview}).parameters;
 window.asiaCoachPersist1184.discard();invalidate();
 title.value=g.title;kind.value=g.kind;target.value=g.target;motivation.value='';start.value=date();deadline.value='';end.value=O.add(date(),27);primary.checked=false;personal.checked=false;mode.value='Solo meta';action.value='Sin estrategia';
 // A new goal starts a new draft, even when only the goal was transferred.
 for(const x of [name,strengthMinutes,distance,time,weekly,longest,available,kcal,protein,fat,...shares])x.value='';
 objective.value=equipment.value=level.value=surface.value=symptoms.value=nutKind.value='';
 progress.checked=false;
 for(let i=0;i<7;i++){el('ob1176-sd'+i).checked=false;el('ob1176-rd'+i).checked=false;}
 if(validated){
  const {dates,strength:s,running:r,nutrition:nut}=validated;
  if(dates){start.value=dates.start;end.value=dates.end;deadline.value=dates.deadline}
  if(s){name.value='Mi plan personal';objective.value=s.objective;equipment.value=s.equipment;strengthMinutes.value=String(s.minutes);for(const d of s.days)el('ob1176-sd'+d).checked=true;}
  if(r){distance.value=String(r.distanceM/1000);time.value=r.targetSeconds===null?'':String(r.targetSeconds/60);weekly.value=String(r.weeklyMinutes);longest.value=String(r.longestMinutes);level.value=r.level;surface.value=r.surface;available.value=String(r.minutes);symptoms.value=r.symptoms;for(const d of r.days)el('ob1176-rd'+d).checked=true;}
  mode.value=s&&r?'Híbrido':s?'Fuerza':r?'Running':'Solo meta';
  if(nut){nutKind.value=nut.kind;kcal.value=String(nut.calories);protein.value=String(nut.protein);fat.value=String(nut.fat);shares.forEach((x,i)=>x.value=String(nut.shares[i]));action.value='Guardar';}
 }
 syncOnboardSections(true);if(action.value!=='Sin estrategia')nutrition.open=true;panel.open=true;message.textContent='Meta copiada al formulario. Revisá y completá los datos; no se guardó.';
}});
function visible(){panel.hidden=data.settings?.goals101?.version!==2;}
const prior=refresh;refresh=function(){const v=prior.apply(this,arguments);visible();if(proposal&&(panel.hidden||reviewBasis!==disk600||reviewDate!==date()))invalidate('Cambió el diario. Revisá nuevamente antes de aplicar.');return v};visible();
})();
