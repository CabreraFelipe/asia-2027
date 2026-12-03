import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createDockerInspectorExecutor} from './docker-executor.mjs';
import './test-executor.mjs';
import './test-binding-lifecycle.mjs';
import {createPrivateInspectorBinding,parseInspectorFrame} from './private-binding.mjs';
import {createDocumentFileInspector} from '../src/document-file-inspector.mjs';
import {createDocumentProvider} from '../src/document-import-provider.mjs';
const image=process.env.INSPECTOR_TEST_IMAGE;
assert.ok(image,'CI image required');
const pinned=execFileSync('docker',['image','inspect','--format','{{.Id}}',image],{encoding:'utf8',timeout:5000}).trim();
const run=createDockerInspectorExecutor({image:pinned});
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
// Compare the exact sanitized bytes from each invocation, including rebuilt PDF.
const alternatives={...plan,days:[{...plan.days[0],sections:[{label:'Desayuno',alternatives:[
 {label:'Opción A',items:[{name:'Avena',quantity:'50 g',source:'50 g avena'}]},
 {label:'Opción B',items:[{name:'Pan',quantity:'2 rebanadas',source:'2 rebanadas de pan'}]}
]}]}]};
const routine={...plan,kind:'routine',name:'Rutina sintética',days:[{label:'Lunes',weekday:1,
 cardio:{state:'planned',order:'after',activity:'Bicicleta',minutes:15,source:'Bicicleta 15 min después'},
 sections:[{label:'Fuerza',items:[{name:'Sentadilla',sets:3,min:8,max:10,rest:60,source:'Sentadilla 3×8–10, 60 s'}]}]
}]};
for(const [mime,bytes,expected] of [['image/png',png,routine],['image/jpeg',jpg,alternatives],['application/pdf',pdf,alternatives]]){
 let sanitized,verified=false,sent=false;
 const extractor=createDocumentProvider({enabled:true,apiKey:'synthetic-key-not-real-12345678',model:'mock',
  inspectFile:async(...args)=>{const result=await inspect(...args);sanitized=Buffer.from(result.bytes);return result},
  fetchImpl:async(_url,{body})=>{
   assert.ok(verified);sent=true;
   const part=JSON.parse(body).input[0].content[0];
   const data=mime==='application/pdf'?part.file_data:part.image_url;
   assert.ok(data.startsWith('data:'+mime+';base64,'));
   assert.deepEqual(Buffer.from(data.split(',')[1],'base64'),sanitized);
   return Response.json({status:'completed',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify({result:{status:'ok',plan:expected}})}]}]});
  }});
 assert.deepEqual(await extractor.extract({mime,bytes},{verifySession:async()=>{verified=true}}),expected);
 assert.ok(sent);
}
const opts={method:'POST',redirect:'error',headers:{'Content-Type':'image/png'},body:png};
assert.equal((await bind.fetch('https://wrong.example/inspect',opts)).status,422);
for(const result of [{exitCode:1,stderrBytes:0,stdout:png},{exitCode:0,stderrBytes:1,stdout:png},{exitCode:0,stderrBytes:0,stdout:new TextEncoder().encode('{}\nnot a file')}])assert.throws(()=>parseInspectorFrame(result,'image/png'));
let release;const slow=createPrivateInspectorBinding({enabled:true,deadlineMs:10,runIsolated:()=>new Promise(r=>release=r)});
assert.equal((await slow.fetch('https://document-inspector.internal/inspect',opts)).status,422);
assert.equal((await slow.fetch('https://document-inspector.internal/inspect',opts)).status,429);
release({exitCode:1,stderrBytes:0,stdout:new Uint8Array()});
console.log('Private inspector protocol + real raster PNG/JPEG/PDF + mock provider and failure gates PASS');
