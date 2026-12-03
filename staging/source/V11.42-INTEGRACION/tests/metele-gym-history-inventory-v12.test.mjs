import assert from 'node:assert/strict';
import {seedGym,applyGym,validateGym} from '../../../../gym84.mjs';
import {inventoryGymHistoryV12} from '../src/metele-gym-history-inventory-v12.mjs';
let gym=seedGym();
const routineId=gym.routines[0].id;
gym=applyGym(gym,{type:'start',id:'session-a',routineId,date:'2026-11-25'},1000);
const entryId=gym.active.entries[0].id;
gym=applyGym(gym,{type:'set',entryId,index:0,values:{kg:60,reps:10,rir:2,done:true}},1100);
gym=applyGym(gym,{type:'finish'},1200);
gym=applyGym(gym,{type:'start',id:'session-active',routineId,date:'2026-12-03'},2000);
const diary={work:{
 '2026-11-25_0':{ex:{Unknown:[{kg:60,reps:10,done:true,rir828:2}]},pro826:structuredClone(gym.sessions[0]),durationSec:300},
 '2026-11-25_4':{ex:{'Ejercicio personalizado':[{kg:null,reps:null,done:false}]},effort43:{'Ejercicio personalizado':{technique:true}},cardioMin:12},
 '2026-11-28_15':{ex:{'Variante sin correspondencia':[{kg:20,reps:8,done:true}]},customExtension:{preserve:true}},
 'invalid-key':{ex:{}}
}};
const args={diary,gymRead:{revision:7,payload:gym},validateGym},before=JSON.stringify(args);
const result=inventoryGymHistoryV12(args);
assert.deepEqual(result.sourceCounts,{legacy:4,pro:1});
assert.deepEqual(result.legacy.map(x=>x.record),Object.values(diary.work));
assert.equal(result.legacy[2].slot,15);
assert.equal(result.legacy[3].day,null);
assert.equal(result.pro[0].record.entries[0].series[0].rir,2);
assert.deepEqual(result.active,gym.active);
assert.equal(result.links[0].kind,'snapshot-provenance');
assert.equal(result.chronology[0].needsReconciliation,true);
assert.deepEqual(result.chronology[0].legacyKeys,['2026-11-25_0','2026-11-25_4']);
assert.equal(result.combinedSessionCount,null);
assert.equal(JSON.stringify(args),before);
result.legacy[0].record.durationSec=999;
assert.equal(diary.work['2026-11-25_0'].durationSec,300);
const duplicate=structuredClone(diary);
duplicate.work['2026-11-26_0']={pro826:structuredClone(gym.sessions[0])};
assert.ok(inventoryGymHistoryV12({...args,diary:duplicate}).links.every(x=>x.kind==='requires-review'));
const altered=structuredClone(diary);
altered.work['2026-11-25_0'].pro826.name='Cambiado';
assert.equal(inventoryGymHistoryV12({...args,diary:altered}).links[0].kind,'requires-review');
assert.throws(()=>inventoryGymHistoryV12({...args,gymRead:{revision:0,payload:gym}}),/inicial/);
const empty=inventoryGymHistoryV12({diary:{},gymRead:{revision:0,payload:{}},validateGym});
assert.deepEqual(empty.sourceCounts,{legacy:0,pro:0});
assert.equal(empty.active,null);
assert.equal(empty.combinedSessionCount,null);
assert.throws(()=>inventoryGymHistoryV12({diary:{},validateGym}),/no verificable/);
console.log('Gym inventory: all slots, unknown records, explicit provenance, collisions, active session, absent vs unavailable, no writes PASS');
