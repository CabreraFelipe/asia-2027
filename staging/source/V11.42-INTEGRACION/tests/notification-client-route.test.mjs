import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createNotificationClient} from '../src/notification-client-v12.mjs';
import {handleNotificationQueue} from '../src/notification-queue-route.mjs';
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON; CREATE TABLE accounts_v11(account_id TEXT PRIMARY KEY);');db.exec(readFileSync(new URL('../migrations/0013_notification_queue.proposed.sql',import.meta.url),'utf8'));
const origin='https://app.example.test',A='acct_'+'a'.repeat(32),B='acct_'+'b'.repeat(32),D='dev_'+'d'.repeat(32),E='dev_'+'e'.repeat(32),F='dev_'+'f'.repeat(32),now=1700000000000;
const identity=(accountId,deviceId)=>({ok:true,syntheticOnly:false,accountId,deviceId,csrf:'fixture-csrf-123456789'}),a=identity(A,D),other=identity(A,E),b=identity(B,F);
for(const id of [A,B])db.prepare('INSERT INTO accounts_v11 VALUES(?)').run(id);
for(const s of [a,other,b])db.prepare('INSERT INTO notification_devices_v12(device_id,account_id) VALUES(?,?)').run(s.deviceId,s.accountId);
let writes=0,afterWrite=()=>{};
const adapter={prepare(sql){let args=[];return {bind(...a){args=a;return this},async first(){return db.prepare(sql).get(...args)||null},async run(){const changes=Number(db.prepare(sql).run(...args).changes);writes+=changes;afterWrite();return {success:true,meta:{changes}}}}}};
const cfg={enabled:true,origin,db:adapter,now:()=>now};
const row=(s,channel='agenda')=>db.prepare('SELECT revision,events_json FROM notification_queue_v12 WHERE account_id=? AND device_id=? AND channel=?').get(s.accountId,s.deviceId,channel);
const request=(body,signal)=>new Request(origin+'/v12/notifications/queue',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Asia-CSRF':a.csrf},body:JSON.stringify(body),signal});
const replace=(events=[],expected=0)=>({op:'replace',channel:'agenda',expected,events});
const gym=[{kind:'gym',due:now+3600000}],diet=[{kind:'diet',due:now+7200000}],rest=[{kind:'rest',due:now+60000}];
const client=async(s,{loseAck=false}={})=>createNotificationClient({enabled:true,origin,readSession:async()=>s,now:()=>now,fetcher:async(url,init)=>{
 const req=new Request(url,{...init,headers:{...init.headers,Origin:origin}});const response=await handleNotificationQueue(req,{...cfg,authenticate:async()=>s});
 if(loseAck&&JSON.parse(init.body).op==='replace')throw Error('Lost acknowledgement');return response;
}});
try{
 const first=await client(a),second=await client(a),independent=await client(other),foreign=await client(b);
 const p=await first.prepare('agenda',gym),q=await second.prepare('agenda',diet);assert.equal(writes,0);await assert.rejects(()=>first.apply(p,false));assert.equal(writes,0);
 assert.equal((await first.apply(p,true)).revision,1);await assert.rejects(()=>second.apply(q,true));assert.equal(writes,1);assert.deepEqual(JSON.parse(row(a).events_json),gym);
 assert.deepEqual((await independent.prepare('agenda',[])).previous,[]);assert.deepEqual((await foreign.prepare('agenda',[])).previous,[]);
 await independent.apply(await independent.prepare('agenda',diet),true);await foreign.apply(await foreign.prepare('agenda',gym),true);
 await first.apply(await first.prepare('rest',rest),true);await first.apply(await first.prepare('agenda',[]),true);assert.deepEqual(JSON.parse(row(a).events_json),[]);assert.deepEqual(JSON.parse(row(a,'rest').events_json),rest);assert.deepEqual(JSON.parse(row(other).events_json),diet);assert.deepEqual(JSON.parse(row(b).events_json),gym);
 const lost=await client(a,{loseAck:true});const review=await lost.prepare('agenda',gym);await assert.rejects(()=>lost.apply(review,true));assert.equal(row(a).revision,3);await assert.rejects(()=>lost.apply(review,true));assert.equal(row(a).revision,3);assert.deepEqual((await first.prepare('agenda',[])).previous,gym);
 // Shared mutable identity from a host must never silently change the destination.
 let mutable={...a},authCalls=0;const before=writes;
 const switched=await handleNotificationQueue(request(replace([],1)),{...cfg,authenticate:async()=>{if(++authCalls===2)Object.assign(mutable,b);return mutable}});assert.equal(switched.status,409);assert.equal(writes,before);assert.deepEqual(JSON.parse(row(b).events_json),gym);
 const aborted=new AbortController();aborted.abort();assert.equal((await handleNotificationQueue(request(replace([],3),aborted.signal),{...cfg,authenticate:async()=>a})).status,403);assert.equal(writes,before);
 const during=new AbortController();authCalls=0;assert.equal((await handleNotificationQueue(request(replace([],3),during.signal),{...cfg,authenticate:async()=>{if(++authCalls===2)during.abort();return a}})).status,409);assert.equal(writes,before);
 const after=new AbortController();afterWrite=()=>after.abort();assert.equal((await handleNotificationQueue(request(replace([],3),after.signal),{...cfg,authenticate:async()=>a})).status,409);afterWrite=()=>{};assert.equal(row(a).revision,4);assert.deepEqual(JSON.parse(row(a).events_json),[]);
 db.prepare('UPDATE notification_devices_v12 SET revoked=1 WHERE device_id=?').run(D);await assert.rejects(()=>first.prepare('agenda',gym));assert.equal(row(a),undefined);assert.equal(row(a,'rest'),undefined);assert.deepEqual(JSON.parse(row(other).events_json),diet);assert.deepEqual(JSON.parse(row(b).events_json),gym);
 console.log('Notification client + actual route + SQLite: exact review, CAS conflict, independent devices/accounts, separate rest, lost receipt, mutable identity, abort and revocation PASS');
}finally{db.close()}
