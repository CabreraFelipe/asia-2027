import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {seedGym,applyGym,validateGym} from '../../../../gym84.mjs';
import {empty84,validate84,totals84,change84} from '../../../../model84.mjs';
import {planGymWriteV12,planNutritionWriteV12,planCoordinatedWriteV12,inspectSyntheticOperationOutcomeV12} from '../src/metele-single-writer-plan-v12.mjs';
const require=createRequire(import.meta.url);
require('../../../../gym826.js');
const gymRules={applyGym,validateGym,legacyRules:globalThis.asiaGym826,scheduleRules:require('../../../../schedule829.js')};
const nutritionRules={validate84,totals84,change84,nativeRules:require('../../../../nutrition817.js')};
const accountId='acct_'+'a'.repeat(32),other='acct_'+'b'.repeat(32),date='2026-12-03';
const diaryRead={accountId,revision:3,payload:{}};
const legacyActiveReads={localStorage:{status:'verified',raw:null},sessionStorage:{status:'verified',raw:'null'}};
const snapshot={diaryRead,moduleRead:{accountId,name:'gym',revision:2,payload:seedGym()},legacyActiveAccountId:accountId,legacyActiveReads};
const request={accountId,expectedDiaryRevision:3,expectedModuleRevision:2,date,recordId:'session-a',now:1000,
 command:{type:'start',id:'session-a',date,routineId:'original-0'}};
