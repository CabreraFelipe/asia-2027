import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {weeklyRecoveryV12} from '../src/metele-weekly-recovery-v12.mjs';
const require=createRequire(import.meta.url),recoveryApi=require('../../../../recovery819.js');
const end='2026-12-06',today='2026-12-07',diet={};
for(let i=0;i<14;i++){
 const d=new Date(Date.parse(end)-i*86400000).toISOString().slice(0,10);
 diet[d]={sleep:i<7?'7.5':'7',recovery:i<7?'4':'3',fatigue43:i<7?'2':'3'};
}
diet[today]={sleep:'20',recovery:'5',fatigue43:'1'};
const diary={diet},before=JSON.stringify(diary);
const run=d=>weeklyRecoveryV12({diary:d,end,today,recoveryApi});
const result=run(diary);
assert.equal(result.current.from,'2026-11-30');
assert.equal(result.previous.from,'2026-11-23');
assert.equal(result.previous.to,'2026-11-29');
assert.deepEqual(result.current.metrics.sleep,{days:7,mean:7.5});
assert.equal(result.comparison.sleep.delta,.5);
assert.equal(result.comparison.recovery.delta,1);
assert.equal(result.comparison.fatigue.delta,-1);
const partial=structuredClone(diary);
delete partial.diet[end].sleep;
partial.diet[end].fatigue43='3.5';
partial.diet['2026-11-29'].recovery='9';
const x=run(partial);
assert.equal(x.current.metrics.sleep.days,6);
assert.equal(x.current.metrics.fatigue.days,6);
assert.equal(x.previous.metrics.recovery.days,6);
for(const k of ['sleep','recovery','fatigue'])assert.equal(x.comparison[k].delta,null);
const empty=run({});assert.deepEqual(empty.current.metrics.sleep,{days:0,mean:null});
assert.equal(empty.descriptiveOnly,true);
assert.throws(()=>weeklyRecoveryV12({diary,end:today,today,recoveryApi}),/cerrada/);
assert.throws(()=>weeklyRecoveryV12({diary,end,today}),/no disponible/);
assert.equal(JSON.stringify(diary),before);
console.log('Weekly recovery: native rules, full-coverage comparison, invalid and missing records, no today or writes PASS');

const {readFileSync}=await import('node:fs');
const {runInNewContext}=await import('node:vm');
const {weeklyRecoverySourceV12}=await import('./weekly-recovery-source-v12.mjs');
const {recoveryComparisonRowsV12}=await import('../src/metele-weekly-recovery-v12.mjs');
const source=weeklyRecoverySourceV12(readFileSync(new URL('../../../../recovery819.js',import.meta.url),'utf8'),readFileSync(new URL('../src/metele-weekly-recovery-v12.mjs',import.meta.url),'utf8'));
const formatted=recoveryComparisonRowsV12(result,(v,n)=>v.toFixed(n));
assert.ok(formatted[0][1].includes('Cambio: +0.5 h'));
assert.ok(formatted[2][1].includes('Cambio: -1.0 /5'));
const packaged=runInNewContext(source+'\nweeklyRecoveryEngineV12.weeklyRecoveryV12({diary,end,today,recoveryApi:weeklyRecoveryNativeV12});',{diary,end,today});
assert.equal(JSON.stringify(packaged),JSON.stringify(result));
assert.ok(recoveryComparisonRowsV12(x,(v,n)=>v.toFixed(n)).every(row=>row[1].includes('No comparable: cobertura incompleta')));
assert.throws(()=>weeklyRecoverySourceV12('missing','missing'),/Marcadores/);
console.log('Weekly recovery: identical packaged calculation and coverage-aware report rows PASS');

function checkRecoveryPrecision(weeklyRecoveryV12,recoveryComparisonRowsV12,recoveryApi,assert){
 const end='2026-12-06',today='2026-12-07',diet={};
 for(let i=0;i<14;i++){const date=new Date(Date.parse(end)-i*86400000).toISOString().slice(0,10);diet[date]={sleep:i<7?'7.02':'7',recovery:'3',fatigue43:i<7?'2':'3'};}
 const diary={diet},before=JSON.stringify(diary),fmt=(v,n)=>v.toFixed(n),read=()=>weeklyRecoveryV12({diary,end,today,recoveryApi}),rows=()=>recoveryComparisonRowsV12(read(),fmt);
 let result=rows();
 assert.match(result[0][1],/Aumento inferior a 0.05 h/);
 assert.match(result[1][1],/Sin cambio registrado/);
 assert.match(result[2][1],/Cambio: -1.0 \/5/);
 assert.equal(JSON.stringify(diary),before);
 for(const [d,record] of Object.entries(diet))if(d>='2026-11-30')record.sleep='6.98';
 assert.match(rows()[0][1],/Descenso inferior a 0.05 h/);
 diet[end].sleep='0';
 assert.equal(read().current.metrics.sleep.days,7);
 assert.ok(read().current.metrics.sleep.mean>0);
 delete diet[end].sleep;
 assert.equal(read().current.metrics.sleep.days,6);
 assert.match(rows()[0][1],/No comparable: cobertura incompleta/);
 assert.match(rows()[0][1],/6\/7 días/);
 for(const record of Object.values(diet))delete record.sleep;
 assert.match(rows()[0][1],/Sin registros \(0\/7 días\)/);
 assert.match(rows()[0][1],/No comparable/);
}

checkRecoveryPrecision(weeklyRecoveryV12,recoveryComparisonRowsV12,recoveryApi,assert);
 // Identical weekly sleep measurements in a different order must not show a change
 // caused solely by floating-point rounding.
 {
 const hours=[6.1,8.2,7.3,9.4,5.5,7.6,8.7],diet={};
 for(let i=0;i<14;i++){const date=new Date(Date.parse(end)-i*86400000).toISOString().slice(0,10);diet[date]={sleep:String(i<7?hours[i]:hours[13-i])};}
 const report=weeklyRecoveryV12({diary:{diet},end,today,recoveryApi});
 assert.ok(Math.abs(report.comparison.sleep.delta)<=Number.EPSILON*24*4);
 assert.match(recoveryComparisonRowsV12(report,(v,n)=>v.toFixed(n))[0][1],/Sin cambio registrado/);
 const date=end;diet[date].sleep='6.100001';
 const changed=weeklyRecoveryV12({diary:{diet},end,today,recoveryApi});
 assert.match(recoveryComparisonRowsV12(changed,(v,n)=>v.toFixed(n))[0][1],/Aumento inferior/);
 }

console.log('Weekly recovery display: small differences, exact equality, valid zero and missing coverage PASS');
