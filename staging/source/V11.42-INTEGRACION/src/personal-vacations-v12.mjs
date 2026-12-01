// Draft only, no persistence or calendar mutation.
export function inventoryLegacyVacation(legacy,core){
 if(!legacy||typeof legacy!=="object"||!legacy.diet||typeof legacy.diet!=="object"||Array.isArray(legacy.diet))throw Error("Diario inválido");
 if(core?.asia?.vacationStart!=="2026-12-26"||core?.asia?.vacationEnd!=="2027-01-07")throw Error("Fechas originales no verificadas");
 const activity=Object.entries(legacy.diet).filter(([,r])=>r&&Object.hasOwn(r,"vacActivity44")).sort(([a],[b])=>a.localeCompare(b)).map(([day,r])=>({day,value:r.vacActivity44}));
 if(activity.some(x=>typeof x.value!=="boolean"))throw Error("Registro de vacaciones requiere revisión");
 return {goalId:"asia-2027",start:core.asia.vacationStart,end:core.asia.vacationEnd,resume:"2027-01-08",activity,requiresOriginalBehavior:true};
}
export function vacationBook(raw,{legacy=false}={}){
 const check=(v,m)=>{if(!v)throw Error(m)};
 const day=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>="1900-01-01"&&d<="2199-12-31"&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 if(raw===undefined)return {version:1,periods:[]};
 check(raw&&Object.keys(raw).length===2&&raw.version===1&&Array.isArray(raw.periods)&&raw.periods.length<=100,"Libro inválido");
 const ids=new Set(),keys=["id","title","start","end","approach","disciplines","minutes","daysPerWeek","equipment","nutrition","cancelled"];
 const choices=(x,allowed)=>Array.isArray(x)&&new Set(x).size===x.length&&x.every(v=>allowed.includes(v));
 const periods=raw.periods.map(p=>{
 check(p&&typeof p==="object"&&Object.keys(p).length===keys.length&&keys.every(k=>Object.hasOwn(p,k)),"Período inválido");
 check(typeof p.id==="string"&&/^vac-[a-f0-9]{32}$/.test(p.id)&&!ids.has(p.id),"ID inválido");ids.add(p.id);
 check(typeof p.title==="string"&&p.title.trim()===p.title&&p.title.length>=1&&p.title.length<=60,"Nombre inválido");
 check(day(p.start)&&day(p.end)&&p.end>=p.start&&(Date.parse(p.end)-Date.parse(p.start))/86400000<90,"Fechas inválidas");
 check(["rest","maintain"].includes(p.approach)&&choices(p.disciplines,["strength","running","sport","mobility"]),"Disciplinas inválidas");
 check(Number.isInteger(p.minutes)&&p.minutes>=10&&p.minutes<=45&&Number.isInteger(p.daysPerWeek)&&p.daysPerWeek>=0&&p.daysPerWeek<=4&&(p.approach==="rest"?p.daysPerWeek===0:p.daysPerWeek>=1&&p.disciplines.length>0),"Disponibilidad inválida");
 check(choices(p.equipment,["bands","dumbbells","gym","cones","safe-running-route"])&&["flexible","unchanged"].includes(p.nutrition)&&typeof p.cancelled==="boolean","Preferencias inválidas");
 return {...p,disciplines:[...p.disciplines],equipment:[...p.equipment]};
 });
 const active=periods.filter(p=>!p.cancelled).sort((a,b)=>a.start.localeCompare(b.start));
 for(let i=1;i<active.length;i++)check(active[i].start>active[i-1].end,"Períodos superpuestos");
 if(legacy)check(!active.some(p=>p.start<="2027-01-07"&&p.end>="2026-12-26"),"No duplicar vacaciones originales");
 return {version:1,periods};
}
// Daily read-only projection: no calendar, nutrition or history mutations.
export function vacationDayV12(raw,day,{legacy=false}={}){
 if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||day<'1900-01-01'||day>'2199-12-31'||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day)throw Error('Fecha de vacaciones inválida');
 const periods=vacationBook(raw,{legacy}).periods.filter(p=>!p.cancelled);
 const active=periods.find(p=>p.start<=day&&day<=p.end);
 const previous=periods.find(p=>new Date(Date.parse(p.end)+86400000).toISOString().slice(0,10)===day);
 const p=active??previous;
 if(!p)return null;
 return {id:p.id,title:p.title,start:p.start,end:p.end,resume:new Date(Date.parse(p.end)+86400000).toISOString().slice(0,10),phase:active?'active':'return',rest:!!active&&p.approach==='rest',nutritionFlexible:!!active&&p.nutrition==='flexible',optionalTraining:!!active,changesOriginal:false};
}
// Separate self-reported activity ledger. No original session is marked complete.
export function vacationActivityBookV12(raw,periods,{legacy=false}={}){
 const check=(v,m)=>{if(!v)throw Error(m)},exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
 const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 const book=vacationBook(periods,{legacy});
 if(raw===undefined)return {version:1,records:[]};
 check(exact(raw,['version','records'])&&raw.version===1&&Array.isArray(raw.records)&&raw.records.length<=9000,'Registro de vacaciones inválido');
 const seen=new Set(),records=raw.records.map(r=>{
  check(exact(r,['periodId','day','discipline','minutes','source'])&&day(r.day)&&!seen.has(r.day)&&Number.isInteger(r.minutes)&&r.minutes>=1&&r.minutes<=360&&r.source==='self-reported','Actividad de vacaciones inválida');
  const p=book.periods.find(x=>x.id===r.periodId);
  check(p&&!p.cancelled&&p.approach==='maintain'&&r.day>=p.start&&r.day<=p.end&&p.disciplines.includes(r.discipline)&&['running','strength','sport'].includes(r.discipline),'Actividad sin período válido');
  seen.add(r.day);return {...r};
 });
 return {version:1,records:records.sort((a,b)=>a.day.localeCompare(b.day))};
}

