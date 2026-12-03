import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {handleNotificationDeviceRevocation} from '../src/notification-device-revoke-route.mjs';
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON; CREATE TABLE accounts_v11(account_id TEXT PRIMARY KEY);');db.exec(readFileSync(new URL('../migrations/0013_notification_queue.proposed.sql',import.meta.url),'utf8'));
const A='acct_'+'a'.repeat(32),B='acct_'+'b'.repeat(32),D='dev_'+'d'.repeat(32),E='dev_'+'e'.repeat(32),F='dev_'+'f'.repeat(32),origin='https://app.example.test';
const identity=(accountId,deviceId)=>({ok:true,syntheticOnly:false,accountId,deviceId,csrf:'fixture-csrf-123456789'}),a=identity(A,D),other=identity(A,E),b=identity(B,F);
for(const account of [A,B])db.prepare('INSERT INTO accounts_v11 VALUES(?)').run(account);
for(const s of [a,other,b]){db.prepare('INSERT INTO notification_devices_v12(device_id,account_id) VALUES(?,?)').run(s.deviceId,s.accountId);for(const channel of ['agenda','rest'])db.prepare('INSERT INTO notification_queue_v12 VALUES(?,?,?,?,?)').run(s.accountId,s.deviceId,channel,1,'[]');db.prepare('INSERT INTO notification_push_v12 VALUES(?,?,?,?,?)').run(s.accountId,s.deviceId,s.deviceId,'fixture-iv','fixture-cipher')}
const adapter={prepare(sql){let args=[];return {bind(...a){args=a;return this},async first(){return db.prepare(sql).get(...args)||null},async run(){return {success:true,meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}}}};
const config={enabled:true,origin,db:adapter,authenticate:async()=>a},request=(value={confirmed:true},headers={},signal)=>new Request(origin+'/v12/notifications/device/revoke',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Asia-CSRF':a.csrf,...headers},body:JSON.stringify(value),signal});
const call=(value,headers,opts)=>handleNotificationDeviceRevocation(request(value,headers),{...config,...opts});
const state=id=>({revoked:db.prepare('SELECT revoked FROM notification_devices_v12 WHERE device_id=?').get(id).revoked,queued:db.prepare('SELECT count(*) n FROM notification_queue_v12 WHERE device_id=?').get(id).n,push:{...db.prepare('SELECT endpoint_hash,iv,ciphertext FROM notification_push_v12 WHERE device_id=?').get(id)}});
try{
 const original=[D,E,F].map(state);
 assert.equal((await call(undefined,undefined,{enabled:false})).status,404);assert.equal((await call(undefined,{Origin:'https://other.example.test'})).status,403);assert.equal((await call(undefined,{'X-Device-ID':E})).status,403);assert.equal((await call(undefined,{'X-Asia-CSRF':'wrong'})).status,403);
 assert.equal((await call({confirmed:false})).status,400);assert.equal((await call({confirmed:true,deviceId:E})).status,400);assert.equal((await call({confirmed:true,padding:'x'.repeat(256)})).status,413);assert.equal((await call(undefined,undefined,{authenticate:async()=>({...a,syntheticOnly:true})})).status,403);assert.equal((await call(undefined,undefined,{authenticate:async()=>identity(A,null)})).status,403);
 let reads=0;assert.equal((await call(undefined,undefined,{authenticate:async()=>++reads===1?a:b})).status,409);assert.equal((await call(undefined,undefined,{authenticate:async()=>identity(B,D)})).status,409);
 const ac=new AbortController();ac.abort();assert.equal((await handleNotificationDeviceRevocation(request(undefined,undefined,ac.signal),config)).status,403);assert.deepEqual([D,E,F].map(state),original);
 const result=await call();assert.equal(result.status,200);assert.deepEqual(await result.json(),{ok:true,status:'revoked'});assert.equal(result.headers.get('Cache-Control'),'no-store');
 assert.deepEqual(state(D),{revoked:1,queued:0,push:{endpoint_hash:D,iv:null,ciphertext:null}});assert.deepEqual([E,F].map(state),original.slice(1));assert.equal((await call()).status,200);assert.throws(()=>db.prepare('UPDATE notification_devices_v12 SET revoked=0 WHERE device_id=?').run(D));
 // A lost session after the update cannot produce a success receipt; the old device remains revoked.
 let checks=0;const lost=await call(undefined,undefined,{authenticate:async()=>++checks<=4?other:b});assert.equal(lost.status,409);assert.equal(state(E).revoked,1);assert.equal(state(E).queued,0);assert.equal(state(E).push.ciphertext,null);assert.deepEqual(state(F),original[2]);
 console.log('Device revocation route: verified binding, consent, CSRF, bounds, isolation, idempotence and lost session after write PASS');
}finally{db.close()}
