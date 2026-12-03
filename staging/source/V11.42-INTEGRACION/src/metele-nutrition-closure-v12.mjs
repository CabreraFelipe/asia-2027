// Prepare an explicit daily closure; never persist or create a parallel diary.
// Trusted reads must be scoped to one account, date and verified revisions.
// The future writer must atomically revalidate all revisions and store the
// goal snapshot with the official totals, not recalculate historical goals.
import {projectNutritionHistoryV12} from './metele-unified-history-projection-v12.mjs';
import {readHydrationDayV12} from './metele-nutrition-history-inventory-v12.mjs';
const check=(ok,m)=>{if(!ok)throw Error(m)};
const dateOK=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const rev=x=>Number.isSafeInteger(x)&&x>=0&&x<Number.MAX_SAFE_INTEGER;
const copy=x=>structuredClone(x);
export function prepareNutritionClosureV12(snapshot,request,rules){
 const {diaryRead,moduleRead,goalRead}=snapshot??{};
 check(typeof request?.accountId==='string'&&/^acct_[a-f0-9]{32}$/.test(request.accountId)&&
  [diaryRead,moduleRead,goalRead].every(r=>r?.accountId===request.accountId),'Cuenta no verificable');
 check(moduleRead.name==='preferences'&&dateOK(request.date)&&goalRead.date===request.date,'Fecha o módulo incompatible');
 check([[diaryRead,request.expectedDiaryRevision],[moduleRead,request.expectedModuleRevision],[goalRead,request.expectedGoalRevision]]
  .every(([r,n])=>rev(r.revision)&&r.revision===n),'Conflicto de revisión');
 check(moduleRead.revision>0&&request.confirmed===true,'Cierre requiere lectura y confirmación');
 const p=projectNutritionHistoryV12({diary:diaryRead.payload,preferencesRead:moduleRead,
  validate84:rules.validate84,nativeRules:rules.nativeRules,totals84:rules.totals84});
 const d=p.days.find(x=>x.date===request.date);
 check(p.undated.length===0&&d,'Día no verificable');
 // Only a synthetic review may exercise coexistence with a verified water-only
 // day. The original gate remains for every other record and real writer.
 const hydrationFixture=request.synthetic===true&&d.sourceKind==='hydration-only'&&
  d.intakeOrigin==='pro-detail-only'&&d.copyCount===null&&d.trash.length===0&&
  d.proRows.length>0&&d.reviewReasons.every(reason=>reason==='review-provenance');
 // Closed historical records are read-only here, even if detail differs.
 if(d.legacy&&!hydrationFixture){
  const old=d.legacy.record;
  if(old?.intakeComplete===true&&d.copyCount===null&&!d.proRows.length&&!d.trash.length){
   return {status:'historical-preserved',record:copy(old),historicalGoal:copy(old.nutritionGoal880??null),writePerformed:false};
  }
  throw Error('Registro clásico requiere conciliación');
 }
 check((!d.needsReview||hydrationFixture)&&d.copyCount===null&&d.trash.length===0&&d.proRows.length>0,'Detalle requiere conciliación');
 check(!d.proRows.some(r=>r.record.id.startsWith('v6-food-')||Object.hasOwn(r.record,'legacyBasis')||Object.hasOwn(r.record,'legacySource')),'Procedencia no verificable');
 check(goalRead.verified===true&&typeof goalRead.vacation==='boolean'&&rules.coreRules.recordedTarget(goalRead.goals),'Metas de esa fecha no verificadas');
 // The original rule requires a nonempty basis label. The following label
 // exists only in a temporary calculation, never in stored/exported foods.
 const calculationRows=d.proRows.map(({record:r})=>({name:r.name,basis:'Registro PRO',kcal:r.kcal,protein:r.protein,carbs:r.carbs,fat:r.fat}));
 const totals=rules.nativeRules.total(calculationRows);
 const official={intakeKcal:totals.intakeKcal,proteinG:totals.proteinG,intakeComplete:false};
 check(request.reviewedTotals?.intakeComplete===false&&rules.nativeRules.same(official,request.reviewedTotals),'Totales revisados no coinciden');
 const result=rules.nativeRules.close({...official,foods52:calculationRows},official,copy(goalRead.goals),goalRead.vacation);
 check(result.already===false&&result.patch?.intakeComplete===true,'Cierre no verificable');
 // The total alone is insufficient to identify a reviewed closure. Keep
 // the exact ordered source payloads and goal context in this synthetic
 // review basis. No persistent marker or actual writer is defined here.
 const reviewBasis={accountId:request.accountId,date:request.date,
  diaryRevision:diaryRead.revision,moduleRevision:moduleRead.revision,goalRevision:goalRead.revision,
  goals:copy(goalRead.goals),vacation:goalRead.vacation,
  foodRows:d.proRows.map(r=>({ref:copy(r.ref),record:copy(r.record)})),
  official:copy({...official,...result.patch})};
 if(hydrationFixture)reviewBasis.beforeHydrationRecord=copy(d.legacy.record);
 const exactReviewProvided=Object.hasOwn(request,'reviewedBasis');
 // This is conservative comparison of JSON-shaped synthetic fixtures.
 // Different ordering is rejected as well; no equivalence is inferred.
 if(exactReviewProvided)check(JSON.stringify(request.reviewedBasis)===JSON.stringify(reviewBasis),'La base exacta revisada cambió');
 return {status:'closure-proposed',accountId:request.accountId,date:request.date,
  reviewBasis,exactReviewProvided,requiresExactReview:true,
  expectedDiaryRevision:request.expectedDiaryRevision,expectedModuleRevision:request.expectedModuleRevision,expectedGoalRevision:request.expectedGoalRevision,
  official:{...official,...copy(result.patch)},detail:copy(d.proDetail),foodRefs:d.proRows.map(r=>copy(r.ref)),
  requiresCutoverGate:true,requiresAtomicGoalAndTotals:true,writePerformed:false,
  ...(hydrationFixture?{syntheticOnly:true,requiresPreserveHydration:true,beforeHydrationRecord:copy(d.legacy.record)}:{})};
}


