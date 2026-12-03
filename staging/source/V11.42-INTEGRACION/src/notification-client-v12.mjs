// Future queue client: explicit review only, no enrollment or mounted route.
import {normalizeNotificationEvents} from './notification-queue.mjs';
const check=(x,m='Agenda no confirmada')=>{if(!x)throw Error(m)},clone=x=>JSON.parse(JSON.stringify(x)),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const valid=s=>s?.ok===true&&s.syntheticOnly===false&&/^acct_[a-f0-9]{32}$/.test(s.accountId)&&/^dev_[a-f0-9]{32}$/.test(s.deviceId)&&typeof s.csrf==='string'&&s.csrf.length>=16;
export async function createNotificationClient({enabled=false,origin,readSession,fetcher=fetch,now=Date.now,timeoutMs=10000}={}){
 check(enabled===true&&typeof origin==='string'&&/^https:\/\/[a-z0-9.-]+(?::[0-9]+)?$/.test(origin)&&typeof readSession==='function'&&typeof now==='function'&&Number.isSafeInteger(timeoutMs)&&timeoutMs>=1&&timeoutMs<=20000);
 const first=await readSession();check(valid(first));const {accountId,deviceId,csrf}=first;
 let closed=false,busy=false,pending=null,generation=0,abort=null;
 function discard(){generation++;pending=null;abort?.abort()}
 function close(){closed=true;discard()}
 async function verify(mark){check(!closed&&mark===generation);let s;try{s=await readSession()}catch{close();throw Error('Sesión no verificable')}if(!valid(s)||s.accountId!==accountId||s.deviceId!==deviceId||s.csrf!==csrf){close();throw Error('Cambió la sesión o dispositivo')}check(!closed&&mark===generation)}
 async function request(body,mark){
  const controller=new AbortController();abort=controller;let timer;
  const work=(async()=>{await verify(mark);check(!controller.signal.aborted);const response=await fetcher(origin+'/v12/notifications/queue',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',signal:controller.signal,headers:{'Content-Type':'application/json','X-Asia-CSRF':csrf},body:JSON.stringify(body)});
   check(response.ok&&response.body&&/^application\/json(?:;|$)/i.test(response.headers.get('Content-Type')||''));const rd=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let size=0,text='';
   try{for(;;){const {done,value}=await rd.read();check(!controller.signal.aborted);if(done)break;size+=value.byteLength;check(size<=8192);text+=decoder.decode(value,{stream:true})}}finally{void rd.cancel().catch(()=>{});rd.releaseLock()}
   const x=JSON.parse(text+decoder.decode());await verify(mark);check(!controller.signal.aborted);return x;
  })();
  const limit=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('Tiempo de espera agotado'))},timeoutMs)});
  try{return await Promise.race([work,limit])}finally{clearTimeout(timer);controller.abort();abort=null}
 }
 async function prepare(channel,events){
  check(!closed&&!busy);const started=now(),next=normalizeNotificationEvents(channel,events,started);discard();const mark=generation;busy=true;
  try{const x=await request({op:'read',channel},mark);check(exact(x,['ok','revision','events'])&&x.ok===true&&Number.isSafeInteger(x.revision)&&x.revision>=0&&x.revision<Number.MAX_SAFE_INTEGER);const previous=normalizeNotificationEvents(channel,x.events,started);pending={channel,expected:x.revision,previous,events:next,expiresAt:started+120000};return clone(pending)}finally{busy=false}
 }
 async function apply(review,confirmed){
  check(!closed&&!busy&&confirmed===true&&pending&&eq(review,pending)&&now()<pending.expiresAt,'Revisá y confirmá la agenda exacta');const p=pending,mark=generation;pending=null;busy=true;
  try{normalizeNotificationEvents(p.channel,p.events,now());const x=await request({op:'replace',channel:p.channel,expected:p.expected,events:p.events},mark);check(exact(x,['ok','revision','events','status'])&&x.ok===true&&x.revision===p.expected+1&&x.status==='stored-not-delivered'&&eq(x.events,p.events));return {revision:x.revision,status:x.status,events:clone(x.events)}}catch{throw Error('Agenda no confirmada. Revisá el estado antes de reintentar.')}finally{busy=false}
 }
 return Object.freeze({prepare,apply,discard,close,available:()=>!closed});
}
