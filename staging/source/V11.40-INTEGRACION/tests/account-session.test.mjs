import assert from 'node:assert/strict';
import {createController} from '../src/controller.mjs';

const origin='https://asia-v1111-identity-staging.example.workers.dev';
const account=letter=>({ok:true,syntheticOnly:true,accountId:'acct_'+letter.repeat(32),csrf:letter.repeat(43)});
const first=account('a');

for(const next of [account('b'),{...first,csrf:'c'.repeat(43)},null]){
 let session=first,offline=false;
 const entered=Promise.withResolvers(),resume=Promise.withResolvers(),states=[];
 const controller=await createController({origin,fetcher:async()=>{
  if(offline)throw Error('Red interrumpida');
  return session?Response.json(session):new Response(null,{status:401});
 },beforeOpen:async()=>{entered.resolve();await resume.promise;return true},
 mount:()=>assert.fail('El diario no debía montarse'),onState:state=>states.push(state)});
 offline=true;
 assert.equal(await controller.probeSession(),'unavailable');
 assert.equal(controller.state,'maintenance');
 offline=false;
 assert.equal(await controller.probeSession(),'verified');
 const opening=controller.openDiary();
 await entered.promise;
 session=next;
 resume.resolve();
 await assert.rejects(opening);
 assert.deepEqual(states,['maintenance','locked']);
 assert.equal(await controller.probeSession(),'skipped');
 await assert.rejects(()=>controller.openDiary());
}
console.log('Account session: reconnection, late initialization, account switch, token rotation and expiry PASS');
