// Common chronological reading contract, without writes, migrations or UI.
// Source identities are internal references, never a second user diary.
import {inventoryGymHistoryV12} from './metele-gym-history-inventory-v12.mjs';
import {inventoryNutritionHistoryV12} from './metele-nutrition-history-inventory-v12.mjs';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const grouped=(rows,key)=>{const map=new Map();for(const row of rows){const k=key(row);if(k===null)continue;const list=map.get(k)??[];list.push(row);map.set(k,list);}return map;};
export function projectGymHistoryV12(args){
 const inventory=inventoryGymHistoryV12(args),{legacy,pro,links,issues}=inventory;
 const records=[...legacy.map(r=>({ref:['legacy',r.key],date:r.day,slot:r.slot,record:r.record})),
  ...pro.map(r=>({ref:['pro',r.id],date:r.day,slot:null,record:r.record}))];
 const byDate=grouped(records,r=>r.date),byLegacy=new Map(legacy.map(r=>[r.key,r])),byPro=new Map(pro.map(r=>[r.id,r]));
 const review=new Map();
 const mark=(d,reason)=>{if(!d)return;const s=review.get(d)??new Set();s.add(reason);review.set(d,s);};
 for(const issue of issues){mark(byLegacy.get(issue.key)?.day,issue.kind);mark(byPro.get(issue.proId)?.day,issue.kind);}
 for(const link of links){
  // Provenance is not proof that edited records are equivalent.
  mark(byLegacy.get(link.legacyKey)?.day,'linked-representations');
  mark(byPro.get(link.proId)?.day,'linked-representations');
 }
 const watches=grouped(records,r=>{
  const id=r.ref[0]==='legacy'?r.record?.watchId43:r.record?.watchId84;
  return typeof id==='string'&&id.length?id:null;
 });
 const watchConflicts=[];
 for(const [watchId,rows] of watches)if(rows.length>1){
  watchConflicts.push({watchId,refs:rows.map(r=>r.ref)});
  for(const r of rows)mark(r.date,'watch-identity-conflict');
 }
 if(inventory.active?.watchId84&&watches.has(inventory.active.watchId84)){
  const rows=watches.get(inventory.active.watchId84);
  watchConflicts.push({watchId:inventory.active.watchId84,refs:[...rows.map(r=>r.ref),['active',inventory.active.id]]});
  for(const r of rows)mark(r.date,'active-watch-identity-conflict');
 }
 const days=[...byDate].sort(([a],[b])=>a.localeCompare(b)).map(([date,rows])=>{
  if(rows.some(r=>r.ref[0]==='legacy')&&rows.some(r=>r.ref[0]==='pro'))mark(date,'overlapping-sources');
  const reviewReasons=[...(review.get(date)??[])];
  return {date,records:rows,reviewReasons,needsReview:reviewReasons.length>0,sessionCount:null};
 });
 return {days,undated:records.filter(r=>r.date===null),active:inventory.active,links,watchConflicts,issues,
  sourceCounts:inventory.sourceCounts,gymRevision:inventory.gymRevision,combinedSessionCount:null,readOnly:true};
}
const nullableBound=(v,max)=>v===null||typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=max;
export function projectNutritionHistoryV12(args){
 const inventory=inventoryNutritionHistoryV12(args);
 const legacyByDay=grouped(inventory.legacy,r=>r.day??(day(r.key)?r.key:null));
 const foodsByDay=grouped(inventory.pro,r=>r.day),trashByDay=grouped(inventory.trash,r=>r.item.day);
 const groups=new Map(inventory.chronology.map(g=>[g.day,g]));
 const dates=[...new Set([...groups.keys(),...legacyByDay.keys()])].sort();
 const days=dates.map(date=>{
  const legacy=legacyByDay.get(date)?.[0]??null,pro=foodsByDay.get(date)??[],trash=trashByDay.get(date)??[],group=groups.get(date);
  const reviewReasons=inventory.issues.filter(i=>i.key===date).map(i=>i.kind);
  const official=legacy?.official??null;
  const validOfficial=official!==null&&nullableBound(official.intakeKcal,15000)&&nullableBound(official.proteinG,1000)
    &&(official.intakeKcal!==null||official.proteinG!==null)&&(!Object.hasOwn(legacy.record,'intakeComplete')||typeof legacy.record.intakeComplete==='boolean');
  if(official&&!validOfficial&&(official.intakeKcal!==null||official.proteinG!==null||official.intakeComplete))reviewReasons.push('official-invalid');
  if(official?.intakeComplete&&(!validOfficial||official.intakeKcal===null||official.proteinG===null))reviewReasons.push('closure-incomplete');
  const provenanceConflict=!!group?.needsReconciliation||!!legacy&&legacy.day===null;
  // Historical official totals remain distinct from item sums; PRO-only
  // detail is not a completed diary and never becomes an official total.
  const officialForDay=validOfficial&&!provenanceConflict&&!reviewReasons.includes('closure-incomplete')?official:null;
  const legacyRows=Array.isArray(legacy?.record?.foods52)?legacy.record.foods52.map((record,index)=>({ref:['legacy',date,index],record})):null;
  // Keep reconciliation unchanged: a classification is not proof of a safe
  // writer transition, and a copy marker or trash still requires review.
  const sourceKind=legacy?.sourceKind??'absent';
  const intakeOrigin=sourceKind==='unverified'||sourceKind==='empty-record'?'unverified':
   group?.copyCount!=null||trash.length?'review-required':
   sourceKind==='legacy-intake'?(pro.length?'overlap':'legacy-intake'):
   pro.length?'pro-detail-only':sourceKind;
  return {date,legacy,legacyRows,sourceKind,intakeOrigin,proRows:pro.map(record=>({ref:['pro',record.id],record})),trash,
   historicalOfficial:official,officialForDay,legacyDetail:legacy?.detail??null,proDetail:group?.proDetail??null,
   copyCount:group?.copyCount??null,reviewReasons:[...new Set(reviewReasons)],needsReview:provenanceConflict||reviewReasons.length>0,combinedIntake:null};
 });
 return {days,undated:inventory.legacy.filter(r=>r.day===null&&!day(r.key)),issues:inventory.issues,
  settings:inventory.settings,importedDiet:inventory.importedDiet,preferencesPayload:inventory.preferencesPayload,
  preferencesRevision:inventory.preferencesRevision,sourceCounts:inventory.sourceCounts,readOnly:true};
}
