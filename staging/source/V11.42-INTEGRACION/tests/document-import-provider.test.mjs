import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createDocumentImportRoute} from '../src/document-import-route.mjs';
import {createDocumentProvider} from '../src/document-import-provider.mjs';
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON; CREATE TABLE accounts_v11(account_id TEXT PRIMARY KEY);');db.exec(readFileSync(new URL('../migrations/0014_document_import_quota.proposed.sql',import.meta.url),'utf8'));
const A='acct_'+'a'.repeat(32),B='acct_'+'b'.repeat(32),origin='https://app.example.test';
for(const a of [A,B])db.prepare('INSERT INTO accounts_v11 VALUES(?)').run(a);
const adapter={prepare(sql){let args=[];return {bind(...x){args=x;return this},async run(){return {success:true,meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}}}};
const ident=accountId=>({ok:true,syntheticOnly:false,accountId,csrf:'fixture-csrf-123456789'});let session=ident(A),calls=0,mode='ok',safe=true;
const diet={version:1,kind:'diet',name:'Dieta',notes:null,uncertainties:[],days:[{label:'Lunes',weekday:1,sections:[{label:'Desayuno',items:[{name:'Avena',quantity:'50 g',source:'50 g de avena'}]}]}]};
const routine={version:1,kind:'routine',name:'Fuerza',notes:null,uncertainties:[],days:[{label:'Día A',weekday:null,cardio:{state:'planned',order:'after',activity:'Cinta',minutes:null,source:'Cinta después de fuerza'},sections:[{label:'Ejercicios',items:[{name:'Sentadilla con barra',sets:3,min:8,max:10,rest:null,source:'Sentadilla 3x8-10'}]}]}]};
const pdf=new TextEncoder().encode('%PDF-1.7 fixture'),png=Uint8Array.of(137,80,78,71,13,10,26,10,0,1);
const inspectFile=async f=>({safe,mime:f.mime,bytes:new Uint8Array(f.bytes),pages:1,width:100,height:100});
const fetchImpl=async(url,o)=>{calls++;assert.equal(url,'https://api.openai.com/v1/responses');const body=JSON.parse(o.body),part=body.input[0].content[0];assert.equal(body.store,false);assert.equal(body.text.format.strict,true);assert.match(body.instructions,/No representes cardio como una serie de fuerza/);const schema=body.text.format.schema.properties.result.anyOf[0].properties.plan.anyOf;assert.ok(!schema[0].properties.days.items.required.includes('cardio'));assert.ok(schema[1].properties.days.items.required.includes('cardio'));assert.equal(JSON.stringify(body).includes(session.accountId),false);assert.equal(o.redirect,'error');
 if(part.type==='input_file'){assert.equal(part.filename,'plan.pdf');assert.equal(part.file_data,'data:application/pdf;base64,'+Buffer.from(pdf).toString('base64'))}
 else{assert.equal(part.type,'input_image');assert.equal(part.image_url,'data:image/png;base64,'+Buffer.from(png).toString('base64'))}
 if(mode==='switch')session=ident(A);
 const result=mode==='unreadable'?{status:'unreadable',reason:'No hay plan'}:{status:'ok',plan:part.type==='input_file'?diet:routine};
 return new Response(JSON.stringify({status:'completed',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify({result})}]}]}),{headers:{'Content-Type':'application/json'}})};