const before=JSON.stringify({snapshot,request}),start=planGymWriteV12(snapshot,request,gymRules);
assert.equal(start.writePerformed,false);
assert.equal(start.requiresCutoverGate,true);
assert.equal(start.nextPayload.active.id,'session-a');
assert.equal(snapshot.moduleRead.payload.active,null);
assert.equal(JSON.stringify({snapshot,request}),before);
assert.throws(()=>planGymWriteV12(snapshot,{...request,accountId:other},gymRules),/Cuenta/);
assert.throws(()=>planGymWriteV12(snapshot,{...request,expectedModuleRevision:1},gymRules),/revisión/);
assert.throws(()=>planGymWriteV12({...snapshot,legacyActiveReads:{}},request,gymRules),/Sesión clásica/);
assert.throws(()=>planGymWriteV12({...snapshot,legacyActiveAccountId:other},request,gymRules),/Sesión clásica/);
assert.throws(()=>planGymWriteV12({...snapshot,diaryRead:{...diaryRead,payload:{work:{[date+'_4']:{ex:{}}}}}},request,gymRules),/conciliación/);
const active={...snapshot,moduleRead:{...snapshot.moduleRead,revision:3,payload:start.nextPayload}};
const setRequest={...request,expectedModuleRevision:3,now:1100,command:{type:'set',entryId:start.nextPayload.active.entries[0].id,index:0,values:{kg:50,reps:10,done:true}}};
const set=planGymWriteV12(active,setRequest,gymRules);
assert.equal(set.nextPayload.active.entries[0].series[0].done,true);
assert.throws(()=>planGymWriteV12(active,{...setRequest,recordId:'wrong'},gymRules),/cambió/);
assert.throws(()=>planGymWriteV12(active,{...setRequest,command:{type:'discard'}},gymRules),/habilitada/);
const prefs=empty84();
prefs.prefs.compact=true;
const ns={diaryRead,moduleRead:{accountId,name:'preferences',revision:4,payload:prefs}};
const food={meal:'Cena',name:'Arroz',source:'Manual',kcal:200,protein:5,carbs:null,fat:1,fiber:null};
const nr={accountId,expectedDiaryRevision:3,expectedModuleRevision:4,date,recordId:'food-a',now:1000,command:{type:'create',fields:food}};
const nb=JSON.stringify({ns,nr}),created=planNutritionWriteV12(ns,nr,nutritionRules);
assert.equal(created.nextPayload.foods[0].carbs,null);
assert.deepEqual(created.nextPayload.prefs,prefs.prefs);
assert.equal(created.nextPayload.audit.length,1);
assert.equal(JSON.stringify({ns,nr}),nb);
const ns2={...ns,moduleRead:{...ns.moduleRead,revision:5,payload:created.nextPayload}};
assert.throws(()=>planNutritionWriteV12(ns2,{...nr,expectedModuleRevision:5},nutritionRules),/Identidad/);
const edited=planNutritionWriteV12(ns2,{...nr,expectedModuleRevision:5,command:{type:'edit',fields:{kcal:210}}},nutritionRules);
assert.equal(edited.nextPayload.foods.length,1);
assert.equal(edited.nextPayload.foods[0].kcal,210);
assert.equal(edited.nextPayload.foods[0].carbs,null);
assert.throws(()=>planNutritionWriteV12({...ns,diaryRead:{...diaryRead,payload:{diet:{[date]:{intakeKcal:500}}}}},nr,nutritionRules),/conciliación/);
assert.throws(()=>planNutritionWriteV12(ns,{...nr,expectedDiaryRevision:2},nutritionRules),/revisión/);
assert.throws(()=>planNutritionWriteV12(ns,{...nr,command:{type:'create',fields:{...food,id:'other'}}},nutritionRules),/campos/);
assert.throws(()=>planNutritionWriteV12(ns,{...nr,command:{type:'delete'}},nutritionRules),/confirmación/);
const delReq={...nr,expectedModuleRevision:5,now:2000,command:{type:'delete',confirmed:true}};
const deleted=planNutritionWriteV12(ns2,delReq,nutritionRules);
assert.equal(deleted.nextPayload.foods.length,0);
assert.deepEqual(deleted.nextPayload.trash[0].item,created.nextPayload.foods[0]);
assert.equal(deleted.nextPayload.trash[0].at,2000);
assert.equal(deleted.writePerformed,false);
assert.equal(ns2.moduleRead.payload.foods.length,1);
const ns3={...ns,moduleRead:{...ns.moduleRead,revision:6,payload:deleted.nextPayload}};
const restoreReq={...nr,expectedModuleRevision:6,now:3000,command:{type:'restore',confirmed:true,deletedAt:2000}};
const restored=planNutritionWriteV12(ns3,restoreReq,nutritionRules);
assert.deepEqual(restored.nextPayload.foods[0],created.nextPayload.foods[0]);
assert.equal(restored.nextPayload.trash.length,0);
assert.equal(ns3.moduleRead.payload.trash.length,1);
assert.throws(()=>planNutritionWriteV12(ns3,{...restoreReq,command:{...restoreReq.command,deletedAt:1999}},nutritionRules),/versión/);
assert.throws(()=>planNutritionWriteV12(ns3,{...restoreReq,command:{...restoreReq.command,confirmed:false}},nutritionRules),/confirmación/);
assert.throws(()=>planNutritionWriteV12({...ns3,diaryRead:{...diaryRead,payload:{diet:{[date]:{foods52:[]}}}}},restoreReq,nutritionRules),/conciliación/);
const full=structuredClone(created.nextPayload);
full.trash=Array.from({length:100},(_,i)=>({area:'foods',item:{...created.nextPayload.foods[0],id:'old-'+i,day:'2026-12-01'},at:i+1}));
assert.throws(()=>planNutritionWriteV12({...ns2,moduleRead:{...ns2.moduleRead,payload:full}},delReq,nutritionRules),/Papelera llena/);
const copyReq={...nr,date:'2026-12-04',expectedModuleRevision:5,now:2000,command:{type:'copy',confirmed:true,from:date,meal:null,ids:['food-b']}};
const copied=planNutritionWriteV12(ns2,copyReq,nutritionRules);
assert.equal(copied.nextPayload.foods.length,2);
assert.deepEqual(copied.nextPayload.foods[1],{...created.nextPayload.foods[0],id:'food-b',day:'2026-12-04'});
assert.throws(()=>planNutritionWriteV12(ns2,{...copyReq,command:{...copyReq.command,ids:['food-a']}},nutritionRules),/Identidades/);
assert.throws(()=>planNutritionWriteV12(ns2,{...copyReq,command:{...copyReq.command,confirmed:false}},nutritionRules),/confirmación/);
assert.throws(()=>planNutritionWriteV12({...ns2,diaryRead:{...diaryRead,payload:{diet:{[date]:{foods52:[]}}}}},copyReq,nutritionRules),/origen conciliado/);
assert.throws(()=>planNutritionWriteV12(ns,{...nr,recordId:'v6-food-test'},nutritionRules),/Identidad/);
console.log('Single writer proposals: account, revisions, active identity, legacy conflicts, food IDs, safe trash/restore/copy, untouched preferences and no writes PASS');


