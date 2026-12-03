import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {seedGym,applyGym,validateGym} from '../../../../gym84.mjs';
import {planFinalizedGymEditV12,planCoordinatedWriteV12} from '../src/metele-single-writer-plan-v12.mjs';
const require=createRequire(import.meta.url);
require('../../../../gym826.js');
const rules={applyGym,validateGym,legacyRules:globalThis.asiaGym826,scheduleRules:require('../../../../schedule829.js')};
const accountId='acct_'+'a'.repeat(32),date='2026-12-03';
let gym=seedGym();
gym=applyGym(gym,{type:'start',id:'session-a',routineId:'original-0',date},1000);
const entryId=gym.active.entries[0].id;
gym=applyGym(gym,{type:'set',entryId,index:0,values:{kg:50,reps:10,rir:2,done:true}},1100);
gym=applyGym(gym,{type:'finish'},601000);
gym=applyGym(gym,{type:'watchLink',id:'session-a',watchId:'watch-a'},602000);
gym.sessions[0].extension={cardioMin:12,keep:true};
gym.sessions[0].entries[0].series[0].extension={keep:true};
const diaryRead={accountId,revision:3,payload:{}};
const snapshot={diaryRead,moduleRead:{accountId,name:'gym',revision:4,payload:gym},legacyActiveAccountId:accountId,
 legacyActiveReads:{localStorage:{status:'verified',raw:null},sessionStorage:{status:'verified',raw:null}}};
const request={accountId,expectedDiaryRevision:3,expectedModuleRevision:4,date,recordId:'session-a',now:700000,
 command:{type:'editSeries',confirmed:true,entryId,index:0,values:{kg:55,rir:1}}};
const before=JSON.stringify({snapshot,request}),result=planFinalizedGymEditV12(snapshot,request,rules);
assert.equal(result.writePerformed,false);
assert.equal(result.requiresCutoverGate,true);
assert.equal(result.requiresHistoryBackup,true);
assert.deepEqual(result.beforeRecord,gym.sessions[0]);
assert.equal(result.nextPayload.sessions[0].entries[0].series[0].kg,55);
assert.equal(result.nextPayload.sessions[0].entries[0].series[0].rir,1);
assert.deepEqual(result.nextPayload.sessions[0].entries[0].series[0].extension,{keep:true});
assert.deepEqual(result.nextPayload.sessions[0].extension,gym.sessions[0].extension);
assert.equal(result.nextPayload.sessions[0].finish,601000);
assert.equal(result.nextPayload.sessions[0].watchId84,'watch-a');
assert.deepEqual(result.nextPayload.rest,gym.rest);
assert.equal(JSON.stringify({snapshot,request}),before);
const detail=planFinalizedGymEditV12(snapshot,{...request,command:{type:'editDetail',confirmed:true,entryId,values:{note:'Nota corregida'}}},rules);
assert.equal(detail.nextPayload.sessions[0].entries[0].note,'Nota corregida');
assert.equal(detail.nextPayload.sessions[0].entries[0].series[0].kg,50);
const unlink=planFinalizedGymEditV12(snapshot,{...request,command:{type:'unlinkWatch',confirmed:true,expectedWatchId:'watch-a'}},rules);
assert.equal(unlink.nextPayload.sessions[0].watchId84,undefined);
assert.equal(unlink.beforeRecord.watchId84,'watch-a');
assert.throws(()=>planFinalizedGymEditV12(snapshot,{...request,command:{...request.command,confirmed:false}},rules),/confirmación/);
assert.throws(()=>planFinalizedGymEditV12(snapshot,{...request,expectedModuleRevision:3},rules),/revisión/);
assert.throws(()=>planFinalizedGymEditV12(snapshot,{...request,command:{...request.command,values:{kind:'warmup'}}},rules),/Campos/);
assert.throws(()=>planFinalizedGymEditV12(snapshot,{...request,command:{...request.command,values:{done:false}}},rules),/serie efectiva/);
assert.throws(()=>planFinalizedGymEditV12(snapshot,{...request,command:{...request.command,values:{kg:-1}}},rules),/Serie inválida/);
assert.throws(()=>planFinalizedGymEditV12(snapshot,{...request,command:{type:'unlinkWatch',confirmed:true,expectedWatchId:'other'}},rules),/cambió/);
const conflict={...snapshot,diaryRead:{...diaryRead,payload:{work:{'2026-12-02_0':{watchId43:'watch-a'}}}}};
assert.throws(()=>planFinalizedGymEditV12(conflict,request,rules),/conciliación/);
const marker={...snapshot,diaryRead:{...diaryRead,payload:{work:{'2026-12-02_0':{pro826:{id:'session-a'}}}}}};
assert.throws(()=>planFinalizedGymEditV12(marker,request,rules),/conciliación/);
const active=applyGym(gym,{type:'start',id:'session-b',routineId:'original-1',date:'2026-12-04'},800000);
assert.throws(()=>planFinalizedGymEditV12({...snapshot,moduleRead:{...snapshot.moduleRead,payload:active}},request,rules),/sesión activa/);
console.log('Finalized Gym edit proposals: identity, series, RIR, notes, watch unlink, recovery baseline and no writes PASS');