export function previewVacation(period,context){
 const p=vacationBook({version:1,periods:[period]}).periods[0];
 if(p.cancelled||p.approach==="rest")return {options:[],daysPerWeek:0,optional:true,changesOriginal:false};
 const active=Array.isArray(context?.disciplines)?context.disciplines:[];
 const descriptions={strength:p.equipment.includes("gym")?"Fuerza breve con ejercicios conocidos y carga cómoda":p.equipment.includes("bands")||p.equipment.includes("dumbbells")?"Fuerza con material disponible, sin llegar al fallo":"Fuerza con peso corporal, movimientos conocidos",running:p.equipment.includes("safe-running-route")?"Trote conversacional o caminata según experiencia":"Caminata si hay entorno seguro",sport:"Técnica y coordinación del deporte, sin esfuerzos máximos",mobility:"Movilidad suave"};
 return {options:p.disciplines.filter(d=>active.includes(d)).map(d=>({discipline:d,minutes:p.minutes,description:descriptions[d]})),unmatched:p.disciplines.filter(d=>!active.includes(d)),daysPerWeek:p.daysPerWeek,optional:true,changesOriginal:false,requiresReview:true};
}

export function vacationCalendarPreview(period,diary,apis,today,travel={}){
 const p=vacationBook({version:1,periods:[period]},{legacy:diary?.settings?.goals101?.version===1}).periods[0];
 const day=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 if(!day(today)||!diary||!apis||typeof apis.strength?.planned!=="function"||typeof apis.running?.planned!=="function"||typeof apis.sport?.planned!=="function"||typeof apis.sport?.eventsOn!=="function")throw Error("Contexto de calendario incompleto");
 const add=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10);
 const planned=d=>({strength:apis.strength.planned(d,diary.settings),running:apis.running.planned(diary.running1174,d),sport:apis.sport.planned(diary.sport1177,d)});
 const events=d=>apis.sport.eventsOn(diary.sport1177,d);
 const vacationRecords=vacationActivityBookV12(diary.vacationActivityV12,diary.personalVacationsV12??{version:1,periods:[p]},{legacy:diary.settings?.goals101?.version===1}).records;
 const logged=d=>vacationRecords.some(r=>r.day===d)||Object.keys(diary.work??{}).some(k=>k.slice(0,10)===d)||[diary.running1174?.sessions,diary.sport1177?.sessions].some(s=>Object.values(s??{}).some(r=>r?.day===d||r?.date===d));
 // A missing snapshot is not an empty PRO calendar.
 if(!travel||typeof travel!=='object'||Array.isArray(travel))throw Error('Contexto de viaje inválido');
 const gym=travel.gym;
 const validRow=r=>!!r&&typeof r==='object'&&day(r.date);
 if(gym!==undefined&&(!gym||!Object.hasOwn(gym,'active')||
    (gym.active!==null&&!validRow(gym.active))||
    !Array.isArray(gym.sessions)||!gym.sessions.every(validRow)||
    !Array.isArray(gym.planned)||!gym.planned.every(validRow)))throw Error('Gym PRO requiere verificación');
 const proProtected=d=>!!gym&&(gym.active!==null||gym.sessions.some(s=>s.date===d)||gym.planned.some(s=>s.date===d));
 const available=[],protectedDays=[],originalDays=[];
 if(p.cancelled)return {suggestions:[],protectedDays,originalDays,changesOriginal:false,requiresReview:true};
 for(let d=p.start;d<=p.end;d=add(d,1)){
  const slots=planned(d),disciplines=Object.keys(slots).filter(k=>slots[k]!==null&&slots[k]!==undefined);
  if(disciplines.length)originalDays.push({day:d,disciplines});
  if(d<today||logged(d)||[-1,0,1].some(n=>events(add(d,n)).length)){protectedDays.push({day:d,reason:d<today?"historical":logged(d)?"recorded":"sport-event"});continue;}
  if(gym===undefined){protectedDays.push({day:d,reason:'gym-pro-unavailable'});continue;}
  if(proProtected(d)){protectedDays.push({day:d,reason:'gym-pro'});continue;}
  if(p.approach==="rest")continue;
  // Preview lighter alternatives only to existing single-discipline sessions, never add load on a free day.
  if(disciplines.length!==1||!p.disciplines.includes(disciplines[0]))continue;
  const discipline=disciplines[0],slot=slots[discipline];
  if(discipline==='running'&&!p.equipment.includes('safe-running-route')){protectedDays.push({day:d,reason:'travel-route-review'});continue;}
  if(discipline==="sport"){
   if(travel.safeSportSpace!==true){protectedDays.push({day:d,reason:'travel-space-review'});continue;}
   const profile=diary.sport1177?.profiles?.[slot.profileId];
   if(!profile?.safeSpace||profile.symptoms!=="Sin síntomas preocupantes"){protectedDays.push({day:d,reason:"sport-profile-review"});continue;}
  }
  const originalMinutes=discipline==="strength"?apis.strength.programmeAt?.(d,diary.settings)?.minutes:slot.minutes;
  // Without a known original duration we cannot guarantee a reduction.
  const minutes=Number.isInteger(originalMinutes)?Math.min(p.minutes,Math.floor(originalMinutes/2)):0;
  if(!Number.isInteger(minutes)||minutes<10)continue;
  const option=previewVacation(p,{disciplines:[discipline]}).options[0];
  if(!option)continue;
  available.push({day:d,discipline,minutes,description:option.description});
 }
 const suggestions=[];
 for(let offset=0;offset<=89;offset+=7){
  const first=add(p.start,offset),last=add(first,6);
  for(const row of available.filter(r=>r.day>=first&&r.day<=last)){
   if(suggestions.filter(r=>r.day>=first&&r.day<=last).length>=p.daysPerWeek)break;
   if(suggestions.some(r=>r.day===add(row.day,-1)))continue;
   suggestions.push(row);
  }
 }
 return {suggestions,protectedDays,originalDays,changesOriginal:false,requiresReview:true};
}

