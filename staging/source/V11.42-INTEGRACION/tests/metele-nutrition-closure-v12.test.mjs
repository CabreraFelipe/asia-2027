import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {empty84,validate84,totals84} from '../../../../model84.mjs';
import {importFoods84} from '../../../../integration84.mjs';
import {planCoordinatedWriteV12,inspectSyntheticOperationOutcomeV12} from '../src/metele-single-writer-plan-v12.mjs';
import {prepareNutritionClosureV12,prepareSyntheticNutritionReopenV12} from '../src/metele-nutrition-closure-v12.mjs';
const require=createRequire(import.meta.url);
const rules={validate84,totals84,nativeRules:require('../../../../nutrition817.js'),coreRules:require('../../../../core105.js')};
const accountId='acct_'+'a'.repeat(32),date='2026-12-03';
const food={id:'food-a',day:date,meal:'Cena',name:'Comida',source:'Manual',kcal:2000,protein:150,carbs:null,fat:20,fiber:null};
const prefs=empty84();prefs.foods.push(food);
const snapshot={diaryRead:{accountId,revision:3,payload:{}},moduleRead:{accountId,name:'preferences',revision:4,payload:prefs},
 goalRead:{accountId,date,revision:5,verified:true,goals:{calories:2000,protein:150,mealShares103:[10,35,20,35]},vacation:false}};
const request={accountId,date,expectedDiaryRevision:3,expectedModuleRevision:4,expectedGoalRevision:5,confirmed:true,
 reviewedTotals:{intakeKcal:2000,proteinG:150,intakeComplete:false}};
const before=JSON.stringify({snapshot,request}),r=prepareNutritionClosureV12(snapshot,request,rules);
assert.equal(r.status,'closure-proposed');
assert.equal(r.official.intakeComplete,true);
assert.equal(r.official.ad,'yes');
assert.equal(r.official.nutritionGoal880.calories,2000);
assert.equal(r.detail.carbs,null);
assert.deepEqual(r.foodRefs,[['pro','food-a']]);
assert.equal(r.writePerformed,false);
assert.equal(r.requiresAtomicGoalAndTotals,true);
assert.equal(JSON.stringify({snapshot,request}),before);
const vac=prepareNutritionClosureV12({...snapshot,goalRead:{...snapshot.goalRead,vacation:true}},request,rules);
assert.equal(vac.official.ad,'vac');
assert.throws(()=>prepareNutritionClosureV12(snapshot,{...request,confirmed:false},rules),/confirmación/);
assert.throws(()=>prepareNutritionClosureV12(snapshot,{...request,expectedGoalRevision:4},rules),/revisión/);
assert.throws(()=>prepareNutritionClosureV12(snapshot,{...request,reviewedTotals:{...request.reviewedTotals,intakeKcal:1900}},rules),/no coinciden/);
assert.throws(()=>prepareNutritionClosureV12({...snapshot,goalRead:{...snapshot.goalRead,verified:false}},request,rules),/Metas/);
assert.throws(()=>prepareNutritionClosureV12({...snapshot,goalRead:{...snapshot.goalRead,accountId:'acct_'+'b'.repeat(32)}},request,rules),/Cuenta/);
const legacy={foods52:[{name:'Comida',basis:'Porción',kcal:1500,protein:100}],intakeKcal:1800,proteinG:120,intakeComplete:true,ad:'partial',nutritionGoal880:{calories:1900,protein:130,kcal:1800,proteinG:120,ad:'partial'}};
const historical={...snapshot,diaryRead:{...snapshot.diaryRead,payload:{diet:{[date]:legacy}}},moduleRead:{...snapshot.moduleRead,payload:empty84()}};
const preserved=prepareNutritionClosureV12(historical,request,rules);
assert.equal(preserved.status,'historical-preserved');
assert.deepEqual(preserved.record,legacy);
assert.equal(preserved.historicalGoal.calories,1900);
assert.throws(()=>prepareNutritionClosureV12({...historical,moduleRead:snapshot.moduleRead},request,rules),/conciliación/);
const copied=importFoods84(empty84(),date,legacy.foods52);
assert.throws(()=>prepareNutritionClosureV12({...snapshot,moduleRead:{...snapshot.moduleRead,payload:copied}},request,rules),/conciliación/);
const trashed=structuredClone(prefs);trashed.trash.push({area:'foods',item:{...food,id:'food-b'},at:1000});
assert.throws(()=>prepareNutritionClosureV12({...snapshot,moduleRead:{...snapshot.moduleRead,payload:trashed}},request,rules),/conciliación/);
console.log('Nutrition closure proposals: explicit totals, immutable historical goals, vacation, conflicts and no writes PASS');

