import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {openPushRegistry} from '../src/notification-push-registry.mjs';
import {openNotificationQueue} from '../src/notification-queue.mjs';
import {dispatchNotificationBatch} from '../src/notification-dispatch.mjs';
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON; CREATE TABLE accounts_v11(account_id TEXT PRIMARY KEY);');db.exec(readFileSync(new URL('../migrations/0013_notification_queue.proposed.sql',import.meta.url),'utf8'));
const A='acct_'+'a'.repeat(32),B='acct_'+'b'.repeat(32),D='dev_'+'d'.repeat(32),E='dev_'+'e'.repeat(32),F='dev_'+'f'.repeat(32),origin='https://push.example.test';
const identity=(accountId,deviceId)=>({ok:true,syntheticOnly:false,accountId,deviceId,csrf:'fixture-csrf-123456789'}),a=identity(A,D),other=identity(A,E),b=identity(B,F);
for(const id of [A,B])db.prepare('INSERT INTO accounts_v11 VALUES(?)').run(id);
const adapter={prepare(sql){let args=[];return {bind(...a){args=a;return this},async first(){return db.prepare(sql).get(...args)||null},async run(){return {success:true,meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}}}};
const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']),pair=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
const keys={p256dh:Buffer.from(await crypto.subtle.exportKey('raw',pair.publicKey)).toString('base64url'),auth:Buffer.alloc(16,7).toString('base64url')};
let time=1700000000000;const due=time+1000,later=time+10000,rest={kind:'rest',due:later},events=[{kind:'gym',due},{kind:'diet',due:later}],endpoint=s=>origin+'/'+s.deviceId;
try{
 for(const s of [a,other,b]){db.prepare('INSERT INTO notification_devices_v12(device_id,account_id) VALUES(?,?)').run(s.deviceId,s.accountId);const readSession=async()=>s;const reg=await openPushRegistry({enabled:true,db:adapter,readSession,origins:[origin],key});await reg.enroll({endpoint:endpoint(s),keys},true);const queue=await openNotificationQueue({enabled:true,db:adapter,readSession,now:()=>time});await queue.replace('agenda',0,events);await queue.replace('rest',0,[rest]);}
 const state=s=>({revoked:db.prepare('SELECT revoked FROM notification_devices_v12 WHERE device_id=?').get(s.deviceId).revoked,queued:db.prepare('SELECT count(*) n FROM notification_queue_v12 WHERE device_id=?').get(s.deviceId).n,push:{...db.prepare('SELECT endpoint_hash,iv,ciphertext FROM notification_push_v12 WHERE device_id=?').get(s.deviceId)}});
 const original=[a,other,b].map(state),calls=[];const dispatch=send=>dispatchNotificationBatch({enabled:true,db:adapter,key,origins:[origin],send,now:()=>time});
 time=due;const report=await dispatch(async sub=>{calls.push(sub.endpoint);return sub.endpoint===endpoint(a)?{accepted:false,status:'gone'}:sub.endpoint===endpoint(other)?{accepted:false,status:'uncertain'}:{accepted:true,status:'accepted'}});
 assert.deepEqual(report,{claimed:3,accepted:1,failed:2,skipped:0});assert.equal(calls.length,3);assert.deepEqual(state(a),{revoked:1,queued:0,push:{endpoint_hash:original[0].push.endpoint_hash,iv:null,ciphertext:null}});assert.deepEqual(state(other),original[1]);assert.deepEqual(state(b),original[2]);
 assert.equal((await dispatch(async()=>{throw Error('unexpected retry')})).claimed,0);
 time=later;calls.length=0;const second=await dispatch(async sub=>{calls.push(sub.endpoint);return {accepted:true,status:'accepted'}});assert.equal(second.accepted,4);assert.ok(!calls.includes(endpoint(a)));assert.equal(calls.filter(x=>x===endpoint(other)).length,2);assert.equal(calls.filter(x=>x===endpoint(b)).length,2);
 // A stale definitive rejection cannot retire a credential changed while the send was in flight.
 const freshQueue=await openNotificationQueue({enabled:true,db:adapter,readSession:async()=>b,now:()=>time});await freshQueue.replace('agenda',1,[{kind:'weekly',due:time+1000}]);time+=1000;
 const last=await dispatch(async sub=>{assert.equal(sub.endpoint,endpoint(b));db.prepare('UPDATE notification_push_v12 SET iv=? WHERE device_id=?').run('changed-fixture-iv',F);return {accepted:false,status:'gone'}});
 assert.deepEqual(last,{claimed:1,accepted:0,failed:1,skipped:0});assert.equal(state(b).revoked,0);assert.equal(state(b).push.iv,'changed-fixture-iv');assert.equal(state(b).queued,2);
 console.log('Dispatcher: definitive gone retires exact binding, clears derived queue, preserves other devices and transient failures, rejects stale credential retirement PASS');
}finally{db.close()}