export function verifyLegacyVacationRestore(before,after,core){
 const original=inventoryLegacyVacation(before,core),restored=inventoryLegacyVacation(after,core);
 if(JSON.stringify(original)!==JSON.stringify(restored))throw Error("Cambió el historial de vacaciones");
 if(after.settings?.goals101?.version!==1||!after.settings.goals101.items?.some(g=>g.id==="asia-2027"))throw Error("Meta original no restaurada");
 if(!core.vacation(original.start)||!core.vacation(original.end)||core.vacation(original.resume))throw Error("Límites de vacaciones alterados");
 return {matches:true,activityCount:original.activity.length,requiresBehaviorReview:true};
}

// Read-only active-day guidance. Reserve prior planned/recorded days, never infer completion.
export function vacationTodayV12(diary,apis,today,travel={}){
 if(!diary||typeof diary!=='object'||Array.isArray(diary))throw Error('Diario no disponible');
 const legacy=diary.settings?.goals101?.version===1;
 const projection=vacationDayV12(diary.personalVacationsV12,today,{legacy});
 if(!projection)return {state:'outside',suggestion:null,changesOriginal:false};
 const result={period:projection,state:'return',suggestion:null,changesOriginal:false};
 if(projection.phase==='return')return result;
 if(projection.rest)return {...result,state:'rest'};
 const p=vacationBook(diary.personalVacationsV12,{legacy}).periods.find(x=>x.id===projection.id);
 if(!travel||typeof travel!=='object'||Array.isArray(travel))throw Error('Contexto de viaje inválido');
 const model=vacationCalendarPreview(p,diary,apis,p.start,travel);
 const protectedDay=model.protectedDays.find(x=>x.day===today);
 if(protectedDay)return {...result,state:'protected',reason:protectedDay.reason};
 // Keep the original week anchored at departure. Prior original planned days
 // and actual records reserve capacity, without being labeled completed.
 const elapsed=Math.floor((Date.parse(today)-Date.parse(p.start))/86400000);
 const weekStart=new Date(Date.parse(p.start)+Math.floor(elapsed/7)*7*86400000).toISOString().slice(0,10);
 const prior=new Set();
 const reserve=d=>{if(typeof d==='string'&&d>=weekStart&&d<today)prior.add(d)};
 for(const row of model.originalDays)reserve(row.day);
 for(const k of Object.keys(diary.work??{}))reserve(k.slice(0,10));
 for(const r of vacationActivityBookV12(diary.vacationActivityV12,diary.personalVacationsV12,{legacy}).records)reserve(r.day);
 for(const rows of [diary.running1174?.sessions,diary.sport1177?.sessions])for(const r of Object.values(rows??{}))reserve(r?.day??r?.date);
 for(const r of [...(travel.gym?.sessions??[]),...(travel.gym?.planned??[])])reserve(r.date);
 for(let d=weekStart;d<today;d=new Date(Date.parse(d)+86400000).toISOString().slice(0,10))if(apis.sport.eventsOn(diary.sport1177,d).length)reserve(d);
 const previous=new Date(Date.parse(today)-86400000).toISOString().slice(0,10);
 const capacity={weeklyLimit:p.daysPerWeek,reservedDays:prior.size,remaining:Math.max(0,p.daysPerWeek-prior.size)};
 if(capacity.remaining===0)return {...result,capacity,state:'protected',reason:'weekly-capacity'};
 if(prior.has(previous))return {...result,capacity,state:'protected',reason:'adjacent-activity'};
 const suggestion=model.suggestions.find(x=>x.day===today)??null;
 return {...result,capacity,state:suggestion?'optional':'no-alternative',suggestion};
}