assert.equal(r.requiresExactReview,true);
assert.equal(r.exactReviewProvided,false);
assert.equal(r.reviewBasis.accountId,accountId);
assert.equal(r.reviewBasis.date,date);
assert.deepEqual(r.reviewBasis.foodRows,[{ref:['pro','food-a'],record:food}]);
assert.deepEqual(r.reviewBasis.goals,snapshot.goalRead.goals);
assert.equal(r.reviewBasis.goalRevision,5);
assert.equal(r.reviewBasis.diaryRevision,3);
assert.equal(r.reviewBasis.moduleRevision,4);
assert.deepEqual(r.reviewBasis.official,r.official);
const exactRequest={...request,reviewedBasis:structuredClone(r.reviewBasis)};
const exact=prepareNutritionClosureV12(snapshot,exactRequest,rules);
assert.equal(exact.exactReviewProvided,true);
assert.equal(exact.writePerformed,false);
const altered=structuredClone(snapshot);
altered.moduleRead.payload.foods[0].name='Otra comida';
assert.throws(()=>prepareNutritionClosureV12(altered,exactRequest,rules),/base exacta/);
const alteredId=structuredClone(snapshot);
alteredId.moduleRead.payload.foods[0].id='food-other';
assert.throws(()=>prepareNutritionClosureV12(alteredId,exactRequest,rules),/base exacta/);
const alteredMacros=structuredClone(snapshot);
alteredMacros.moduleRead.payload.foods[0].carbs=10;
assert.throws(()=>prepareNutritionClosureV12(alteredMacros,exactRequest,rules),/base exacta/);
const alteredGoal=structuredClone(snapshot);
alteredGoal.goalRead.goals.mealShares103=[20,30,20,30];
assert.throws(()=>prepareNutritionClosureV12(alteredGoal,exactRequest,rules),/base exacta/);
assert.throws(()=>prepareNutritionClosureV12({...snapshot,goalRead:{...snapshot.goalRead,vacation:true}},exactRequest,rules),/base exacta/);
assert.throws(()=>prepareNutritionClosureV12(snapshot,{...exactRequest,reviewedBasis:null},rules),/base exacta/);
assert.throws(()=>prepareNutritionClosureV12({...snapshot,moduleRead:{...snapshot.moduleRead,revision:5}},{...exactRequest,expectedModuleRevision:5},rules),/base exacta/);
assert.equal(Object.hasOwn(preserved,'reviewBasis'),false);
exact.reviewBasis.foodRows[0].record.name='Local edit';
assert.equal(snapshot.moduleRead.payload.foods[0].name,food.name);
assert.equal(exactRequest.reviewedBasis.foodRows[0].record.name,food.name);
assert.equal(JSON.stringify({snapshot,request}),before);
console.log('Nutrition closure exact review basis: same-total changes, goal context, revisions and isolated snapshots PASS');


// Synthetic closure followed by a hypothetical canonical diary record.
// No actual write, storage format or durable receipt is exercised.
const priorClosure={synthetic:true,accountId,date,exactReviewProvided:true,reviewBasis:structuredClone(exactRequest.reviewedBasis)};
const closedRecord={...structuredClone(r.official),water52:750,waterHistory880:{base:500,entries:[{at:1000,delta:250}]}};
const reopenSnapshot={...snapshot,diaryRead:{...snapshot.diaryRead,revision:4,payload:{diet:{[date]:closedRecord}}},priorClosure};
const reopenRequest={synthetic:true,accountId,date,expectedDiaryRevision:4,expectedModuleRevision:4,expectedGoalRevision:5,confirmed:true,
 reviewedRecord:structuredClone(closedRecord),reviewedBasis:structuredClone(priorClosure.reviewBasis)};
