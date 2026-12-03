// A trusted private host must invoke the one-shot sanitizer inside an isolated sandbox.
// No public URL, credentials, original filename, or account ID are passed.
import {validatePlanFile} from './document-plan-import.mjs';
const check=x=>{if(!x)throw Error('Archivo no verificable')};
const LIMIT=10*1024*1024;
export function createDocumentFileInspector({enabled=false,binding,deadlineMs=20000}={}){
 check(enabled===true&&typeof binding?.fetch==='function'&&Number.isSafeInteger(deadlineMs)&&deadlineMs>=1&&deadlineMs<=30000);
 return async function inspect(file,{signal}={}){
  check(signal===undefined||signal instanceof AbortSignal);check(!signal?.aborted);
  const source=validatePlanFile(file),controller=new AbortController(),abort=()=>controller.abort();let timer;
  const stop=new Promise((_,reject)=>{controller.signal.addEventListener('abort',()=>reject(Error('Archivo no verificable')),{once:true});timer=setTimeout(abort,deadlineMs)});
  signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
  // The work owns its input until fetch settles, even when the caller stops waiting.
  const work=(async()=>{
   let response,rd,combined,clean;const chunks=[];
   const cancel=()=>{try{void (rd?rd.cancel():response?.body?.cancel())?.catch(()=>{})}catch{}};
   try{
    check(!controller.signal.aborted);
    response=await binding.fetch('https://document-inspector.internal/inspect',{method:'POST',redirect:'error',cache:'no-store',signal:controller.signal,headers:{'Content-Type':source.mime},body:source.bytes});
    source.bytes.fill(0);
    check(!controller.signal.aborted&&response.ok&&response.body&&response.headers.get('Content-Type')===source.mime&&response.headers.get('X-Asia-Inspector')==='raster-v1');
    const number=k=>{const v=response.headers.get(k);check(typeof v==='string'&&/^[1-9][0-9]{0,7}$/.test(v));return Number(v)};
    const pages=number('X-Asia-Pages');check(pages<=10);
    let dimensions={};
    if(source.mime!=='application/pdf'){const width=number('X-Asia-Width'),height=number('X-Asia-Height');check(pages===1&&width*height<=20000000);dimensions={width,height}}
    rd=response.body.getReader();controller.signal.addEventListener('abort',cancel,{once:true});let total=0,reads=0;
    for(;;){check(!controller.signal.aborted&&++reads<=16384);const {done,value}=await rd.read();check(!controller.signal.aborted);if(done)break;check(value instanceof Uint8Array);total+=value.byteLength;check(total<=LIMIT);chunks.push(new Uint8Array(value))}
    combined=new Uint8Array(total);let offset=0;for(const chunk of chunks){combined.set(chunk,offset);offset+=chunk.length}
    clean=validatePlanFile({mime:source.mime,bytes:combined});check(!controller.signal.aborted);
    return {safe:true,mime:source.mime,pages,...dimensions,bytes:clean.bytes};
   }catch{clean?.bytes.fill(0);throw Error('Archivo no verificable')}finally{
    controller.signal.removeEventListener('abort',cancel);cancel();rd?.releaseLock();combined?.fill(0);for(const chunk of chunks)chunk.fill(0);source.bytes.fill(0);
   }
  })();
  try{return await Promise.race([work,stop])}finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);abort()}
 };
}