const opts={enabled:true,origin,authenticate:async()=>session,db:adapter,apiKey:'fixture-not-a-real-api-key',model:'fixture-model',inspectFile,fetchImpl,now:()=>1795700000000,perDay:3,globalPerDay:6};
assert.throws(()=>createDocumentProvider({...opts,inspectFile:undefined}));assert.throws(()=>createDocumentImportRoute({...opts,enabled:false}));
const route=createDocumentImportRoute(opts),id=i=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0');
const req=(i,body=pdf,mime='application/pdf',extra={})=>new Request(origin+'/v12/import/plan',{method:'POST',headers:{Origin:origin,'Content-Type':mime,'X-Asia-CSRF':session.csrf,'X-Asia-Import-Consent':'reviewed-v1','X-Asia-Import-Request':id(i),...extra},body});
assert.equal((await route.fetch(req(1,pdf,'application/pdf',{'X-Asia-Import-Consent':'no'}))).status,403);assert.equal(calls,0);
assert.deepEqual(await (await route.fetch(req(1))).json(),{ok:true,plan:diet});
assert.equal((await route.fetch(req(1))).status,429);
assert.deepEqual(await (await route.fetch(req(2,png,'image/png'))).json(),{ok:true,plan:routine});
mode='unreadable';assert.equal((await route.fetch(req(3))).status,503);assert.equal((await route.fetch(req(4))).status,429);assert.equal(calls,3);
session=ident(B);safe=false;assert.equal((await route.fetch(req(1))).status,503);assert.equal(calls,3);
safe=true;mode='switch';assert.equal((await route.fetch(req(2))).status,503);assert.equal(calls,4);
assert.deepEqual(db.prepare('SELECT account_id,COUNT(*) n FROM document_import_reservations_v12 GROUP BY account_id ORDER BY account_id').all().map(x=>[x.account_id,x.n]),[[A,3],[B,2]]);
// Session verification after asynchronous inspection, before the only upstream call.
let entered,release;
const delayed=()=>new Promise(resolve=>{release=resolve;entered()});
const waitForInspection=()=>new Promise(resolve=>{entered=resolve});
const raceRoute=createDocumentImportRoute({...opts,perDay:10,globalPerDay:20,inspectFile:async f=>{const snapshot=await inspectFile(f);await delayed();return snapshot}});
session=ident(A);mode='ok';const previous=calls;
let ready=waitForInspection(),pending=raceRoute.fetch(req(10));await ready;
session=ident(B);release();assert.equal((await pending).status,503);assert.equal(calls,previous);
session=ident(A);ready=waitForInspection();const controller=new AbortController();
pending=raceRoute.fetch(new Request(req(11),{signal:controller.signal}));await ready;controller.abort();
assert.equal((await pending).status,503);release();await new Promise(r=>setTimeout(r,0));assert.equal(calls,previous);
const cancelled=new AbortController();cancelled.abort();
assert.notEqual((await raceRoute.fetch(new Request(req(12),{signal:cancelled.signal}))).status,200);assert.equal(calls,previous);
ready=waitForInspection();pending=raceRoute.fetch(req(13));await ready;release();
assert.deepEqual(await (await pending).json(),{ok:true,plan:diet});assert.equal(calls,previous+1);
// Reject incomplete or malformed uploads before quota reservation or provider invocation.
const countBefore=db.prepare('SELECT COUNT(*) n FROM document_import_reservations_v12').get().n,upstreamBefore=calls;
assert.equal((await raceRoute.fetch(req(14,pdf,'application/pdf',{'Content-Length':String(pdf.length+1)}))).status,400);
assert.equal((await raceRoute.fetch(req(15,pdf,'application/pdf',{'Content-Length':'10485761'}))).status,413);
assert.equal((await raceRoute.fetch(req(16,png,'application/pdf'))).status,400);
const uploadAbort=new AbortController();uploadAbort.abort();
assert.notEqual((await raceRoute.fetch(new Request(req(17),{signal:uploadAbort.signal}))).status,200);
assert.equal(db.prepare('SELECT COUNT(*) n FROM document_import_reservations_v12').get().n,countBefore);
assert.equal(calls,upstreamBefore);
db.close();console.log('Document extraction: authenticated gateway, independent SQLite quota, PDF/image structured requests, mandatory inspection and account switching PASS (mock inspector and upstream)');

// A response that arrives after cancellation still relinquishes its body.
let resolveLate,startedLate,lateCancelled=false;
const lateStarted=new Promise(resolve=>startedLate=resolve);
const lateProvider=createDocumentProvider({...opts,fetchImpl:()=>{
 startedLate();
 return new Promise(resolve=>resolveLate=resolve);
}});
const lateAbort=new AbortController();
const lateWork=lateProvider.extract({mime:'image/png',bytes:new Uint8Array([137,80,78,71,13,10,26,10])},{signal:lateAbort.signal});
await lateStarted;
lateAbort.abort();
await assert.rejects(lateWork);
resolveLate(new Response(new ReadableStream({cancel(){lateCancelled=true}}),{headers:{'Content-Type':'application/json'}}));
await new Promise(resolve=>setImmediate(resolve));
assert.ok(lateCancelled);

// The deadline also cancels a pending read from an otherwise successful response.
let bodyCancelled=false;
const stalledProvider=createDocumentProvider({...opts,timeoutMs:30,inspectFile:async f=>({safe:true,mime:f.mime,bytes:f.bytes,pages:1,width:1,height:1}),fetchImpl:async()=>new Response(new ReadableStream({cancel(){bodyCancelled=true}}),{headers:{'Content-Type':'application/json'}})});
await assert.rejects(()=>stalledProvider.extract({mime:'image/png',bytes:new Uint8Array([137,80,78,71,13,10,26,10])}));
assert.ok(bodyCancelled);
