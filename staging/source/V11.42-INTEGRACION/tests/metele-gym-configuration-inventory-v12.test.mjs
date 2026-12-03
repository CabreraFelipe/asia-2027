import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {seedGym,applyGym,validateGym} from '../../../../gym84.mjs';
import {inventoryGymConfigurationV12} from '../src/metele-gym-configuration-inventory-v12.mjs';
const require=createRequire(import.meta.url);
require('../../../../gym826.js');
const legacyRules=globalThis.asiaGym826,scheduleRules=require('../../../../schedule829.js');
const name='Remo prueba sintética',exercise={name,equipment:'Gimnasio completo',part:'upper',groups:['Espalda'],technique:'Referencia sintética',unilateral:false};
const routine={name:'Rutina prueba',entries:[{exercise:name,sets:3,min:8,max:12,rest:90}]};
const date='2026-12-03',key=date+'_4';
const programme={id:'prog-'+'a'.repeat(32),name:'Programa prueba',start:scheduleRules.programmeStart,end:scheduleRules.programmeStart,cancelled:false,objective:'Fuerza',equipment:'Gimnasio completo',minutes:60,days:[{weekday:1,slot:4},{weekday:3,slot:5}]};
const settings={exerciseLibrary104:[exercise],exercisePhotos104:{[name]:'data:image/jpeg;base64,AAAA'},routines826:[routine,{...routine,name:'Rutina 2'}],schedule829:[],programmes102:[programme],unrelated:{keep:true}};
const diary={settings,work:{[key]:{ex:{[name]:[{kg:30,reps:10,done:true}]}}}};
let gym=seedGym(),routineId=gym.routines[0].id;
gym=applyGym(gym,{type:'plan',id:'plan-a',routineId,date},1000);
gym=applyGym(gym,{type:'start',id:'active-a',routineId,date},2000);
gym=applyGym(gym,{type:'rest',seconds:90},2100);
const raw=JSON.stringify({key,start:0,index:0,end:0,paused:45,baseline:{ex:{}},cardioElapsed904:123,extension:{keep:true}});
const reads={localStorage:{status:'verified',raw},sessionStorage:{status:'verified',raw:null}};
const args={diary,gymRead:{revision:4,payload:gym},validateGym,legacyRules,scheduleRules,legacyActiveReads:reads};
const before=JSON.stringify({diary,gym,reads}),result=inventoryGymConfigurationV12(args);
for(const k of ['exerciseLibrary104','exercisePhotos104','routines826','schedule829','programmes102']){
 assert.equal(result.classic[k].status,'verified',k);
 assert.deepEqual(result.classic[k].raw,settings[k]);
}
assert.deepEqual(result.pro,gym);
assert.deepEqual(result.pro.rest,gym.rest);
assert.deepEqual(result.activeSources[0].record,JSON.parse(raw));
assert.equal(result.activeSources[1].status,'absent');
assert.ok(result.issues.some(x=>x.kind==='cross-model-active-conflict'));
assert.equal(result.activeReconciled,false);
assert.equal(JSON.stringify({diary,gym,reads}),before);
result.classic.exerciseLibrary104.raw[0].name='Edited';
assert.equal(settings.exerciseLibrary104[0].name,name);
result.pro.rest.end=0;
assert.notEqual(gym.rest.end,0);
const unavailable=inventoryGymConfigurationV12({...args,legacyActiveReads:undefined});
assert.ok(unavailable.activeSources.every(s=>s.status==='unavailable'));
const malformed=inventoryGymConfigurationV12({...args,legacyActiveReads:{localStorage:{status:'verified',raw:'broken-json'},sessionStorage:{status:'verified',raw:'null'}}});
assert.equal(malformed.activeSources[0].raw,'broken-json');
assert.equal(malformed.activeSources[0].status,'invalid');
assert.equal(malformed.activeSources[1].status,'stored-null');
const double=inventoryGymConfigurationV12({...args,legacyActiveReads:{localStorage:{status:'verified',raw},sessionStorage:{status:'verified',raw}}});
assert.ok(double.issues.some(x=>x.kind==='classic-active-multiple-sources'));
const bad=inventoryGymConfigurationV12({...args,diary:{...diary,settings:{...settings,exercisePhotos104:{[name]:'invalid'}}}});
assert.equal(bad.classic.exercisePhotos104.status,'invalid');
assert.deepEqual(bad.classic.exercisePhotos104.raw,{[name]:'invalid'});
const empty=inventoryGymConfigurationV12({...args,diary:{},gymRead:{revision:0,payload:{}},legacyActiveReads:{localStorage:{status:'verified',raw:null},sessionStorage:{status:'verified',raw:null}}});
assert.equal(empty.pro,null);
assert.ok(Object.values(empty.classic).every(s=>s.status==='absent'));
assert.ok(empty.activeSources.every(s=>s.status==='absent'));
assert.equal(empty.issues.length,0);
console.log('Gym configuration inventory: library, photos, programmes, routines, plan, rest, active source conflicts and unavailable reads PASS');


// Classic readers default null to an empty object/array. The inventory
// must distinguish an absent setting from an explicitly present null.
for(const key of ['exerciseLibrary104','exercisePhotos104','routines826','schedule829','programmes102']){
 const corruptSettings={...settings,[key]:null};
 const input={...args,diary:{...diary,settings:corruptSettings}};
 const baseline=JSON.stringify(input.diary);
 const inventory=inventoryGymConfigurationV12(input);
 assert.equal(inventory.classic[key].status,'invalid',key);
 assert.equal(inventory.classic[key].raw,null,key);
 assert.ok(inventory.issues.some(x=>x.kind==='configuration-invalid'&&x.key===key),key);
 assert.equal(JSON.stringify(input.diary),baseline);
}
const explicitEmpty=inventoryGymConfigurationV12({...args,diary:{settings:{exerciseLibrary104:[],exercisePhotos104:{},routines826:[],schedule829:[],programmes102:[]}}});
assert.ok(Object.values(explicitEmpty.classic).every(x=>x.status==='verified'));
assert.ok(Object.values(empty.classic).every(x=>x.status==='absent'));
console.log('Gym configuration: explicit null remains invalid; absent and verified empty are distinct PASS');
