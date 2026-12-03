import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {resolveNotificationAction} from '../src/notification-action-v12.mjs';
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
let time=start;const config={enabled:true,db:adapter,readSession:async()=>a,now:()=>time};const run=(hint=event,opts={})=>resolveNotificationAction(hint,{...config,...opts});
try{
 assert.equal(await run(event,{enabled:false}),null);assert.equal(await run({...event,url:'https://evil.test'}),null);assert.equal(await run({...event,due:start+1}),null);assert.equal(await run({...event,kind:'bogus'}),null);
 assert.deepEqual(await run(),{action:'gym'});assert.equal(await run(event,{readSession:async()=>other}),null);assert.equal(await run(event,{readSession:async()=>b}),null);assert.equal(await run(event,{readSession:async()=>({...a,syntheticOnly:true})}),null);assert.equal(await run(rest),null);
 db.prepare("UPDATE notification_delivery_v12 SET status='accepted' WHERE channel='rest'").run();assert.deepEqual(await run(rest),{action:'rest'});
 time=rest.due+300000;assert.equal(await run(rest),null);time=event.due+3600000;assert.equal(await run(),null);time=start;
 let calls=0;assert.equal(await run(event,{readSession:async()=>++calls===1?a:b}),null);assert.equal(await run(event,{readSession:async()=>{throw Error('offline')}}),null);
 calls=0;assert.equal(await run(event,{readSession:async()=>{if(++calls===2)queue(a,'agenda',[]);return a}}),null);queue(a,'agenda',[event]);assert.deepEqual(await run(),{action:'gym'});
 db.prepare('UPDATE notification_devices_v12 SET revoked=1 WHERE device_id=?').run(D);assert.equal(await run(),null);assert.equal(await run(rest),null);assert.equal(await run(event,{readSession:async()=>other}),null);
 console.log('Notification action: exact current receipt, same account/device, expiry, cancelled agenda, lost session, revoked device and read-only PASS');
}finally{db.close()}
