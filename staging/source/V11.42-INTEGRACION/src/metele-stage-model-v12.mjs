// Experimental projection only. Not accepted by the current diary schema.
// No persistence, identity assertion, migration, or authorization is performed.
const check=(ok,message)=>{if(!ok)throw Error(message)};
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d&&d>='1900-01-01'&&d<='2199-12-31';
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function calendar(ref){
 check(ref&&typeof ref.id==='string'&&['preparation','start','deadline','vacationStart','vacationEnd'].every(k=>day(ref[k]))&&ref.preparation<=ref.start&&ref.start<=ref.vacationStart&&ref.vacationStart<=ref.vacationEnd&&ref.vacationEnd<ref.deadline,'Calendario de referencia inválido');
 return {id:ref.id,preparation:ref.preparation,start:ref.start,deadline:ref.deadline,vacationStart:ref.vacationStart,vacationEnd:ref.vacationEnd};
}
function engines(apis){check(apis&&typeof apis.inspectDiary==='function'&&typeof apis.goals?.validate==='function'&&typeof apis.profile==='function'&&typeof apis.schedule?.clean==='function'&&typeof apis.schedule?.planned==='function'&&apis.reference,'Motores nativos no disponibles');return apis;}
function snapshot(diary,apis){
 const a=engines(apis),settings=diary?.settings??{};
 a.inspectDiary(diary);
 check(Object.hasOwn(settings,'goals101')&&settings.goals101?.version===1,'Se requiere libro de referencia explícito y verificado previamente.');
 check(!Object.hasOwn(settings,'personalCalendar1173')&&!Object.hasOwn(settings,'stageTransitionV12')&&!Object.hasOwn(diary,'stageTransitionV12'),'Ya existe una configuración de transición o calendario personal.');
 const book=a.goals.validate(settings.goals101),c=calendar(a.reference);
 check(book.items.some(g=>g.id===c.id),'Falta la meta original.');
 const profile=a.profile(settings.profile100);
 return {calendar:c,book,moves:a.schedule.clean(settings),motivation:profile.motivation};
}
export function previewStageModelV12({diary,cut,today,apis}={}){
 check(day(cut)&&day(today)&&cut>=today,'Fecha de corte inválida o pasada.');
 const historical=snapshot(diary,apis);
 // Version 3 is proposed only. Never pass this projected book to existing writers.
 return {version:1,kind:'stage-model-preview',cut,reviewedOn:today,historical:structuredClone(historical),projectedBook:{...structuredClone(historical.book),version:3},canApply:false,changesOriginal:false};
}
export function verifyStageModelV12(model,{diary,cut,today,apis}={}){
 const expected=previewStageModelV12({diary,cut,today,apis});
 check(exact(model,Object.keys(expected))&&equal(model,expected),'La propuesta o el contexto original cambiaron. Volvé a revisar.');
 return structuredClone(expected);
}
// This resolver describes only the historical reference timetable (slots 0–3).
// Personal and post-reference programmes are resolved separately by the actual calendar.
export function resolveStageDayV12({date,model,diary,today,apis}={}){
 check(day(date),'Fecha inválida.');
 const verified=verifyStageModelV12(model,{diary,cut:model?.cut,today,apis});
 const h=verified.historical,c=h.calendar;
 if(date>=verified.cut)return {date,stage:'personal',referencePhase:null,referenceSlot:null,usesReferenceDefaults:false};
 const phase=date<c.preparation||date>=c.deadline?'outside':date<c.start?'preparation':date>=c.vacationStart&&date<=c.vacationEnd?'vacation':'active';
 let referenceSlot=null;
 if(phase==='active'){
  referenceSlot=apis.schedule.planned(date,{goals101:h.book,schedule829:h.moves});
  check(referenceSlot===null||Number.isInteger(referenceSlot)&&referenceSlot>=0&&referenceSlot<=3,'Slot histórico no verificable.');
 }
 return {date,stage:'historical-reference',referencePhase:phase,referenceSlot,usesReferenceDefaults:phase==='active'||phase==='preparation'};
}