const reopenBefore=JSON.stringify({reopenSnapshot,reopenRequest}),reopened=prepareSyntheticNutritionReopenV12(reopenSnapshot,reopenRequest,rules);
assert.equal(reopened.status,'synthetic-reopen-proposed');
assert.equal(reopened.canCommit,false);
assert.equal(reopened.writePerformed,false);
assert.equal(reopened.requiresDurableRecovery,true);
assert.equal(reopened.requiresAtomicRevalidation,true);
assert.deepEqual(reopened.beforeRecord,closedRecord);
assert.deepEqual(reopened.beforeClosure,priorClosure.reviewBasis);
assert.deepEqual(reopened.beforeFoodRows,priorClosure.reviewBasis.foodRows);
assert.deepEqual(reopened.proposedPatch,{intakeComplete:false,ad:'',nutritionGoal880:null});
const hypotheticalOpen={...closedRecord,...reopened.proposedPatch};
assert.equal(hypotheticalOpen.intakeKcal,2000);
assert.equal(hypotheticalOpen.proteinG,150);
assert.deepEqual(hypotheticalOpen.waterHistory880,closedRecord.waterHistory880);
assert.equal(hypotheticalOpen.water52,750);
assert.equal(Object.hasOwn(hypotheticalOpen,'foods52'),false);
assert.equal(reopened.beforeRecord.nutritionGoal880.calories,2000);
assert.throws(()=>prepareSyntheticNutritionReopenV12(reopenSnapshot,{...reopenRequest,confirmed:false},rules),/confirmación/);
assert.throws(()=>prepareSyntheticNutritionReopenV12(reopenSnapshot,{...reopenRequest,synthetic:false},rules),/sintética/);
assert.throws(()=>prepareSyntheticNutritionReopenV12({...reopenSnapshot,priorClosure:null},reopenRequest,rules),/sintética/);
assert.throws(()=>prepareSyntheticNutritionReopenV12({...reopenSnapshot,priorClosure:{...priorClosure,exactReviewProvided:false}},reopenRequest,rules),/Origen/);
assert.throws(()=>prepareSyntheticNutritionReopenV12({...reopenSnapshot,priorClosure:{...priorClosure,accountId:'acct_'+'b'.repeat(32)}},reopenRequest,rules),/Cuenta/);
assert.throws(()=>prepareSyntheticNutritionReopenV12(reopenSnapshot,{...reopenRequest,expectedDiaryRevision:3},rules),/revisión/);
assert.throws(()=>prepareSyntheticNutritionReopenV12(reopenSnapshot,{...reopenRequest,reviewedBasis:null},rules),/revisión de reapertura/);
const changeRecord=patch=>({...reopenSnapshot,diaryRead:{...reopenSnapshot.diaryRead,payload:{diet:{[date]:{...closedRecord,...patch}}}}});
assert.throws(()=>prepareSyntheticNutritionReopenV12(changeRecord({foods52:[]}),reopenRequest,rules),/conciliación/);
assert.throws(()=>prepareSyntheticNutritionReopenV12(changeRecord({intakeComplete:false}),reopenRequest,rules),/conciliación/);
assert.throws(()=>prepareSyntheticNutritionReopenV12(changeRecord({unknown:true}),reopenRequest,rules),/Metadatos/);
assert.throws(()=>prepareSyntheticNutritionReopenV12(changeRecord({intakeKcal:1999}),reopenRequest,rules),/Cierre anterior/);
assert.throws(()=>prepareSyntheticNutritionReopenV12(changeRecord({water52:800}),reopenRequest,rules),/hidratación/);
// Even a freshly confirmed review cannot legitimize an inconsistent ledger.
for(const patch of [{water52:800},{waterHistory880:null},{water52:'750'},
 {waterHistory880:{base:500,entries:[{at:1000,delta:250},{at:2000,delta:-1000}]}},
 {waterHistory880:{base:500,entries:[{at:1000,delta:250,unknown:true}]}}]){
 const changed=changeRecord(patch),reviewedRecord=structuredClone(changed.diaryRead.payload.diet[date]);
 const unchanged=JSON.stringify(changed);
 assert.throws(()=>prepareSyntheticNutritionReopenV12(changed,{...reopenRequest,reviewedRecord},rules),/hidratación/);
 assert.equal(JSON.stringify(changed),unchanged);
}
// A legitimate new movement after closure must survive reopening unchanged.
const updatedWater={water52:1000,waterHistory880:{base:500,entries:[{at:1000,delta:250},{at:2000,delta:250}]}};
const updatedSnapshot=changeRecord(updatedWater);
const updatedRecord=structuredClone(updatedSnapshot.diaryRead.payload.diet[date]);
assert.throws(()=>prepareSyntheticNutritionReopenV12(updatedSnapshot,reopenRequest,rules),/revisión de reapertura/);
const updatedReopen=prepareSyntheticNutritionReopenV12(updatedSnapshot,{...reopenRequest,reviewedRecord:updatedRecord},rules);
assert.deepEqual(updatedReopen.beforeRecord,updatedRecord);
assert.equal(updatedReopen.canCommit,false);
assert.equal(updatedReopen.writePerformed,false);
assert.deepEqual({...updatedRecord,...updatedReopen.proposedPatch}.waterHistory880,updatedWater.waterHistory880);
assert.equal({...updatedRecord,...updatedReopen.proposedPatch}.water52,1000);
assert.deepEqual(updatedSnapshot.diaryRead.payload.diet[date],updatedRecord);
const {water52:ignoredTotal,waterHistory880:ignoredHistory,...noWaterRecord}=closedRecord;
for(const record of [noWaterRecord,{...noWaterRecord,water52:0},{...noWaterRecord,water52:null},{...noWaterRecord,water52:750}]){
 const noLedger={...reopenSnapshot,diaryRead:{...reopenSnapshot.diaryRead,payload:{diet:{[date]:record}}}};
 const proposal=prepareSyntheticNutritionReopenV12(noLedger,{...reopenRequest,reviewedRecord:structuredClone(record)},rules);
 assert.deepEqual(proposal.beforeRecord,record);
 assert.equal(Object.hasOwn(proposal.proposedPatch,'water52'),false);
 assert.equal(Object.hasOwn(proposal.proposedPatch,'waterHistory880'),false);
}
const differentFood=structuredClone(prefs);differentFood.foods[0].name='Otra comida';
assert.throws(()=>prepareSyntheticNutritionReopenV12({...reopenSnapshot,moduleRead:{...snapshot.moduleRead,payload:differentFood}},reopenRequest,rules),/base exacta/);
assert.throws(()=>prepareSyntheticNutritionReopenV12({...reopenSnapshot,moduleRead:{...snapshot.moduleRead,payload:trashed}},reopenRequest,rules),/conciliación/);
const vacationReopen=prepareSyntheticNutritionReopenV12({...reopenSnapshot,goalRead:{...snapshot.goalRead,revision:6,vacation:true}},{...reopenRequest,expectedGoalRevision:6},rules);
assert.equal(vacationReopen.proposedPatch.ad,'vac');
assert.equal(vacationReopen.beforeClosure.vacation,false);
reopened.beforeRecord.water52=0;
assert.equal(closedRecord.water52,750);
assert.equal(JSON.stringify({reopenSnapshot,reopenRequest}),reopenBefore);
console.log('Synthetic nutrition reopening: prior exact closure, preserved water and totals, explicit review and recovery, no writes PASS');