// Read-only, reduced alternatives for an already reviewed original slot.
// Only exact known exercises with confirmed materials; no guessed substitutions.
export function vacationRoutineV12(diary,apis,day,travel={}){
 const guidance=vacationTodayV12(diary,apis,day,travel);
 const empty=reason=>({state:'unavailable',reason,steps:[],changesOriginal:false});
 if(guidance.state!=='optional')return empty(guidance.reason??guidance.state);
 if(travel.familiarAndSafe!==true)return empty('review-technique-space');
 const p=vacationBook(diary.personalVacationsV12,{legacy:diary.settings?.goals101?.version===1}).periods.find(x=>x.id===guidance.period.id);
 const confirmed=travel.confirmedEquipment;
 if(!Array.isArray(confirmed)||new Set(confirmed).size!==confirmed.length||confirmed.some(x=>!p.equipment.includes(x)))return empty('review-equipment');
 const {discipline,minutes}=guidance.suggestion;
 const steps=[];let remaining=minutes*60-360;
 const add=(step,seconds)=>{if(Number.isSafeInteger(seconds)&&seconds>0&&seconds<=remaining){steps.push({...step,budgetSeconds:seconds});remaining-=seconds;}};
 if(discipline==='running'){
  if(!confirmed.includes('safe-running-route'))return empty('review-equipment');
  add({id:'vac-walk',name:'Caminata a ritmo conversacional',equipment:['safe-running-route'],sets:1,value:remaining,unit:'seconds',rest:0,technique:'Ritmo cómodo; sin objetivos de distancia o velocidad.'},remaining);
 }else if(discipline==='sport'){
  const slot=apis.sport.planned(diary.sport1177,day);
  if(!slot||!Array.isArray(slot.drills)||typeof apis.sport.find!=='function'||travel.safeSportSpace!==true)return empty('review-technique-space');
  const map={'Bandas':'bands','Mancuernas':'dumbbells','Conos':'cones'};
  for(const drill of slot.drills){
   const e=apis.sport.find(drill.exerciseId);
   if(!e||e.impact!=='baja'||!Array.isArray(e.equipment)||!e.equipment.every(x=>map[x]&&confirmed.includes(map[x]))||!['seconds','seconds-per-side','reps','reps-per-side'].includes(e.unit)||drill.unit!==e.unit||drill.value!==e.value||drill.sets!==e.sets||drill.rest!==e.rest||e.id==='sport-interval'&&!confirmed.includes('safe-running-route')||e.id==='sport-walk'&&!confirmed.includes('safe-running-route'))continue;
   if(!Number.isSafeInteger(e.value)||e.value<2||!Number.isSafeInteger(e.sets)||e.sets<2||!Number.isSafeInteger(e.rest)||e.rest<15)continue;
   const value=Math.floor(e.value/2),sets=1,rest=e.rest,side=e.unit.endsWith('side')?2:1,seconds=value*side*(e.unit.startsWith('seconds')?1:4)+rest+45;
   const equipment=e.equipment.map(x=>map[x]);if(e.id==='sport-interval'||e.id==='sport-walk')equipment.push('safe-running-route');
   add({id:e.id,name:e.name,equipment,sets,value,unit:e.unit,rest,technique:e.technique},seconds);
  }
 }else if(discipline==='strength'){
  const slot=apis.strength.planned(day,diary.settings);
  if(!Number.isInteger(slot)||slot<4||typeof apis.gym?.templates!=='function'||typeof apis.gym?.nativeRows!=='function')return empty('review-original-exercises');
  const template=apis.gym.templates(diary.settings)[slot-4],native=apis.gym.nativeRows(diary.settings)[slot-4];
  if(!template||!native||!Array.isArray(template.entries)||!Array.isArray(native.ex))return empty('review-original-exercises');
  // Exact native names, known single equipment. A generic gym preference does
  // not prove a bench, machine, barbell or anchor is available.
  const materials={'Curl de bíceps con mancuernas':'dumbbells','Elevaciones laterales':'dumbbells','Peso muerto rumano con mancuernas':'dumbbells','Sentadilla goblet':'dumbbells','Pájaros con mancuernas':'dumbbells'};
  for(const [i,e] of template.entries.entries()){
   const required=Object.hasOwn(materials,e.exercise)?materials[e.exercise]:null,row=native.ex[i];
   if(!required||!confirmed.includes(required)||row?.[0]!==e.exercise||typeof row[4]!=='string'||!Number.isSafeInteger(e.sets)||e.sets<2||!Number.isSafeInteger(e.min)||e.min<2||!Number.isSafeInteger(e.rest)||e.rest<15)continue;
   const value=Math.min(6,Math.floor(e.min/2)),rest=e.rest;
   add({id:'native-slot-'+slot+'-'+i,name:e.exercise,equipment:[required],sets:1,value,unit:'reps',rest,technique:row[4]},value*5+rest+60);
  }
 }else return empty('review-original-exercises');
 if(!steps.length)return empty('review-original-exercises');
 const budgetSeconds=steps.reduce((sum,s)=>sum+s.budgetSeconds,360);
 return {state:'preview',day,periodId:p.id,discipline,minutes,budgetSeconds,steps,warmupSeconds:180,cooldownSeconds:180,changesOriginal:false,requiresReview:true};
}

