// Read-only stage review. Deliberately not a migration or a configuration writer.
// The calling context describes a snapshot; it does not prove identity, consent or origin.
const check=(x,m)=>{if(!x)throw Error(m)};
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d&&d>='1900-01-01'&&d<='2199-12-31';
const add=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10);
const flags=['originReviewed','backupReviewed','accountReviewed','classicIdle','syncIdle','coachIdle','notificationsReviewed'];
export function previewStageTransitionV12({diary,cut,today,context,gym,apis}={}){
 check(day(today)&&day(cut)&&cut>=today,'Elegí una fecha de inicio válida, no pasada.');
 check(exact(context,flags)&&flags.every(k=>typeof context[k]==='boolean'),'Contexto de revisión incompleto.');
 check(apis&&typeof apis.inspectDiary==='function'&&typeof apis.validateGym==='function'&&apis.goals&&apis.schedule&&apis.running&&apis.sport&&apis.reference,'Motores de revisión no disponibles.');
 const counts=apis.inspectDiary(diary),settings=diary.settings??{},book=apis.goals.validate(settings.goals101),S=apis.schedule,R=apis.running,A=apis.sport,ref=apis.reference;
 const blockers=[],affected=[],addIssue=(arr,kind,dates=[],count=dates.length)=>{arr.push({kind,dates:[...new Set(dates)].sort(),count})};
 for(const k of flags)if(context[k]!==true)addIssue(blockers,k,[],1);
 const explicit=Object.hasOwn(settings,'goals101')&&book.version===1&&book.items.some(g=>g.id===ref.id);
 if(!explicit)addIssue(blockers,Object.hasOwn(settings,'goals101')?'reference-not-explicit':'legacy-origin-review-required',[],1);
 // Not supported by candidate 211. Never silently ignore newer stage/vacation state.
 if(Object.hasOwn(settings,'stageTransitionV12')||Object.hasOwn(diary,'stageTransitionV12'))addIssue(blockers,'existing-stage',[],1);
 for(const k of ['personalVacationsV12','vacationActivityV12','goalHistoryV12'])if(Object.hasOwn(diary,k))addIssue(blockers,'requires-newer-'+k,[],1);
 if(Object.hasOwn(settings,'personalCalendar1173'))addIssue(blockers,'personal-calendar-present',[],1);
 if(!exact(gym,['revision','payload'])||!Number.isSafeInteger(gym.revision)||gym.revision<0){addIssue(blockers,'gym-unverified',[],1)}
 else if(gym.revision===0){if(gym.payload!==null)addIssue(blockers,'gym-unverified',[],1)}
 else{
  const pro=apis.validateGym(gym.payload);
  if(pro.active)addIssue(blockers,'gym-active',[pro.active.date],1);
  for(const [kind,list] of [['gym-planned',pro.planned],['gym-recorded',pro.sessions]]){const dates=list.filter(x=>x.date>=cut).map(x=>x.date);if(dates.length)addIssue(blockers,kind,dates)}
 }
 const groups=[['body',Object.keys(diary.body)],['diet',Object.keys(diary.diet)],['classic-work',Object.keys(diary.work).map(k=>k.slice(0,10))],['photos',Object.values(diary.photos??{}).map(p=>p.date)],['journal',Object.keys(diary.journal96??{})]];
 for(const [kind,days] of groups){const dates=days.filter(d=>d>=cut);if(dates.length)addIssue(blockers,kind+'-recorded',dates)}
 const running=R.validate(diary.running1174,book),sport=A.validate(diary.sport1177,book);
 for(const [kind,dates] of [
  ['running-planned',R.effectiveRows(running).map(x=>x.day)],['running-recorded',Object.values(running.sessions).map(x=>x.day)],
  ['sport-planned',A.effective(sport).map(x=>x.day)],['sport-events',Object.values(sport.events).map(x=>x.day)],
  ['sport-recorded',Object.values(sport.sessions).map(x=>x.day)],['sport-measurements',Object.values(sport.metrics).map(x=>x.day)]
 ]){const future=dates.filter(d=>d>=cut);if(future.length)addIssue(blockers,kind,future)}
 for(const p of S.programmes(settings))if(!p.cancelled&&p.end>=cut)addIssue(blockers,'strength-programme',[p.start,p.end],1);
 for(const m of S.clean(settings))if(m.from>=cut||m.to>=cut)addIssue(blockers,m.from<cut||m.to<cut?'move-crosses-cut':'move-after-cut',[m.from,m.to],1);
 if(explicit){
  check(day(ref.start)&&day(ref.deadline)&&day(ref.vacationStart)&&day(ref.vacationEnd)&&ref.start<=ref.deadline&&Date.parse(ref.deadline)-Date.parse(ref.start)<=366*86400000,'Calendario de referencia no verificable.');
  const planned=[];for(let d=cut>ref.start?cut:ref.start;d<ref.deadline;d=add(d,1))if(S.referenceAt(d,settings)&&S.planned(d,settings)!==null)planned.push(d);
  if(planned.length)addIssue(affected,'reference-planned',planned);
  if(cut<=ref.vacationEnd){const start=cut>ref.vacationStart?cut:ref.vacationStart;const days=[];for(let d=start;d<=ref.vacationEnd;d=add(d,1))days.push(d);if(days.length)addIssue(affected,cut>ref.vacationStart?'reference-vacation-crosses-cut':'reference-vacation-after-cut',days)}
 }
 return {version:1,kind:'stage-transition-review',state:blockers.length?'blocked':affected.length?'impact-review':'reviewable',cut,reviewedOn:today,referenceExplicit:explicit,
  goals:book.items.map(g=>({id:g.id,status:g.status,primary:g.id===book.primary})),inventory:{...counts},blockers,affected,
  preservesGoalIds:true,changesOriginal:false,changesTraining:false,changesGoals:false,sourceCaptureVerified:false,canApply:false,migrationAuthorized:false};
}
