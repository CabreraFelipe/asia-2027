import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const gymChanges=[
 [
  "const cardioTools904=document.createElement('div');",
  "const choiceV12=document.createElement('fieldset');choiceV12.id='gymCardioChoiceV12';const legendV12=document.createElement('legend');legendV12.textContent='¿Cuándo querés hacer cardio?';choiceV12.append(legendV12);const selectV12=document.createElement('select');selectV12.id='gymCardioOrderV12';selectV12.setAttribute('aria-label','Orden del cardio');for(const [v,label] of [['','Elegí una opción'],['before','Antes de fuerza'],['after','Después de fuerza'],['none','Sin cardio']])selectV12.add(new Option(label,v));const noteV12=document.createElement('p');noteV12.className='tiny';noteV12.textContent='Elegí para esta sesión. Solo se guardan minutos que registres. El calentamiento de fuerza es independiente.';choiceV12.append(selectV12,noteV12);el('gymBegin53').parentElement.before(choiceV12);\nconst orderV12=()=>current()?a.cardioOrderV12:selectV12.value;\nconst explicitV12=x=>['before','after','none'].includes(x);\nconst phaseSaveV12=()=>{if(current()&&explicitV12(a.cardioOrderV12)){a.cardioPhaseV12=phase904;store();}};\nwindow.asiaCardioOrderV12=()=>current()&&explicitV12(a.cardioOrderV12)?a.cardioOrderV12:undefined;\nconst cardioTools904=document.createElement('div');"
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
  "const j=idx(),inCardio=phase904!=='strength',mode=orderV12(),pre=mode==='before'&&phase904==='cardio';cardioTitle.textContent=mode==='none'?'Cierre de sesión':pre?'Cardio antes de fuerza':mode==='before'?'Cardio registrado y cierre':'Cardio y cierre';cardioGrid.hidden=mode==='none';cardioPlan.hidden=mode==='none'||mode==='before'&&!pre;cardioHint.hidden=mode==='none'||mode==='before'&&!pre||+el('routine').value>=4;continueV12.hidden=!pre||!running();el('gymBackStrength904').hidden=pre;choiceV12.hidden=historyEdit901||running();selectV12.disabled=!!current();el('gymToCardio904').textContent=mode==='before'||mode==='none'?'Ir al cierre':'Ir a cardio y cierre';focus904.hidden=inCardio;"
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
  "phase904=current()&&a.cardioStart904?'cardio':current()&&explicitV12(a.cardioOrderV12)&&['strength','cardio','close'].includes(a.cardioPhaseV12)?a.cardioPhaseV12:'strength';historyEdit901=editHistory===true;selectV12.value=current()&&explicitV12(a.cardioOrderV12)?a.cardioOrderV12:'';"
 ],
 [
  "if(running()||a&&!current())return;if(window.asiaClassicRunning532",
  "if(running()||a&&!current())return;const fresh=!current(),choice=selectV12.value;if(fresh&&!explicitV12(choice))return notify('Elegí si querés cardio antes, después o sin cardio.');if(fresh&&choice==='none'&&['cardioMin','cardioSpeed','cardioIncline','cardioRPE'].some(k=>el(k).value!==''&&!(k==='cardioMin'&&Number(el(k).value)===0)))return notify('Ya hay datos de cardio. Elegí otro orden o revisá el registro sin borrar datos automáticamente.');if(window.asiaClassicRunning532"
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
export const patchCardioGymV12=s=>apply(s,gymChanges);
export const patchCardioHTMLV12=s=>apply(s,htmlChanges);
export function patchCardioOrderV12(web){const gym=web+'/diary/gym53.js',html=web+'/diary/index.html';writeFileSync(gym,patchCardioGymV12(readFileSync(gym,'utf8')));execFileSync(process.execPath,['--check',gym],{stdio:'inherit'});writeFileSync(html,patchCardioHTMLV12(readFileSync(html,'utf8')));}
