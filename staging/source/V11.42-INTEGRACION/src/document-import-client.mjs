// Parent-session capability; never mount in a synthetic account.
import {validatePlanFile,validateExtractedPlan} from './document-plan-import.mjs';
const check=(v,m)=>{if(!v)throw Error(m)},valid=s=>s?.ok===true&&s.syntheticOnly===false&&typeof s.accountId==='string'&&/^acct_[a-f0-9]{32}$/.test(s.accountId)&&typeof s.csrf==='string'&&s.csrf.length>=16;
export async function openDocumentImportClient({enabled=false,origin,readSession,fetcher=fetch,timeoutMs=30000}={}){
 check(enabled===true&&typeof origin==='string'&&new URL(origin).origin===origin&&origin.startsWith('https://')&&typeof readSession==='function'&&typeof fetcher==='function'&&Number.isInteger(timeoutMs)&&timeoutMs>=1&&timeoutMs<=60000,'Importación no disponible');
 const initial=await readSession();check(valid(initial),'Sesión inválida');const {accountId,csrf}=initial;
 let closed=false,busy=false,epoch=0,abort=null,inFlight=0;
 function discard(){epoch++;abort?.abort()}
 function close(){closed=true;discard()}
 async function verify(active=()=>check(!closed,'Importación cerrada')){active();let s;try{s=await readSession()}catch{active();close();throw Error('Sesión no verificable')}active();if(!valid(s)||s.accountId!==accountId||s.csrf!==csrf){close();throw Error('Cambió la sesión')}active()}
 async function analyze(file,consent){
  check(!closed&&!busy&&consent===true,'Autorizá el análisis de este archivo');
  // Bound retained uploads even if an injected transport never settles.
  check(inFlight<2,'Hay análisis cancelados pendientes de terminar');
  const safe=validatePlanFile(file),mark=epoch,controller=new AbortController();abort=controller;busy=true;inFlight++;let timer;
  const active=()=>check(!closed&&mark===epoch&&!controller.signal.aborted,'Análisis descartado');
  const stopped=new Promise((_,reject)=>{controller.signal.addEventListener('abort',()=>reject(Error('Análisis descartado')),{once:true});timer=setTimeout(()=>controller.abort(),timeoutMs)});
  const work=(async()=>{
   let r,reader;const cancel=()=>{try{void (reader?reader.cancel():r?.body?.cancel())?.catch(()=>{})}catch{}};
   try{
    await verify(active);active();
    r=await fetcher(origin+'/v12/import/plan',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',signal:controller.signal,headers:{'Content-Type':safe.mime,'X-Asia-CSRF':csrf,'X-Asia-Import-Consent':'reviewed-v1','X-Asia-Import-Request':crypto.randomUUID()},body:safe.bytes});
    safe.bytes.fill(0);active();check(r.ok&&r.body&&/^application\/json(?:;|$)/i.test(r.headers.get('Content-Type')||''),'Análisis no disponible');
    reader=r.body.getReader();controller.signal.addEventListener('abort',cancel,{once:true});const decoder=new TextDecoder('utf-8',{fatal:true});let text='',n=0,reads=0;
    for(;;){active();check(++reads<=16384,'Respuesta demasiado fragmentada');const {done,value}=await reader.read();active();if(done)break;check(value instanceof Uint8Array,'Respuesta inválida');n+=value.byteLength;check(n<=150000,'Respuesta demasiado grande');text+=decoder.decode(value,{stream:true})}
    const x=JSON.parse(text+decoder.decode());check(x?.ok===true&&Object.keys(x).length===2&&Object.hasOwn(x,'plan'),'Respuesta inválida');
    const plan=validateExtractedPlan(x.plan);await verify(active);active();return plan;
   }finally{controller.signal.removeEventListener('abort',cancel);cancel();reader?.releaseLock();safe.bytes.fill(0);inFlight--}
  })();
  try{const result=await Promise.race([work,stopped]);active();return result}finally{clearTimeout(timer);controller.abort();abort=null;busy=false}
 }
 await verify();return Object.freeze({mode:'provider',analyze,discard,close,available:()=>!closed});
}
