import assert from 'node:assert/strict';
import {quickActionsV12} from '../src/metele-quick-actions-v12.mjs';
const args={unlocked:true,verified:true,enabled:true,preferred:['running','food','measurement'],available:['food','measurement','water','running','classic','pro'],active:'none'};
const before=JSON.stringify(args);
assert.deepEqual(quickActionsV12(args).map(x=>x.id),['running','food','measurement']);
assert.deepEqual(quickActionsV12({...args,preferred:[]}),[]);
assert.deepEqual(quickActionsV12({...args,available:['food']}),[{id:'food',route:'food',label:'Registrar comida',priority:false}]);
assert.deepEqual(quickActionsV12({...args,active:'classic'}),[{id:'resume-classic',route:'classic',label:'Continuar entrenamiento',priority:true}]);
assert.deepEqual(quickActionsV12({...args,active:'pro'}),[{id:'resume-pro',route:'pro',label:'Continuar entrenamiento',priority:true}]);
for(const changes of [{unlocked:false},{verified:false},{enabled:false},{active:'unknown'},{active:'conflict'},{active:'pro',available:['food']}])assert.deepEqual(quickActionsV12({...args,...changes}),[]);
assert.deepEqual(quickActionsV12(),[]);
assert.throws(()=>quickActionsV12({...args,preferred:['food','food']}),/inválidas/);
assert.throws(()=>quickActionsV12({...args,preferred:['hidden-route']}),/inválidas/);
assert.throws(()=>quickActionsV12({...args,active:'invalid'}),/inválido/);
assert.equal(JSON.stringify(args),before);
console.log('MET-007: explicit choices, new/disabled/locked account, active training, ambiguous sources, route availability and immutability PASS');

const {quickTrainingStateV12,invokeQuickActionV12}=await import('../src/metele-quick-actions-v12.mjs');
const ready={proReady:true,proActive:false,classicSession:false,classicTimer:false};
assert.equal(quickTrainingStateV12(ready),'none');
assert.equal(quickTrainingStateV12({...ready,classicTimer:true}),'classic');
assert.equal(quickTrainingStateV12({...ready,proActive:true}),'pro');
assert.equal(quickTrainingStateV12({...ready,proActive:true,classicSession:true}),'conflict');
assert.equal(quickTrainingStateV12({...ready,proReady:false}),'unknown');
assert.equal(quickTrainingStateV12({...ready,classicTimer:undefined}),'unknown');
const rendered={...args,scope:'synthetic-a'},calls=[];
const invoke=(next,actionId='food',routes={food:()=>{calls.push('food');return true}})=>invokeQuickActionV12({actionId,renderedContext:rendered,readContext:()=>next,routes});
for(const delta of [{scope:'synthetic-b'},{unlocked:false},{verified:false},{enabled:false},{preferred:['measurement']},{available:['measurement']},{active:'classic'}]){
 assert.equal(invoke({...rendered,...delta}).opened,false);
}
assert.equal(calls.length,0);
assert.deepEqual(invoke(rendered),{opened:true,reason:null});
assert.deepEqual(calls,['food']);
assert.equal(invoke(rendered,'food',{food:()=>false}).opened,false);
assert.equal(invoke(rendered,'food',{food:()=>undefined}).opened,false);
assert.equal(invoke(rendered,'running',{food:()=>{throw Error('wrong route')}}).opened,false);
assert.deepEqual(calls,['food']);
console.log('MET-007 dispatch: verified scope, stale preference/session rejection, cancellation and no fallback PASS');

 // An action must originate from a view that was already verified and unlocked.
 // A later unlock cannot authorize a callback from an ineligible render.
 for(const flags of [{unlocked:false},{verified:false},{unlocked:undefined},{verified:undefined}]){
  let reads=0,opens=0;
  const rejected=invokeQuickActionV12({actionId:'food',renderedContext:{...rendered,...flags},readContext:()=>{reads++;return rendered;},routes:{food:()=>{opens++;return true;}}});
  assert.deepEqual(rejected,{opened:false,reason:'unverified'});
  assert.equal(reads,0);
  assert.equal(opens,0);
 }
