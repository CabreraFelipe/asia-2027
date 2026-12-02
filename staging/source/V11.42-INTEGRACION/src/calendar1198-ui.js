// Read-only manual refresh; no polling, no storage writes.
(()=>{'use strict';
const C=window.asiaCalendar1198,n=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e},panel=n('details');
panel.id='calendar1198';panel.className='card sectionfold';panel.append(n('summary','Agenda integral · 14 días'),n('p','Combina agenda clásica, PRO, Running y deporte. Registros por fecha no equivalen a sesiones cumplidas. Los eventos declarados pueden ser previstos o reales; no se suman como carga fisiológica.'));
const anchor=document.getElementById('trainCalendarV4')??document.getElementById('training');if(!anchor)return;anchor.append(panel);
const input=n('input');input.type='date';input.id='calendarStart1198';input.min='1900-01-02';input.max='2199-12-17';input.value=date();const label=n('label','Desde');label.htmlFor=input.id;
const nav=n('div'),makeButton=(id,text,fn)=>{const b=n('button',text);b.type='button';b.id=id;b.onclick=fn;return b;};
const prev=makeButton('calendarPrev1198','14 días anteriores',()=>shift(-14)),next=makeButton('calendarNext1198','14 días siguientes',()=>shift(14)),today=makeButton('calendarToday1198','Hoy',()=>choose(date()));
nav.append(prev,next,today);
const button=makeButton('calendarRefresh1198','Actualizar agenda',()=>update());const status=n('p');status.setAttribute('role','status');status.id='calendarStatus1198';const body=n('div');body.id='calendarRows1198';panel.append(label,input,nav,button,status,body);
const basis=()=>JSON.stringify([data.settings,data.running1174,data.sport1177,data.work,date(),input.value]);let loaded=null,flight=false,generation=0,queued=false;
const valid=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>=input.min&&d<=input.max&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
function navigation(){const ok=valid(input.value);prev.disabled=!ok||input.value===input.min;next.disabled=!ok||input.value===input.max;today.disabled=input.value===date();}
function invalidate(message='Actualizá la agenda para consultar los datos vigentes.'){generation++;loaded=null;queued=false;body.replaceChildren();status.textContent=message;navigation();}
function choose(d){if(!valid(d))return;input.value=d;invalidate();if(panel.open)update();}
function shift(n){if(!valid(input.value))return;const target=C.add(input.value,n);choose(target<input.min?input.min:target>input.max?input.max:target);}
function render(model){body.replaceChildren();status.textContent=model.proKnown?'Agenda PRO local consultada'+(model.proActive?' · sesión PRO activa':'')+'.':'No se pudo verificar Gym PRO. No se puede confirmar una agenda libre.';
 for(const r of model.rows){const box=n('div');box.className='history';box.append(n('strong',r.day));
  for(const x of r.planned)box.append(n('p','Previsto · '+x.kind+' · '+x.label+(x.minutes===null?'':' · '+x.minutes+' min')));
  for(const x of r.events)box.append(n('p','Evento declarado · '+x.label+' · '+x.minutes+' min'));
  for(const x of r.actual)box.append(n('p','Registros · '+x.kind+' · '+x.count));
  if(r.empty)box.append(n('p',model.proKnown?'Sin actividad visible en esta agenda; no confirma descanso.':'Sin actividad visible en las fuentes verificadas.'));
  for(const w of r.warnings)box.append(n('p',w));body.append(box);
 }
}
async function update(){
 if(!panel.open)return;
 invalidate();
 if(!valid(input.value)){status.textContent='Elegí una fecha válida para consultar los 14 días.';return;}
 if(flight){queued=true;status.textContent='Esperando la consulta anterior…';return;}
 flight=true;button.disabled=true;const mark=generation,before=basis();status.textContent='Consultando agenda…';
 try{
  let gym=null;try{const store=typeof asiaCandidateSession!=='undefined'?asiaCandidateSession.moduleStore:null;if(store)gym=await store.read('gym')}catch{}
  if(mark!==generation||!panel.open)return;
  if(before!==basis()||blocked600||localStorage.getItem(key)!==disk600)throw Error('Cambió el diario; actualizá nuevamente');
  const model=C.project(data,gym,input.value,date(),{R:window.asiaRunning1174,S:window.asiaSchedule829,Sport:window.asiaSport1177,G:window.asiaExtras830.goals101});loaded=before;render(model);
 }catch(e){if(mark===generation&&panel.open){body.replaceChildren();status.textContent=e.message}}
 finally{flight=false;button.disabled=false;if(queued&&panel.open){queued=false;update();}}
}
input.onchange=()=>{invalidate();if(panel.open)update()};panel.addEventListener('toggle',()=>{if(panel.open)update();else invalidate()});
const previous=refresh;refresh=function(){const result=previous.apply(this,arguments);if(panel.open&&(loaded!==null||flight))invalidate();return result};invalidate();
})();
