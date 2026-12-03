import assert from 'node:assert/strict';
import {openDocumentImportClient} from '../src/document-import-client.mjs';
const origin='https://app.example.test',A='acct_'+'a'.repeat(32),B='acct_'+'b'.repeat(32);
let session={ok:true,syntheticOnly:false,accountId:A,csrf:'fixture-csrf-123456'},calls=0,switching=false;
const plan={version:1,kind:'diet',name:'Dieta',notes:null,uncertainties:[],days:[{label:'Lunes',weekday:1,sections:[{label:'Desayuno',items:[{name:'Avena',quantity:'50 g',source:'50 g avena'}]}]}]};
const file={mime:'application/pdf',bytes:new TextEncoder().encode('%PDF-1.7 fixture')};
const options={enabled:true,origin,readSession:async()=>session,fetcher:async(url,init)=>{calls++;assert.equal(url,origin+'/v12/import/plan');assert.equal(init.credentials,'same-origin');assert.equal(init.headers['X-Asia-Import-Consent'],'reviewed-v1');assert.equal(init.headers['X-Asia-CSRF'],session.csrf);assert.deepEqual(init.body,file.bytes);if(switching)session={...session,accountId:B};return new Response(JSON.stringify({ok:true,plan}),{headers:{'Content-Type':'application/json'}})}};
await assert.rejects(()=>openDocumentImportClient({...options,enabled:false}));
const c=await openDocumentImportClient(options);await assert.rejects(()=>c.analyze(file,false));assert.equal(calls,0);
assert.deepEqual(await c.analyze(file,true),plan);assert.equal(calls,1);
switching=true;await assert.rejects(()=>c.analyze(file,true));assert.equal(c.available(),false);assert.equal(calls,2);
await assert.rejects(()=>c.analyze(file,true));assert.equal(calls,2);
console.log('Document import client: explicit consent, scoped upload, account change and fail closed PASS');
session={...session,accountId:A};switching=false;
const original=new Uint8Array(file.bytes),flush=()=>new Promise(r=>setImmediate(r));
let release,entered,owned,cancelled=0,attempts=0;
const started=new Promise(r=>entered=r);
const client=await openDocumentImportClient({...options,timeoutMs:1000,fetcher:async(_url,init)=>{if(++attempts===1){owned=init.body;entered();return new Promise(r=>release=r)}return Response.json({ok:true,plan})}});
const old=client.analyze(file,true);await started;client.discard();await assert.rejects(()=>old,/descartado/);assert.deepEqual(owned,original);
assert.deepEqual(await client.analyze(file,true),plan);
release(new Response(new ReadableStream({cancel(){cancelled++}}),{headers:{'Content-Type':'application/json'}}));await flush();assert.equal(cancelled,1);assert.ok(owned.every(x=>x===0));assert.deepEqual(file.bytes,original);
// A stale identity check must not close a newer valid request.
let reads=0,finishOld,checkEntered;const checking=new Promise(r=>checkEntered=r);
const stale=await openDocumentImportClient({...options,readSession:async()=>{if(++reads===3){checkEntered();return new Promise((_,reject)=>finishOld=reject)}return session},fetcher:async()=>Response.json({ok:true,plan})});
const staleFlight=stale.analyze(file,true);await checking;stale.discard();await assert.rejects(()=>staleFlight,/descartado/);assert.deepEqual(await stale.analyze(file,true),plan);finishOld(Error('old check failed'));await flush();assert.equal(stale.available(),true);
// Cancel a blocked reader without waiting for its underlying cancellation promise.
let readEntered,streamCancelled=0;const reading=new Promise(r=>readEntered=r);
const streamClient=await openDocumentImportClient({...options,fetcher:async()=>new Response(new ReadableStream({pull(){readEntered();return new Promise(()=>{})},cancel(){streamCancelled++;return new Promise(()=>{})}}),{headers:{'Content-Type':'application/json'}})});
const streamFlight=streamClient.analyze(file,true);await reading;streamClient.discard();await assert.rejects(()=>streamFlight,/descartado/);assert.equal(streamCancelled,1);
let invalidCancelled=0;const invalid=await openDocumentImportClient({...options,fetcher:async()=>new Response(new ReadableStream({cancel(){invalidCancelled++}}),{status:503})});await assert.rejects(()=>invalid.analyze(file,true));assert.equal(invalidCancelled,1);
const tooMany=await openDocumentImportClient({...options,fetcher:async()=>new Response(new ReadableStream({pull(s){s.enqueue(new Uint8Array(0))}}),{headers:{'Content-Type':'application/json'}})});await assert.rejects(()=>tooMany.analyze(file,true));
// Uncooperative requests are bounded; late cleanup frees capacity, never retries.
const releases=[],buffers=[];let notify;const hung=await openDocumentImportClient({...options,timeoutMs:1000,fetcher:(_url,init)=>{buffers.push(init.body);return new Promise(r=>{releases.push(r);notify()})}});
for(let i=0;i<2;i++){const waiting=new Promise(r=>notify=r),p=hung.analyze(file,true);await waiting;hung.discard();await assert.rejects(()=>p,/descartado/)}
await assert.rejects(()=>hung.analyze(file,true),/pendientes/);assert.equal(releases.length,2);releases.forEach(r=>r(Response.json({ok:true,plan})));await flush();assert.ok(buffers.every(x=>x.every(y=>y===0)));assert.deepEqual(file.bytes,original);
let timeoutSignal;const timed=await openDocumentImportClient({...options,timeoutMs:10,fetcher:(_url,init)=>{timeoutSignal=init.signal;return new Promise(()=>{})}});await assert.rejects(()=>timed.analyze(file,true),/descartado/);assert.equal(timeoutSignal.aborted,true);timed.close();assert.equal(timed.available(),false);
console.log('Document client lifecycle: immediate discard, late cleanup, stale session, blocked response, bounded retention and timeout PASS');
