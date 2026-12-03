import assert from 'node:assert/strict';
import {syncManaged1170} from '../dist/assets/v11.42/staging/source/V11.40-INTEGRACION/src/managed-sync1170.mjs';
const id='acct_'+'a'.repeat(32),identity={accountId:id,csrf:'x'.repeat(43)};
let session=identity,branch=null,row={local:{revision:1},modules:{revision:1},baseline:null},calls=0,commits=0,reconciles=0,cancels=0,kind='push',backup=null,fail=false;
const repository={readSync:async account=>{assert.equal(account,id);return structuredClone(row)},commitSync:async(account,expected,next)=>{assert.equal(account,id);assert.deepEqual(expected,row);commits++;row={...row,...next};return true}};
const pending={inspect:async account=>{assert.equal(account,id);return structuredClone(branch)}};
const options={managedWrite:true,repository,pending,readSession:async()=>session};
const prepare=async opts=>{const expected=await opts.repository.readSync(id);calls++;return {kind,backup,remoteRevision:1,cancel(){cancels++},async apply(c){assert.deepEqual(c,{confirmed:true});if(fail)throw Error('network');await opts.repository.commitSync(id,expected,{baseline:{remote:2,local:1,modules:1}});return {kind,remoteRevision:2}}}};
const reconcile=async opts=>{assert.deepEqual(opts.expectedBranch,branch);assert.equal(opts.confirmed,true);reconciles++;branch=null};
const run=(reconcileBranch=false)=>syncManaged1170(options,{prepare,reconcile,reconcileBranch});
await assert.rejects(syncManaged1170({...options,managedWrite:false},{prepare,reconcile}));
branch={phase:'editing',base:row,working:row};assert.deepEqual(await run(),{kind:'review-required',reason:'pending'});assert.equal(calls,0);assert.equal(reconciles,0);
assert.deepEqual(await run(true),{kind:'synced',direction:'push',remoteRevision:2});assert.equal(reconciles,1);assert.equal(commits,1);
kind='pull';backup={encrypted:true};assert.equal((await run()).kind,'review-required');assert.equal(commits,1);
backup=null;assert.equal((await run()).kind,'review-required');assert.equal(commits,1);
kind='conflict';assert.equal((await run()).kind,'review-required');assert.equal(commits,1);
kind='empty';assert.equal((await run()).kind,'empty');assert.equal(commits,1);
kind='equal';fail=true;await assert.rejects(run(),/network/);assert.equal(commits,1);fail=false;
assert.equal((await run()).direction,'equal');assert.equal(commits,2);
const race=async opts=>{const p=await prepare(opts);branch={phase:'editing'};return p};
await assert.rejects(syncManaged1170(options,{prepare:race,reconcile}),/rama pendiente/);assert.equal(commits,2);branch=null;
const change=async opts=>{const p=await prepare(opts);session={...identity,csrf:'y'.repeat(43)};return p};
await assert.rejects(syncManaged1170(options,{prepare:change,reconcile}),/sesión cambió/);assert.equal(commits,2);
for(const outcome of ['empty','conflict']){
 session=identity;kind=outcome;
 await assert.rejects(syncManaged1170(options,{prepare:change,reconcile}),/sesión cambió/);
 assert.equal(commits,2);
}
session=identity;
await assert.rejects(syncManaged1170({...options,pending:{async inspect(){
 session={...identity,csrf:'z'.repeat(43)};
 return {phase:'editing'};
}}},{prepare,reconcile}),/sesión cambió/);
assert.equal(reconciles,1);
assert.equal(calls,cancels);
console.log('Managed sync: explicit reconcile, no automatic branch freeze or local replacement, conflict, retry, post-commit readback and stale session/branch PASS.');
