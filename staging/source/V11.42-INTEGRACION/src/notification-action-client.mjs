// Read-only browser candidate, not mounted. No automatic navigation or writes.
const kinds=new Set(['weight','gym','diet','weekly','rest']);
const exact=(x,k)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const valid=s=>s?.ok===true&&s.syntheticOnly===false&&typeof s.accountId==='string'&&/^acct_[a-f0-9]{32}$/.test(s.accountId)&&typeof s.deviceId==='string'&&/^dev_[a-f0-9]{32}$/.test(s.deviceId)&&typeof s.csrf==='string'&&s.csrf.length>=16;
export async function requestNotificationAction(hint,{enabled=false,origin,readSession,diaryReady,fetcher=fetch,signal,timeoutMs=5000}={}){
 if(enabled!==true||typeof origin!=='string'||!/^https:\/\/[a-z0-9.-]+(?::[0-9]+)?$/.test(origin)||typeof readSession!=='function'||typeof diaryReady!=='function'||typeof fetcher!=='function'||!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>20000||!exact(hint,['kind','due'])||!kinds.has(hint.kind)||!Number.isSafeInteger(hint.due)||signal?.aborted)return null;
 const event={kind:hint.kind,due:hint.due},controller=new AbortController();let timer;
 const cancel=()=>controller.abort();signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)cancel();
 const work=(async()=>{
  if(controller.signal.aborted||diaryReady()!==true)return null;
  const s=await readSession();if(!valid(s)||controller.signal.aborted||diaryReady()!==true)return null;const {accountId,deviceId,csrf}=s;
  const response=await fetcher(origin+'/v12/notifications/action',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',signal:controller.signal,headers:{'Content-Type':'application/json','X-Asia-CSRF':csrf},body:JSON.stringify(event)});
  if(!response.ok||!response.body||!/^application\/json(?:;|$)/i.test(response.headers.get('Content-Type')||'')){try{void response.body?.cancel().catch(()=>{})}catch{}return null}
  const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let n=0,text='';const stop=()=>{void reader.cancel().catch(()=>{})};controller.signal.addEventListener('abort',stop,{once:true});
  try{for(;;){if(controller.signal.aborted)return null;const {done,value}=await reader.read();if(controller.signal.aborted)return null;if(done)break;n+=value.byteLength;if(n>256)return null;text+=decoder.decode(value,{stream:true})}}finally{controller.signal.removeEventListener('abort',stop);stop();reader.releaseLock()}
  const x=JSON.parse(text+decoder.decode());if(!exact(x,['ok','action'])||x.ok!==true||x.action!==event.kind)return null;
  const fresh=await readSession();if(controller.signal.aborted||!valid(fresh)||fresh.accountId!==accountId||fresh.deviceId!==deviceId||fresh.csrf!==csrf||diaryReady()!==true)return null;
  return Object.freeze({action:event.kind});
 })().catch(()=>null);
 const stopped=new Promise(resolve=>{controller.signal.addEventListener('abort',()=>resolve(null),{once:true});timer=setTimeout(cancel,timeoutMs);if(controller.signal.aborted)resolve(null)});
 try{return await Promise.race([work,stopped])}finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel);cancel()}
}