// Synthetic reopening contract only. The prior closure evidence below is
// a fixture, not an authenticated/durable receipt or a storage format.
// Never interpret legacy totals or matching food names as PRO provenance.
export function prepareSyntheticNutritionReopenV12(snapshot,request,rules){
 const {diaryRead,moduleRead,goalRead,priorClosure}=snapshot??{};
 const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 check(request?.synthetic===true&&priorClosure?.synthetic===true,'Reapertura exclusivamente sintética');
 check(typeof request.accountId==='string'&&/^acct_[a-f0-9]{32}$/.test(request.accountId)&&
  [diaryRead,moduleRead,goalRead,priorClosure].every(r=>r?.accountId===request.accountId),'Cuenta no verificable');
 check(moduleRead.name==='preferences'&&dateOK(request.date)&&goalRead.date===request.date&&priorClosure.date===request.date,'Fecha o módulo incompatible');
 check([[diaryRead,request.expectedDiaryRevision],[moduleRead,request.expectedModuleRevision],[goalRead,request.expectedGoalRevision]]
  .every(([r,n])=>rev(r.revision)&&r.revision===n),'Conflicto de revisión');
 check(moduleRead.revision>0&&request.confirmed===true,'Reapertura requiere confirmación');
 check(goalRead.verified===true&&typeof goalRead.vacation==='boolean'&&rules.coreRules.recordedTarget(goalRead.goals),'Metas de esa fecha no verificadas');
 const basis=priorClosure.reviewBasis;
 check(priorClosure.exactReviewProvided===true&&object(basis)&&basis.accountId===request.accountId&&basis.date===request.date&&
  [basis.diaryRevision,basis.moduleRevision,basis.goalRevision].every(rev)&&
  basis.diaryRevision<diaryRead.revision&&basis.moduleRevision<=moduleRead.revision&&basis.goalRevision<=goalRead.revision&&
  typeof basis.vacation==='boolean'&&rules.coreRules.recordedTarget(basis.goals),'Origen de cierre no verificable');
 const p=projectNutritionHistoryV12({diary:diaryRead.payload,preferencesRead:moduleRead,
  validate84:rules.validate84,nativeRules:rules.nativeRules,totals84:rules.totals84});
 const d=p.days.find(x=>x.date===request.date),old=d?.legacy?.record;
 check(p.undated.length===0&&object(old)&&d.legacy.day===request.date&&old.intakeComplete===true&&
  !Object.hasOwn(old,'foods52')&&d.copyCount===null&&d.trash.length===0&&d.proRows.length>0,'Registro clásico o cierre requiere conciliación');
 // The old diary is never replaced. Unknown metadata blocks this fixture
 // contract until its semantics have been audited.
 const officialKeys=['intakeKcal','proteinG','intakeComplete','ad','nutritionGoal880'];
 check(Object.keys(old).every(k=>officialKeys.includes(k)||['water52','waterHistory880'].includes(k)),'Metadatos no verificados');
 // Exact review is not proof of a valid water ledger. Never prepare a
 // reopening that would carry an inconsistent hydration history forward.
 const hydration=readHydrationDayV12({diaryRead,accountId:request.accountId,date:request.date});
 check(hydration.status!=='review-required','Historial de hidratación requiere revisión');
 check(d.proRows.every(r=>!r.record.id.startsWith('v6-food-')&&!Object.hasOwn(r.record,'legacyBasis')&&!Object.hasOwn(r.record,'legacySource')),'Procedencia no verificable');
 const rows=d.proRows.map(r=>({ref:copy(r.ref),record:copy(r.record)}));
 check(equal(rows,basis.foodRows),'La base exacta del cierre cambió');
 const calculationRows=rows.map(({record:r})=>({name:r.name,basis:'Registro PRO',kcal:r.kcal,protein:r.protein,carbs:r.carbs,fat:r.fat}));
 const totals=rules.nativeRules.total(calculationRows);
 const open={intakeKcal:totals.intakeKcal,proteinG:totals.proteinG,intakeComplete:false};
 const closed=rules.nativeRules.close({...open,foods52:calculationRows},open,copy(basis.goals),basis.vacation);
 const verifiedOfficial={...open,...closed.patch};
 check(closed.already===false&&equal(verifiedOfficial,basis.official)&&
  officialKeys.every(k=>equal(old[k],verifiedOfficial[k])),'Cierre anterior no coincide');
 check(equal(request.reviewedRecord,old)&&equal(request.reviewedBasis,basis),'La revisión de reapertura cambió');
 // Preserve the full previous record and detail for a future durable backup.
 // Keep official amounts open; do not duplicate foods in the classic diary.
 return {status:'synthetic-reopen-proposed',accountId:request.accountId,date:request.date,
  expectedDiaryRevision:diaryRead.revision,expectedModuleRevision:moduleRead.revision,expectedGoalRevision:goalRead.revision,
  beforeRecord:copy(old),beforeClosure:copy(basis),beforeFoodRows:rows,
  proposedPatch:{intakeComplete:false,ad:goalRead.vacation?'vac':'',nutritionGoal880:null},
  requiresDurableRecovery:true,requiresAtomicRevalidation:true,requiresOfficialLocation:true,
  requiresCutoverGate:true,canCommit:false,writePerformed:false};
}