// Coordination fixtures: no actual authentication, cutover or persistence.
const coordination={synthetic:true,accountId,writerMode:'pro-only',diaryVaultRevision:11,moduleVaultRevision:12,writerEpoch:1};
const expectedCoordination={diaryVaultRevision:11,moduleVaultRevision:12,writerEpoch:1};
const cr={...setRequest,kind:'gym-active',operationId:'op-1',expectedCoordination};
const cs={...active,coordination};
const cb=JSON.stringify({cs,cr}),coordinated=planCoordinatedWriteV12(cs,cr,gymRules);
assert.equal(coordinated.plan.nextPayload.active.entries[0].series[0].done,true);
assert.deepEqual(coordinated.preconditions,{diaryRevision:3,moduleRevision:3,module:'gym',...expectedCoordination,goalRevision:null});
assert.equal(coordinated.canCommit,false);
assert.equal(coordinated.writePerformed,false);
assert.equal(coordinated.requiresAtomicRevalidation,true);
assert.equal(JSON.stringify({cs,cr}),cb);
for(const k of Object.keys(expectedCoordination)){
 assert.throws(()=>planCoordinatedWriteV12({...cs,coordination:{...coordination,[k]:coordination[k]+1}},cr,gymRules),/revisión coordinada/);
}
assert.throws(()=>planCoordinatedWriteV12({...cs,coordination:{...coordination,accountId:other}},cr,gymRules),/Coordinación/);
assert.throws(()=>planCoordinatedWriteV12({...cs,coordination:{...coordination,synthetic:false}},cr,gymRules),/Coordinación/);
assert.throws(()=>planCoordinatedWriteV12({...cs,coordination:{...coordination,writerMode:'dual'}},cr,gymRules),/escritor/);
assert.throws(()=>planCoordinatedWriteV12({...cs,diaryRead:{...diaryRead,revision:4}},cr,gymRules),/revisión/);
assert.throws(()=>planCoordinatedWriteV12({...cs,moduleRead:{...cs.moduleRead,revision:4}},cr,gymRules),/revisión/);
const discardRequest={...cr,command:{type:'discard',confirmed:true}};
const discardPlan=planCoordinatedWriteV12(cs,discardRequest,gymRules);
assert.equal(discardPlan.plan.nextPayload.active,null);
assert.deepEqual(discardPlan.plan.beforeActive,cs.moduleRead.payload.active);
assert.equal(discardPlan.requiresDurableRecovery,true);
assert.throws(()=>planCoordinatedWriteV12({...cs,legacyActiveAccountId:other},discardRequest,gymRules),/Sesión clásica/);
const entry=cs.moduleRead.payload.active.entries[0];
const replacement=cs.moduleRead.payload.library.find(e=>!cs.moduleRead.payload.active.entries.some(a=>a.exerciseId===e.id||a.name===e.name));
const substituteRequest={...cr,command:{type:'substitute',confirmed:true,entryId:entry.id,expectedExerciseId:entry.exerciseId,replacementExerciseId:replacement.id}};
const substitutePlan=planCoordinatedWriteV12(cs,substituteRequest,gymRules);
assert.equal(substitutePlan.plan.nextPayload.active.entries[0].exerciseId,replacement.id);
assert.equal(substitutePlan.requiresDurableRecovery,true);
assert.deepEqual(substitutePlan.plan.nextPayload.routines,cs.moduleRead.payload.routines);
const resetPlan=planCoordinatedWriteV12(cs,{...cr,command:{type:'resetRest',confirmed:true}},gymRules);
assert.deepEqual(resetPlan.plan.nextPayload.active,cs.moduleRead.payload.active);
assert.deepEqual(resetPlan.plan.nextPayload.rest,{end:0,paused:0});
const goalRead={accountId,date,revision:5,verified:true,goals:{calories:2000,protein:150,mealShares103:[10,35,20,35]},vacation:false};
const nc={...ns2,coordination,goalRead};
const ncr={...nr,kind:'nutrition-edit',operationId:'op-food',expectedCoordination,expectedModuleRevision:5,expectedGoalRevision:5,command:{type:'edit',fields:{kcal:210}}};
assert.equal(planCoordinatedWriteV12(nc,ncr,nutritionRules).plan.nextPayload.foods[0].kcal,210);
assert.throws(()=>planCoordinatedWriteV12({...nc,goalRead:{...goalRead,revision:6}},ncr,nutritionRules),/Metas/);
assert.throws(()=>planCoordinatedWriteV12({...nc,goalRead:{...goalRead,accountId:other}},ncr,nutritionRules),/Metas/);
const closeRules={...nutritionRules,coreRules:require('../../../../core105.js')};
const closeRequest={...ncr,kind:'nutrition-close',operationId:'op-close',confirmed:true,reviewedTotals:{intakeKcal:200,proteinG:5,intakeComplete:false}};
const closePlan=planCoordinatedWriteV12(nc,closeRequest,closeRules);
assert.equal(closePlan.plan.official.intakeComplete,true);
assert.equal(closePlan.requiresOfficialLocation,true);
assert.equal(closePlan.preconditions.goalRevision,5);
assert.equal(closePlan.canCommit,false);
assert.throws(()=>planCoordinatedWriteV12({...nc,coordination:{...coordination,moduleVaultRevision:13}},closeRequest,closeRules),/revisión coordinada/);
assert.equal(nc.moduleRead.payload.foods[0].kcal,200);
console.log('Coordinated synthetic proposals: both vault revisions, writer epoch, scoped parity, goals and closure; never executable PASS');


