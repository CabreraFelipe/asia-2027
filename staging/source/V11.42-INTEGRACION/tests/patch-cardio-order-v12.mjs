import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {documentRoutineGymChanges,documentRoutineCoreChanges,documentRoutineEditorChanges} from './patch-document-routine-notes-v12.mjs';
const gymChanges=[
 [
  "const cardioTools904=document.createElement('div');",
  "const choiceV12=document.createElement('fieldset');choiceV12.id='gymCardioChoiceV12';const legendV12=document.createElement('legend');legendV12.textContent='Cardio de esta sesión';choiceV12.append(legendV12);const dayLabelV12=document.createElement('label'),dayCardioV12=document.createElement('input');dayCardioV12.type='checkbox';dayCardioV12.id='gymCardioDayV12';dayLabelV12.append(dayCardioV12,document.createTextNode('Hacer cardio hoy'));choiceV12.append(dayLabelV12);const selectV12=document.createElement('select');selectV12.id='gymCardioOrderV12';selectV12.setAttribute('aria-label','Orden del cardio');for(const [v,label] of [['before','Antes de fuerza'],['after','Después de fuerza']])selectV12.add(new Option(label,v));const noteV12=document.createElement('p');noteV12.className='tiny';noteV12.textContent='Se usa el orden de tu rutina. Los cambios son solo para esta sesión. El calentamiento es independiente.';choiceV12.append(selectV12,noteV12);el('gymBegin53').parentElement.before(choiceV12);\nconst configV12=()=>window.asiaGym826.cardioDayV12(data.settings,+el('routine').value,el('trainDay').value,window.asiaSchedule829);\nlet draftV12=null;\nfunction dayChoiceV12(){const c=configV12(),k=workKey();if(!draftV12||draftV12.key!==k||draftV12.defaultOrder!==c.order){draftV12={key:k,defaultOrder:c.order,enabled:c.planned,order:c.order==='none'?'after':c.order};}dayCardioV12.checked=draftV12.enabled;selectV12.value=draftV12.order;return c;}\nconst orderV12=()=>current()?a.cardioOrderV12:dayChoiceV12().order!=='none'&&draftV12.enabled?draftV12.order:'none';\ndayCardioV12.onchange=()=>{const checked=dayCardioV12.checked;const c=dayChoiceV12();draftV12.enabled=c.order!=='none'&&checked;sync();};\nselectV12.onchange=()=>{if(draftV12&&['before','after'].includes(selectV12.value)){draftV12.order=selectV12.value;sync();}};\nconst explicitV12=x=>['before','after','none'].includes(x);\nconst phaseSaveV12=()=>{if(current()&&explicitV12(a.cardioOrderV12)){a.cardioPhaseV12=phase904;store();}};\nwindow.asiaCardioOrderV12=()=>current()&&explicitV12(a.cardioOrderV12)?a.cardioOrderV12:undefined;\nconst cardioTools904=document.createElement('div');"
 ],
 [
  "cardioBox.prepend(cardioTools904);",
  "cardioBox.prepend(cardioTools904);const continueV12=document.createElement('button');continueV12.id='gymCardioContinueV12';continueV12.type='button';continueV12.textContent='Continuar a fuerza';continueV12.hidden=true;cardioGrid.after(continueV12);continueV12.onclick=()=>{if(!running()||orderV12()!=='before'||phase904!=='cardio')return;if(a.cardioStart904)return notify('Detené el reloj de cardio antes de continuar.');if(['cardioMin','cardioSpeed','cardioIncline','cardioRPE'].some(k=>el(k).value!=='')&&!save())return;setPhase904('strength');};"
 ],
 [
  "phase904=next;sync();const target=next==='cardio'?cardioBox:el('gymExerciseSlot571');",
  "phase904=next;phaseSaveV12();sync();const target=next!=='strength'?cardioBox:el('gymExerciseSlot571');"
 ],
 [
  "phase904='strength';if(current()){a.index=j;store()}",
  "phase904='strength';phaseSaveV12();if(current()){a.index=j;store()}"
 ],
 [
  "const j=idx(),inCardio=phase904==='cardio';focus904.hidden=inCardio;",
  "const j=idx(),inCardio=phase904!=='strength',mode=orderV12(),pre=mode==='before'&&phase904==='cardio';cardioTitle.textContent=mode==='none'?'Cierre de sesión':pre?'Cardio antes de fuerza':mode==='before'?'Cardio registrado y cierre':'Cardio y cierre';cardioGrid.hidden=mode==='none';cardioPlan.hidden=mode==='none'||mode==='before'&&!pre;cardioHint.hidden=mode==='none'||mode==='before'&&!pre||+el('routine').value>=4;continueV12.hidden=!pre||!running();el('gymBackStrength904').hidden=pre;choiceV12.hidden=historyEdit901||!!current()||configV12().order==='none';selectV12.hidden=choiceV12.hidden||!draftV12?.enabled;selectV12.disabled=selectV12.hidden;dayCardioV12.disabled=choiceV12.hidden;el('gymToCardio904').textContent=mode==='before'||mode==='none'?'Ir al cierre':'Ir a cardio y cierre';focus904.hidden=inCardio;"
 ],
 [
  "el('gymCardioClockBox904').hidden=!running();",
  "el('gymCardioClockBox904').hidden=!running()||phase904!=='cardio'||mode==='none';"
 ],
 [
  "el('gymFinish53').hidden=!current()||!inCardio;",
  "el('gymFinish53').hidden=!current()||!inCardio||pre;"
 ],
 [
  "el('gymNextName904').textContent=next?.[0]||'Cardio y cierre';",
  "el('gymNextName904').textContent=next?.[0]||(mode==='before'||mode==='none'?'Cierre de sesión':'Cardio y cierre');"
 ],
 [
  "c.done===c.total?'Revisá el cardio pautado.'",
  "c.done===c.total?(mode==='before'||mode==='none'?'Revisá y guardá tu sesión.':'Revisá el cardio si querés realizarlo.')"
 ],
 [
  "if(inCardio)el('gymStatus53').textContent=`Cardio y cierre · ${c.done}/${c.total} series`;",
  "if(inCardio)el('gymStatus53').textContent=`${pre?'Cardio antes de fuerza':phase904==='close'?'Cierre':'Cardio y cierre'} · ${c.done}/${c.total} series`;"
 ],
 [
  "el('gymToCardio904').onclick=()=>setPhase904('cardio');",
  "el('gymToCardio904').onclick=()=>setPhase904(['before','none'].includes(orderV12())?'close':'cardio');"
 ],
 [
  "if(!running()||phase904!=='cardio')return;",
  "if(!running()||phase904!=='cardio'||orderV12()==='none')return;"
 ],
 [
  "if(!on){cardioBox.hidden=false;cardioTools904.hidden=true;",
  "if(!on){cardioBox.hidden=false;cardioGrid.hidden=false;cardioTitle.textContent='Cardio (opcional)';cardioPlan.hidden=false;continueV12.hidden=true;cardioTools904.hidden=true;"
 ],
 [
  "phase904=current()&&a.cardioStart904?'cardio':'strength';historyEdit901=editHistory===true;",
  "phase904=current()&&a.cardioStart904?'cardio':current()&&explicitV12(a.cardioOrderV12)&&['strength','cardio','close'].includes(a.cardioPhaseV12)?a.cardioPhaseV12:'strength';historyEdit901=editHistory===true;if(!current())dayChoiceV12();"
 ],
 [
  "if(running()||a&&!current())return;if(window.asiaClassicRunning532",
  "if(running()||a&&!current())return;const fresh=!current(),choice=orderV12();if(fresh&&choice==='none'&&['cardioMin','cardioSpeed','cardioIncline','cardioRPE'].some(k=>el(k).value!==''&&!(k==='cardioMin'&&Number(el(k).value)===0)))return notify('Ya hay datos de cardio. Elegí otro orden o revisá el registro sin borrar datos automáticamente.');if(window.asiaClassicRunning532"
 ],
 [
  "a.start=Date.now();a.end=0;a.paused=null;store();sync()}",
  "if(fresh){a.cardioOrderV12=choice;phase904=choice==='before'?'cardio':'strength';a.cardioPhaseV12=phase904;}a.start=Date.now();a.end=0;a.paused=null;store();sync()}"
 ],
 [
  "¿Finalizar y guardar esta sesión? Se detendrán el cronómetro y el descanso. Los minutos de cardio deben estar ingresados.",
  "¿Finalizar y guardar esta sesión? Se detendrán los relojes. Si hiciste cardio, revisá los minutos ingresados; si no, dejalos vacíos."
 ],
 [
  "if(!current())return;if(a.cardioStart904)return notify('Detené el reloj de cardio antes de finalizar.');",
  "if(!current()||orderV12()==='before'&&phase904==='cardio')return;if(a.cardioStart904)return notify('Detené el reloj de cardio antes de finalizar.');"
 ],
 [
  "a=null;watchRest();store();window.asiaResetClassic532?.();viewIndex=0;loadWork();",
  "a=null;draftV12=null;watchRest();store();window.asiaResetClassic532?.();viewIndex=0;loadWork();"
 ],
 [
  "const saved=data.work[workKey()],name=routines[+el('routine').value].name;a=null;watchRest();",
  "const saved=data.work[workKey()],name=routines[+el('routine').value].name;a=null;draftV12=null;watchRest();"
 ],
 [
  "cardioPlan.textContent=r?.cardio||'Sin cardio pautado para esta rutina.';",
  "const mode=orderV12(),template=+el('routine').value>=4?window.asiaGym826.templates(data.settings)[+el('routine').value-4]:null,c=template?.cardioPrescriptionV12;cardioPlan.textContent=c&&['before','after'].includes(mode)?['Cardio '+(mode==='before'?'antes de fuerza':'después de fuerza'),c.activity,c.minutes===null?'Duración no indicada':c.minutes+' min previstos'].filter(Boolean).join(' · '):r?.cardio||'Sin cardio pautado para esta rutina.';"
 ]
];
gymChanges.push(["if(next==='cardio'&&running()&&(a.end||a.paused!=null)){if(!confirm('¿Terminar el descanso actual y pasar a cardio?'))return;","if(next!=='strength'&&running()&&(a.end||a.paused!=null)){if(!confirm('¿Terminar el descanso actual y continuar?'))return;"]);
const htmlChanges=[
 [
  "<h3>Cardio posterior</h3>",
  "<h3>Cardio (opcional)</h3>"
 ],
 [
  "if(old?.pro826)w.pro826=old.pro826;",
  "if(old?.pro826)w.pro826=old.pro826;const cardioOrder=window.asiaCardioOrderV12?.()??old?.cardioOrderV12;if(cardioOrder!==undefined)w.cardioOrderV12=cardioOrder;"
 ],
 [
  "${esc(w.cardioMin||0)} min de cardio",
  "${w.cardioMin==null||w.cardioMin===''?'Cardio sin registrar':esc(w.cardioMin)+' min de cardio'}${w.cardioOrderV12?' · '+esc(({before:'Cardio antes (elección)',after:'Cardio después (elección)',none:'Sin cardio (elección)'})[w.cardioOrderV12]||''):''}"
 ]
];
const apply=(s,changes)=>{for(const [a,b] of changes){if(s.split(a).length!==2)throw Error('Marcador cardio: '+a.slice(0,110));s=s.replace(a,()=>b)}return s};
gymChanges.push(...documentRoutineGymChanges);
export const patchCardioGymV12=s=>apply(s,gymChanges);
export const patchCardioHTMLV12=s=>apply(s,htmlChanges);
const coreChanges=[
 [
  "'Nombre o rutina inválida');const names=new Set();",
  "'Nombre o rutina inválida');check(!Object.hasOwn(r,'cardioPlanV12')||['none','before','after'].includes(r.cardioPlanV12),'Preferencia de cardio inválida');if(Object.hasOwn(r,'cardioPrescriptionV12')){const c=r.cardioPrescriptionV12,txt=(x,n)=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=n&&!/[\\u0000-\\u001f\\u007f]/.test(x);check(['before','after'].includes(r.cardioPlanV12)&&obj(c)&&Object.keys(c).length===3&&['activity','minutes','source'].every(k=>Object.hasOwn(c,k))&&(c.activity===null||txt(c.activity,120))&&(c.minutes===null||int(c.minutes,1,360))&&txt(c.source,300),'Prescripción de cardio inválida');}const names=new Set();"
 ],
 [
  "function nativeRows(settings){",
  "function cardioDayV12(settings,slot,date,schedule){check(Number.isInteger(slot)&&slot>=0&&typeof date==='string'&&/^\\d{4}-\\d{2}-\\d{2}$/.test(date)&&schedule&&typeof schedule.planned==='function'&&typeof schedule.referenceAt==='function','Día de cardio inválido');const order=slot<4?(schedule.referenceAt(date,settings)&&schedule.planned(date,settings)===slot?'after':'none'):(templates(settings)[slot-4]?.cardioPlanV12??'none');return {order,planned:order!=='none'&&schedule.planned(date,settings)===slot};}\nfunction nativeRows(settings){"
 ],
 [
  "cardio:'Personalizada · cardio opcional'",
  "cardio:r.cardioPlanV12==='before'||r.cardioPlanV12==='after'?['Cardio previsto '+(r.cardioPlanV12==='before'?'antes de fuerza':'después de fuerza'),r.cardioPrescriptionV12?.activity,r.cardioPrescriptionV12?.minutes==null?null:r.cardioPrescriptionV12.minutes+' min previstos'].filter(Boolean).join(' · '):'Sin cardio previsto'"
 ],
 [
  "root.asiaGym826=Object.freeze({templates,",
  "root.asiaGym826=Object.freeze({cardioDayV12,templates,"
 ]
],editorChanges=[
 [
  "name.maxLength=64;const entries=",
  "name.maxLength=64;const cardioOn=label(panel,'Incluir cardio',n('input'));cardioOn.type='checkbox';cardioOn.id='gymTemplateCardioV12';const cardioOrder=label(panel,'Orden habitual del cardio',n('select'));cardioOrder.id='gymTemplateCardioOrderV12';for(const [v,t] of [['before','Antes de fuerza'],['after','Después de fuerza']])cardioOrder.add(new Option(t,v));const renderCardio=()=>{cardioOrder.parentElement.hidden=!cardioOn.checked;cardioOrder.disabled=!cardioOn.checked;};cardioOn.onchange=renderCardio;let inheritedCardioV12=null;const originalCardioV12=n('p');originalCardioV12.className='tiny';panel.append(originalCardioV12);const entries="
 ],
 [
  "name.value='';entries.replaceChildren();if(i>=4)",
  "name.value='';entries.replaceChildren();const configured=i>=4?(api.templates(data.settings)[i-4].cardioPlanV12??'none'):(data.settings?.goals101?.version===1?'after':'none');inheritedCardioV12=i>=4?api.templates(data.settings)[i-4].cardioPrescriptionV12??null:null;originalCardioV12.textContent=inheritedCardioV12?['Cardio del documento',inheritedCardioV12.activity,inheritedCardioV12.minutes===null?'Duración no indicada':inheritedCardioV12.minutes+' min',inheritedCardioV12.source].filter(Boolean).join(' · '):'';cardioOn.checked=configured!=='none';cardioOrder.value=configured==='before'?'before':'after';renderCardio();if(i>=4)"
 ],
 [
  "{name:name.value.trim(),entries:[...entries.children].map(e=>e.read826())}",
  "{name:name.value.trim(),entries:[...entries.children].map(e=>e.read826()),cardioPlanV12:cardioOn.checked?cardioOrder.value:'none',...(cardioOn.checked&&inheritedCardioV12?{cardioPrescriptionV12:inheritedCardioV12}:{})}"
 ]
],trainingChanges=[
 [
  "box.append(n('strong',dayNames[t.weekday]+' · '+t.routine.name),est);for(const e of t.routine.entries)",
  "box.append(n('strong',dayNames[t.weekday]+' · '+t.routine.name),est);const cardioLabel=n('label','Incluir cardio en este día'),cardioOn=n('input');cardioOn.type='checkbox';cardioOn.id='programCardioV12-'+i;cardioOn.checked=['before','after'].includes(t.routine.cardioPlanV12);cardioLabel.prepend(cardioOn);const orderLabel=n('label','Orden habitual del cardio'),order=n('select');order.id='programCardioOrderV12-'+i;order.add(new Option('Antes de fuerza','before'));order.add(new Option('Después de fuerza','after'));order.value=t.routine.cardioPlanV12==='before'?'before':'after';orderLabel.append(order);const updateCardio=()=>{orderLabel.hidden=!cardioOn.checked;order.disabled=!cardioOn.checked;t.routine.cardioPlanV12=cardioOn.checked?order.value:'none';};cardioOn.onchange=order.onchange=updateCardio;updateCardio();box.append(cardioLabel,orderLabel);for(const e of t.routine.entries)"
 ]
];
coreChanges.push(...documentRoutineCoreChanges);editorChanges.push(...documentRoutineEditorChanges);
export function patchCardioOrderV12(web){for(const [path,changes] of [[web+'/gym826.js',coreChanges],[web+'/diary/gym826.js',coreChanges],[web+'/diary/gym826-ui.js',editorChanges],[web+'/diary/training102.js',trainingChanges]]){writeFileSync(path,apply(readFileSync(path,'utf8'),changes));execFileSync(process.execPath,['--check',path],{stdio:'inherit'});}const gym=web+'/diary/gym53.js',html=web+'/diary/index.html';writeFileSync(gym,patchCardioGymV12(readFileSync(gym,'utf8')));execFileSync(process.execPath,['--check',gym],{stdio:'inherit'});writeFileSync(html,patchCardioHTMLV12(readFileSync(html,'utf8')));}
