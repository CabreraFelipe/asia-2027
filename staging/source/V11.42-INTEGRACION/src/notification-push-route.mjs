// Candidate subscription endpoint. Not mounted; the host owns verified device binding.
import {openPushRegistry} from './notification-push-registry.mjs';
const path='/v12/notifications/subscription',limit=4096;
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin'};
const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers});
const exact=(x,k)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const valid=s=>s?.ok===true&&s.syntheticOnly===false&&typeof s.accountId==='string'&&/^acct_[a-f0-9]{32}$/.test(s.accountId)&&typeof s.deviceId==='string'&&/^dev_[a-f0-9]{32}$/.test(s.deviceId)&&typeof s.csrf==='string'&&s.csrf.length>=16;
async function body(request){
 if(!request.body||!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get('Content-Type')||''))throw Error('invalid');
 const size=request.headers.get('Content-Length');if(size!==null&&(!/^\d+$/.test(size)||Number(size)>limit))throw Error('size');
 const rd=request.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let n=0,text='';
 try{for(;;){const {done,value}=await rd.read();if(done)break;n+=value.byteLength;if(n>limit)throw Error('size');text+=decoder.decode(value,{stream:true})}return JSON.parse(text+decoder.decode())}finally{void rd.cancel().catch(()=>{});rd.releaseLock()}
}
export async function handleNotificationSubscription(request,{enabled=false,origin,db,authenticate,origins,key}={}){
 if(enabled!==true||typeof origin!=='string'||!/^https:\/\/[a-z0-9.-]+(?::[0-9]+)?$/.test(origin)||typeof authenticate!=='function')return reply(404,{ok:false});
 const u=new URL(request.url);
 if(u.origin!==origin||u.pathname!==path||u.search||['Authorization','X-Asia-Account','X-Account-ID','X-User-ID','X-Device-ID'].some(k=>request.headers.has(k)))return reply(403,{ok:false});
 if(request.method!=='POST')return reply(405,{ok:false});
 if(request.headers.get('Origin')!==origin||request.headers.get('Sec-Fetch-Site')==='cross-site'||request.signal.aborted)return reply(403,{ok:false});
 let s;try{s=await authenticate(request)}catch{return reply(401,{ok:false})}
 if(!valid(s)||request.headers.get('X-Asia-CSRF')!==s.csrf)return reply(403,{ok:false});
 const {accountId,deviceId,csrf}=s;
 let input;try{input=await body(request)}catch(e){return reply(e.message==='size'?413:400,{ok:false})}
 if(!exact(input,['subscription','consent'])||input.consent!==true)return reply(400,{ok:false});
 let registry;try{
  const readSession=async()=>{if(request.signal.aborted)return null;const f=await authenticate(request);return !request.signal.aborted&&valid(f)&&f.accountId===accountId&&f.deviceId===deviceId&&f.csrf===csrf?f:null};
  registry=await openPushRegistry({enabled:true,db,readSession,origins,key});
  const result=await registry.enroll(input.subscription,true);
  return reply(200,{ok:true,status:result.status});
 }catch{return reply(409,{ok:false})}finally{registry?.close()}
}