// Reopening must pass the same synthetic account, writer-epoch and vault
// checks as Gym and ordinary nutrition proposals. No transaction is invoked.
const expectedCoordination={diaryVaultRevision:11,moduleVaultRevision:12,writerEpoch:1};
const coordination={...expectedCoordination,synthetic:true,accountId,writerMode:'pro-only'};
const coordinatedReopenSnapshot={...reopenSnapshot,coordination};
const coordinatedReopenRequest={...reopenRequest,kind:'nutrition-reopen',operationId:'reopen-day-a',now:2000,expectedCoordination};
const coordinatedBefore=JSON.stringify({coordinatedReopenSnapshot,coordinatedReopenRequest});
const coordinatedReopen=planCoordinatedWriteV12(coordinatedReopenSnapshot,coordinatedReopenRequest,rules);
assert.equal(coordinatedReopen.status,'synthetic-proposal');
assert.equal(coordinatedReopen.kind,'nutrition-reopen');
assert.equal(coordinatedReopen.operationId,'reopen-day-a');
assert.equal(coordinatedReopen.canCommit,false);
assert.equal(coordinatedReopen.writePerformed,false);
assert.equal(coordinatedReopen.requiresAtomicRevalidation,true);
assert.equal(coordinatedReopen.requiresDurableRecovery,true);
assert.equal(coordinatedReopen.requiresOfficialLocation,true);
assert.deepEqual(coordinatedReopen.preconditions,{diaryRevision:4,moduleRevision:4,module:'preferences',...expectedCoordination,goalRevision:5});
assert.deepEqual(coordinatedReopen.plan.beforeRecord,closedRecord);
assert.deepEqual(coordinatedReopen.plan.beforeClosure,priorClosure.reviewBasis);
assert.deepEqual(coordinatedReopen.plan.proposedPatch,{intakeComplete:false,ad:'',nutritionGoal880:null});
for(const k of Object.keys(expectedCoordination)){
 assert.throws(()=>planCoordinatedWriteV12({...coordinatedReopenSnapshot,coordination:{...coordination,[k]:coordination[k]+1}},coordinatedReopenRequest,rules),/revisión coordinada/);
}
assert.throws(()=>planCoordinatedWriteV12({...coordinatedReopenSnapshot,coordination:{...coordination,writerMode:'dual'}},coordinatedReopenRequest,rules),/escritor/);
assert.throws(()=>planCoordinatedWriteV12({...coordinatedReopenSnapshot,goalRead:{...snapshot.goalRead,revision:6}},coordinatedReopenRequest,rules),/Metas/);
assert.throws(()=>planCoordinatedWriteV12({...coordinatedReopenSnapshot,diaryRead:{...reopenSnapshot.diaryRead,revision:5}},coordinatedReopenRequest,rules),/revisión/);
assert.throws(()=>planCoordinatedWriteV12(coordinatedReopenSnapshot,{...coordinatedReopenRequest,confirmed:false},rules),/confirmación/);
assert.throws(()=>planCoordinatedWriteV12(coordinatedReopenSnapshot,{...coordinatedReopenRequest,synthetic:false},rules),/sintética/);
assert.throws(()=>planCoordinatedWriteV12(coordinatedReopenSnapshot,{...coordinatedReopenRequest,operationId:''},rules),/Identidad/);
assert.equal(inspectSyntheticOperationOutcomeV12(coordinatedReopen,null).status,'unsupported-proposal');
assert.equal(inspectSyntheticOperationOutcomeV12(coordinatedReopen,null).autoRetry,false);
assert.equal(JSON.stringify({coordinatedReopenSnapshot,coordinatedReopenRequest}),coordinatedBefore);
console.log('Coordinated synthetic reopening: vault and goal revisions, explicit review, durable backup requirement, no commit or retry PASS');


