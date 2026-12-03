// Proposed endpoint, not mounted. A verified host supplies identity and device.
import {resolveNotificationAction} from './notification-action-v12.mjs';
const path='/v12/notifications/action',limit=256;
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin'};
const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers});
const valid=s=>s?.ok===true&&s.syntheticOnly===false&&typeof s.accountId==='string'&&/^acct_[a-f0-9]{32}$/.test(s.accountId)&&typeof s.deviceId==='string'&&/^dev_[a-f0-9]{32}$/.test(s.deviceId)&&typeof s.csrf==='string'&&s.csrf.length>=16;
async function parse(request){
 if(!request.body||!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get('Content-Type')||''))throw Error('invalid');
 const length=request.headers.get('Content-Length');if(length!==null&&(!/^\d+$/.test(length)||Number(length)>limit))throw Error('size');
 const reader=request.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let n=0,text='';const cancel=()=>{void reader.cancel().catch(()=>{})};
 request.signal.addEventListener('abort',cancel,{once:true});
 try{for(;;){if(request.signal.aborted)throw Error('cancelled');const {done,value}=await reader.read();if(request.signal.aborted)throw Error('cancelled');if(done)break;n+=value.byteLength;if(n>limit)throw Error('size');text+=decoder.decode(value,{stream:true})}return JSON.parse(text+decoder.decode())}finally{request.signal.removeEventListener('abort',cancel);cancel();reader.releaseLock()}
}
export async function handleNotificationAction(request,{enabled=false,origin,db,authenticate,now=Date.now}={}){
 if(enabled!==true||typeof origin!=='string'||!/^https:\/\/[a-z0-9.-]+(?::[0-9]+)?$/.test(origin)||typeof authenticate!=='function')return reply(404,{ok:false});
 const u=new URL(request.url);
 if(u.origin!==origin||u.pathname!==path||u.search||['Authorization','X-Asia-Account','X-Account-ID','X-User-ID','X-Device-ID'].some(k=>request.headers.has(k)))return reply(403,{ok:false});
 if(request.method!=='POST')return reply(405,{ok:false});
 if(request.headers.get('Origin')!==origin||request.headers.get('Sec-Fetch-Site')==='cross-site'||request.signal.aborted)return reply(403,{ok:false});
 let s;try{s=await authenticate(request)}catch{return reply(401,{ok:false})}
 if(!valid(s)||request.headers.get('X-Asia-CSRF')!==s.csrf)return reply(403,{ok:false});
 const {accountId,deviceId,csrf}=s;let hint;
 try{hint=await parse(request)}catch(e){return reply(e.message==='size'?413:400,{ok:false})}
 const readSession=async()=>{if(request.signal.aborted)return null;const f=await authenticate(request);return !request.signal.aborted&&valid(f)&&f.accountId===accountId&&f.deviceId===deviceId&&f.csrf===csrf?f:null};
 const result=await resolveNotificationAction(hint,{enabled:true,db,readSession,now});
 return result&&!request.signal.aborted?reply(200,{ok:true,action:result.action}):reply(409,{ok:false});
}