// Calculate only after an explicit report and re-evaluation of the current day.
// Actual minutes are user-reported, not inferred from suggested duration.
export function calculateVacationActivityV12(diary,command,today,apis,gym){
 const check=(v,m)=>{if(!v)throw Error(m)},exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
 check(exact(command,['periodId','day','minutes','context','confirmed'])&&command.confirmed===true&&command.day===today&&Number.isInteger(command.minutes)&&command.minutes>=1&&command.minutes<=360,'Confirmá la actividad efectivamente realizada hoy');
 check(exact(command.context,['safeSportSpace','familiarAndSafe','confirmedEquipment'])&&typeof command.context.safeSportSpace==='boolean'&&command.context.familiarAndSafe===true&&Array.isArray(command.context.confirmedEquipment),'Contexto no verificado');
 const legacy=diary.settings?.goals101?.version===1,book=vacationActivityBookV12(diary.vacationActivityV12,diary.personalVacationsV12,{legacy});
 check(!book.records.some(r=>r.day===today),'Ya existe un registro de vacaciones para hoy');
 const routine=vacationRoutineV12(diary,apis,today,{...command.context,gym});
 check(routine.state==='preview'&&routine.periodId===command.periodId,'La alternativa ya no está disponible; revisá de nuevo');
 const record={periodId:routine.periodId,day:today,discipline:routine.discipline,minutes:command.minutes,source:'self-reported'};
 const next=vacationActivityBookV12({version:1,records:[...book.records,record]},diary.personalVacationsV12,{legacy});
 return {next:{...diary,vacationActivityV12:next},view:{record,routine,changesOriginal:false}};
}
