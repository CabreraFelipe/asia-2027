import assert from 'node:assert/strict';
import {inspectLegacy88} from '../dist/assets/v11.42/migration88.mjs';
import {readFileSync} from 'node:fs';
import {patchCardioGymV12} from './patch-cardio-order-v12.mjs';
const d={body:{},diet:{},work:{'2026-12-01_0':{ex:{Prueba:[{kg:20,reps:8,done:true}]},cardioMin:'12'}},settings:{}};
const k='2026-12-01_0',before=JSON.stringify(d);inspectLegacy88(d);assert.equal(JSON.stringify(d),before);
for(const order of ['before','after','none']){const x=structuredClone(d);x.work[k].cardioOrderV12=order;const raw=JSON.stringify(x);inspectLegacy88(x);assert.equal(JSON.stringify(x),raw)}
for(const value of [null,'',false,'later',{},1]){const x=structuredClone(d);x.work[k].cardioOrderV12=value;assert.throws(()=>inspectLegacy88(x))}
const root=readFileSync('gym53.js','utf8'),compiled=readFileSync(new URL('../dist/assets/v11.42/diary/gym53.js',import.meta.url),'utf8');
assert.equal(compiled,patchCardioGymV12(root));assert.match(compiled,/phaseSaveV12/);assert.match(compiled,/a.cardioPhaseV12=phase904/);
const h=readFileSync(new URL('../dist/assets/v11.42/diary/index.html',import.meta.url),'utf8');assert.ok(!h.includes('<h3>Cardio posterior</h3>'));assert.match(h,/w.cardioOrderV12=cardioOrder/);
console.log('Cardio order: optional legacy-compatible schema, exact candidate patch and preserved historic records PASS');

assert.match(compiled,/if\(next!=='strength'&&running\(\)&&\(a.end\|\|a.paused!=null\)\)/,'Cerrar sin cardio debe gestionar descanso pendiente');

const G=globalThis.asiaGym826,S=globalThis.asiaSchedule829,entry={exercise:'Press banca con barra',sets:3,min:5,max:8,rest:120},routine={name:'Personal',entries:[entry],cardioPlanV12:'before'};
const s={goals101:{version:2,primary:'',items:[]},routines826:[routine,{...routine,name:'Sin cardio',cardioPlanV12:'none'},{name:'Antigua',entries:[entry]}]};
const mock={referenceAt:()=>false,planned:()=>4};assert.deepEqual(G.cardioDayV12(s,4,'2027-05-10',mock),{order:'before',planned:true});assert.deepEqual(G.cardioDayV12(s,4,'2027-05-11',{...mock,planned:()=>null}),{order:'before',planned:false});for(const slot of [0,5,6])assert.deepEqual(G.cardioDayV12(s,slot,'2027-05-10',mock),{order:'none',planned:false});
assert.deepEqual(G.cardioDayV12({},0,'2026-12-01',{referenceAt:()=>true,planned:()=>0}),{order:'after',planned:true});assert.equal(G.append({},routine).routines826[0].cardioPlanV12,'before');for(const v of [null,false,'bad'])assert.throws(()=>G.templates({routines826:[{...routine,cardioPlanV12:v}]}));assert.equal(G.nativeRows(s)[0].cardio,'Cardio previsto antes de fuerza');
console.log('Cardio defaults: validated routine version, scheduled day, manual day, legacy and no-cardio PASS');
