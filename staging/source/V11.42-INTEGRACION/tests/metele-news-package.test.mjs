import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inspectLegacy88,makePortable88,readPortable88} from '../dist/assets/v11.42/migration88.mjs';
import {checksum84} from '../dist/assets/v11.42/model84.mjs';
import {validateMeteleNewsReadV12} from '../src/metele-news-v12.mjs';
import {createNewsReadAdapterV12} from '../src/metele-news-persistence-v12.mjs';
const root=new URL('../dist/',import.meta.url),read=rel=>readFileSync(new URL(rel,root),'utf8');
const shell=read('assets/v11.42/extras830.js');
assert.equal(read('assets/v11.42/diary/extras830.js'),shell);
assert.equal(read('server/extras830.js'),shell);
const original={body:{},diet:{},work:{},settings:{goals101:{version:2,primary:'',items:[]}}};
const pair={preferences:{revision:0,payload:{}},gym:{revision:0,payload:{}}},phrase='solo prueba sintética novedades';
let n=0;const check=x=>{assert.ok(x,'News package '+(n+1));n++};
check(typeof globalThis.asiaValidateMeteleNewsReadV12==='function');
check(inspectLegacy88(original).workouts===0&&!Object.hasOwn(original,'meteleNewsReadV12'));
for(const state of [undefined,{version:1,read:[]},{version:1,read:['news-retired','news-current']}]){
 const d=state===undefined?original:{...original,meteleNewsReadV12:state};
 const before=JSON.stringify(d);inspectLegacy88(d);
 check(JSON.stringify(d)===before);
 check(JSON.stringify(globalThis.asiaValidateMeteleNewsReadV12(state))===JSON.stringify(validateMeteleNewsReadV12(state)));
 const restored=await readPortable88(await makePortable88(d,pair,phrase),phrase);
 check(await checksum84(restored.legacy)===await checksum84(d));
 assert.deepEqual(restored.legacy,d);n++;
}
for(const state of [null,[],{version:2,read:[]},{version:1,read:['news-a','news-a']},{version:1,read:['https://bad.invalid']},{version:1,read:[],extra:true},{version:1,read:Array.from({length:2001},(_,i)=>'news-'+i)}]){
 assert.throws(()=>inspectLegacy88({...original,meteleNewsReadV12:state}));n++;
 assert.throws(()=>validateMeteleNewsReadV12(state));n++;
}
const accountId='acct_'+'a'.repeat(32),catalog=[{id:'news-current',date:'2026-12-01',version:'V12.0',kind:'guide',title:'Guía sintética',body:'Texto de prueba'}];
let snap={accountId,revision:1,proRevision:0,diary:JSON.stringify({...original,meteleNewsReadV12:{version:1,read:['news-retired']}})},writes=0;
const adapter=createNewsReadAdapterV12({catalog,accountId,canUse:()=>true,verify:async()=>{},validateDiary:inspectLegacy88,editing:{coachSnapshot:async()=>structuredClone(snap),commitCoachDiary:async(s,diary)=>{assert.deepEqual(s,snap);inspectLegacy88(JSON.parse(diary));writes++;snap={...s,revision:s.revision+1,diary};return structuredClone(snap)}}});
await adapter.refresh();const prior=adapter.readSnapshot();
check(await adapter.commitRead({expectedRevision:prior.revision,state:{version:1,read:['news-current','news-retired']}})===true);
check(writes===1&&adapter.readSnapshot().state.read.length===2);
const updated=JSON.parse(snap.diary);delete updated.meteleNewsReadV12;assert.deepEqual(updated,original);n++;
console.log('News package schema and encrypted portable roundtrip:',n,'checks passed');

import {METELE_NEWS_CATALOG_V12,calculateNewsReadV12} from '../dist/assets/v11.42/staging/source/V11.42-INTEGRACION/src/metele-news-catalog-v12.mjs';
import {createCoachCommit1184} from '../dist/assets/v11.42/staging/source/V11.42-INTEGRACION/src/coach-commit1184.mjs';
import {seedGym} from '../dist/assets/v11.42/gym84.mjs';
const command={selected:[METELE_NEWS_CATALOG_V12[0].id],view:{version:1,read:[METELE_NEWS_CATALOG_V12[0].id]}};
const beforeTyped=JSON.stringify(original);let typed={accountId,revision:1,proRevision:0,diary:beforeTyped},typedWrites=0;
const typedController=createCoachCommit1184({editing:{coachSnapshot:async()=>structuredClone(typed),moduleStore:{read:async()=>({revision:0,payload:seedGym()})},commitCoachDiary:async(s,diary)=>{assert.deepEqual(s,typed);typedWrites++;typed={...s,revision:s.revision+1,diary};return structuredClone(typed)}},verify:async()=>{},today:()=> '2026-12-01',canUse:()=>true});
await typedController.review('newsRead',command,beforeTyped);assert.equal(typedWrites,0);
await assert.rejects(()=>typedController.apply('newsRead',{...command,view:{version:1,read:[]}},beforeTyped));assert.equal(typedWrites,0);
await typedController.review('newsRead',command,beforeTyped);const saved=await typedController.apply('newsRead',command,beforeTyped);
assert.equal(typedWrites,1);assert.deepEqual(JSON.parse(saved.diary),calculateNewsReadV12(original,command));
await assert.rejects(()=>typedController.review('newsRead',command,saved.diary));
await assert.rejects(()=>typedController.review('newsRead',{selected:['news-unknown'],view:{version:1,read:['news-unknown']}},saved.diary));
console.log('News typed shared CAS: explicit review, tamper and duplicate guards PASS');
