import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {handleNotificationAction} from '../src/notification-action-route.mjs';
import {requestNotificationAction} from '../src/notification-action-client.mjs';
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON; CREATE TABLE accounts_v11(account_id TEXT PRIMARY KEY);');db.exec(readFileSync(new URL('../migrations/0013_notification_queue.proposed.sql',import.meta.url),'utf8'));
const A='acct_'+'a'.repeat(32),B='acct_'+'b'.repeat(32),D='dev_'+'d'.repeat(32),E='dev_'+'e'.repeat(32),F='dev_'+'f'.repeat(32),start=1700000000000;
const identity=(accountId,deviceId)=>({ok:true,syntheticOnly:false,accountId,deviceId,csrf:'fixture-csrf-123456789'}),a=identity(A,D),other=identity(A,E),b=identity(B,F);
for(const id of [A,B])db.prepare('INSERT INTO accounts_v11 VALUES(?)').run(id);
for(const s of [a,other,b]){db.prepare('INSERT INTO notification_devices_v12(device_id,account_id) VALUES(?,?)').run(s.deviceId,s.accountId);db.prepare('INSERT INTO notification_push_v12 VALUES(?,?,?,?,?)').run(s.accountId,s.deviceId,s.deviceId,'fixture-iv','fixture-cipher')}
const event={kind:'gym',due:start-1000},rest={kind:'rest',due:start-2000};
const queue=(s,channel,events)=>db.prepare('INSERT INTO notification_queue_v12 VALUES(?,?,?,?,?) ON CONFLICT(account_id,device_id,channel) DO UPDATE SET revision=revision+1,events_json=excluded.events_json').run(s.accountId,s.deviceId,channel,1,JSON.stringify(events));
const receipt=(s,channel,hint,status)=>db.prepare('INSERT INTO notification_delivery_v12 VALUES(?,?,?,?,?,?)').run(s.accountId,s.deviceId,channel,hint.kind,hint.due,status);
queue(a,'agenda',[event]);queue(a,'rest',[rest]);receipt(a,'agenda',event,'accepted');receipt(a,'rest',rest,'attempted');queue(other,'agenda',[event]);queue(b,'agenda',[event]);receipt(b,'agenda',event,'failed');
const adapter={prepare(sql){assert.match(sql,/^SELECT /);let args=[];return {bind(...a){args=a;return this},async first(){return db.prepare(sql).get(...args)||null}}}};
const origin='https://app.example.test',url=origin+'/v12/notifications/action';let current=a,ready=true,time=start,calls=0;
const routeConfig={enabled:true,origin,db:adapter,authenticate:async()=>a,now:()=>time};
const request=(hint=event,extra={},signal)=>new Request(url,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Asia-CSRF':a.csrf,...extra},body:JSON.stringify(hint),signal});
const route=(hint,extra,opts)=>handleNotificationAction(request(hint,extra),{...routeConfig,...opts});
const clientConfig={enabled:true,origin,readSession:async()=>current,diaryReady:()=>ready,fetcher:async(url,init)=>{calls++;return handleNotificationAction(new Request(url,{...init,headers:{...init.headers,Origin:origin}}),{...routeConfig,authenticate:async()=>current})}};
const run=(hint=event,opts={})=>requestNotificationAction(hint,{...clientConfig,...opts});
try{
 assert.equal((await route(event,{}, {enabled:false})).status,404);assert.equal((await route(event,{Origin:'https://evil.test'})).status,403);assert.equal((await route(event,{'X-Asia-CSRF':'wrong'})).status,403);assert.equal((await route(event,{'X-Device-ID':F})).status,403);assert.equal((await route({...event,padding:'x'.repeat(300)})).status,413);assert.equal((await route({...event,url:'https://evil.test'})).status,409);
 const good=await route();assert.equal(good.headers.get('Cache-Control'),'no-store');assert.deepEqual(await good.json(),{ok:true,action:'gym'});
 let mutable={...a},reads=0;assert.equal((await route(event,{}, {authenticate:async()=>{if(++reads===2)Object.assign(mutable,b);return mutable}})).status,409);
 ready=false;assert.equal(await run(),null);assert.equal(calls,0);ready=true;assert.deepEqual(await run(),{action:'gym'});assert.equal(calls,1);
 current=other;assert.equal(await run(),null);current=b;assert.equal(await run(),null);current=a;
 assert.equal(await run(rest),null);time=event.due+3600000;assert.equal(await run(),null);time=start;
 assert.equal(await run(event,{fetcher:async()=>Response.json({ok:true,action:'diet'})}),null);assert.equal(await run(event,{fetcher:async()=>Response.json({ok:true,action:'gym',url:'https://evil.test'})}),null);assert.equal(await run(event,{fetcher:async()=>Response.json({ok:true,action:'gym',padding:'x'.repeat(300)})}),null);
 let checks=0;assert.equal(await run(event,{readSession:async()=>++checks===1?a:b}),null);
 const c=new AbortController();c.abort();const before=calls;assert.equal(await run(event,{signal:c.signal}),null);assert.equal(calls,before);
 const later=new AbortController();let release,entered;const started=new Promise(r=>entered=r);const pending=run(event,{signal:later.signal,fetcher:()=>{entered();return new Promise(r=>release=r)}});await started;later.abort();assert.equal(await pending,null);release(Response.json({ok:true,action:'gym'}));
 assert.equal(await run(event,{timeoutMs:5,fetcher:()=>new Promise(()=>{})}),null);
 assert.equal(await run(event,{fetcher:async()=>{ready=false;return Response.json({ok:true,action:'gym'})}}),null);ready=true;
 queue(a,'agenda',[]);assert.equal(await run(),null);queue(a,'agenda',[event]);db.prepare('UPDATE notification_devices_v12 SET revoked=1 WHERE device_id=?').run(D);assert.equal(await run(),null);
 console.log('Action client + route + SQLite: consent gate, unlocked diary, identity, CSRF, expiry, cancellation, revocation, malformed responses and deadlines PASS');
}finally{db.close()}
