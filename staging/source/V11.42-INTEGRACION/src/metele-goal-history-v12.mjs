// Optional account diary history. A closure report is a frozen observation, not live metrics.
export function validateGoalHistoryV12(raw,book,validateGoals){
 const check=(v,m='Historial de metas inválido')=>{if(!v)throw Error(m)},exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
 const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 const int=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
 const kg=x=>typeof x==='number'&&Number.isFinite(x)&&x>=20&&x<=300;
 const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 if(raw===undefined)return {version:1,entries:[]};
 check(typeof validateGoals==='function'&&exact(raw,['version','entries'])&&raw.version===1&&Array.isArray(raw.entries)&&raw.entries.length<=2000);
 const current=validateGoals(book),closed=new Set(),ids=new Set(),lastDay=new Map();
 for(const e of raw.entries){
  check(exact(e,['id','goalId','kind','day','previousDeadline','newDeadline','report'])&&typeof e.id==='string'&&/^goal-event-[a-f0-9]{32}$/.test(e.id)&&!ids.has(e.id)&&day(e.day)&&!closed.has(e.goalId));
  const g=current.items.find(x=>x.id===e.goalId);check(g&&(!lastDay.has(e.goalId)||lastDay.get(e.goalId)<=e.day));ids.add(e.id);lastDay.set(e.goalId,e.day);
  if(e.kind==='extension'){check((e.previousDeadline===''||day(e.previousDeadline))&&day(e.newDeadline)&&e.newDeadline>e.day&&(!e.previousDeadline||e.newDeadline>e.previousDeadline)&&e.report===null);continue;}
  check(e.kind==='closure'&&e.previousDeadline===null&&e.newDeadline===null&&['Cerrada','Alcanzada'].includes(g.status)&&g.closedOn===e.day);closed.add(e.goalId);
  const r=e.report;check(exact(r,['version','goal','closedOn','outcome','reflection','coverage','weight','activity'])&&r.version===1&&r.closedOn===e.day&&['achieved','partial','not-achieved','not-assessable'].includes(r.outcome)&&typeof r.reflection==='string'&&r.reflection.length<=500&&r.reflection===g.result&&g.status===(r.outcome==='achieved'?'Alcanzada':'Cerrada'));
  check(r.goal?.id===g.id&&['Activa','Pausada'].includes(r.goal.status)&&r.goal.closedOn===''&&r.goal.result===''&&r.goal.start<=e.day);
  const sourceGoal=g.id==='asia-2027'?{...r.goal,motivation:''}:r.goal;
  const frozen=validateGoals({version:current.version,primary:'',items:current.items.map(x=>x.id===g.id?sourceGoal:x)}).items.find(x=>x.id===g.id);
  check(eq(frozen,sourceGoal)&&['title','kind','target','motivation','start','deadline'].every(k=>r.goal[k]===g[k]));
  const span=(Date.parse(e.day)-Date.parse(r.goal.start))/86400000+1;
  check(exact(r.coverage,['from','to','plannedDays'])&&r.coverage.from===r.goal.start&&r.coverage.to===e.day&&r.coverage.plannedDays===span&&int(span,1));
  const within=d=>day(d)&&d>=r.goal.start&&d<=e.day;
  if(r.weight!==null){const w=r.weight;check(r.goal.kind==='Peso corporal'&&exact(w,['observations','first','last','changeKg'])&&int(w.observations,0,span));
   if(!w.observations)check(w.first===null&&w.last===null&&w.changeKg===null);
   else{for(const v of [w.first,w.last])check(exact(v,['day','kg'])&&within(v.day)&&kg(v.kg));check(w.observations===1?eq(w.first,w.last)&&w.changeKg===null:w.first.day<w.last.day&&w.changeKg===Math.round((w.last.kg-w.first.kg)*100)/100);}
  }
  const a=r.activity,activityKeys=['version','scope','running','strength','sport'];check((a?.version===1&&exact(a,activityKeys)||a?.version===2&&exact(a,[...activityKeys,'nutrition']))&&exact(a.scope,['from','to'])&&a.scope.from===r.goal.start&&a.scope.to===e.day);
  if(a.version===2){const x=a.nutrition;check(exact(x,['attribution','scheduled','recorded','followed','partial','skipped','unrecorded'])&&x.attribution==='period-only'&&int(x.scheduled,0,Math.min(span,24*366)*12)&&int(x.recorded,0,Math.min(x.scheduled,5000))&&['followed','partial','skipped','unrecorded'].every(k=>int(x[k],0,x.scheduled))&&x.recorded===x.followed+x.partial+x.skipped&&x.scheduled===x.recorded+x.unrecorded);}
  if(a.running!==null){const x=a.running;check(exact(x,['attribution','sessions','distanceM','seconds','paceSecondsPerKm'])&&x.attribution==='period-only'&&int(x.sessions));
   check(x.sessions===0?x.distanceM===null&&x.seconds===null&&x.paceSecondsPerKm===null:int(x.distanceM)&&int(x.seconds,1)&&(x.distanceM===0?x.paceSecondsPerKm===null:x.paceSecondsPerKm===Math.round(x.seconds*1000/x.distanceM)));
  }
  if(a.strength!==null){const x=a.strength;check(exact(x,['attribution','classic','pro','combinedTotal','reason'])&&x.attribution==='period-only'&&x.combinedTotal===null&&x.reason==='Sources may overlap; no cross-source sum'&&exact(x.classic,['recordedDays','records'])&&int(x.classic.recordedDays,0,span)&&int(x.classic.records,x.classic.recordedDays));
   if(x.pro!==null)check(exact(x.pro,['sessions','days','effectiveSets'])&&int(x.pro.sessions)&&int(x.pro.days,0,Math.min(span,x.pro.sessions))&&int(x.pro.effectiveSets));
  }
  if(a.sport!==null){const x=a.sport;check(exact(x,['attribution','profiles','sessions','minutes','measurements'])&&x.attribution==='linked-profiles'&&int(x.profiles,0,100)&&int(x.sessions)&&int(x.measurements)&&(x.sessions===0?x.minutes===null:int(x.minutes,1))&&(x.profiles>0||x.sessions===0&&x.measurements===0));}
 }
 return JSON.parse(JSON.stringify(raw));
}
