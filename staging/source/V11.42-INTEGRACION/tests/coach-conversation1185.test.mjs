import {fileURLToPath as meteleLocalFileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {createConversation1185,sampleReply} from '../src/coach-conversation1185.mjs';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
const dir=meteleLocalFileURLToPath(new URL('../dist/assets/v11.42/diary/',import.meta.url)),ctx=createContext({module:{exports:{}}});
for(const n of ['core105.js','extras830.js','gym826.js','schedule829.js','training102.js','coach-context1181.js']){ctx.module.exports={};runInContext(readFileSync(dir+n,'utf8'),ctx,{filename:n});}
const plain=x=>JSON.parse(JSON.stringify(x)),today='2026-11-26',date='2026-12-01',pid='prog-'+'a'.repeat(32),id='coachchange-'+'b'.repeat(32),api={A:ctx.asiaCoachActions1179,Gym:ctx.asiaGym826,S:ctx.asiaSchedule829,T:ctx.asiaTraining102,R:ctx.asiaRunning1174,Sport:ctx.asiaSport1177};
const original={body:{'2026-11-20':{weight:80}},diet:{},work:{'2026-11-24_4':{ex:{}}},photos:{},journal96:{'2026-11-20':'No enviar'},settings:{goals101:{version:2,primary:'',items:[]},personalCalendar1173:today,routines826:[{name:'Rutina previa',entries:[{exercise:'Press banca con barra',sets:3,min:8,max:10,rest:90},{exercise:'Remo con pecho apoyado',sets:2,min:8,max:10,rest:90}]},{name:'Otra rutina',entries:[{exercise:'Sentadilla con barra',sets:3,min:8,max:10,rest:90}]}],programmes102:[{id:pid,name:'Mi programa',start:today,end:'2026-12-15',objective:'Fuerza',equipment:'Gimnasio completo',minutes:60,days:[{weekday:2,slot:4},{weekday:4,slot:5}],cancelled:false}]}};
let data=original,disk=JSON.stringify(data),pending=null,writes=0,clock=1;
const persist={async review(kind,p){assert.equal(kind,'strength');pending=JSON.stringify(p)},async apply(kind,p,next){assert.equal(kind,'strength');assert.equal(pending,JSON.stringify(p));data=plain(next);disk=JSON.stringify(data);writes++;return {localOnly:true,revision:writes}},discard(){pending=null}};
const factory=(transport=null,allowSynthetic=true)=>createConversation1185({context:ctx.asiaCoachContext1181,api,getState:()=>({data,disk,today,busy:false}),persist,newId:()=>id,transport,allowSynthetic,now:()=>clock});
const selection={day:date,scope:'future',question:'Prueba de flujo local',goal:'Fuerza',availableExercises:[]};
const c=factory(),v=c.prepare(selection);assert.equal(v.providerAvailable,false);assert.ok(!JSON.stringify(v.payload).includes(pid));assert.ok(!JSON.stringify(v.payload).includes('No enviar'));await assert.rejects(()=>c.send(v,false,'synthetic'));await assert.rejects(()=>c.send(v,true,'provider'));assert.equal(writes,0);
const r=await c.send(v,true,'synthetic');assert.equal(r.source,'synthetic');assert.equal(r.reply.kind,'proposal');assert.equal(writes,0);await assert.rejects(()=>c.review(r.edited,false));const review=await c.review([{...r.edited[0],at:0}],true);assert.equal(review.proposal.after.entries[0].exercise,'Remo con pecho apoyado');assert.equal(writes,0);c.discard();assert.equal(writes,0);assert.equal(disk,JSON.stringify(original));
const v2=c.prepare(selection),r2=await c.send(v2,true,'synthetic'),p2=await c.review(r2.edited,true);await assert.rejects(()=>c.apply({...p2,proposal:{...p2.proposal,dates:[]}},true));assert.equal(writes,0);await c.apply(p2,true);assert.equal(writes,1);assert.deepEqual(data.work,original.work);assert.deepEqual(data.journal96,original.journal96);assert.deepEqual(data.settings.routines826.slice(0,2),original.settings.routines826);await assert.rejects(()=>c.apply(p2,true));
const expired=factory(),x=expired.prepare(selection);clock+=120001;await assert.rejects(()=>expired.send(x,true,'synthetic'));assert.equal(writes,1);
const disabled=factory(null,false),d=disabled.prepare(selection);await assert.rejects(()=>disabled.send(d,true,'synthetic'));
const answer=sampleReply({...v.payload,routine:[v.payload.routine[0]]});assert.equal(answer.kind,'clarify');
const real=factory({available:()=>true,preview:input=>({payload:input,expiresAt:clock+120000}),async send(review,consent){assert.equal(consent,true);return {input:review.payload,reply:{kind:'clarify',answer:'Falta información',questions:['¿Qué material tenés?'],operations:[]},expiresAt:review.expiresAt}},async take(x){return x},discard(){}},false);const rv=real.prepare(selection);assert.equal(rv.providerAvailable,true);const response=await real.send(rv,true,'provider');assert.equal(response.source,'provider');assert.equal(response.reply.kind,'clarify');assert.equal(writes,1);real.discard();
console.log('Coach conversation: explicit synthetic mode, exact consent, edited operations, reject/apply, expiry, data minimization and history PASS');

// Fresh independent fixture: the successful earlier commit removed one exercise.
data=plain(original);disk=JSON.stringify(data);pending=null;
const stale=factory();const sv=stale.prepare(selection);clock+=120001;
await assert.rejects(()=>stale.send(sv,true,'synthetic'));assert.equal(stale.view().phase,'idle');assert.equal(stale.view().payload,null);
const applyStale=factory(),av=applyStale.prepare(selection),ar=await applyStale.send(av,true,'synthetic'),ap=await applyStale.review(ar.edited,true);
const savedDisk=disk;disk='changed';await assert.rejects(()=>applyStale.apply(ap,true));assert.equal(applyStale.view().phase,'idle');assert.equal(pending,null);assert.equal(writes,1);disk=savedDisk;
const reviewStale=factory(),vv=reviewStale.prepare(selection),rr=await reviewStale.send(vv,true,'synthetic');
clock+=120001;await assert.rejects(()=>reviewStale.review(rr.edited,true));assert.equal(reviewStale.view().phase,'idle');assert.equal(pending,null);
let releaseAnswer;
const late=factory({available:()=>true,preview:input=>({payload:input,expiresAt:clock+120000}),send:review=>new Promise(resolve=>{releaseAnswer=()=>resolve({input:review.payload,reply:{kind:'clarify',answer:'Respuesta tardía',questions:['¿Qué material tenés?'],operations:[]},expiresAt:review.expiresAt})}),async take(){throw Error('No consumir respuesta descartada')},discard(){}},false);
const lv=late.prepare(selection),flight=late.send(lv,true,'provider');assert.ok(releaseAnswer);late.discard();releaseAnswer();await assert.rejects(()=>flight);assert.equal(late.view().phase,'idle');assert.equal(late.view().reply,null);assert.equal(writes,1);
console.log('Coach conversation: stale consent/review/apply invalidation and late cancelled answer PASS');
