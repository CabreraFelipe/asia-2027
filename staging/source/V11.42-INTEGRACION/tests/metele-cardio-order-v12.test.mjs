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
