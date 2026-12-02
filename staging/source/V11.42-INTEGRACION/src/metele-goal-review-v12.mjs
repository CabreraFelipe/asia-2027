import {previewGoalLifecycleV12} from './metele-goal-reports-v12.mjs';
import {goalActivityReportV12} from './metele-goal-activity-v12.mjs';
// Compose the real goal lifecycle and report engines without writing anything.
// Linked future prescriptions must be explicitly resolved before closure.
export function prepareGoalReviewV12({diary,goalId,today,action,include=[],includeWeight=false,apis,gym}={}){
 const check=(v,m)=>{if(!v)throw Error(m)},clone=x=>JSON.parse(JSON.stringify(x));
 check(diary&&typeof diary==='object'&&!Array.isArray(diary)&&typeof apis?.validateDiary==='function'&&typeof apis?.goals?.validate==='function'&&typeof apis?.goals?.upsert==='function','Diario no disponible');
 check(Array.isArray(include)&&new Set(include).size===include.length&&include.every(x=>['running','strength','sport','nutrition'].includes(x))&&typeof includeWeight==='boolean','Indicadores inválidos');
 apis.validateDiary(diary);
 const book=apis.goals.validate(diary.settings?.goals101),goal=book.items.find(g=>g.id===goalId);
 check(goal,'Meta no disponible');
 const motivation=goal.id==='asia-2027'?apis.profile?.(diary.settings?.profile100)?.motivation:goal.motivation;
 const lifecycle=previewGoalLifecycleV12({book,goalId,today,action,api:apis.goals,diary,includeWeight,motivation:motivation??''});
 const original={version:1,kind:lifecycle.kind,goalId,reviewedOn:today,before:clone(lifecycle.before),after:clone(lifecycle.after),requiresReview:true,changesTraining:false};
 if(lifecycle.kind==='extension'){
  check(include.length===0&&!includeWeight,'Los indicadores corresponden al cierre');
  return {...original,state:'review',previousDeadline:lifecycle.previousDeadline,newDeadline:lifecycle.newDeadline,report:null,blockers:[]};
 }
 check(typeof apis.running?.validate==='function'&&typeof apis.running?.effectiveRows==='function'&&typeof apis.sport?.validate==='function'&&typeof apis.sport?.effective==='function','Agenda no verificada');
 const running=apis.running.validate(diary.running1174,book),sport=apis.sport.validate(diary.sport1177,book);
 const profiles=new Set(Object.values(sport.profiles).filter(x=>x.goalId===goalId).map(x=>x.id));
 const blockers=[];
 const linkedRuns=apis.running.effectiveRows(running).filter(r=>r.day>=today&&running.plans[r.planId]?.goalId===goalId);
 if(linkedRuns.length)blockers.push({kind:'running',dates:[...new Set(linkedRuns.map(r=>r.day))].sort()});
 const linkedSport=apis.sport.effective(sport).filter(r=>r.day>=today&&profiles.has(r.profileId));
 if(linkedSport.length)blockers.push({kind:'sport',dates:[...new Set(linkedSport.map(r=>r.day))].sort()});
 const events=Object.values(sport.events).filter(r=>r.day>=today&&profiles.has(r.profileId));
 if(events.length)blockers.push({kind:'sport-events',dates:[...new Set(events.map(r=>r.day))].sort()});
 const report={...lifecycle.report,activity:goalActivityReportV12({goal,closedOn:today,diary,book,api:apis,gym,include})};
 // The reviewed closure proposal is deliberately not executable while blocked.
 return {...original,state:blockers.length?'blocked':'review',after:blockers.length?null:original.after,report,blockers};
}
