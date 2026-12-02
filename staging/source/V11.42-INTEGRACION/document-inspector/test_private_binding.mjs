import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createPrivateInspectorBinding,parseInspectorFrame} from './private-binding.mjs';
import {createDocumentFileInspector} from '../src/document-file-inspector.mjs';
import {createDocumentProvider} from '../src/document-import-provider.mjs';
const image=process.env.INSPECTOR_TEST_IMAGE;
assert.ok(image,'CI image required');
const run=({mime,bytes,signal,deadlineMs,maxStdout,maxStderr})=>new Promise((resolve,reject)=>{
 const child=spawn('docker',['run','--rm','-i','--network','none','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','--pids-limit','32','--memory','512m','--cpus','1','--tmpfs','/tmp:rw,noexec,nosuid,size=96m',image,'--mime',mime],{stdio:['pipe','pipe','pipe']});
 let out=[],n=0,err=0,failed=false;const kill=()=>{failed=true;child.kill('SIGKILL')};const timer=setTimeout(kill,deadlineMs);
 signal.addEventListener('abort',kill,{once:true});if(signal.aborted)kill();
 child.stdout.on('data',v=>{n+=v.length;if(n>maxStdout)kill();else out.push(v)});child.stderr.on('data',v=>{err+=v.length;if(err>maxStderr)kill()});
 child.stdin.on('error',()=>{});child.on('error',reject);child.on('close',code=>{clearTimeout(timer);signal.removeEventListener('abort',kill);if(failed)return reject(Error('executor failed'));resolve({exitCode:code,stderrBytes:err,stdout:new Uint8Array(Buffer.concat(out))})});child.stdin.end(bytes);
});
// Tiny PNG from actual generator; fixture files produced inside the isolated image.
const fixtures=process.argv.slice(2);assert.equal(fixtures.length,3);
const {readFileSync}=await import('node:fs');
const png=new Uint8Array(readFileSync(fixtures[0])),jpg=new Uint8Array(readFileSync(fixtures[1])),pdf=new Uint8Array(readFileSync(fixtures[2]));
const bind=createPrivateInspectorBinding({enabled:true,runIsolated:run}),inspect=createDocumentFileInspector({enabled:true,binding:bind});
let clean;
for(const [mime,bytes,pages] of [['image/png',png,1],['image/jpeg',jpg,1],['application/pdf',pdf,2]]){
 clean=await inspect({mime,bytes});assert.equal(clean.pages,pages);assert.equal(clean.mime,mime);assert.ok(clean.bytes.length>8);
 assert.ok(!Buffer.from(clean.bytes).includes(Buffer.from('fixture-private-metadata')));
}
assert.throws(()=>createPrivateInspectorBinding({runIsolated:run}));await assert.rejects(()=>inspect({mime:'application/pdf',bytes:new TextEncoder().encode('%PDF-1.7 corrupted document')}));
const plan={version:1,kind:'diet',name:'Dieta de prueba',days:[{label:'Lunes',weekday:1,sections:[{label:'Desayuno',items:[{name:'Avena',quantity:'50 g',source:'50 g avena'}]}]}],notes:null,uncertainties:[]};
let providerCalls=0;const provider=createDocumentProvider({enabled:true,apiKey:'synthetic-key-not-real-12345678',model:'mock',inspectFile:inspect,fetchImpl:async(url,opts)=>{
 providerCalls++;assert.equal(url,'https://api.openai.com/v1/responses');const body=JSON.parse(opts.body);assert.equal(body.store,false);const f=body.input[0].content[0];const bytes=Buffer.from(f.image_url.split(',')[1],'base64');assert.ok(!bytes.includes(Buffer.from('fixture-private-metadata')));
 return Response.json({status:'completed',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify({result:{status:'ok',plan}})}]}]});
}});
assert.deepEqual(await provider.extract({mime:'image/png',bytes:png}),plan);assert.equal(providerCalls,1);
await assert.rejects(()=>provider.extract({mime:'image/png',bytes:png.slice(0,15)}));assert.equal(providerCalls,1);
const opts={method:'POST',redirect:'error',headers:{'Content-Type':'image/png'},body:png};
assert.equal((await bind.fetch('https://wrong.example/inspect',opts)).status,422);
for(const result of [{exitCode:1,stderrBytes:0,stdout:png},{exitCode:0,stderrBytes:1,stdout:png},{exitCode:0,stderrBytes:0,stdout:new TextEncoder().encode('{}\nnot a file')}])assert.throws(()=>parseInspectorFrame(result,'image/png'));
let release;const slow=createPrivateInspectorBinding({enabled:true,deadlineMs:10,runIsolated:()=>new Promise(r=>release=r)});
assert.equal((await slow.fetch('https://document-inspector.internal/inspect',opts)).status,422);
assert.equal((await slow.fetch('https://document-inspector.internal/inspect',opts)).status,429);
release({exitCode:1,stderrBytes:0,stdout:new Uint8Array()});
console.log('Private inspector protocol + real raster PNG/JPEG/PDF + mock provider and failure gates PASS');
