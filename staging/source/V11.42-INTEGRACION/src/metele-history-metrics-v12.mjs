// Candidate metrics contract. No UI, writes, migration or account lookup.
// Historical graph and report semantics are retained separately; do not silently
// reinterpret legacy values. Combined totals are unavailable on disputed days.
import {projectGymHistoryV12,projectNutritionHistoryV12} from './metele-unified-history-projection-v12.mjs';
const validSet=s=>s?.done===true&&typeof s.kg==='number'&&Number.isFinite(s.kg)&&s.kg>=0&&s.kg<=1000&&Number.isInteger(s.reps)&&s.reps>=1&&s.reps<=100;
const nonneg=v=>v===null||v===undefined||v===''||typeof v==='boolean'||!Number.isFinite(Number(v))||Number(v)<0?null:Number(v);
const sum=a=>a.reduce((n,x)=>n+x,0);
const blank=()=>({sessions:null,sets:null,reps:null,externalVolume:null,maxKg:null,durationSec:null,knownDurationSec:null,durationCoverage:0});
function summarize(rows){
 const counted=rows.filter(r=>r.sets.length);
 if(!counted.length)return blank();
 const sets=counted.flatMap(r=>r.sets),durations=counted.map(r=>r.duration).filter(x=>x!==null);
 return {sessions:counted.length,sets:sets.length,reps:sum(sets.map(s=>s.reps)),externalVolume:sum(sets.map(s=>s.kg*s.reps)),
  maxKg:Math.max(...sets.map(s=>s.kg)),durationSec:durations.length===counted.length?sum(durations):null,
  knownDurationSec:durations.length?sum(durations):null,durationCoverage:durations.length};
}
function legacySets(w,graph=false){
 return Object.values(w?.ex??{}).flatMap(a=>Array.isArray(a)?a.filter(s=>graph?s?.done&&nonneg(s.kg)!==null&&nonneg(s.reps)>0:validSet(s)).map(s=>({kg:Number(s.kg),reps:Number(s.reps)})):[]);
}
const positive=x=>typeof x==='number'&&Number.isFinite(x)&&x>0?x:null;
function metricGymDay(d){
 const legacy=d.records.filter(r=>r.ref[0]==='legacy'),pro=d.records.filter(r=>r.ref[0]==='pro');
 const markedClassicSets=legacy.reduce((n,r)=>n+Object.values(r.record?.ex??{}).reduce((count,rows)=>count+(Array.isArray(rows)?rows.filter(s=>s?.done===true).length:0),0),0);
 const historicalReport=summarize(legacy.map(r=>({sets:legacySets(r.record),duration:positive(r.record?.durationSec)})));
 const historicalGraph=summarize(legacy.map(r=>({sets:legacySets(r.record,true),duration:positive(nonneg(r.record?.durationSec))})));
 // The old graph sums known durations even when some sessions have no clock.
 const legacyGraph={...historicalGraph,durationSec:historicalGraph.knownDurationSec};
 const proMetrics=summarize(pro.map(r=>({sets:r.record.entries.flatMap(e=>e.series.filter(s=>s.kind==='effective'&&validSet(s))),
  duration:positive(Math.round((r.record.finish-r.record.start)/1000))})));
 const graphReportDifference=['sessions','sets','reps','externalVolume','maxKg'].some(k=>legacyGraph[k]!==historicalReport[k]);
 const needsReview=d.needsReview||graphReportDifference;
 // Never choose between overlapping records, or silently drop historically
 // counted legacy series that fail the stricter report validator.
 const combined=needsReview?blank():legacy.length?historicalReport:proMetrics;
 return {date:d.date,needsReview,reviewReasons:[...d.reviewReasons,...(graphReportDifference?['legacy-metric-definition-difference']:[])],
  markedClassicSets,historicalReport,legacyGraph,proMetrics,combined};
}
export function readGymMetricsV12(args){
 const p=projectGymHistoryV12(args);
 return {days:p.days.map(metricGymDay),undated:structuredClone(p.undated),sourceCounts:p.sourceCounts,
  gymRevision:p.gymRevision,active:structuredClone(p.active),readOnly:true};
}
export function readNutritionMetricsV12(args){
 const p=projectNutritionHistoryV12(args);
 return {days:p.days.map(d=>{
  const official=d.officialForDay;
  const complete=official?.intakeComplete===true&&official.intakeKcal!==null&&official.proteinG!==null;
  const legacyWater=nonneg(d.legacy?.record?.water52);
  // Keep both detail sources, never choose one by fallback on a conflict.
  return {date:d.date,needsReview:d.needsReview,reviewReasons:[...d.reviewReasons],
   // Read-only provenance metadata; no change to numerical coverage.
   sourceKind:d.sourceKind,intakeOrigin:d.intakeOrigin,
   historicalOfficial:d.historicalOfficial,official:complete?official:null,
   provisional:official?.intakeComplete===false?official:null,complete,
   completedKcal:complete?official.intakeKcal:null,completedProtein:complete?official.proteinG:null,
   legacyDetail:d.legacyDetail,proDetail:d.proDetail,legacyWater,
   historicalGoal:structuredClone(d.legacy?.record?.nutritionGoal880??null),
   historicalAdherence:d.legacy?.record?.ad??null,combinedIntake:null};
 }),undated:structuredClone(p.undated),sourceCounts:p.sourceCounts,preferencesRevision:p.preferencesRevision,readOnly:true};
}
