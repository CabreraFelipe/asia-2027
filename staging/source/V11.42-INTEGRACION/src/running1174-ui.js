// Candidate diary, same encrypted persistence as existing training records.
(()=>{'use strict';
const R=window.asiaRunning1174,S=window.asiaSchedule829,G=window.asiaExtras830,el=id=>document.getElementById(id),n=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e},book=()=>G.goals101(data.settings?.goals101),running=()=>R.validate(data.running1174,book());
const root=n('details');root.id='running1174';root.className='card sectionfold';root.append(n('summary','Running · carrera y resistencia'));el('training').prepend(root);
const text=n('p','Registrá carreras en exterior, pista o cinta. Los bloques suaves son borradores conservadores, no garantizan un tiempo de carrera.');root.append(text);
const msg=n('p');msg.id='runStatus1174';msg.setAttribute('role','status');
let flight=false;
const button=(parent,id,label,fn)=>{const b=n('button',label);b.id=id;b.type='button';b.style.minHeight='44px';b.style.minWidth='44px';b.style.maxWidth='100%';b.style.whiteSpace='normal';b.style.overflowWrap='anywhere';b.onclick=async()=>{if(flight)return;flight=true;root.setAttribute('aria-busy','true');try{const result=fn();if(result&&typeof result.then==='function')await result}catch(e){msg.textContent=e.message}finally{flight=false;root.setAttribute('aria-busy','false')}};parent.append(b);return b};
const field=(parent,id,label,type,opts={})=>{const l=n('label',label),e=n(type==='select'?'select':'input');e.id=id;l.htmlFor=id;if(type==='select'){for(const v of opts.values??[])e.add(new Option(v,v))}else{e.type=type;for(const [k,v] of Object.entries(opts))e[k]=v;if(type==='number'&&!opts.inputMode)e.inputMode=opts.step==='any'||Number(opts.step)%1!==0&&opts.step!==undefined?'decimal':'numeric'}parent.append(l,e);if(type==='number'&&['runDistance1174','runTargetTime1174','runKm1174','runMinutes1174','runRpe1174','runHr1174','runElev1174'].includes(id)){const error=n('p','');error.id=e.id+'-numericError';error.hidden=true;e.setAttribute('aria-describedby',error.id);e.numericFeedback=message=>{error.textContent=message;error.hidden=!message;if(message)e.setAttribute('aria-invalid','true');else e.removeAttribute('aria-invalid');};e.addEventListener('input',()=>e.numericFeedback(''));parent.append(error);}return e};
const uuid=p=>p+'-'+Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
const optional=e=>e.validity?.badInput?NaN:e.value===''?null:Number(e.value),num=e=>e.validity?.badInput||e.value===''?NaN:Number(e.value);
function readRunQuantity(e,label,min,max,allowEmpty=false,integer=false){if(allowEmpty&&e.value===''&&!e.validity?.badInput){e.numericFeedback?.('');return null;}const v=num(e);if(!Number.isFinite(v)||v<min||v>max||(integer&&!Number.isInteger(v))){const message='Revisá '+label+': ingresá un '+(integer?'entero':'número')+' entre '+min+' y '+max+(allowEmpty?' o dejalo vacío':'')+'.';e.numericFeedback?.(message);e.focus();throw Error(message);}e.numericFeedback?.('');return v;}
const fmtPace=p=>p===null?'—':Math.floor(p/60)+':'+String(p%60).padStart(2,'0')+' min/km',km=m=>(m/1000).toLocaleString('es-UY',{maximumFractionDigits:3})+' km';
function save(next,nextSettings=data.settings){if(blocked600||localStorage.getItem(key)!==disk600)throw Error('Los datos cambiaron. Recargá antes de guardar.');R.validate(next,G.goals101(nextSettings?.goals101));R.validateHybrid(next,nextSettings,S);window.asiaSport1177?.assertCalendar(data.sport1177,nextSettings,next,S,R);const old=data;data={...data,settings:nextSettings,running1174:next};if(!persist()){data=old;throw Error('No se guardó; conservá los registros anteriores')}refresh();render()}
function reveal(){tab('training');root.open=true;root.scrollIntoView({block:'start'});render()}
window.asiaOpenRunning1174=reveal;
const home=n('details');home.id='homeRunningPanel1174';home.className='card sectionfold';home.append(n('summary','Running y preparación de carreras'));const intro=n('p','Registrá carreras, revisá tu progreso y prepará tu próximo objetivo.');intro.className='meta';home.append(intro);button(home,'homeRunning1174','Abrir Running',reveal).className='secondary';el('home42').append(home);
button(root,'runCreateGoal1174','Crear o editar una meta Running',()=>{tab('home');el('goals101').open=true;el('goalNew101').click();el('goal101-kind').value='Running';el('goals101').scrollIntoView({block:'start'})});
const summary=n('div');summary.id='runSummary1174';root.append(summary);
// MET-013: optional contextual help, no reads or writes.
{
 const help=n('details');help.id="runHelpV12";
 help.append(n('summary',"Ayuda · ritmo y esfuerzo"),n('p',"Ritmo: minutos y segundos por kilómetro. 5:00 min/km significa recorrer un kilómetro en cinco minutos."),n('p',"Esfuerzo percibido (1–10): tu valoración subjetiva del esfuerzo de la sesión; 1 es muy bajo y 10 es máximo. No equivale a frecuencia cardíaca."),n('p',"Parcial: tiempo de un tramo. Acumulado: tiempo transcurrido desde la salida. La calculadora supone ritmo constante."));root.append(help);
}
// MET-012: mathematical calculator, independent of diary, targets and plans.
function calculateRunPaceV12(distanceM,kind,seconds){
 if(!Number.isInteger(distanceM)||distanceM<1||distanceM>200000||!Number.isInteger(seconds)||seconds<1||seconds>604800||!['time','pace'].includes(kind))throw Error('Revisá distancia y tiempo.');
 const totalSeconds=kind==='time'?seconds:Math.round(seconds*distanceM/1000);
 if(totalSeconds<1||totalSeconds>604800)throw Error('El tiempo calculado queda fuera del rango de 1 segundo a 7 días.');
 const pace=kind==='time'?R.pace(distanceM,totalSeconds):seconds;
 if(pace<1)throw Error('El ritmo calculado es inferior a un segundo por kilómetro.');
 const splits=[];
 let previous=0;
 for(let end=Math.min(1000,distanceM);;end=Math.min(end+1000,distanceM)){
  const cumulative=kind==='time'?Math.round(totalSeconds*end/distanceM):Math.round(seconds*end/1000);
  splits.push({endM:end,segmentM:end-(splits.at(-1)?.endM??0),seconds:cumulative-previous,cumulative});previous=cumulative;
  if(end===distanceM)break;
 }
 return {distanceM,totalSeconds,pace,splits};
}
const calculator=n('details');calculator.id='runPaceCalculatorV12';calculator.append(n('summary','Calculadora de ritmo y parciales'),n('p','Calculá un ritmo o tiempo objetivo. Los parciales suponen ritmo constante y son aproximaciones matemáticas, no predicciones ni sesiones guardadas.'));root.append(calculator);
const calcMode=field(calculator,'runCalcModeV12','Qué calcular','select',{values:['Ritmo a partir del tiempo','Tiempo a partir del ritmo']});
const calcKm=field(calculator,'runCalcKmV12','Distancia (km)','number',{min:.001,max:200,step:.001});
const calcLabel=n('p','Tiempo total de carrera');calcLabel.id='runCalcInputContextV12';calculator.append(calcLabel);
const calcH=field(calculator,'runCalcHoursV12','Horas','number',{min:0,max:168,step:1,value:'0'}),calcM=field(calculator,'runCalcMinutesV12','Minutos (0–59)','number',{min:0,max:59,step:1,value:'0'}),calcS=field(calculator,'runCalcSecondsV12','Segundos (0–59)','number',{min:0,max:59,step:1,value:'0'});
for(const x of [calcH,calcM,calcS])x.setAttribute('aria-describedby',calcLabel.id);
const calcResult=n('div'),calcStatus=n('p');calcResult.id='runCalcResultV12';calcStatus.id='runCalcStatusV12';calcStatus.setAttribute('role','status');
const clearCalc=()=>{calcResult.replaceChildren();calcStatus.textContent='';calcLabel.textContent=calcMode.value==='Tiempo a partir del ritmo'?'Ritmo objetivo por kilómetro':'Tiempo total de carrera';};
for(const x of [calcMode,calcKm,calcH,calcM,calcS]){x.onchange=clearCalc;x.oninput=clearCalc;}
calculator.ontoggle=()=>{if(!calculator.open)clearCalc()};
const calcTimeText=s=>Math.floor(s/3600)+':'+String(Math.floor(s/60)%60).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
button(calculator,'runCalcCalculateV12','Calcular',()=>{
 clearCalc();
 try{
  const read=(x,min,max)=>{const v=num(x);if(!Number.isFinite(v)||v<min||v>max)throw Error('Revisá las cantidades ingresadas.');return v;};
  const dist=read(calcKm,.001,200),h=read(calcH,0,168),m=read(calcM,0,59),s=read(calcS,0,59);
  if(![h,m,s].every(Number.isInteger)||Math.abs(dist*1000-Math.round(dist*1000))>1e-6)throw Error('Ingresá horas, minutos y segundos enteros y distancia con hasta tres decimales.');
  const kind=calcMode.value==='Ritmo a partir del tiempo'?'time':calcMode.value==='Tiempo a partir del ritmo'?'pace':'';
  const r=calculateRunPaceV12(Math.round(dist*1000),kind,h*3600+m*60+s);
  calcResult.append(n('h4','Resultado'),n('p',km(r.distanceM)+' · Tiempo total: '+calcTimeText(r.totalSeconds)+' · Ritmo: '+fmtPace(r.pace)));
  const partials=n('details');partials.append(n('summary','Ver parciales por km ('+r.splits.length+')'));
  for(const part of r.splits)partials.append(n('p',km(part.endM)+' · Tramo '+km(part.segmentM)+' · '+calcTimeText(part.seconds)+' · Acumulado '+calcTimeText(part.cumulative)));
  calcResult.append(partials);calcStatus.textContent='Cálculo de consulta. No se modificaron metas ni registros.';
 }catch(e){calcStatus.textContent=e.message;}
});
calculator.append(calcResult,calcStatus);
// MET-020: explicitly configured variable-pace segments inside the existing calculator.
function calculateRunStrategyV12(goalM,goalSeconds,segments){
 if(!Number.isInteger(goalM)||goalM<1||goalM>200000||!Number.isInteger(goalSeconds)||goalSeconds<1||goalSeconds>604800||!Array.isArray(segments)||segments.length<2||segments.length>12)throw Error('Revisá el objetivo y los tramos (2 a 12).');
 let distanceM=0,totalSeconds=0;const rows=[];
 for(const s of segments){
  if(!s||!['pace','time'].includes(s.kind))throw Error('Elegí el tipo de cálculo de cada tramo.');
  const r=calculateRunPaceV12(s.distanceM,s.kind,s.seconds);
  distanceM+=r.distanceM;totalSeconds+=r.totalSeconds;
  if(distanceM>200000||totalSeconds>604800)throw Error('El total de los tramos supera el límite de 200 km o 7 días.');
  rows.push({distanceM:r.distanceM,seconds:r.totalSeconds,pace:R.pace(r.distanceM,r.totalSeconds),endM:distanceM,cumulative:totalSeconds});
 }
 return {distanceM,totalSeconds,pace:R.pace(distanceM,totalSeconds),distanceDelta:distanceM-goalM,timeDelta:distanceM===goalM?totalSeconds-goalSeconds:null,rows};
}
const strategy=n('details');strategy.id='runStrategyV12';strategy.append(n('summary','Estrategia de ritmo por tramos'),n('p','Definí tu objetivo y entre 2 y 12 tramos. Ingresá el ritmo por km o el tiempo de cada tramo. Es una simulación matemática: no prescribe intensidad ni modifica el plan. Los tiempos de los tramos se redondean al segundo.'));
calculator.append(strategy);
const strategyGoalKm=field(strategy,'runStrategyGoalKmV12','Distancia objetivo (km)','number',{min:.001,max:200,step:.001});
const strategyGoalMin=field(strategy,'runStrategyGoalMinV12','Tiempo objetivo · minutos totales','number',{min:0,max:10080,step:1}),strategyGoalSec=field(strategy,'runStrategyGoalSecV12','Tiempo objetivo · segundos (0–59)','number',{min:0,max:59,step:1,value:'0'});
const segmentFields=n('div'),strategyResult=n('div'),strategyStatus=n('p'),segmentRows=[];strategyResult.id='runStrategyResultV12';strategyStatus.id='runStrategyStatusV12';strategyStatus.setAttribute('role','status');
strategy.append(segmentFields);
const clearStrategy=()=>{strategyResult.replaceChildren();strategyStatus.textContent='';};
const strategyActive=()=>calculator.open&&strategy.open;
function syncStrategyRows(){segmentFields.replaceChildren(...segmentRows.map(x=>x.box));addSegment.disabled=segmentRows.length>=12;removeSegment.disabled=segmentRows.length<=2;}
function appendStrategyRow(){
 const i=segmentRows.length+1,box=n('div');box.append(n('h4','Tramo '+i));
 const distance=field(box,'runStrategyKmV12-'+i,'Tramo '+i+' · distancia (km)','number',{min:.001,max:200,step:.001});
 const kind=field(box,'runStrategyKindV12-'+i,'Tramo '+i+' · calcular desde','select',{values:['Ritmo por km','Tiempo del tramo']});
 const context=n('p','Ritmo por kilómetro');context.id='runStrategyContextV12-'+i;box.append(context);
 const minutes=field(box,'runStrategyMinV12-'+i,'Tramo '+i+' · minutos','number',{min:0,max:10080,step:1}),seconds=field(box,'runStrategySecV12-'+i,'Tramo '+i+' · segundos (0–59)','number',{min:0,max:59,step:1,value:'0'});
 const row={box,distance,kind,minutes,seconds,context};segmentRows.push(row);
 for(const x of [minutes,seconds])x.setAttribute('aria-describedby',context.id);
 const syncContext=()=>{const label=kind.value==='Tiempo del tramo'?'Tiempo total de este tramo':'Ritmo por kilómetro';if(context.textContent!==label)context.textContent=label;};syncContext();
 for(const x of [distance,kind,minutes,seconds])x.onchange=x.oninput=()=>{if(segmentRows.includes(row)){syncContext();clearStrategy();}};
}
const addSegment=button(strategy,'runStrategyAddV12','Agregar tramo',()=>{if(!strategyActive()||segmentRows.length>=12)return;clearStrategy();appendStrategyRow();syncStrategyRows();});
const removeSegment=button(strategy,'runStrategyRemoveV12','Quitar último tramo',()=>{if(!strategyActive()||segmentRows.length<=2)return;clearStrategy();segmentRows.pop();syncStrategyRows();});
appendStrategyRow();appendStrategyRow();syncStrategyRows();
for(const x of [strategyGoalKm,strategyGoalMin,strategyGoalSec])x.onchange=x.oninput=clearStrategy;
button(strategy,'runStrategyCalculateV12','Comparar con mi objetivo',()=>{
 if(!strategyActive())return;clearStrategy();
 try{
  const read=(x,min,max)=>{const v=num(x);if(!Number.isFinite(v)||v<min||v>max)throw Error('Revisá las cantidades ingresadas.');return v;};
  const meters=x=>{const v=read(x,.001,200)*1000;if(Math.abs(v-Math.round(v))>1e-6)throw Error('La distancia admite hasta tres decimales.');return Math.round(v);};
  const time=(m,s)=>{const a=read(m,0,10080),b=read(s,0,59);if(!Number.isInteger(a)||!Number.isInteger(b)||a*60+b<1||a*60+b>604800)throw Error('Ingresá un tiempo válido en minutos y segundos enteros.');return a*60+b;};
  const r=calculateRunStrategyV12(meters(strategyGoalKm),time(strategyGoalMin,strategyGoalSec),segmentRows.map(x=>({distanceM:meters(x.distance),kind:x.kind.value==='Ritmo por km'?'pace':x.kind.value==='Tiempo del tramo'?'time':'',seconds:time(x.minutes,x.seconds)})));
  strategyResult.append(n('h4','Estrategia calculada'),n('p',km(r.distanceM)+' · '+calcTimeText(r.totalSeconds)+' · Ritmo medio: '+fmtPace(r.pace)));
  for(const [i,row] of r.rows.entries())strategyResult.append(n('p','Tramo '+(i+1)+' · '+km(row.distanceM)+' · '+fmtPace(row.pace)+' · '+calcTimeText(row.seconds)+' · Acumulado '+calcTimeText(row.cumulative)));
  strategyResult.append(n('p',r.distanceDelta===0?'Distancia objetivo alcanzada.':(r.distanceDelta>0?'Sobran ':'Faltan ')+km(Math.abs(r.distanceDelta))+' respecto al objetivo.'));
  strategyResult.append(n('p',r.timeDelta===null?'No se compara el tiempo con el objetivo hasta completar la misma distancia.':r.timeDelta===0?'Coincide exactamente con el tiempo objetivo.':calcTimeText(Math.abs(r.timeDelta))+(r.timeDelta>0?' por encima':' por debajo')+' del tiempo objetivo.'));
  strategyStatus.textContent='Cálculo de consulta. No se modificó el plan ni se guardaron datos.';
 }catch(e){strategyStatus.textContent=e.message;}
});
strategy.append(strategyResult,strategyStatus);
strategy.ontoggle=()=>{if(!strategy.open)clearStrategy();};
const constantToggle=calculator.ontoggle;calculator.ontoggle=()=>{constantToggle();if(!calculator.open)clearStrategy();};
const targetBox=n('div');targetBox.append(n('h3','Objetivo de carrera'));root.append(targetBox);
const targetGoal=field(targetBox,'runGoal1174','Meta Running activa','select'),distance=field(targetBox,'runDistance1174','Distancia objetivo (km; 0 = tiempo o bienestar)','number',{min:0,max:200,step:'0.0001'}),race=field(targetBox,'runRace1174','Fecha objetivo (opcional)','date'),targetTime=field(targetBox,'runTargetTime1174','Tiempo objetivo en minutos (opcional; también sin distancia)','number',{min:1,max:10080,step:'0.1'});
button(targetBox,'runSaveGoal1174','Guardar objetivo',()=>{const t={goalId:targetGoal.value,distanceM:Math.round(readRunQuantity(distance,'la distancia objetivo',0,200)*1000),raceDate:race.value,targetSeconds:((v)=>v===null?null:Math.round(v*60))(readRunQuantity(targetTime,'el tiempo objetivo en minutos',1,10080,true))};if(t.raceDate&&t.raceDate<date())throw Error('Elegí una fecha objetivo actual o futura');if(!confirm('¿Guardar este objetivo Running? No cambia tu calendario.'))return;save(R.addTarget(data.running1174,t,book()));msg.textContent='Objetivo guardado.'});
const targetList=n('div');targetList.id='runTargets1174';targetBox.append(targetList);
const log=n('div');log.append(n('h3','Registrar entrenamiento'));root.append(log);
const logDay=field(log,'runDay1174','Fecha','date',{value:date(),max:date()}),time=field(log,'runTime1174','Hora local de inicio','time'),dist=field(log,'runKm1174','Distancia (km)','number',{min:.001,max:200,step:.001}),duration=field(log,'runMinutes1174','Duración (minutos)','number',{min:.1,max:10080,step:.1}),mode=field(log,'runMode1174','Modalidad','select',{values:['',...R.modes]}),type=field(log,'runType1174','Tipo','select',{values:['',...R.types]}),effort=field(log,'runRpe1174','Esfuerzo percibido 1–10 (opcional)','number',{min:1,max:10,step:1}),hr=field(log,'runHr1174','Frecuencia cardíaca media (opcional)','number',{min:30,max:250,step:1}),elev=field(log,'runElev1174','Desnivel positivo en metros (opcional)','number',{min:0,max:20000,step:1}),notes=field(log,'runNotes1174','Notas (opcional)','text',{maxLength:500});
button(log,'runSave1174','Guardar carrera',()=>{if(!time.value)throw Error('Ingresá la hora local de inicio de la carrera.');if(!mode.value)throw Error('Elegí la modalidad de la carrera.');if(!type.value)throw Error('Elegí el tipo de carrera.');const row={id:uuid('run'),day:logDay.value,time:time.value,distanceM:Math.round(readRunQuantity(dist,'la distancia',.001,200)*1000),seconds:Math.round(readRunQuantity(duration,'la duración',.1,10080)*60),mode:mode.value,type:type.value,rpe:readRunQuantity(effort,'el esfuerzo percibido',1,10,true,true),heartRate:readRunQuantity(hr,'la frecuencia cardíaca',30,250,true,true),elevationM:readRunQuantity(elev,'el desnivel',0,20000,true,true),notes:notes.value.trim()};save(R.addSession(data.running1174,row,book(),date()));historyPage=0;renderHistory(running());time.value=mode.value=type.value=dist.value=duration.value=effort.value=hr.value=elev.value=notes.value='';msg.textContent='Carrera guardada.'});
// MET-015: comparison of two existing Running records, no persistence.
function compareRunRowsV12(b,first,second){
 if(first===second||!Object.hasOwn(b.sessions,first)||!Object.hasOwn(b.sessions,second))throw Error('Elegí dos carreras diferentes y vigentes.');
 const pick=r=>({day:r.day,time:r.time,mode:r.mode,type:r.type,distanceM:r.distanceM,seconds:r.seconds,pace:R.pace(r.distanceM,r.seconds),heartRate:r.heartRate,rpe:r.rpe,elevationM:r.elevationM});
 const a=pick(b.sessions[first]),z=pick(b.sessions[second]),sameKind=a.mode===z.mode&&a.type===z.type;
 const delta=(x,y)=>x===null||y===null?null:y-x;
 return {a,z,sameKind,sameDistance:a.distanceM===z.distanceM,delta:{distanceM:z.distanceM-a.distanceM,seconds:sameKind&&a.distanceM===z.distanceM?z.seconds-a.seconds:null,pace:sameKind?z.pace-a.pace:null,heartRate:sameKind?delta(a.heartRate,z.heartRate):null,rpe:sameKind?delta(a.rpe,z.rpe):null,elevationM:delta(a.elevationM,z.elevationM)}};
}
const runComparison=n('details');runComparison.id='runComparisonV12';runComparison.append(n('summary','Comparar dos carreras'),n('p','Elegí dos registros. Compará condiciones similares; las diferencias no demuestran por sí solas una mejora del rendimiento.'));root.append(runComparison);
const compareResult=n('div'),compareStatus=n('p');compareResult.id='runCompareResultV12';compareStatus.setAttribute('role','status');
// UX-001: bounded independent pickers, preserving selection outside the current page.
let compareBasis='',compareRows=[],compareById=new Map();
 const comparisonActive=()=>root.open&&runComparison.open;
const clearRunComparison=()=>{compareResult.replaceChildren();compareStatus.textContent='';};
const compareSearchText=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
function renderComparePicker(p){
 const selected=compareById.get(p.select.value);
 const terms=compareSearchText(p.search.value).split(/\s+/).filter(Boolean),query=JSON.stringify(terms);
 if(p.match?.rows!==compareRows||p.match.query!==query)p.match={rows:compareRows,query,matches:terms.length?compareRows.filter(r=>terms.every(t=>r.search.includes(t))):compareRows};
 const matches=p.match.matches;
 const pageSize=48,totalPages=Math.max(1,Math.ceil(matches.length/pageSize));
 p.page=Math.max(0,Math.min(p.page,totalPages-1));
 const offset=p.page*pageSize,visible=matches.slice(offset,offset+pageSize);
 const pinned=selected&&!visible.some(r=>r.id===selected.id);
 p.select.replaceChildren(new Option('Elegí una carrera',''),...(pinned?[new Option('Seleccionada · '+selected.label,selected.id)]:[]),...visible.map(r=>new Option(r.label,r.id)));
 p.select.value=selected?.id??'';
 p.count.textContent=(matches.length?'Carreras '+(offset+1)+'–'+Math.min(offset+pageSize,matches.length)+' de '+matches.length:compareRows.length?'No hay coincidencias. Probá otra búsqueda.':'Todavía no registraste carreras')+' · '+compareRows.length+' registros totales'+(pinned?' · Se conserva la selección fuera de esta página.':'');
 const focused=document.activeElement;p.prev.disabled=p.page===0;p.next.disabled=p.page>=totalPages-1;
 if(focused===p.prev&&p.prev.disabled)(p.next.disabled?p.count:p.next).focus();else if(focused===p.next&&p.next.disabled)(p.prev.disabled?p.count:p.prev).focus();
}
function makeComparePicker(suffix,label){
 const search=field(runComparison,'runCompareSearch'+suffix+'V12','Buscar '+label+' (fecha, modalidad, tipo o distancia)','search');
 const select=field(runComparison,'runCompare'+suffix+'V12',label==='primera carrera'?'Primera carrera':'Segunda carrera','select');
 const count=n('p');count.id='runCompareCount'+suffix+'V12';count.tabIndex=-1;count.setAttribute('role','status');runComparison.append(count);
 const p={select,search,count,page:0,match:null};
 p.prev=button(runComparison,'runComparePrev'+suffix+'V12','Más recientes · '+label,()=>{if(comparisonActive()&&!p.prev.disabled){p.page--;renderComparePicker(p);}});
 p.next=button(runComparison,'runCompareNext'+suffix+'V12','Más antiguas · '+label,()=>{if(comparisonActive()&&!p.next.disabled){p.page++;renderComparePicker(p);}});
 for(const x of [search,select])x.setAttribute('aria-describedby',count.id);
 for(const x of [search,p.prev,p.next])x.setAttribute('aria-controls',select.id);
 search.oninput=()=>{if(comparisonActive()){p.page=0;renderComparePicker(p);}};
 select.onchange=()=>{if(!comparisonActive())return;clearRunComparison();renderComparePicker(p);syncCompareGuidance();};
 return p;
}
const comparePickers=[makeComparePicker('First','primera carrera'),makeComparePicker('Second','segunda carrera')];
const [compareFirst,compareSecond]=comparePickers.map(p=>p.select);
function syncRunComparison(b){
 if(!comparisonActive())return;
 const basis=JSON.stringify(b.sessions);
 if(basis===compareBasis)return;
 compareBasis=basis;clearRunComparison();
 compareRows=Object.values(b.sessions).sort((a,z)=>(z.day+z.time).localeCompare(a.day+a.time)).map(r=>{
  const label=r.day+' '+r.time+' · '+r.mode+' · '+r.type+' · '+km(r.distanceM);
  return {id:r.id,label,search:compareSearchText(label+' '+(r.distanceM/1000)+' km '+r.id)};
 });
 compareById=new Map(compareRows.map(r=>[r.id,r]));
 for(const p of comparePickers)renderComparePicker(p);
 syncCompareGuidance();
}
function syncCompareGuidance(){
 const a=compareFirst.value,z=compareSecond.value;
 const ready=compareRows.length>=2&&compareById.has(a)&&compareById.has(z)&&a!==z;
 compareGo.disabled=!ready;
 compareStatus.textContent=compareRows.length===0?'Todavía no registraste carreras. Registrá al menos dos para comparar.':compareRows.length===1?'Ya registraste una carrera. Registrá al menos dos para comparar.':!a&&!z?'Elegí las dos carreras que querés comparar.':!a?'Elegí la primera carrera.':!z?'Elegí la segunda carrera.':a===z?'Elegiste la misma carrera dos veces. Elegí otra.':'Ya podés comparar las carreras elegidas.';
}
const compareTime=s=>Math.floor(s/3600)+':'+String(Math.floor(s%3600/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
const compareOptional=(v,unit)=>v===null?'Sin registro':v+' '+unit;
const compareDelta=(v,unit)=>v===null?'No comparable':(v>0?'+':'')+v+' '+unit;
const compareGo=button(runComparison,'runCompareGoV12','Comparar',()=>{
 if(!comparisonActive())return;clearRunComparison();
 try{
  const b=running();syncRunComparison(b);syncCompareGuidance();if(compareGo.disabled)return;
  const {a,z,sameKind,sameDistance,delta}=compareRunRowsV12(b,compareFirst.value,compareSecond.value);
  const describe=(title,r)=>n('div'); 
  for(const [title,r] of [['Primera carrera',a],['Segunda carrera',z]]){
   const card=describe(title,r);card.append(n('h4',title+' · '+r.day+' '+r.time),n('p',r.mode+' · '+r.type+' · '+km(r.distanceM)),n('p',compareTime(r.seconds)+' · '+fmtPace(r.pace)),n('p','FC media: '+compareOptional(r.heartRate,'lpm')+' · Esfuerzo: '+compareOptional(r.rpe,'/10')+' · Desnivel: '+compareOptional(r.elevationM,'m')));compareResult.append(card);
  }
  compareResult.append(n('h4','Diferencias (segunda menos primera)'),n('p','Distancia: '+compareDelta(delta.distanceM,'m')+' · Duración: '+compareDelta(delta.seconds,'s')+' · Ritmo: '+compareDelta(delta.pace,'s/km')),n('p','FC media: '+compareDelta(delta.heartRate,'lpm')+' · Esfuerzo: '+compareDelta(delta.rpe,'/10')+' · Desnivel: '+compareDelta(delta.elevationM,'m')));
  if(!sameKind)compareResult.append(n('p','Modalidad o tipo diferente: no se comparan ritmo, duración, frecuencia cardíaca ni esfuerzo.'));
  else if(!sameDistance)compareResult.append(n('p','Distancias diferentes: no se compara la duración total.'));
  compareResult.append(n('p','Las condiciones de terreno, clima y fatiga pueden variar. No se modificó ningún registro.'));
 }catch(e){compareStatus.textContent=e.message;}
});compareGo.disabled=true;
function releaseRunComparison(){compareBasis='';compareRows=[];compareById.clear();for(const p of comparePickers){p.select.replaceChildren();p.select.value=p.search.value=p.count.textContent='';p.page=0;p.match=null;p.prev.disabled=p.next.disabled=true;}clearRunComparison();compareGo.disabled=true;}
 runComparison.ontoggle=()=>{if(!comparisonActive())releaseRunComparison();else syncRunComparison(running());};
runComparison.append(compareResult,compareStatus);
const history=n('div');history.id='runHistory1174';root.append(history);
const historyTitle=n('h3','Historial de carreras'),historyList=n('div'),historyCount=n('p'),historyNav=n('div');historyCount.id='runHistoryCountV12';historyCount.tabIndex=-1;historyCount.setAttribute('role','status');historyList.id='runHistoryRowsV12';historyNav.setAttribute('role','group');historyNav.setAttribute('aria-label','Páginas del historial de carreras');
let historyPage=0,historyIndex=null,historyMatch=null,historyView=null;
const historyPrev=button(historyNav,'runHistoryPrev1174','Más recientes',()=>{if(historyPrev.disabled)return;historyPage=Math.max(0,historyPage-1);renderHistory(running())}),historyNext=button(historyNav,'runHistoryNext1174','Más antiguas',()=>{if(historyNext.disabled)return;historyPage++;renderHistory(running())});
for(const x of [historyPrev,historyNext])x.setAttribute('aria-controls',historyList.id);
const historyFilters=n('details');historyFilters.append(n('summary','Filtrar carreras'));
const historyFrom=field(historyFilters,'runHistoryFrom1174','Desde (opcional)','date'),historyTo=field(historyFilters,'runHistoryTo1174','Hasta (opcional)','date'),historyMode=field(historyFilters,'runHistoryMode1174','Modalidad','select',{values:['',...R.modes]}),historyType=field(historyFilters,'runHistoryType1174','Tipo','select',{values:['',...R.types]}),historyMinKm=field(historyFilters,'runHistoryMinKm1174','Distancia mínima (km, opcional)','number',{min:0,max:200,step:.001}),historyMaxKm=field(historyFilters,'runHistoryMaxKm1174','Distancia máxima (km, opcional)','number',{min:0,max:200,step:.001});
const historyInputs=[historyFrom,historyTo,historyMode,historyType,historyMinKm,historyMaxKm];
const historyChanged=()=>{historyPage=0;renderHistory(running())};
for(const control of historyInputs){control.onchange=historyChanged;control.setAttribute('aria-controls',historyList.id);control.setAttribute('aria-describedby',historyCount.id);}
const historyClear=button(historyFilters,'runHistoryClear1174','Limpiar filtros',()=>{for(const control of historyInputs)control.value='';historyFrom.focus();historyChanged()});historyClear.setAttribute('aria-controls',historyList.id);
history.append(historyTitle,historyFilters,historyCount,historyList,historyNav);
function renderHistory(b){
 const focused=document.activeElement;
 const restoreNavigationFocus=()=>{if(focused===historyPrev&&historyPrev.disabled)(historyNext.disabled?historyCount:historyNext).focus();else if(focused===historyNext&&historyNext.disabled)(historyPrev.disabled?historyCount:historyPrev).focus();};
 const from=historyFrom.value,to=historyTo.value,mode=historyMode.value,type=historyType.value;
 const filtered=historyInputs.some(x=>x.value!==''||x.validity?.badInput);
 const validDay=d=>!d||/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>='1900-01-01'&&d<='2199-12-31'&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 const distanceLimit=x=>x.value===''&&!x.validity?.badInput?null:x.validity?.badInput?NaN:Number(x.value);
 const min=distanceLimit(historyMinKm),max=distanceLimit(historyMaxKm);
 const validLimit=v=>v===null||Number.isFinite(v)&&v>=0&&v<=200&&Math.abs(v*1000-Math.round(v*1000))<1e-6;
 const issues=[];
 const invalid=(control,message)=>issues.push({control,message});
 if(!validDay(from)||historyFrom.validity?.badInput)invalid(historyFrom,'Ingresá una fecha de inicio válida.');
 if(!validDay(to)||historyTo.validity?.badInput)invalid(historyTo,'Ingresá una fecha de fin válida.');
 if(mode&&!R.modes.includes(mode))invalid(historyMode,'Elegí una modalidad válida.');
 if(type&&!R.types.includes(type))invalid(historyType,'Elegí un tipo de carrera válido.');
 if(!validLimit(min))invalid(historyMinKm,'Ingresá una distancia mínima de 0 a 200 km, con hasta tres decimales.');
 if(!validLimit(max))invalid(historyMaxKm,'Ingresá una distancia máxima de 0 a 200 km, con hasta tres decimales.');
 if(from&&to&&validDay(from)&&validDay(to)&&!historyFrom.validity?.badInput&&!historyTo.validity?.badInput&&from>to)invalid(historyTo,'La fecha de fin no puede ser anterior a la de inicio.');
 if(min!==null&&max!==null&&validLimit(min)&&validLimit(max)&&min>max)invalid(historyMaxKm,'La distancia máxima no puede ser menor que la mínima.');
 const invalidControls=new Set(issues.map(x=>x.control));
 for(const control of historyInputs){if(invalidControls.has(control))control.setAttribute('aria-invalid','true');else control.removeAttribute('aria-invalid');}
 if(issues.length){
  historyPage=0;historyView=null;historyList.replaceChildren();historyCount.textContent='Revisá los filtros: '+issues.map(x=>x.message).join(' ');historyPrev.disabled=historyNext.disabled=true;historyNav.hidden=true;restoreNavigationFocus();return;
 }
 // UX-004: exact content invalidation; reuse chronological index and filter results.
 const indexBasis=JSON.stringify(b.sessions);
 if(historyIndex?.basis!==indexBasis){
  historyIndex={basis:indexBasis,rows:Object.values(b.sessions).sort((a,b)=>(b.day+b.time).localeCompare(a.day+a.time))};
  historyMatch=null;historyView=null;
 }
 const all=historyIndex.rows,filterBasis=JSON.stringify([from,to,mode,type,min,max]);
 if(historyMatch?.basis!==filterBasis){
  const minM=min===null?null:Math.round(min*1000),maxM=max===null?null:Math.round(max*1000);
  historyMatch={basis:filterBasis,rows:filtered?all.filter(r=>(!from||r.day>=from)&&(!to||r.day<=to)&&(!mode||r.mode===mode)&&(!type||r.type===type)&&(minM===null||r.distanceM>=minM)&&(maxM===null||r.distanceM<=maxM)):all};
 }
 const rows=historyMatch.rows;
 const pageSize=20;historyPage=Math.min(historyPage,Math.max(0,Math.ceil(rows.length/pageSize)-1));const start=historyPage*pageSize;
 historyCount.textContent=rows.length?'Carreras '+(start+1)+'–'+Math.min(start+pageSize,rows.length)+' de '+rows.length+(filtered?' coincidencias · '+all.length+' registros totales':''):all.length&&filtered?'No hay carreras que coincidan con los filtros. Probá otros filtros o elegí Limpiar filtros.':'Todavía no registraste carreras. Cuando completes una, registrala en Running para verla acá.';
 // A refresh of an unrelated module must not collapse an already open card.
 if(historyView?.match!==historyMatch||historyView.page!==historyPage){
 historyList.replaceChildren(...rows.slice(start,start+pageSize).map(r=>{
  const item=n('details'),headline=n('summary',r.day+' '+r.time+' · '+r.mode+' · '+km(r.distanceM)+' · '+fmtPace(R.pace(r.distanceM,r.seconds)));
  item.append(headline,n('p',r.type+' · '+Math.floor(r.seconds/60)+' min '+r.seconds%60+' s'));
  if(r.rpe!==null)item.append(n('p','Esfuerzo percibido: '+r.rpe+'/10'));
  if(r.heartRate!==null)item.append(n('p','Frecuencia cardíaca media: '+r.heartRate+' lpm'));
  if(r.elevationM!==null)item.append(n('p','Desnivel positivo: '+r.elevationM+' m'));
  if(r.notes)item.append(n('p',r.notes));
  return item;
 }));historyView={match:historyMatch,page:historyPage};
 }
 historyPrev.disabled=historyPage===0;historyNext.disabled=start+pageSize>=rows.length;historyNav.hidden=rows.length<=pageSize;restoreNavigationFocus();
}
function releaseRunHistory(){historyIndex=historyMatch=historyView=null;}
const planBox=n('div');planBox.append(n('h3','Preparar un bloque de running'),n('p','Indicá tu volumen real reciente. Si no venís corriendo, elegí 0. Se propone un bloque suave según experiencia, disponibilidad y volumen real. La progresión es opcional. Si tenés dolor o síntomas preocupantes, no aumentes la carga y consultá antes de entrenar.'));root.append(planBox);
const planGoal=field(planBox,'runPlanGoal1174','Objetivo asociado','select'),start=field(planBox,'runStart1174','Inicio','date',{value:date(),min:date()}),end=field(planBox,'runEnd1174','Último día del bloque','date',{value:date(),min:date()}),volume=field(planBox,'runVolume1174','Minutos de carrera por semana (recientes)','number',{min:0,max:600,step:1}),longest=field(planBox,'runLongest1174','Duración de tu rodaje más largo reciente (minutos)','number',{min:0,max:240,step:1});
planBox.append(n('p','Elegí entre dos y cuatro días disponibles por semana.'));
const days=[];for(const [i,name] of ['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'].entries()){const l=n('label',name),c=n('input');c.type='checkbox';c.value=String(i);c.id='runWeekday1174-'+i;l.append(c);planBox.append(l);days.push(c)}
const level=field(planBox,'runLevel1175','Experiencia actual','select',{values:['',...R.levels]}),surface=field(planBox,'runSurface1175','Modalidad preferida','select',{values:['',...R.modes]}),available=field(planBox,'runAvailable1175','Tiempo máximo por sesión (min)','number',{min:10,max:240,step:1}),symptoms=field(planBox,'runSymptoms1175','¿Dolor o síntomas preocupantes?','select',{values:['','Sin síntomas preocupantes','Sí / no estoy seguro']}),progress=field(planBox,'runProgress1175','Progresión suave opcional','select',{values:['Mantener volumen','Progresión suave']});
const quality=field(planBox,'runQuality1196','Calidad opcional (experiencia y base reciente confirmadas)','select',{values:['Solo suave',...R.qualityTypes]});planBox.append(n('p','Intervalos o tempo controlados: como máximo una sesión cada siete días, después de dos semanas de base del bloque y fuera de la semana de carrera. No combinar con progresión de volumen.'));
const replace=field(planBox,'runReplace1175','Replanificar un bloque vigente (opcional)','select');
const N=window.asiaNutrition103;
const nutritionBox=n('details');nutritionBox.append(n('summary','Estrategia nutricional opcional del bloque'),n('p','Ingresá objetivos propios o acordados con un profesional. No se propone déficit por defecto ni se infieren calorías a partir de correr. Podés usar la estimación de Dieta antes de completar estos campos. Priorizá energía suficiente, carbohidratos alrededor de las sesiones, proteína distribuida e hidratación adaptada a duración, calor y tolerancia.'));
planBox.append(nutritionBox);
const nutritionAction=field(nutritionBox,'runNutritionAction1175','Acción','select',{values:['Sin estrategia','Guardar sin aplicar','Guardar y aplicar']});
const energy=field(nutritionBox,'runEnergy1175','Energía diaria (kcal)','number',{min:1200,max:4500,step:1}),protein=field(nutritionBox,'runProtein1175','Proteína diaria (g)','number',{min:40,max:250,step:1}),fat=field(nutritionBox,'runFat1175','Grasas orientativas (g)','number',{min:20,max:150,step:1});
const shares=['Desayuno','Almuerzo','Merienda','Cena'].map((label,i)=>field(nutritionBox,'runShare1175-'+i,label+' (%)','number',{min:5,max:85,step:1}));
function nutritionDraft(){if(nutritionAction.value==='Sin estrategia')return null;const p={name:'Estrategia running '+start.value,kind:'Rendimiento deportivo',review:end.value,calories:num(energy),protein:num(protein),fat:num(fat),shares:shares.map(num)};N.preview(p);return {action:nutritionAction.value,p}}
const readPlan=()=>({goalId:planGoal.value,start:start.value,end:end.value,days:days.filter(x=>x.checked).map(x=>Number(x.value)),weeklyMinutes:num(volume),longestMinutes:num(longest),profile:{level:level.value,surface:surface.value,availableMinutes:num(available),progress:progress.value==='Progresión suave',symptoms:symptoms.value,...(quality.value==='Solo suave'?{}:{quality:quality.value})},...(replace.value?{replaces:replace.value}:{})});
const preview=n('div');preview.id='runPreview1174';let proposal=null,nutritionProposal=null,snapshot=null,qualityRequest=null,planGeneration=0,planReviewing=false;
function clearPlan(message){planGeneration++;planReviewing=false;proposal=null;nutritionProposal=null;snapshot=null;qualityRequest=null;preview.replaceChildren();activateButton.disabled=true;if(message)msg.textContent=message;}
const planBasis=()=>JSON.stringify([data.settings,data.running1174,data.sport1177,data.work,date()]);
button(planBox,'runGenerate1174','Generar borrador',async()=>{clearPlan();const mark=planGeneration,form=readPlan(),basis=planBasis(),next=R.draft(form,data.running1174,book(),data.settings,date(),S),np=nutritionDraft();if(form.profile.quality){if(np)throw Error('Para calidad guardá la estrategia nutricional por separado');const request={draft:next,key:uuid('runplan'),view:{rows:next.rows}};planReviewing=true;try{await window.asiaCoachPersist1184.review('runningQuality',request)}catch(e){if(mark!==planGeneration)return;throw e}finally{if(mark===planGeneration)planReviewing=false}if(mark!==planGeneration)return;if(!root.open||basis!==planBasis()||JSON.stringify(form)!==JSON.stringify(readPlan())||nutritionDraft())throw Error('Cambió el formulario');qualityRequest=request;}snapshot=basis;proposal=next;nutritionProposal=np;preview.replaceChildren(n('p','Borrador: '+proposal.rows.length+' sesiones · '+proposal.profile.surface+'. Ritmo conversacional; caminá cuando sea necesario. Calentá y recuperá con calma. No garantiza el tiempo objetivo.'),...(proposal.replaces?[n('p','Se reemplazan solo las sesiones previstas desde '+proposal.start+'. El plan anterior queda conservado.')]:[]),...proposal.rows.flatMap(r=>{const q=R.qualityDetails(r);return [n('p',r.day+' · '+r.type+' · '+r.minutes+' min'),...(q?[n('p','10 min calentamiento · '+q.repetitions+' × '+q.workEach+' min'+(q.recoveryEach?' · '+q.recoveryEach+' min suave entre repeticiones':'')+' · '+q.cooldown+' min vuelta a la calma. '+q.effort)]:[])]}));if(np){const q=N.preview(np.p),apply=np.action==='Guardar y aplicar',configured=G.configuredNutritionV12(data.settings),before=apply&&configured?window.asiaGoals50():null;preview.append(n('p',np.action+': '+(before?before.calories+' → ':'')+np.p.calories+' kcal · '+(before?before.protein+' → ':'')+np.p.protein+' g proteína · '+np.p.fat+' g grasas · '+q.carbs+' g carbohidratos orientativos · '+np.p.shares.join(' / ')+' % por comida. '+(!apply?'Se guarda la estrategia sin cambiar tus objetivos vigentes.':configured?'Se actualizarán tus objetivos nutricionales al confirmar.':'Se configurarán tus primeros objetivos nutricionales al confirmar.')+' No cambia comidas registradas.'))}activateButton.disabled=false;msg.textContent='Borrador generado; no guardado.'});
const activateButton=button(planBox,'runActivate1174','Confirmar y activar borrador',async()=>{if(!proposal)throw Error('Generá un borrador primero');if(snapshot!==planBasis()||JSON.stringify(R.draft(readPlan(),data.running1174,book(),data.settings,date(),S))!==JSON.stringify(proposal)||JSON.stringify(nutritionDraft())!==JSON.stringify(nutritionProposal)){clearPlan();throw Error('Cambió el borrador o la configuración. Generá nuevamente')}if(!confirm('¿Activar el bloque revisado'+(nutritionProposal?' y '+nutritionProposal.action.toLowerCase()+' la estrategia nutricional':'')+'? No se modifican sesiones de gimnasio ni registros anteriores.'))return;const next=R.activate(data.running1174,proposal,qualityRequest?.key??uuid('runplan'),book(),data.settings,date(),S);if(qualityRequest){await window.asiaCoachPersist1184.apply('runningQuality',qualityRequest,{...data,running1174:next});clearPlan();refresh();render();msg.textContent='Bloque guardado.';return;}let settings=data.settings;if(nutritionProposal){const id=uuid('nut');settings=N.savePlan(settings,nutritionProposal.p,date(),id);if(nutritionProposal.action==='Guardar y aplicar')settings=N.applyPlan(settings,id,date(),window.asiaGoals50())}save(next,settings);clearPlan();msg.textContent='Bloque guardado.'});
activateButton.disabled=true;
function planEdited(e){if(e.target.matches('input,select,textarea')&&(proposal||planReviewing))clearPlan('Cambiaste el formulario. Generá nuevamente el borrador.');}
planBox.addEventListener('input',planEdited);planBox.addEventListener('change',planEdited);
planBox.append(preview);
const recovery=n('details');recovery.append(n('summary','Revisar continuidad y recuperación'),n('p','Las fechas sin registro no prueban que hayas faltado. Si necesitás bajar carga, podés transformar las sesiones de calidad futuras en rodajes suaves y reducir duración. No se compensan sesiones ni se agregan días. Si tenés síntomas preocupantes, no entrenes sin valoración.'));root.append(recovery);
const coverageBox=n('div');coverageBox.id='runCoverage1197';recovery.append(coverageBox);
// MET-024: descriptive date comparison, never infer compliance or missed workouts.
function renderCoverageV12(b,g,today){
 const rows=R.coverageComparisonV12(b,g,today),planned=rows.filter(r=>r.planId!==null),recordedOnly=rows.filter(r=>r.planId===null);
 const duration=s=>Math.floor(s/60)+' min'+(s%60?' '+s%60+' s':'');
 const table=n('table');table.setAttribute('aria-label','Running previsto y registrado por fecha');
 const header=n('thead'),headRow=n('tr');
 for(const label of ['Fecha','Previsto','Registrado']){const th=n('th',label);th.setAttribute('scope','col');headRow.append(th);}
 header.append(headRow);table.append(header);
 const body=n('tbody');
 for(const r of rows){
  const tr=n('tr'),dayCell=n('th',r.day);dayCell.setAttribute('scope','row');
  tr.append(dayCell,n('td',r.minutes===null?'Sin sesión prevista':r.type+' · '+r.minutes+' min'),n('td',r.recordedSeconds===null?'Sin registro':duration(r.recordedSeconds)+' · '+r.records+' registro(s)'));body.append(tr);
 }
 table.append(body);
 coverageBox.replaceChildren(n('h3','Running previsto y registrado · últimos 14 días completos'),n('p',planned.filter(r=>r.records>0).length+' fechas previstas con actividad registrada · '+planned.filter(r=>!r.records).length+' fechas previstas sin registro · '+recordedOnly.length+' fechas registradas sin sesión prevista.'),n('p','Se muestran fechas con planificación efectiva o actividad registrada, hasta ayer. Los registros del día no se vinculan automáticamente a la sesión prevista. Sin registro no significa incumplimiento; no se evalúan los días de descanso.'));
 if(rows.length)coverageBox.append(table);else coverageBox.append(n('p','No hay fechas previstas ni carreras registradas en este período.'));
}
const recoveryPlan=field(recovery,'runRecoveryPlan1197','Bloque vigente','select'),recoveryStart=field(recovery,'runRecoveryStart1197','Desde (fecha futura)','date',{value:new Date(Date.parse(date())+86400000).toISOString().slice(0,10)}),recoveryMode=field(recovery,'runRecoveryMode1197','Ajuste','select',{values:['Retirar calidad y reducir duración','Retirar solo calidad']}),recoveryConfirm=field(recovery,'runRecoveryConfirm1197','Confirmo que no hay síntomas preocupantes y quiero revisar este ajuste','checkbox');
const recoveryPreview=n('div');recoveryPreview.id='runRecoveryPreview1197';let recoveryRequest=null,recoveryBasis='',recoveryGeneration=0,recoveryReviewing=false;
const recoveryInput=()=>({planId:recoveryPlan.value,start:recoveryStart.value,reduceMinutes:recoveryMode.value==='Retirar calidad y reducir duración'});
function clearRecovery(message){recoveryGeneration++;recoveryReviewing=false;recoveryRequest=null;recoveryBasis='';recoveryPreview.replaceChildren();applyRecoveryButton.disabled=true;if(message)msg.textContent=message;}
button(recovery,'runReviewRecovery1197','Revisar recuperación',async()=>{clearRecovery();if(!recoveryConfirm.checked)throw Error('Confirmá el ajuste y ausencia de síntomas preocupantes');const mark=recoveryGeneration,form=recoveryInput(),basis=planBasis(),draft=R.draftRecovery(form,data.running1174,book(),data.settings,date(),S,data.work),request={draft,key:uuid('runplan'),view:{rows:draft.plan.rows}};recoveryReviewing=true;try{await window.asiaCoachPersist1184.review('runningRecovery',request)}catch(e){if(mark!==recoveryGeneration)return;throw e}finally{if(mark===recoveryGeneration)recoveryReviewing=false}if(mark!==recoveryGeneration)return;if(!root.open||!recovery.open||!recoveryConfirm.checked||basis!==planBasis()||JSON.stringify(form)!==JSON.stringify(recoveryInput()))throw Error('Cambió el formulario');recoveryRequest=request;recoveryBasis=basis;recoveryPreview.append(n('h3','Antes y después · sin guardar'),...draft.before.map((r,i)=>n('p',r.day+' · '+r.type+' '+r.minutes+' min → '+draft.plan.rows[i].type+' '+draft.plan.rows[i].minutes+' min')));applyRecoveryButton.disabled=false;msg.textContent='Recuperación revisada. Sin guardar.';});
const applyRecoveryButton=button(recovery,'runApplyRecovery1197','Aceptar recuperación',async()=>{if(!recoveryRequest||!recoveryConfirm.checked||recoveryBasis!==planBasis()||JSON.stringify(recoveryRequest.draft.input)!==JSON.stringify(recoveryInput())){clearRecovery();throw Error('Revisá nuevamente el ajuste')}if(!confirm('¿Aplicar el ajuste futuro? No cambia carreras registradas ni el bloque original.'))return;const next=R.activateRecovery(data.running1174,recoveryRequest.draft,recoveryRequest.key,book(),data.settings,date(),S,data.work);await window.asiaCoachPersist1184.apply('runningRecovery',recoveryRequest,{...data,running1174:next});clearRecovery();refresh();render();msg.textContent='Recuperación guardada.';});
const rejectRecoveryButton=button(recovery,'runRejectRecovery1197','Descartar ajuste',()=>{window.asiaCoachPersist1184.discard();clearRecovery();msg.textContent='Ajuste descartado. Sin cambios.';});
const rejectRecovery=rejectRecoveryButton.onclick;rejectRecoveryButton.onclick=()=>{if(recoveryReviewing){clearRecovery('Ajuste descartado. Sin cambios.');return}return rejectRecovery()};recovery.append(recoveryPreview);applyRecoveryButton.disabled=true;
function recoveryEdited(e){if(e.target.matches('input,select,textarea')&&(recoveryRequest||recoveryReviewing))clearRecovery('Cambiaste el ajuste. Revisá nuevamente.');}
recovery.addEventListener('input',recoveryEdited);recovery.addEventListener('change',recoveryEdited);
recovery.addEventListener('toggle',()=>{if(!recovery.open&&(recoveryRequest||recoveryReviewing))clearRecovery('Revisión descartada. Sin cambios guardados.');});
const agenda=n('div');agenda.id='runAgenda1174';root.append(agenda);
button(root,'runNutrition1174','Revisar mi estrategia nutricional',()=>{tab('diet');const p=el('nutrition103');p.open=true;p.scrollIntoView({block:'start'})});
root.append(msg);
function options(select,rows){const value=select.value;select.replaceChildren(new Option('Elegí una meta',''));for(const g of rows)select.add(new Option(g.title,g.id));if(rows.some(g=>g.id===value))select.value=value;else if(rows.length===1)select.value=rows[0].id}
function render(){const b=running(),g=book(),m=R.metrics(b,date()),active=g.items.filter(x=>x.kind==='Running'&&x.status==='Activa');options(targetGoal,active.filter(x=>!Object.hasOwn(b.targets,x.id)));options(planGoal,active.filter(x=>Object.hasOwn(b.targets,x.id)));
 summary.replaceChildren(n('h3','Últimos 7 días'),n('p',km(m.distanceM)+' · '+m.sessions+' sesiones · fondo mayor '+km(m.longestM)),...R.modes.map(mode=>n('p',mode+': '+km(m.byMode[mode].distanceM)+' · '+fmtPace(m.byMode[mode].pace))));
 targetList.replaceChildren(...Object.values(b.targets).map(t=>n('p',(g.items.find(x=>x.id===t.goalId)?.title??'Meta')+' · '+(t.distanceM?km(t.distanceM):'Sin distancia fija')+' · '+(t.raceDate||'Sin fecha')+(t.targetSeconds?' · '+(t.distanceM?fmtPace(R.pace(t.distanceM,t.targetSeconds)):(t.targetSeconds/60)+' min objetivo'):'') )));
 renderHistory(b);syncRunComparison(b);
 renderCoverageV12(b,g,date());
 const previousRecovery=recoveryPlan.value;recoveryPlan.replaceChildren(new Option('Elegí bloque',''));for(const p of Object.values(b.plans))if(p.end>date()&&!Object.values(b.plans).some(x=>x.replaces===p.id))recoveryPlan.add(new Option(p.start+' – '+p.end+' · '+(g.items.find(x=>x.id===p.goalId)?.title??'Running'),p.id));if([...recoveryPlan.options].some(o=>o.value===previousRecovery))recoveryPlan.value=previousRecovery;
 const oldSelection=replace.value;replace.replaceChildren(new Option('No reemplazar',''));for(const p of Object.values(b.plans))if(p.end>date()&&!Object.values(b.plans).some(x=>x.replaces===p.id))replace.add(new Option(p.start+' – '+p.end+' · '+(g.items.find(x=>x.id===p.goalId)?.title??'Running'),p.id));if([...replace.options].some(o=>o.value===oldSelection))replace.value=oldSelection;const rows=R.effectiveRows(b).filter(r=>r.day>=date()).slice(0,14);agenda.replaceChildren(n('h3','Próximas sesiones running'),...rows.map(r=>n('p',r.day+' · '+r.type+' · '+r.minutes+' min'+(S.planned(r.day,data.settings)!==null?' · Revisá coincidencia con fuerza':'')+(R.isQuality(r)?' · '+R.qualityDetails(r).effort:''))));}
root.addEventListener('toggle',()=>{if(root.open)render();else{releaseRunHistory();releaseRunComparison();if(proposal||planReviewing)clearPlan('Borrador descartado. Sin cambios guardados.');if(recoveryRequest||recoveryReviewing)clearRecovery('Revisión descartada. Sin cambios guardados.')}});const previous=refresh;refresh=function(){const v=previous.apply(this,arguments);if(root.open)render();if(proposal&&snapshot!==planBasis())clearPlan('Cambió el diario. Generá nuevamente el borrador.');if(recoveryRequest&&recoveryBasis!==planBasis())clearRecovery('Cambió el diario. Revisá nuevamente el ajuste.');return v};render();
})();
