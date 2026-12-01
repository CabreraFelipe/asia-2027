import assert from 'node:assert/strict';
import {inspectLegacy88} from '../dist/assets/v11.42/migration88.mjs';
import '../dist/assets/v11.42/goals11993.js';
import {validateGym,seedGym,applyGym} from '../dist/assets/v11.42/gym84.mjs';
import {checksum84,encrypt84,decrypt84,empty84} from '../dist/assets/v11.42/model84.mjs';
import {MODULES} from '../dist/assets/v11.42/store84.mjs';
import {validatePayload} from '../dist/assets/v11.42/staging/source/V11.36-INTEGRACION/src/sync.mjs';
import '../../../../accounts106.js';
import {openStageReviewReceiptV12 as open} from '../src/metele-stage-receipt-v12.mjs';
const policy=globalThis.asiaAccounts106,E=globalThis.asiaExtras830;
const apis={inspectDiary:inspectLegacy88,goals:globalThis.asiaGoals101,schedule:globalThis.asiaSchedule829,running:globalThis.asiaRunning1174,sport:globalThis.asiaSport1177,reference:globalThis.asiaCore105.asia,validateGym,validatePayload,decrypt:decrypt84,checksum:checksum84};
const today='2026-12-01',cut='2027-03-08',accountId='acct_'+'a'.repeat(32);
const goal={id:'asia-2027',title:'Asia 2027',kind:'Peso corporal',target:'72 kg',motivation:'',start:'2026-11-16',deadline:cut,status:'Activa',closedOn:'',result:''};
const diary={body:{[today]:{weight:80}},diet:{[today]:{}},work:{},photos:{[today+'_Frente']:{date:today,view:'Frente',img:'data:image/png;base64,AAAA'}},settings:{goals101:{version:1,primary:goal.id,items:[goal]}}};
const payload={entries:[['asia2027-v1',JSON.stringify(diary)],['asia-coach-memory-v55',JSON.stringify({notes:['Sintético']})],['asia-theme-v4','light']],modules:Object.fromEntries(MODULES.map(k=>[k,k==='gym'?seedGym():k==='preferences'?empty84():{samples:[1,2]}]))};
const original={accountId,revisions:{local:1,modules:2,remote:3,gym:1},payload};
const context={originReviewed:true,backupReviewed:true,accountReviewed:true,classicIdle:true,syncIdle:true,coachIdle:true,notificationsReviewed:true};
const phrase='respaldo sintético de revisión',seal=(p=payload,id=accountId)=>encrypt84({format:'asia-v1136-sync-v1',accountId:id,payload:p},phrase);
const backup=await seal(),baseline=JSON.stringify(original);let live=structuredClone(original);
const args={readSnapshot:async()=>structuredClone(live),backup,passphrase:phrase,cut,today,context,apis,policy};
const review=await open(args),view=review.read();
assert.equal(view.backupMatchesReviewedPayload,true);assert.equal(view.review.state,'reviewable');assert.equal(view.canApply,false);assert.equal(view.sourceCaptureVerified,false);assert.equal(view.accountAuthenticationVerified,false);assert.equal(view.migrationAuthorized,false);
assert.ok(!Object.hasOwn(review,'apply'));assert.ok(!JSON.stringify(view).includes(accountId));assert.ok(!JSON.stringify(view).includes('Sintético'));assert.ok(!JSON.stringify(view).includes('data:image'));
view.review.cut='2027-03-09';assert.equal(review.read().review.cut,cut);assert.equal(await review.recheck({today,context}),true);
review.cancel();assert.throws(()=>review.read());await assert.rejects(()=>review.recheck({today,context}));
const mutateDiary=fn=>{const entry=live.payload.entries.find(x=>x[0]==='asia2027-v1'),d=JSON.parse(entry[1]);fn(d);entry[1]=JSON.stringify(d)};
const mutations=[
 ()=>live.accountId='acct_'+'b'.repeat(32),
 ...['local','modules','remote','gym'].map(k=>()=>live.revisions[k]++),
 ()=>mutateDiary(d=>d.body[today].weight=81),
 ()=>mutateDiary(d=>delete d.photos[today+'_Frente']),
 ()=>mutateDiary(d=>d.settings.goals101.items[0].target='74 kg'),
 ()=>live.payload.entries=live.payload.entries.filter(e=>e[0]!=='asia-coach-memory-v55'),
 ()=>live.payload.modules.visual.samples.push(3),
 ()=>delete live.payload.modules.simulator,
 ()=>live.payload.modules.gym=applyGym(live.payload.modules.gym,{type:'plan',id:'planned-test',routineId:live.payload.modules.gym.routines[0].id,date:cut},Date.parse(today))
];
for(const mutate of mutations){live=structuredClone(original);const r=await open(args);mutate();await assert.rejects(()=>r.recheck({today,context}));assert.throws(()=>r.read());live=structuredClone(original);await assert.rejects(()=>r.recheck({today,context}));}
live=structuredClone(original);
for(const next of [{today:'2026-12-02',context},{today,context:{...context,syncIdle:false}}]){const r=await open(args);await assert.rejects(()=>r.recheck(next));assert.throws(()=>r.read())}
await assert.rejects(()=>open({...args,context:{...context,backupReviewed:false}}));
await assert.rejects(()=>open({...args,passphrase:'frase sintética equivocada'}));
const other=await seal(payload,'acct_'+'c'.repeat(32));await assert.rejects(()=>open({...args,backup:other}));
const incomplete=structuredClone(payload);delete incomplete.modules.coach;const incompleteBackup=await seal(incomplete);await assert.rejects(()=>open({...args,backup:incompleteBackup}));
const malformed=await encrypt84({format:'unrelated',accountId,payload},phrase);await assert.rejects(()=>open({...args,backup:malformed}));
const bad=structuredClone(backup);bad.cipher=(bad.cipher[0]==='A'?'B':'A')+bad.cipher.slice(1);await assert.rejects(()=>open({...args,backup:bad}));
let calls=0;await assert.rejects(()=>open({...args,readSnapshot:async()=>{const s=structuredClone(original);if(++calls>1)s.revisions.local++;return s}}));assert.equal(calls,2);
const blocked=await open({...args,context:{...context,classicIdle:false}});assert.equal(blocked.read().review.state,'blocked');assert.equal(blocked.read().canApply,false);blocked.cancel();
const absent=structuredClone(original);delete absent.payload.modules.gym;absent.revisions.gym=0;const emptyGymBackup=await seal(absent.payload);const withoutGym=await open({...args,readSnapshot:async()=>absent,backup:emptyGymBackup});assert.equal(withoutGym.read().review.state,'reviewable');withoutGym.cancel();
const contradictory=structuredClone(absent);contradictory.revisions.gym=1;await assert.rejects(()=>open({...args,readSnapshot:async()=>contradictory,backup:emptyGymBackup}));
assert.equal(JSON.stringify(original),baseline);assert.equal(JSON.stringify(live),baseline);
console.log('Stage receipt: real encrypted backup, exact portable scope, all revision fences, invalidation, cancellation and no apply PASS');
