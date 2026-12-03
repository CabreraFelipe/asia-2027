// Dedicated trusted runner candidate only. Never expose Docker access to a public service.
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
const LIMIT=10*1024*1024,check=(ok)=>{if(!ok)throw Error('Inspector executor unavailable')},int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const imageOK=x=>typeof x==='string'&&/^sha256:[a-f0-9]{64}$/.test(x),idOK=x=>/^[a-f0-9]{64}$/.test(x);
const failure=()=>Error('Inspector executor unavailable');
function dockerCommand(args,{input,signal,timeoutMs,maxStdout,maxStderr}){
 return new Promise((resolve,reject)=>{
  if(signal?.aborted)return reject(failure());
  const child=spawn('/usr/bin/docker',['--host','unix:///var/run/docker.sock',...args],{stdio:['pipe','pipe','pipe'],env:{PATH:'/usr/bin:/bin',HOME:'/nonexistent',LANG:'C',LC_ALL:'C'}});
  let done=false,n=0,err=0;const parts=[];
  function finish(error,code){if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);if(error){child.kill('SIGKILL');child.stdin.destroy();child.stdout.destroy();child.stderr.destroy();}const stdout=error?null:Buffer.concat(parts,n);for(const p of parts)p.fill(0);parts.length=0;if(error)reject(failure());else resolve({exitCode:code,stdout,stderrBytes:err})}
  const abort=()=>finish(true),timer=setTimeout(abort,timeoutMs);
  child.on('error',abort);child.on('close',(code,sig)=>finish(!Number.isInteger(code)||!!sig,code));
  child.stdout.on('data',p=>{if(done){p.fill(0);return}n+=p.length;if(n>maxStdout){p.fill(0);abort()}else parts.push(p)});
  child.stderr.on('data',p=>{err+=p.length;p.fill(0);if(err>maxStderr)abort()});child.stdin.on('error',()=>{});
  signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();else child.stdin.end(input);
 });
}
export function createDockerInspectorExecutor({image,command=dockerCommand}={}){
 check(imageOK(image)&&typeof command==='function');let busy=false,poisoned=false;
 return async function run({mime,bytes,signal,deadlineMs,maxStdout,maxStderr}={}){
  check(!busy&&!poisoned&&['application/pdf','image/png','image/jpeg'].includes(mime)&&bytes instanceof Uint8Array&&int(bytes.length,8,LIMIT)&&int(deadlineMs,1,20000)&&int(maxStdout,1,LIMIT+513)&&int(maxStderr,0,512)&&signal instanceof AbortSignal&&!signal.aborted);
  const input=Buffer.from(bytes),name='metele-inspector-'+randomUUID(),end=performance.now()+deadlineMs;let id=null,created=false,result=null;
  const remaining=()=>Math.max(1,Math.floor(end-performance.now())),control={maxStdout:128,maxStderr:512};busy=true;
  try{
   // Creation is bounded but not interrupted by client cancellation: retain its ID for cleanup.
   const c=await command(['create','--name',name,'--pull','never','-i','--network','none','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','--user','65532:65532','--pids-limit','32','--memory','512m','--memory-swap','512m','--cpus','1','--log-driver','none','--tmpfs','/tmp:rw,noexec,nosuid,nodev,size=96m',image,'--mime',mime],{...control,timeoutMs:Math.min(5000,remaining())});
   try{const value=c.stdout.toString('utf8').trim();check(c.exitCode===0&&c.stderrBytes===0&&idOK(value));id=value;created=true}finally{c.stdout.fill(0)}
   check(!signal.aborted&&performance.now()<end);
   result=await command(['start','--attach','--interactive',id],{input,signal,timeoutMs:remaining(),maxStdout,maxStderr});
   check(!signal.aborted&&performance.now()<end&&result.exitCode===0&&result.stderrBytes===0&&result.stdout.length<=maxStdout);
  }catch{if(!created)poisoned=true;result?.stdout?.fill(0);result=null}
  finally{
   input.fill(0);
   // Always remove by ID (or unique name if creation was inconclusive).
   // Any uncertain creation/removal permanently disables this executor instance.
   try{const c=await command(['rm','--force','--volumes',id??name],{...control,timeoutMs:5000});try{check(c.exitCode===0&&c.stderrBytes===0)}finally{c.stdout.fill(0)}}catch{poisoned=true}
   busy=false;
  }
  if(poisoned||signal.aborted||performance.now()>=end||!result){result?.stdout.fill(0);throw failure()}
  return result;
 };
}