// A coordinated historical edit must retain the exact previous session,
// even when the new proposal is otherwise valid. These are synthetic
// precondition tests, not a transactional writer or a recovery receipt.
const expectedCoordination={diaryVaultRevision:11,moduleVaultRevision:12,writerEpoch:1};
const coordination={...expectedCoordination,synthetic:true,accountId,writerMode:'pro-only'};
const coordinatedSnapshot={...snapshot,coordination};
const coordinatedRequest={...request,kind:'gym-history',operationId:'history-edit-a',expectedCoordination};
const frozenInput=JSON.stringify({coordinatedSnapshot,coordinatedRequest});
const historical=planCoordinatedWriteV12(coordinatedSnapshot,coordinatedRequest,rules);
assert.equal(historical.operationId,'history-edit-a');
assert.equal(historical.requiresAtomicRevalidation,true);
assert.equal(historical.requiresDurableRecovery,true);
assert.equal(historical.canCommit,false);
assert.equal(historical.writePerformed,false);
assert.deepEqual(historical.plan.beforeRecord,gym.sessions[0]);
assert.deepEqual(historical.plan.nextPayload,result.nextPayload);
assert.deepEqual(historical.preconditions,{diaryRevision:3,moduleRevision:4,module:'gym',...expectedCoordination,goalRevision:null});
for(const k of Object.keys(expectedCoordination)){
 assert.throws(()=>planCoordinatedWriteV12({...coordinatedSnapshot,coordination:{...coordination,[k]:coordination[k]+1}},coordinatedRequest,rules),/revisión coordinada/);
}
assert.throws(()=>planCoordinatedWriteV12({...coordinatedSnapshot,diaryRead:{...diaryRead,revision:4}},coordinatedRequest,rules),/revisión/);
assert.throws(()=>planCoordinatedWriteV12({...coordinatedSnapshot,moduleRead:{...snapshot.moduleRead,revision:5}},coordinatedRequest,rules),/revisión/);
assert.throws(()=>planCoordinatedWriteV12({...conflict,coordination},coordinatedRequest,rules),/conciliación/);
const other='acct_'+'b'.repeat(32);
assert.throws(()=>planCoordinatedWriteV12({...coordinatedSnapshot,moduleRead:{...snapshot.moduleRead,accountId:other}},coordinatedRequest,rules),/Cuenta/);
const unlinkCoordinated=planCoordinatedWriteV12(coordinatedSnapshot,{...coordinatedRequest,operationId:'history-unlink-a',command:{type:'unlinkWatch',confirmed:true,expectedWatchId:'watch-a'}},rules);
assert.equal(unlinkCoordinated.requiresDurableRecovery,true);
assert.equal(unlinkCoordinated.plan.beforeRecord.watchId84,'watch-a');
assert.equal(unlinkCoordinated.plan.nextPayload.sessions[0].watchId84,undefined);
assert.equal(unlinkCoordinated.canCommit,false);
historical.plan.beforeRecord.entries[0].series[0].kg=0;
assert.equal(gym.sessions[0].entries[0].series[0].kg,50);
assert.equal(JSON.stringify({coordinatedSnapshot,coordinatedRequest}),frozenInput);
console.log('Coordinated Gym historical edit: exact recovery baseline, account and vault conflicts, watch unlink, no writes PASS');
