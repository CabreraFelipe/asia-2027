import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {seedGym,applyGym,validateGym,cardioChoice84V12,sessionMetrics} from '../dist/assets/v11.42/gym84.mjs';
import {patchProCoreV12,patchProLabV12} from './patch-pro-cardio-v12.mjs';
import {reconcileGym1165} from '../dist/assets/v11.42/staging/source/V11.42-INTEGRACION/src/recovery-apply1162.mjs';
const date='2027-04-05',now=Date.parse(date+'T12:00:00Z'),seed=seedGym(),copy=structuredClone;
const r={...copy(seed.routines[0]),id:'test-routine-cardio',name:'Fuerza y cardio',cardioPlanV12:'before'};
let state=applyGym(seed,{type:'routine',routine:r},now);
const other=applyGym(state,{type:'routine',routine:{...r,id:'test-no-cardio',cardioPlanV12:'none'}},now);
assert.deepEqual(cardioChoice84V12(other,r.id,date),{eligible:false,order:'none'});
const start=(x,order)=>applyGym(x,{type:'start',id:'test-session',date,routineId:r.id,...(order===undefined?{}:{cardioOrderV12:order})},now);
assert.throws(()=>start(other,'before'));assert.ok(!Object.hasOwn(start(other).active,'cardioV12'));
const original=applyGym(seed,{type:'start',id:'original-test',date,routineId:seed.routines[0].id},now);
assert.ok(!Object.hasOwn(original.active,'cardioV12'));
state=applyGym(state,{type:'plan',id:'test-plan',date,routineId:r.id},now);
assert.deepEqual(cardioChoice84V12(state,r.id,date),{eligible:true,order:'before'});
assert.deepEqual(cardioChoice84V12(state,r.id,'2027-04-06'),{eligible:false,order:'none'});
const plannedNone=applyGym(other,{type:'plan',id:'none-plan',date,routineId:'test-no-cardio'},now);
assert.deepEqual(cardioChoice84V12(plannedNone,'test-no-cardio',date),{eligible:false,order:'none'});
assert.throws(()=>applyGym(plannedNone,{type:'start',id:'invalid-choice',date,routineId:'test-no-cardio',cardioOrderV12:'after'},now));
const baseline=JSON.stringify(state);
const set=(x)=>applyGym(x,{type:'set',entryId:x.active.entries[0].id,index:0,values:{kg:25,reps:8,done:true}},now+2000);
const finish=x=>applyGym(x,{type:'finish'},now+10000);
const record=(x,minutes)=>applyGym(x,{type:'cardioRecordV12',minutes},now+1000);
let before=start(state);assert.deepEqual(before.active.cardioV12,{order:'before',phase:'cardio',minutes:null});assert.throws(()=>set(before));assert.throws(()=>finish(before));assert.throws(()=>applyGym(before,{type:'rest',seconds:60},now));assert.throws(()=>record(before,0));assert.throws(()=>record(before,361));assert.throws(()=>record(before,undefined));
before=record(before,12);assert.equal(before.active.cardioV12.phase,'strength');assert.throws(()=>record(before,13));before=finish(set(before));assert.equal(before.sessions[0].cardioV12.minutes,12);assert.equal(before.sessions[0].cardioV12.order,'before');assert.equal(sessionMetrics(before.sessions[0]).sets,1);
let after=start(state,'after');assert.equal(after.active.cardioV12.phase,'strength');assert.throws(()=>record(after,10));assert.throws(()=>applyGym(after,{type:'cardioBeginV12'},now));after=set(after);assert.throws(()=>finish(after));assert.ok(after.rest.end>0);after=applyGym(after,{type:'cardioBeginV12'},now+3000);assert.deepEqual(after.rest,{end:0,paused:0});assert.throws(()=>set(after));assert.throws(()=>finish(after));after=record(after,18);assert.equal(after.active.cardioV12.phase,'close');after=finish(after);assert.equal(after.sessions[0].cardioV12.minutes,18);
let none=start(state,'none');assert.deepEqual(none.active.cardioV12,{order:'none',phase:'strength',minutes:null});none=finish(set(none));assert.equal(none.sessions[0].cardioV12.minutes,null);
let skipped=record(start(state),null);skipped=finish(set(skipped));assert.equal(skipped.sessions[0].cardioV12.minutes,null);assert.equal(skipped.sessions[0].cardioV12.order,'before');
const discarded=applyGym(start(state),{type:'discard'},now);assert.deepEqual(discarded,state);
assert.equal(JSON.stringify(state),baseline);assert.equal(state.routines.at(-1).cardioPlanV12,'before');assert.equal(start(state).active.cardioV12.order,'before');
const ambiguous=applyGym(state,{type:'plan',id:'another-plan',date,routineId:r.id},now);assert.throws(()=>start(ambiguous));
for(const bad of [null,'sometimes',true])assert.throws(()=>applyGym(state,{type:'routine',routine:{...r,cardioPlanV12:bad}},now));
for(const change of [{minutes:0},{minutes:361},{phase:'cardio'},{order:'none'},{extra:1}]){
 const invalid=copy(before);Object.assign(invalid.sessions[0].cardioV12,change);assert.throws(()=>validateGym(invalid));
}
assert.deepEqual(validateGym(copy(seed)),seed);assert.deepEqual(validateGym(copy(before)),before);
const merged=reconcileGym1165(state,before,state);assert.deepEqual(merged.conflicts,[]);assert.equal(merged.value.sessions[0].cardioV12.minutes,12);assert.equal(merged.value.routines.at(-1).cardioPlanV12,'before');
const root=readFileSync('gym84.mjs','utf8'),lab=readFileSync('gym84_lab.mjs','utf8');
for(const prefix of ['../dist/assets/v11.42/','../dist/assets/v11.42/diary/','../dist/server/']){
 assert.equal(readFileSync(new URL(prefix+'gym84.mjs',import.meta.url),'utf8'),patchProCoreV12(root));assert.equal(readFileSync(new URL(prefix+'gym84_lab.mjs',import.meta.url),'utf8'),patchProLabV12(lab));
}
console.log('Gym84 cardio: routine defaults, planned day only, per-session override, order gates, actual minutes, no fictional logs, legacy/recovery and packaged parity PASS');
