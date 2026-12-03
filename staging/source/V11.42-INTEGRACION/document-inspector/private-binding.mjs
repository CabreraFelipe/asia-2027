// Private binding protocol, not a public HTTP server. The runtime executor must
// enforce isolation, bounded stdout/stderr, and termination independently.
import {validatePlanFile} from '../src/document-plan-import.mjs';
const LIMIT=10*1024*1024, HEADER=512;
const check=x=>{if(!x)throw Error('Archivo no verificable')};
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const integer=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const fail=()=>new Response(null,{status:422,headers:{'Cache-Control':'no-store'}});
export function parseInspectorFrame(result,mime){
 check(result?.exitCode===0&&result.stderrBytes===0&&result.stdout instanceof Uint8Array&&result.stdout.length<=LIMIT+HEADER+1);
 const raw=result.stdout,stop=raw.indexOf(10);check(stop>0&&stop<=HEADER);
 const meta=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw.subarray(0,stop))),image=mime!=='application/pdf';
 check(exact(meta,image?['safe','mime','pages','width','height','size']:['safe','mime','pages','size'])&&meta.safe===true&&meta.mime===mime&&integer(meta.pages,1,10)&&integer(meta.size,8,LIMIT)&&meta.size===raw.length-stop-1);
 if(image)check(meta.pages===1&&integer(meta.width,1,20000000)&&integer(meta.height,1,20000000)&&meta.width*meta.height<=20000000);
 const clean=validatePlanFile({mime,bytes:raw.subarray(stop+1)});
 const headers={'Content-Type':mime,'X-Asia-Inspector':'raster-v1','X-Asia-Pages':String(meta.pages),'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
 if(image){headers['X-Asia-Width']=String(meta.width);headers['X-Asia-Height']=String(meta.height)}
 return {bytes:clean.bytes,headers};
}
export function createPrivateInspectorBinding({enabled=false,runIsolated,deadlineMs=18000}={}){
 check(enabled===true&&typeof runIsolated==='function'&&integer(deadlineMs,1,20000));
 let busy=false;
 return Object.freeze({async fetch(url,options){
  if(busy)return new Response(null,{status:429,headers:{'Cache-Control':'no-store'}});
  let source,job,timer,external;const controller=new AbortController(),abort=()=>controller.abort();
  try{
   check(url==='https://document-inspector.internal/inspect'&&options?.method==='POST'&&options.redirect==='error'&&exact(options.headers,['Content-Type']));
   external=options.signal;check(external===undefined||external instanceof AbortSignal);check(!external?.aborted);
   source=validatePlanFile({mime:options.headers['Content-Type'],bytes:options.body});
   const stop=new Promise((_,reject)=>{controller.signal.addEventListener('abort',()=>reject(Error('cancelled')),{once:true});timer=setTimeout(abort,deadlineMs)});
   busy=true;
   // The job owns its buffers until the executor settles, even after the caller leaves.
   job=Promise.resolve().then(async()=>{
    let result,out;try{
     check(!controller.signal.aborted);
     result=await runIsolated({mime:source.mime,bytes:source.bytes,signal:controller.signal,deadlineMs,maxStdout:LIMIT+HEADER+1,maxStderr:512});
     check(!controller.signal.aborted);out=parseInspectorFrame(result,source.mime);
     return new Response(out.bytes,{status:200,headers:out.headers});
    }finally{out?.bytes.fill(0);if(result?.stdout instanceof Uint8Array)result.stdout.fill(0);source.bytes.fill(0);busy=false}
   });
   external?.addEventListener('abort',abort,{once:true});if(external?.aborted)abort();
   return await Promise.race([job,stop]);
  }catch{return fail()}finally{clearTimeout(timer);external?.removeEventListener?.('abort',abort);controller.abort();if(!job)source?.bytes.fill(0)}
 }});
}
