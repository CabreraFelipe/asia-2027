// Bounded binary upload reader. Owns only private copies, not transport buffers.
const LIMIT=10*1024*1024,MAX_READS=16384;
export async function readDocumentUpload(request,{deadlineMs=20000}={}){
 if(!Number.isSafeInteger(deadlineMs)||deadlineMs<1||deadlineMs>30000||!request.body)throw Error('file');
 if(request.signal.aborted)throw Error('cancelled');
 const declared=request.headers.get('Content-Length');
 if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>LIMIT))throw Error('size');
 const reader=request.body.getReader(),parts=[];let timer,cleanup=()=>{},n=0,reads=0,stopped=false;
 const cancel=()=>{try{void reader.cancel().catch(()=>{})}catch{}};
 const stop=new Promise((_,reject)=>{
  function fail(){if(stopped)return;stopped=true;cancel();reject(Error('cancelled'))}
  request.signal.addEventListener('abort',fail,{once:true});
  timer=setTimeout(fail,deadlineMs);
  cleanup=()=>request.signal.removeEventListener('abort',fail);
  if(request.signal.aborted)fail();
 });
 const work=(async()=>{
  try{
   for(;;){
    if(stopped||request.signal.aborted)throw Error('cancelled');
    if(++reads>MAX_READS)throw Error('size');
    const {done,value}=await reader.read();
    if(stopped||request.signal.aborted)throw Error('cancelled');
    if(done)break;
    if(!(value instanceof Uint8Array))throw Error('file');
    n+=value.byteLength;if(n>LIMIT)throw Error('size');
    if(value.byteLength)parts.push(new Uint8Array(value));
   }
   if(declared!==null&&n!==Number(declared))throw Error('file');
   const result=new Uint8Array(n);let i=0;
   for(const part of parts){result.set(part,i);i+=part.length}
   return result;
  }finally{for(const part of parts)part.fill(0);cancel();reader.releaseLock()}
 })();
 try{return await Promise.race([work,stop])}finally{clearTimeout(timer);cleanup();stopped=true;cancel()}
}
