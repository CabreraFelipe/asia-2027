// Candidate-only changes. Preserve every legacy routine slot, recorded session
// and the original calendar before the explicitly chosen personal start.
import {readFileSync,writeFileSync} from 'node:fs';
// Exact candidate-only substitutions, also used to verify all other markup/scripts stay unchanged.
export function personalBodyHTML(html){
 const changes=[
  ["<p class=\"tiny\">Meta principal 72 kg · Aspiracional 70 kg. No se inventan mediciones.</p>","<p id=\"bodyGoalV12\" class=\"tiny\">No se inventan mediciones.</p>"],
  ["<span class=\"pill\" style=\"flex:none\">Control: lunes AM</span>","<span id=\"bodyControlV12\" class=\"pill\" style=\"flex:none\">Seguimiento personal</span>"],
  ["function bodyRender(){const today=date();","function bodyRender(){const today=date(),ref=window.asiaSchedule829.referenceAt(today,data.settings);"],
  ["$('progress').style.width=valid(last)&&valid(base)&&base>72?","$('progress').parentElement.hidden=!ref;$('bodyControlV12').textContent=ref?'Control: lunes AM':'Seguimiento personal';$('bodyGoalV12').textContent=ref?'Meta principal 72 kg · Aspiracional 70 kg. No se inventan mediciones.':window.asiaPersonalGoalPolicyV12?.bodyGoalText(data.settings,window.asiaExtras830.goals101,today)??'Mediciones y evolución propias; sin objetivo de peso predefinido.';$('progress').style.width=ref&&valid(last)&&valid(base)&&base>72?"],
  ["let a=weights.filter(([d])=>d>=shift(today,-7)&&d<today)","if(!ref)$('statusText').textContent=valid(last)?'Última medición registrada: '+fmt(last)+' kg.':'Registrá tu primera medición para empezar.';let a=weights.filter(([d])=>d>=shift(today,-7)&&d<today)"],
  ["if(today>='2026-12-26'&&today<='2027-01-07')msg=","if(!ref)msg=a.length>=3&&b.length>=3?'Cambio entre promedios de los dos últimos bloques: '+fmt(m(a.map(x=>x[1].weight))-m(b.map(x=>x[1].weight)),2)+' kg.':'Necesitás al menos 3 pesajes por bloque de 7 días para comparar.';if(ref&&today>='2026-12-26'&&today<='2027-01-07')msg="],
  ["u,k==='weight'?72:null","u,k==='weight'&&ref?72:null"],
  ["rollingWeight90(weights),'kg',72","rollingWeight90(weights),'kg',ref?72:null"]
 ];
 for(const [a,b] of changes){if(html.split(a).length!==2)throw Error('Marcador cuerpo personal: '+a.slice(0,100));html=html.replace(a,()=>b)}
 return html;
}
export function patchPlanning1173(web){
 const path=n=>web+'/diary/'+n;
 function edit(n,changes){
  let text=readFileSync(path(n),'utf8');
  for(const [a,b] of changes){if(text.split(a).length!==2)throw Error('Marcador planificación '+n+': '+a.slice(0,100));text=text.replace(a,b)}
  writeFileSync(path(n),text);return text;
 }
 const schedule=edit('schedule829.js',[
 ["function programmes(settings){","function personalStart(settings){const d=settings?.personalCalendar1173;if(d===undefined)return null;check(settings?.goals101?.version===2&&day(d)&&d>='1900-01-01'&&d<='2199-12-31','Calendario personal inválido');return d;}\nconst earliest=settings=>{const p=personalStart(settings);return p&&p<programmeStart?p:programmeStart};\nconst personalAt=(d,settings)=>{const p=personalStart(settings);return !!p&&day(d)&&d>=p};\nconst usesReference=settings=>settings?.goals101?.version===1;\nconst referenceAt=(d,settings)=>usesReference(settings)&&day(d)&&!personalAt(d,settings);\nfunction programmes(settings){const minimum=earliest(settings);"],
 ["p.start>=programmeStart","p.start>=minimum"],
 ["if(!day(d)||d<programmeStart)return null;","if(!day(d)||d<earliest(settings))return null;"],
 ["if(d>=programmeStart){const p=programmeAt(d,settings);","if(d>=programmeStart||personalAt(d,settings)||!referenceAt(d,settings)){const p=programmeAt(d,settings);"],
 ["return p?.days.find(x=>x.weekday===weekday(d))?.slot??null;","const slot=p?.days.find(x=>x.weekday===weekday(d))?.slot??null;return Object.hasOwn(settings??{},'coachRoutine1179')?root.asiaCoachActions1179.resolve(slot,d,settings,p?.id,root.asiaGym826,programmes(settings)):slot;"],
 ["check(active(from)&&active(to)&&day(today)","check(!root.asiaSport1177?.planned(data.sport1177,to),'Sesión deportiva prevista en el destino.');check(!root.asiaRunning1174?.planned(data.running1174,to),'Running previsto en el destino. Revisá el calendario híbrido.');check(referenceAt(from,data.settings)&&referenceAt(to,data.settings)&&active(from)&&active(to)&&day(today)"],
 ["const api={base,clean,planned,move,rolling,programmes,programmeAt,programmeStart,","const api={base,clean,planned,move,rolling,programmes,programmeAt,programmeStart,personalStart,personalAt,earliest,usesReference,referenceAt,"]
 ]);
 edit('training102.js',[
 ["function config(c){","function config(c,settings){"],
 ["c.start>=schedule.programmeStart","c.start>=schedule.earliest(settings)"],
 ["function generate(raw){const c=config(raw),","function generate(raw,settings){const c=config(raw,settings),"],
 ["const c=config(preview.config);","const c=config(preview.config,settings);"],
 ["const first=date()>schedule.programmeStart?date():schedule.programmeStart;","const minimum=schedule.earliest(data.settings),first=date()>minimum?date():minimum;"],
 ["draft=generate(readConfig());","draft=generate(readConfig(),data.settings);"],
 ["const old=data.settings;data.settings=next;try{syncRoutineCatalog826();","root.asiaRunning1174?.assertStrengthChange(data.running1174,data.settings,next,date(),schedule);root.asiaSport1177?.assertCalendar(data.sport1177,next,data.running1174,schedule,root.asiaRunning1174);const old=data.settings;data.settings=next;try{syncRoutineCatalog826();"],
 ["JSON.stringify(config(readConfig()))","JSON.stringify(config(readConfig(),data.settings))"],
 ["El calendario original de Asia 2027 se conserva hasta el 7/03/2027 inclusive. Los programas posteriores no cambian tus metas diarias ni prescriben cargas.","El calendario original se conserva. Las cuentas con metas propias pueden elegir un calendario independiente desde una fecha futura o actual. Los programas no prescriben cargas ni cambian las metas diarias."],
 ["const preview=n('div');preview.id='programPreview102';", "const personal=n('div');personal.id='personalPlanning1173';panel.insertBefore(personal,form);const personalNote=n('p');personal.append(personalNote);const personalDate=field(personal,'Fecha desde la que usar tu propio calendario','personalStart1173','date',date());personalDate.min=date();const usePersonal=btn(personal,'Activar calendario personal',()=>{try{if(busy())throw Error('Finalizá la sesión activa o revisá los cambios pendientes.');if(data.settings?.goals101?.version!==2||schedule.personalStart(data.settings))throw Error('Calendario personal no disponible.');const d=personalDate.value;if(!day(d)||d<date()||d>'2199-12-31'||Object.keys(data.work||{}).some(k=>k.slice(0,10)>=d))throw Error('Elegí una fecha no pasada y sin entrenamientos guardados desde esa fecha.');if(!confirm('¿Usar tu propio calendario desde '+d+'? Las rutinas y los registros anteriores se conservan. No se añade ninguna sesión hasta que confirmes un programa.'))return;const next={...data.settings,personalCalendar1173:d};schedule.programmes(next);save(next);draft=null;start.min=end.min=d;start.value=d;end.value=add(d,55);renderDraft();renderPersonal();message('Calendario personal activo. Generá un programa adaptado a tus días y equipo.');}catch(e){message(e.message)}});usePersonal.id='activatePersonal1173';function renderPersonal(){const d=schedule.personalStart(data.settings);personal.hidden=data.settings?.goals101?.version!==2;personalNote.textContent=d?'Calendario personal desde '+d+'. Tus registros y rutinas anteriores siguen disponibles.':'Elegí desde cuándo planificar tu entrenamiento. No se activa un programa sin tu confirmación.';personalDate.hidden=usePersonal.hidden=!!d;personalDate.previousElementSibling.hidden=!!d;}const preview=n('div');preview.id='programPreview102';"],
 ["if(panel.open)renderList();});renderList();","if(panel.open){renderPersonal();renderList();}});renderPersonal();renderList();"]
 ]);
 edit('planner820.js',[
 ["p=schedule.programmeAt(date,data?.settings)?'active':phase(date)","p=schedule.programmeAt(date,data?.settings)?'active':!schedule.referenceAt(date,data?.settings)?'outside':phase(date)"],
 ["control:i===0&&date>START&&date<=END","control:i===0&&(schedule.referenceAt(date,data?.settings)?date>START&&date<=END:data?.settings?.reminders821?.enabled?.weekly===true||data?.settings?.reminders821?.cloudEnabled?.weekly===true)"],
 ["if(g)info.append(make('p',`Metas vigentes hoy (referencia, no histórico ni previsión): ${g.calories} kcal · ${g.protein} g proteína · ${g.steps} pasos. En vacaciones no son obligatorias; fuera del plan no se prescriben metas.`,'tiny'));","if(g){const x=window.asiaExtras830,parts=[];if(x.configuredNutritionV12(data.settings))parts.push(g.calories+' kcal',g.protein+' g proteína');if(x.configuredStepsV12(data.settings))parts.push(g.steps+' pasos');info.append(make('p',parts.length?'Metas configuradas hoy (no históricas): '+parts.join(' · ')+'.':'Sin objetivos de nutrición o pasos configurados.','tiny'));}"]
 ]);
 edit('v42.js',[
 ["window.asiaSchedule829.programmeAt(d,data.settings)?.name|| (d<","window.asiaSchedule829.programmeAt(d,data.settings)?.name|| (!window.asiaSchedule829.referenceAt(d,data.settings)?'Calendario personal · sin programa activo':d<"]
 ]);
 edit('goals101.js',[
 ["if(b.version===2)reference.textContent='Calendario del piloto: programa de referencia aún no personalizado';","if(b.version===2)reference.textContent=window.asiaSchedule829.personalStart(data.settings)?'Calendario personal · consultá tu planificación':'Sin programa activo · configurá tu entrenamiento';"],
 ["const old=data.settings;data.settings={...old,goals101:validate(next)};","globalThis.asiaRunning1174?.validate(data.running1174,validate(next));globalThis.asiaSport1177?.validate(data.sport1177,validate(next));const old=data.settings;data.settings={...old,goals101:validate(next)};"],
 ["panel.append(newBtn);const active=make('div');","panel.append(newBtn);const planning=make('button','Configurar mi calendario y entrenamiento','secondary');planning.type='button';planning.id='goalPlanning1173';planning.onclick=()=>{tab('training');const target=el('training102');if(target){for(let p=target;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;target.scrollIntoView({block:'start'});}};panel.append(planning);const active=make('div');"]
 ]);
 edit('progress818.js',[
  ["const api={build,csv,labels,","function trajectoryPersonalV12(body,asOf,end=shift(asOf,-1)){if(!day(asOf)||!day(end)||end>=asOf)throw Error('Fecha de trayectoria inválida');const pts=Object.entries(body||{}).filter(([d,b])=>day(d)&&d<=end&&d>=shift(end,-41)&&val(b?.weight,20,300)!==null).sort(([a],[b])=>a.localeCompare(b));const recent=pts.filter(([d])=>d>=shift(end,-6)),previous=pts.filter(([d])=>d>=shift(end,-13)&&d<shift(end,-6));const result={pts,mean7:avg(recent.map(([,b])=>b.weight)),count7:recent.length};if(recent.length<3||previous.length<3||days(pts[0][0],pts.at(-1)[0])-1<14)return {...result,reason:'Faltan mediciones suficientes para estimar una tendencia.'};const x=pts.map(([d])=>days(pts[0][0],d)-1),y=pts.map(([,b])=>b.weight),xm=avg(x),ym=avg(y),ss=x.reduce((a,v)=>a+(v-xm)**2,0),slope=x.reduce((a,v,i)=>a+(v-xm)*(y[i]-ym),0)/ss;return Number.isFinite(slope)?{...result,slope}:result;}\nconst api={trajectoryPersonalV12,build,csv,labels,"]
 ]);
 // The home dashboard must not borrow the original vacation or weight goal.
 edit('v42.js',[
  ["const trip=core105.asia.deadline,vac=core105.vacation;","const trip=core105.asia.deadline,reference=d=>window.asiaSchedule829.referenceAt(d,data.settings),vac=d=>reference(d)&&core105.vacation(d);"],
  ["slot===undefined?'Descanso / caminata':routines[slot].name","slot===undefined?(reference(d)?'Descanso / caminata':'Sin entrenamiento previsto'):routines[slot].name"],
  ["slot===undefined?'Recuperación, sin obligación de entrenar.':","slot===undefined?(reference(d)?'Recuperación, sin obligación de entrenar.':'Podés registrar una sesión o configurar tu programa.'): "],
  ["<h2>Camino al 8 de marzo</h2>","<h2 id=\"trendTitleV12\">Evolución de peso</h2>"],
  ["<small>Escenario al viaje</small>","<small id=\"trendMetricV12\">Última medición</small>"],
  ["<p class=\"tiny\">Tendencia lineal de hasta 42 días cerrados; hoy no se incluye. Escenario, no garantía ni objetivo obligatorio. Durante vacaciones priorizamos mantenimiento; no ajusta calorías automáticamente.</p>","<p class=\"tiny\" id=\"trendHelpV12\">Mediciones registradas. No se ajustan calorías automáticamente.</p>"],
  ["let tr=trend(d,data.body);","const ref=reference(d),tr=ref?trend(d,data.body):window.asiaProgress818.trajectoryPersonalV12(data.body,d);put('trendTitleV12',ref?'Camino al 8 de marzo':'Evolución de peso');put('trendMetricV12',ref?'Escenario al viaje':'Última medición');put('trendHelpV12',ref?'Tendencia de hasta 42 días cerrados; escenario, no garantía.':'Mediciones registradas, sin una proyección ajena. No se ajustan calorías automáticamente.');"],
  ["let points=tr.pts.map(([a,b])=>[a,b.weight]);","if(!ref){put('trendGap887',tr.mean7===null?'Sin pesajes en los últimos 7 días cerrados.':'Media de 7 días cerrados: '+show(tr.mean7,2)+' kg ('+tr.count7+'/7).');put('trendRate42',num(tr.slope)?show(tr.slope*7,2)+' kg/sem':'—');put('trendWeight42',last?show(last[1].weight,1)+' kg':'—');put('trendNote42',tr.reason||'Tendencia histórica; no es una predicción ni un objetivo de peso.');}let points=tr.pts.map(([a,b])=>[a,b.weight]);"],
  ["chart('Pesajes recientes',points,'kg',72)","chart('Pesajes recientes',points,'kg',ref?72:null)"],
  ["d>=trip?'reference':'today'","reference(d)&&d>=trip?'reference':'today'"]
 ]);
 writeFileSync(path('index.html'),personalBodyHTML(readFileSync(path('index.html'),'utf8')));
 // One exact implementation for local validation, cloud validation and import.
 return schedule;
}
