import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {packageVersion,safeToUpdate,createVersionMonitor} from '../dist/assets/v11.42/metele-update-v12.mjs';
const A='a'.repeat(64),B='b'.repeat(64),C='c'.repeat(64),entry=h=>'// asia-pilot-package-sha256: '+h+'\n';
const built=packageVersion(readFileSync(new URL('../dist/assets/v11.42/entry.js',import.meta.url),'utf8'));
assert.ok(built);assert.ok(readFileSync(new URL('../dist/assets/v11.42/app.mjs',import.meta.url),'utf8').includes("current:'"+built+"'"));
assert.equal(packageVersion(entry(A)+entry(B)),null);assert.equal(packageVersion(entry('wrong')),null);assert.equal(packageVersion('x'.repeat(65537)),null);
let response=A,pending=null,confirm=true,blocked=false,reloads=0,reads=0,fail=false;
const controller={state:'editing',busy:false,hasPlan:false,recoveryOnly:false,syncState:null,inspectPending:async()=>pending};
const monitor=createVersionMonitor({current:A,controller,blocked:()=>blocked,fetcher:async(path,opts)=>{reads++;assert.equal(path,'/v11.42/entry.js');const {signal,...requestOptions}=opts;assert.ok(signal instanceof AbortSignal);assert.deepEqual(requestOptions,{method:'GET',credentials:'omit',cache:'no-store',redirect:'error'});if(fail)throw Error('offline');return {ok:true,text:async()=>entry(response)}},reload:()=>reloads++,confirmUpdate:()=>confirm});
await monitor.check();assert.equal(monitor.state().available,false);
response=B;await monitor.check();assert.equal(monitor.state().available,true);assert.equal(monitor.state().canApply,false);assert.equal(await monitor.apply(),false);
controller.state='maintenance';assert.ok(safeToUpdate(controller));assert.ok(monitor.state().canApply);
for(const key of ['busy','hasPlan','recoveryOnly']){controller[key]=true;assert.equal(await monitor.apply(),false);controller[key]=false}
for(const kind of ['retry-required','review-required']){controller.syncState={kind};assert.equal(await monitor.apply(),false)}controller.syncState=null;
blocked=true;assert.equal(await monitor.apply(),false);blocked=false;
confirm=false;assert.equal(await monitor.apply(),false);confirm=true;
pending={phase:'pending'};assert.equal(await monitor.apply(),false);assert.equal(reloads,0);pending=null;
response=C;assert.equal(await monitor.apply(),false);assert.equal(monitor.state().latest,C);assert.equal(reloads,0);
fail=true;await monitor.check();assert.equal(monitor.state().available,false);assert.equal(await monitor.apply(),false);fail=false;
response=B;await monitor.check();controller.inspectPending=async()=>{controller.state='editing';return null};assert.equal(await monitor.apply(),false);controller.state='maintenance';controller.inspectPending=async()=>null;
monitor.postpone();assert.ok(monitor.state().deferred);
await monitor.check();assert.ok(monitor.state().deferred);assert.equal(await monitor.apply(),false);
await monitor.check({manual:true});assert.ok(monitor.state().canApply);
controller.inspectPending=async()=>{response=C;return null};
assert.equal(await monitor.apply(),false);assert.equal(monitor.state().latest,C);assert.equal(reloads,0);
controller.inspectPending=async()=>null;response=B;await monitor.check();
let inspections=0;controller.inspectPending=async()=>++inspections===2?{phase:'pending'}:null;
assert.equal(await monitor.apply(),false);assert.equal(reloads,0);
controller.inspectPending=async()=>null;
assert.equal(await monitor.apply(),true);assert.equal(reloads,1);
response=A;await monitor.check();assert.equal(monitor.state().available,false);
monitor.stop();const previousReads=reads;await monitor.check();assert.equal(reads,previousReads);assert.equal(await monitor.apply(),false);
console.log('Metele safe updates: exact package version, changed/rollback versions, offline, pending changes, active editing and explicit reload PASS');

// A deferral belongs to the loaded tab and to the detected fingerprint.
const tabOptions={current:A,controller,fetcher:async()=>({ok:true,text:async()=>entry(response)}),reload:()=>assert.fail('Recarga automática')};
const left=createVersionMonitor(tabOptions),right=createVersionMonitor(tabOptions);
response=B;
await Promise.all([left.check(),right.check()]);
left.postpone();
assert.equal(left.state().canApply,false);
assert.equal(right.state().canApply,true);
response=C;
await left.check();
assert.equal(left.state().canApply,true);
assert.equal(left.state().current,A);

const started=Promise.withResolvers();let requestSignal;
const stopping=createVersionMonitor({...tabOptions,fetcher:(_path,{signal})=>{
 requestSignal=signal;started.resolve();
 return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
}});
const checkInFlight=stopping.check();
await started.promise;
stopping.stop();
await checkInFlight;
assert.equal(requestSignal.aborted,true);
assert.equal(stopping.state().latest,null);
