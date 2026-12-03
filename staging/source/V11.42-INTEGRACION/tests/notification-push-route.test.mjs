import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {handleNotificationSubscription} from '../src/notification-push-route.mjs';
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON; CREATE TABLE accounts_v11(account_id TEXT PRIMARY KEY);');db.exec(readFileSync(new URL('../migrations/0013_notification_queue.proposed.sql',import.meta.url),'utf8'));
const adapter={prepare(sql){let args=[];return {bind(...a){args=a;return this},async first(){return db.prepare(sql).get(...args)||null},async run(){return {success:true,meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}}}};
const origin='https://app.example.test',push='https://push.example.test',a={ok:true,syntheticOnly:false,accountId:'acct_'+'a'.repeat(32),deviceId:'dev_'+'a'.repeat(32),csrf:'fixture-csrf-a-123456'},b={...a,accountId:'acct_'+'b'.repeat(32),deviceId:'dev_'+'b'.repeat(32),csrf:'fixture-csrf-b-123456'};
for(const s of [a,b]){db.prepare('INSERT INTO accounts_v11 VALUES(?)').run(s.accountId);db.prepare('INSERT INTO notification_devices_v12(device_id,account_id) VALUES(?,?)').run(s.deviceId,s.accountId)}
const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']),pair=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
const keys={p256dh:Buffer.from(await crypto.subtle.exportKey('raw',pair.publicKey)).toString('base64url'),auth:Buffer.alloc(16,7).toString('base64url')};
const sub={endpoint:push+'/fixture/a',keys},good={consent:true,subscription:sub},config={enabled:true,origin,db:adapter,authenticate:async()=>a,origins:[push],key};
const req=(value=good,extra={},signal)=>new Request(origin+'/v12/notifications/subscription',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Asia-CSRF':a.csrf,...extra},body:JSON.stringify(value),signal});
const route=(value=good,extra={},opts={})=>handleNotificationSubscription(req(value,extra),{...config,...opts});
const rows=()=>db.prepare('SELECT * FROM notification_push_v12 ORDER BY device_id').all();
try{
 assert.equal((await route(good,{}, {enabled:false})).status,404);assert.equal((await route(good,{Origin:push})).status,403);assert.equal((await route(good,{'X-Device-ID':b.deviceId})).status,403);assert.equal((await route(good,{'X-Asia-CSRF':b.csrf})).status,403);
 assert.equal((await route({...good,consent:false})).status,400);assert.equal((await route({...good,deviceId:b.deviceId})).status,400);assert.equal((await route(good,{}, {authenticate:async()=>({...a,syntheticOnly:true})})).status,403);assert.equal((await route({...good,subscription:{...sub,endpoint:push+'/'+'x'.repeat(5000)}})).status,413);
 assert.equal((await route({...good,subscription:{...sub,endpoint:'https://untrusted.example/test'}})).status,409);assert.equal(rows().length,0);
 let reads=0;assert.equal((await route(good,{}, {authenticate:async()=>++reads===1?a:b})).status,409);assert.equal(rows().length,0);
 const aborted=new AbortController();aborted.abort();assert.equal((await handleNotificationSubscription(req(good,{},aborted.signal),config)).status,403);assert.equal(rows().length,0);
 const result=await route();assert.equal(result.status,200);assert.deepEqual(await result.json(),{ok:true,status:'registered-not-delivered'});assert.equal(rows().length,1);assert.equal(rows()[0].account_id,a.accountId);assert.ok(!JSON.stringify(rows()).includes(sub.endpoint));assert.equal(result.headers.get('Cache-Control'),'no-store');
 assert.equal((await route()).status,409);assert.equal((await route(good,{'X-Asia-CSRF':b.csrf},{authenticate:async()=>b})).status,409);assert.equal(rows().length,1);
 const other={consent:true,subscription:{...sub,endpoint:push+'/fixture/b'}};assert.equal((await route(other,{'X-Asia-CSRF':b.csrf},{authenticate:async()=>b})).status,200);assert.equal(rows().length,2);
 db.prepare('UPDATE notification_devices_v12 SET revoked=1 WHERE device_id=?').run(a.deviceId);assert.equal(rows()[0].ciphertext,null);assert.equal((await route()).status,409);assert.ok(rows()[1].ciphertext);
 console.log('Subscription route: explicit consent, authenticated device, origin/CSRF, bounds, isolation, duplicate and revocation PASS');
}finally{db.close()}
