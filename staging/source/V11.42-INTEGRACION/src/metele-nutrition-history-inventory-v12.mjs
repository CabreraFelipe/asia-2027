// Lossless nutrition inventory before a single native diary is introduced.
// Preserve official historical totals separately from item-level calculations.
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const check=(ok,m)=>{if(!ok)throw Error(m)};
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const clone=x=>structuredClone(x);
// Classify only observed source fields. This is evidence for later review,
// not permission to merge, edit, close or discard any historical record.
const intakeKeys=new Set(['foods52','intakeKcal','proteinG','intakeComplete','ad','nutritionGoal880']);
const waterKeys=new Set(['water52','waterHistory880']);
const boundedWater=n=>Number.isInteger(n)&&n>=0&&n<=10000;
function verifiedWater(record){
 if(!Object.hasOwn(record,'water52'))return false;
 if(!Object.hasOwn(record,'waterHistory880'))return record.water52===null||boundedWater(record.water52);
 const h=record.waterHistory880;
 if(!obj(h)||Object.keys(h).some(k=>!['base','entries'].includes(k))||!boundedWater(h.base)||
  !Array.isArray(h.entries)||h.entries.length>150||!boundedWater(record.water52))return false;
 let total=h.base;
 for(const e of h.entries){
  if(!obj(e)||Object.keys(e).some(k=>!['at','delta'].includes(k))||
   !Number.isSafeInteger(e.at)||e.at<0||!Number.isInteger(e.delta)||Math.abs(e.delta)>10000)return false;
  total+=e.delta;
  if(!boundedWater(total))return false;
 }
 return total===record.water52;
}
export function classifyNutritionDiaryRecordV12(record){
 if(!obj(record))return 'unverified';
 const keys=Object.keys(record);
 if(!keys.length)return 'empty-record';
 if(keys.some(k=>!intakeKeys.has(k)&&!waterKeys.has(k)))return 'unverified';
 // Even explicitly empty/null intake fields are historical evidence.
 if(keys.some(k=>intakeKeys.has(k)))return 'legacy-intake';
 return verifiedWater(record)?'hydration-only':'unverified';
}
export function inventoryNutritionHistoryV12({diary,preferencesRead,validate84,nativeRules,totals84}={}){
 check(obj(diary)&&obj(diary.diet??{}),'Diario no verificable');
 check(typeof validate84==='function'&&typeof nativeRules?.total==='function'&&typeof nativeRules?.saved==='function'&&typeof totals84==='function','Reglas nutricionales no disponibles');
 check(obj(preferencesRead)&&Number.isSafeInteger(preferencesRead.revision)&&preferencesRead.revision>=0&&obj(preferencesRead.payload),'Preferencias no verificables');
 check(preferencesRead.revision!==0||Object.keys(preferencesRead.payload).length===0,'Revisión inicial incompatible');
 const prefs=preferencesRead.revision?validate84(preferencesRead.payload):null;
 const issues=[],legacy=[],groups=new Map();
 const group=d=>{if(!groups.has(d))groups.set(d,{day:d,legacyKey:null,proIds:[],trashedIds:[],copyCount:null});return groups.get(d)};
 for(const [key,record] of Object.entries(diary.diet??{})){
  const valid=day(key)&&obj(record);
  let official=null,detail=null;
  if(!valid)issues.push({kind:'legacy-structure',key});
  else{
   group(key).legacyKey=key;
   official=nativeRules.saved(record);
   try{detail=nativeRules.total(record.foods52??[])}catch{issues.push({kind:'invalid-detail',key});}
   if(detail&&(official.intakeKcal!==detail.intakeKcal||official.proteinG!==detail.proteinG))issues.push({kind:'official-detail-difference',key});
  }
  legacy.push({key,day:valid?key:null,record:clone(record),official,detail,sourceKind:valid?classifyNutritionDiaryRecordV12(record):'unverified'});
 }
 const pro=(prefs?.foods??[]).map(record=>{group(record.day).proIds.push(record.id);return clone(record)});
 const trash=(prefs?.trash??[]).filter(x=>x.area==='foods').map(x=>{group(x.item.day).trashedIds.push(x.item.id);return clone(x)});
 for(const [d,count] of Object.entries(prefs?.legacyMigration84??{}))group(d).copyCount=count;
 const byDay=new Map();for(const f of pro){const a=byDay.get(f.day)??[];a.push(f);byDay.set(f.day,a);}
 const chronology=[...groups.values()].sort((a,b)=>a.day.localeCompare(b.day)).map(g=>{
  const rows=byDay.get(g.day)??[],hasOverlap=g.legacyKey!==null&&rows.length>0;
  const needsReconciliation=hasOverlap||g.copyCount!==null||g.trashedIds.length>0;
  if(needsReconciliation)issues.push({kind:'review-provenance',key:g.day});
  return {...g,proDetail:totals84(rows),needsReconciliation,combinedIntake:null};
 });
 // Keep the complete preferences payload, including unrelated modules, intact
 // in this inventory. No writes, migration or reconstructed nutritional totals.
 return {legacy,pro,trash,chronology,issues,preferencesRevision:preferencesRead.revision,
  settings:clone(diary.settings??{}),importedDiet:clone(diary.importedDietV12),
  preferencesPayload:clone(preferencesRead.payload),sourceCounts:{legacyDays:legacy.length,proFoods:pro.length,trashedFoods:trash.length},readOnly:true};
}
