// Candidate in-memory handoff, never installed in the synthetic pilot.
// A hint is not an authorization. No persistent storage or private URL.
import {requestNotificationAction} from './notification-action-client.mjs';
const kinds=new Set(['weight','gym','diet','weekly','rest']);
const exact=(x,k)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const valid=s=>s?.ok===true&&s.syntheticOnly===false&&typeof s.accountId==='string'&&/^acct_[a-f0-9]{32}$/.test(s.accountId)&&typeof s.deviceId==='string'&&/^dev_[a-f0-9]{32}$/.test(s.deviceId)&&typeof s.csrf==='string'&&s.csrf.length>=16;
const same=(a,b)=>valid(b)&&a.accountId===b.accountId&&a.deviceId===b.deviceId&&a.csrf===b.csrf;
const hintOK=h=>exact(h,['kind','due'])&&kinds.has(h.kind)&&Number.isSafeInteger(h.due);
const live=(h,t)=>hintOK(h)&&Number.isSafeInteger(t)&&h.due<=t&&h.due>t-(h.kind==='rest'?300000:3600000);
export function installClickMailbox(scope,{enabled=false,now=Date.now}={}){
 if(enabled!==true||typeof scope?.addEventListener!=='function'||typeof now!=='function')throw Error('Mailbox unavailable');
 const origin=scope.location.origin,target=origin+'/v11.42/index.html';
 if(new URL(origin).origin!==origin||!origin.startsWith('https://'))throw Error('Secure origin required');
 const entries=new Map();let closed=false;
 const clientOK=c=>c?.url===target&&typeof c.id==='string'&&c.id.length>0&&c.id.length<=200;
 const prune=t=>{for(const [id,v] of entries)if(v.expiresAt<=t||!live(v.hint,t))entries.delete(id)};
 function offer(client,hint){const t=now();if(closed||!clientOK(client)||!live(hint,t))return false;prune(t);entries.delete(client.id);while(entries.size>=16)entries.delete(entries.keys().next().value);entries.set(client.id,{hint:{kind:hint.kind,due:hint.due},expiresAt:t+60000});return true}
 scope.addEventListener('message',e=>{
  const port=e.ports?.length===1?e.ports[0]:null;if(closed||!port||typeof port.postMessage!=='function'||!clientOK(e.source)||!exact(e.data,['type'])||e.data.type!=='metele-v12-claim-click')return;
  prune(now());const entry=entries.get(e.source.id);entries.delete(e.source.id);try{port.postMessage({hint:entry?.hint??null})}finally{port.close?.()}
 });
 return Object.freeze({offer,close(){closed=true;entries.clear()}});
}
export async function previewClickedReminder({enabled=false,worker,readSession,diaryReady,origin,fetcher=fetch,now=Date.now,signal,timeoutMs=5000,makeChannel=()=>new MessageChannel()}={}){
 if(enabled!==true||typeof worker?.postMessage!=='function'||typeof readSession!=='function'||typeof diaryReady!=='function'||typeof now!=='function'||!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>20000||signal?.aborted)return null;
 let channel,timer,stop;const controller=new AbortController(),cancel=()=>controller.abort();signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)cancel();
 const timeout=new Promise(resolve=>{stop=()=>resolve(null);controller.signal.addEventListener('abort',stop,{once:true});timer=setTimeout(cancel,timeoutMs);if(controller.signal.aborted)stop()});
 const work=(async()=>{
  if(controller.signal.aborted||diaryReady()!==true)return null;
  const initial=await readSession();if(!valid(initial)||controller.signal.aborted||diaryReady()!==true)return null;const identity={accountId:initial.accountId,deviceId:initial.deviceId,csrf:initial.csrf};
  channel=makeChannel();const result=new Promise(resolve=>{channel.port1.onmessage=e=>resolve(e.data);channel.port1.onmessageerror=()=>resolve(null)});
  worker.postMessage({type:'metele-v12-claim-click'},[channel.port2]);const x=await result;
  if(controller.signal.aborted||!exact(x,['hint'])||!live(x.hint,now()))return null;
  const verify=async()=>{const s=await readSession();return same(identity,s)&&!controller.signal.aborted?s:null};
  const action=await requestNotificationAction(x.hint,{enabled:true,origin,readSession:verify,diaryReady,fetcher,signal:controller.signal,timeoutMs});
  if(!action||!await verify()||diaryReady()!==true||!live(x.hint,now()))return null;
  // Caller must offer explicit confirmation and revalidate again before invoking
  // the diary's existing guarded navigation. This preview does not navigate.
  return Object.freeze({action:action.action});
 })().catch(()=>null);
 try{return await Promise.race([work,timeout])}finally{clearTimeout(timer);controller.signal.removeEventListener('abort',stop);signal?.removeEventListener('abort',cancel);cancel();channel?.port1.close();channel?.port2.close()}
}