// A day with water only is not a competing intake. Exercise this distinction
// in synthetic fixtures without authorizing any real writer or relaxing
// reconciliation for a classical intake or unknown metadata.
const hydrationRecord={water52:750,waterHistory880:{base:500,entries:[{at:1000,delta:250}]}};
const hydrationSnapshot={...snapshot,diaryRead:{...snapshot.diaryRead,payload:{diet:{[date]:hydrationRecord}}}};
const hydrationRequest={...request,synthetic:true};
const hydrationBefore=JSON.stringify({hydrationSnapshot,hydrationRequest});
assert.throws(()=>prepareNutritionClosureV12(hydrationSnapshot,request,rules),/conciliación/);
const hydrationProposal=prepareNutritionClosureV12(hydrationSnapshot,hydrationRequest,rules);
assert.equal(hydrationProposal.status,'closure-proposed');
assert.equal(hydrationProposal.syntheticOnly,true);
assert.equal(hydrationProposal.requiresPreserveHydration,true);
assert.equal(hydrationProposal.writePerformed,false);
assert.deepEqual(hydrationProposal.official,r.official);
assert.deepEqual(hydrationProposal.beforeHydrationRecord,hydrationRecord);
assert.deepEqual(hydrationProposal.reviewBasis.beforeHydrationRecord,hydrationRecord);
const hydrationExact={...hydrationRequest,reviewedBasis:structuredClone(hydrationProposal.reviewBasis)};
assert.equal(prepareNutritionClosureV12(hydrationSnapshot,hydrationExact,rules).exactReviewProvided,true);
const hydrationClosed={...hydrationRecord,...hydrationProposal.official};
assert.deepEqual(hydrationClosed.waterHistory880,hydrationRecord.waterHistory880);
assert.equal(hydrationClosed.water52,750);
assert.equal(Object.hasOwn(hydrationClosed,'foods52'),false);
const hydrationChange=record=>({...hydrationSnapshot,diaryRead:{...hydrationSnapshot.diaryRead,payload:{diet:{[date]:record}}}});
assert.throws(()=>prepareNutritionClosureV12(hydrationChange({water52:500}),hydrationExact,rules),/base exacta/);
for(const record of [{...hydrationRecord,water52:800},{...hydrationRecord,unknown:true},{...hydrationRecord,foods52:[]},{...hydrationRecord,intakeComplete:false},{...hydrationRecord,intakeKcal:0}]){
 assert.throws(()=>prepareNutritionClosureV12(hydrationChange(record),hydrationRequest,rules),/conciliación/);
}
assert.throws(()=>prepareNutritionClosureV12({...hydrationSnapshot,moduleRead:{...snapshot.moduleRead,payload:trashed}},hydrationRequest,rules),/conciliación/);
assert.throws(()=>prepareNutritionClosureV12({...hydrationSnapshot,moduleRead:{...snapshot.moduleRead,payload:copied}},hydrationRequest,rules),/conciliación/);
const hydrationCoordinated=planCoordinatedWriteV12({...hydrationSnapshot,coordination},{...hydrationExact,kind:'nutrition-close',operationId:'close-water',now:3000,expectedCoordination},rules);
assert.equal(hydrationCoordinated.canCommit,false);
assert.equal(hydrationCoordinated.plan.requiresPreserveHydration,true);
assert.equal(hydrationCoordinated.requiresOfficialLocation,true);
assert.equal(hydrationCoordinated.plan.exactReviewProvided,true);
assert.equal(JSON.stringify({hydrationSnapshot,hydrationRequest}),hydrationBefore);
console.log('Synthetic closure on hydration-only day: exact water baseline, preserved ledger, no relaxed real writer gates PASS');


 // Exercise only the confirmation statement from the actual packaged nutrition
 // closure, keeping the real branch and the cancellation semantics.
 const packagedClosure=readFileSync(new URL('../dist/assets/v11.42/diary/nutrition52.js',import.meta.url),'utf8');
 const confirmStart=packagedClosure.indexOf("if(!confirm((configured?historical:"),confirmEnd=packagedClosure.indexOf("if(patch(result.patch))",confirmStart);
 assert.ok(confirmStart>=0&&confirmEnd>confirmStart);
 const confirmClose=new Function('d','r','date','configured','historical','g','confirm',packagedClosure.slice(confirmStart,confirmEnd)+'return true;');
 const notice='Todavía no registraste agua hoy.';
 for(const [record,day,expected] of [[{},date,true],[{water52:null},date,true],[{water52:0},date,false],[{water52:250},date,false],[{water52:250,waterHistory880:null},date,false],[{},'2026-12-02',false]]){
  for(const configured of [true,false]){
   let message='',calls=0;const before=JSON.stringify(record),args=[day,record,()=>date,configured,'',{calories:2000,protein:150}];
   assert.equal(confirmClose(...args,m=>{message=m;calls++;return true}),true);
   assert.equal(message.includes(notice),expected);assert.equal(calls,1);
   assert.equal(confirmClose(...args,()=>false),undefined);
   assert.equal(JSON.stringify(record),before);
  }
 }
 console.log('Hydration close reminder: date-specific, explicit zero, optional closure and no mutation PASS');