// Lost-response examples: no automatic retry, even without a receipt.
const receiptFixture={synthetic:true,operationId:coordinated.operationId,accountId,outcome:'applied',proposal:structuredClone(coordinated)};
const rbFixture={synthetic:true,accountId,date,...coordinated.preconditions,moduleRevision:4,moduleVaultRevision:13,payload:structuredClone(coordinated.plan.nextPayload)};
const evidence={synthetic:true,receipt:receiptFixture,readback:rbFixture};
const outcomeBefore=JSON.stringify({coordinated,evidence});
const inspect=e=>inspectSyntheticOperationOutcomeV12(coordinated,e);
assert.deepEqual(inspect(evidence),{status:'synthetic-evidence-matches',autoRetry:false,canCommit:false,writePerformed:false,syntheticOnly:true});
for(const e of [null,{}, {...evidence,synthetic:false},{...evidence,receipt:null},{...evidence,readback:null},
 {...evidence,receipt:{...receiptFixture,operationId:'other'}},
 {...evidence,receipt:{...receiptFixture,accountId:other}},
 {...evidence,receipt:{...receiptFixture,outcome:'rejected'}},
 {...evidence,receipt:{...receiptFixture,proposal:{...coordinated,date:'2026-12-04'}}},
 {...evidence,readback:{...rbFixture,accountId:other}},
 {...evidence,readback:{...rbFixture,date:'2026-12-04'}},
 {...evidence,readback:{...rbFixture,moduleRevision:5}},
 {...evidence,readback:{...rbFixture,moduleVaultRevision:14}},
 {...evidence,readback:{...rbFixture,diaryVaultRevision:12}},
 {...evidence,readback:{...rbFixture,writerEpoch:2}},
 {...evidence,readback:{...rbFixture,payload:cs.moduleRead.payload}}]){
 assert.equal(inspect(e).status,'outcome-uncertain');
 assert.equal(inspect(e).autoRetry,false);
 assert.equal(inspect(e).writePerformed,false);
}
assert.equal(inspectSyntheticOperationOutcomeV12(closePlan,evidence).status,'unsupported-proposal');
const changedPlan=structuredClone(coordinated);
changedPlan.plan.nextPayload.active.entries[0].series[0].kg=99;
assert.equal(inspectSyntheticOperationOutcomeV12(changedPlan,evidence).status,'outcome-uncertain');
const editPlan=planCoordinatedWriteV12(nc,ncr,nutritionRules);
const editEvidence={synthetic:true,receipt:{synthetic:true,accountId,operationId:editPlan.operationId,outcome:'applied',proposal:structuredClone(editPlan)},
 readback:{synthetic:true,accountId,date,...editPlan.preconditions,moduleRevision:6,moduleVaultRevision:13,payload:structuredClone(editPlan.plan.nextPayload)}};
assert.equal(inspectSyntheticOperationOutcomeV12(editPlan,editEvidence).status,'synthetic-evidence-matches');
assert.equal(inspectSyntheticOperationOutcomeV12(editPlan,{...editEvidence,readback:{...editEvidence.readback,goalRevision:6}}).status,'outcome-uncertain');
assert.equal(JSON.stringify({coordinated,evidence}),outcomeBefore);
console.log('Synthetic operation outcome: exact receipt/readback, same ID different content, uncertain response, no retries or commits PASS');
