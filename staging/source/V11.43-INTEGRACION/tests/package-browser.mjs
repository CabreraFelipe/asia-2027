import {fileURLToPath} from 'node:url';
// Real package Worker and browser over loopback HTTPS. No production network or credentials.
import assert from 'node:assert/strict';
import {createServer} from 'node:https';
import {spawn,execFileSync} from 'node:child_process';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,extname} from 'node:path';
import {once} from 'node:events';
import {DatabaseSync} from 'node:sqlite';
import worker from '../../V11.42-INTEGRACION/dist/server/index.mjs';
import {digest} from '../../V11.42-INTEGRACION/dist/server/staging/source/official/V11.24-STAGING/src/security1111.mjs';
const host='asia-v1142-candidate-staging.example.workers.dev',origin='https://'+host,home=origin+'/v11.42/index.html',root=fileURLToPath(new URL('../../V11.42-INTEGRACION/dist/',import.meta.url));
const A='acct_'+'a'.repeat(32),B='acct_'+'b'.repeat(32),C='acct_'+'c'.repeat(32),ta='A'.repeat(43),tb='B'.repeat(43),tc='C'.repeat(43),db=new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys=ON');
for(const n of ['0001_staging.sql','0006_identity_oidc.sql','0007_synthetic_journal_v115.sql','0009_large_sync.sql'])db.exec(readFileSync(root+'migrations/'+n,'utf8'));
db.exec(readFileSync(new URL('../../V11.42-INTEGRACION/migrations/0010_managed_keys.proposed.sql',import.meta.url),'utf8'));
for(const [id,t,email,csrf] of [[A,ta,'a@example.invalid','a'.repeat(43)],[B,tb,'b@example.invalid','b'.repeat(43)],[C,tc,'c@example.invalid','c'.repeat(43)]]){
 // A and B predate the rollout. Install the enrollment trigger before C's first account insertion.
 if(id===C)db.exec(readFileSync(new URL('../../V11.42-INTEGRACION/migrations/0015_new_account_enrollment.proposed.sql',import.meta.url),'utf8'));
 db.prepare('INSERT INTO accounts_v11 VALUES(?,?,?,?)').run(id,'https://accounts.google.com',email,new Date().toISOString());
 db.prepare('INSERT INTO auth_oidc_sessions_v1111(token_digest,account_id,csrf,email_digest,created_at,expires_at) VALUES(?,?,?,?,?,?)').run(await digest(t),id,csrf,await digest(email),Date.now(),Date.now()+600000);
}
assert.deepEqual(db.prepare('SELECT account_id,enrollment_kind,envelope FROM managed_account_keys_v1152 ORDER BY account_id').all().map(row=>({...row})),[{account_id:C,enrollment_kind:'new',envelope:null}]);
// Synthetic version switch exercises the actual reload without publishing a second package.
const currentVersion=readFileSync(root+'assets/v11.42/entry.js','utf8').match(/^\/\/ asia-pilot-package-sha256: ([a-f0-9]{64})$/m)?.[1];
assert.ok(currentVersion,'Huella de paquete no disponible');
const nextVersion=currentVersion==='f'.repeat(64)?'e'.repeat(64):'f'.repeat(64);let useNextVersion=false;
const objects=new Map(),mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json','.png':'image/png','.css':'text/css; charset=utf-8'};
const env={STAGING_MODE:'asia-v1111-identity-private',STAGING_ORIGIN:origin,STAGING_ALLOW_V1142_TESTS:'true',STAGING_ALLOW_V1138_TESTS:'true',STAGING_ALLOW_V1139_TESTS:'true',STAGING_GOOGLE_CLIENT_ID:'test.apps.googleusercontent.com',STAGING_GOOGLE_CLIENT_SECRET:'synthetic-only',STAGING_ALLOWED_EMAILS:'a@example.invalid,b@example.invalid,c@example.invalid',STAGING_ALLOW_MANAGED_KEYS_1152:'true',STAGING_MANAGED_KEK_ID_1152:'ci-v1',STAGING_MANAGED_KEK_1152:Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url'),
 STAGING_DB:{prepare(sql){let args=[];return {bind(...a){args=a;return this},async first(){return db.prepare(sql).get(...args)||null},async all(){return {results:db.prepare(sql).all(...args)}},async run(){return db.prepare(sql).run(...args)}}}},
 STAGING_SYNC_OBJECTS:{async put(k,v){objects.set(k,new Uint8Array(v))},async get(k){const v=objects.get(k);return v?{size:v.length,arrayBuffer:async()=>v.buffer.slice(0)}:null},async delete(k){objects.delete(k)}},
 STAGING_PWA_ASSETS:{async fetch(r){const p=new URL(r.url).pathname;try{return new Response(await readFile(root+'assets'+p),{headers:{'Content-Type':mime[extname(p)]||'application/octet-stream'}})}catch{return new Response(null,{status:404})}}}
};
const dir=await mkdtemp(join(tmpdir(),'asia-pwa-ci-'));let chrome,ws,server,offline=false,slowRequested=false,failHead=false,slowMode=process.env.ASIA_SLOW_DIARY==='1';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let browserFailure;
try{
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',join(dir,'key.pem'),'-out',join(dir,'cert.pem'),'-days','1','-subj','/CN='+host,'-addext','subjectAltName=DNS:'+host],{stdio:'ignore'});
 server=createServer({key:readFileSync(join(dir,'key.pem')),cert:readFileSync(join(dir,'cert.pem'))},async(req,res)=>{
  try{
   if(offline){req.socket.destroy();return}
   const u=new URL(req.url,origin);
   if(u.pathname==='/__ci/writer-tab'){
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end('<!doctype html><title>CI writer lock only</title>');return;
   }
   if(u.pathname==='/__ci/tests/document-review-checkbox.html'){
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
    res.end(await readFile(new URL('../../V11.42-INTEGRACION/tests/document-review-checkbox.html',import.meta.url)));return;
   }
   if(u.pathname==='/__ci/src/document-import-ui.js'){
    res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-store'});
    res.end(await readFile(root+'assets/v11.42/diary/document-import-ui.js'));return;
   }
   if(['/__ci/a','/__ci/b','/__ci/c'].includes(u.pathname)){res.writeHead(200,{'Set-Cookie':'__Host-asia1111_session='+(u.pathname.endsWith('/a')?ta:u.pathname.endsWith('/b')?tb:tc)+'; Path=/; Secure; HttpOnly; SameSite=Lax','Cache-Control':'no-store'});res.end('fixture');return}
   if(u.pathname==='/__ci/version-next'){useNextVersion=true;res.end(nextVersion);return}
   if(u.pathname==='/__ci/version-current'){useNextVersion=false;res.end(currentVersion);return}
   if(u.pathname==='/__ci/offline'){res.end('offline');offline=true;return}
   if(u.pathname==='/__ci/head-fail'){failHead=true;res.end('fixture');return}
   if(u.pathname==='/__ci/head-resume'){failHead=false;res.end('fixture');return}
   if(failHead&&u.pathname==='/v11.38/sync'&&req.method==='GET'){res.writeHead(503);res.end('fixture');return}
   const chunks=[];for await(const x of req)chunks.push(x);
   const r=await worker.fetch(new Request(u,{method:req.method,headers:req.headers,...(['GET','HEAD'].includes(req.method)?{}:chunks.length?{body:Buffer.concat(chunks)}:{})}),env);
   const h=Object.fromEntries(r.headers);if(r.headers.getSetCookie().length)h['set-cookie']=r.headers.getSetCookie();
   let body=Buffer.from(await r.arrayBuffer());
   if(useNextVersion&&r.ok&&['/v11.42/entry.js','/v11.42/app.mjs'].includes(u.pathname)){
    const source=body.toString('utf8');assert.ok(source.includes(currentVersion),'Huella ausente en fixture');
    body=Buffer.from(source.replace(currentVersion,nextVersion));delete h['content-length'];
   }
   if(slowMode&&!slowRequested&&u.pathname==='/v11.42/diary/index.html'&&r.ok){body=Buffer.from(body.toString('utf8').replace(/<\/body>/i,'<img alt="" src="/v11.42/diary/asia-icon-v4-192.png?v=12345678" style="width:1px;height:1px"></body>'));delete h['content-length'];}
   if(slowMode&&u.pathname==='/v11.42/diary/asia-icon-v4-192.png'&&u.search==='?v=12345678'){slowRequested=true;console.log('CI secondary image delayed');await sleep(20000);}
   if(r.status>=400&&r.status!==401)console.log('CI HTTP',r.status,u.pathname);res.writeHead(r.status,h);res.end(body);
  }catch(e){console.error('CI server',e.message);res.writeHead(500);res.end()}
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');
 let port=0,lastProbe="Sin respuesta CDP";
 for(let attempt=0;attempt<3;attempt++){
  const profile=join(dir,'profile-'+attempt);
  chrome=spawn(process.env.CHROME_BIN||'google-chrome',['--headless=new',...(process.platform==='win32'?['--enable-logging=stderr']:[]),'--no-sandbox','--disable-dev-shm-usage','--no-proxy-server','--disable-background-networking','--ignore-certificate-errors','--host-resolver-rules=MAP '+host+' 127.0.0.1:'+server.address().port+', MAP * ~NOTFOUND, EXCLUDE localhost','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe']});
  let log='';chrome.stderr.on('data',b=>log=(log+b).slice(-3000));chrome.on('error',e=>log+=e.message);
  for(let i=0;i<200;i++){if(chrome.exitCode!==null&&!(process.platform==='win32'&&chrome.exitCode===0))break;try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);if(port&&(await fetch('http://127.0.0.1:'+port+'/json/version',{signal:AbortSignal.timeout(1000)})).ok)break;port=0}catch(e){lastProbe=e.message;port=0}await sleep(100)}
  if(port)break;console.log('Chrome startup:',{attempt,pid:chrome.pid,exitCode:chrome.exitCode,signalCode:chrome.signalCode,profile,lastProbe,log});chrome.kill();await sleep(1000)
 }
 assert.ok(port,'Chrome CDP no disponible');
 const page=await (await fetch('http://127.0.0.1:'+port+'/json/new?'+encodeURIComponent(origin+'/__ci/tests/document-review-checkbox.html'),{method:'PUT'})).json();
 ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((ok,fail)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',fail,{once:true})});
 let seq=0;function cmd(method,params={}){return new Promise((ok,fail)=>{const id=++seq,t=setTimeout(()=>{ws.removeEventListener('message',listen);fail(Error('CDP timeout '+method))},120000);function listen(e){const m=JSON.parse(e.data);if(m.id!==id)return;clearTimeout(t);ws.removeEventListener('message',listen);if(m.error||m.result?.exceptionDetails)fail(Error(JSON.stringify(m.error||m.result.exceptionDetails)));else ok(m.result)}ws.addEventListener('message',listen);ws.send(JSON.stringify({id,method,params}))})}
 // Only log failed network paths and browser diagnostic errors from this synthetic fixture.
 ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.method==='Network.responseReceived'&&m.params.response.status>=400){const u=new URL(m.params.response.url);console.log('Browser HTTP',m.params.response.status,u.pathname)}if(m.method==='Runtime.exceptionThrown')console.log('Browser exception',m.params.exceptionDetails.exception?.description?.slice(0,500)||m.params.exceptionDetails.text);if(m.method==='Log.entryAdded'&&m.params.entry.level==='error')console.log('Browser error',m.params.entry.text.slice(0,500))});
 await cmd('Network.enable');await cmd('Runtime.enable');await cmd('Log.enable');
 // Intercept only the original photo origin inside isolated Chrome. Use a valid
 // local PNG for decoding; the original URL and CSP must still be exercised.
 const photoSource='https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/',photoRequests=new Set(),unexpectedPhotoRequests=[];
 const fixturePhoto=readFileSync(root+'assets/v11.42/asia-icon-v4-192.png').toString('base64');
 ws.addEventListener('message',async e=>{
  const m=JSON.parse(e.data);if(m.method!=='Fetch.requestPaused')return;
  const {requestId,request,resourceType}=m.params;
  const url=request.url;
  try{
   if(resourceType==='Image'&&url.startsWith(photoSource)&&/^[A-Za-z0-9_-]+\/[01]\.jpg$/.test(url.slice(photoSource.length))){
    photoRequests.add(url);await cmd('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'image/png'},{name:'Cache-Control',value:'no-store'}],body:fixturePhoto});
   }else{unexpectedPhotoRequests.push(url);await cmd('Fetch.failRequest',{requestId,errorReason:'BlockedByClient'})}
  }catch(e){console.log('CI photo interception error',e.message)}
 });
 await cmd('Fetch.enable',{patterns:[{urlPattern:'https://raw.githubusercontent.com/*'}]});
 const evalJS=async(expression,awaitPromise=false)=>(await cmd('Runtime.evaluate',{expression,awaitPromise,returnByValue:true})).result.value;
 async function ready(expr){for(let i=0;i<200;i++){try{if(await evalJS(expr))return}catch{}await sleep(100)}throw Error('Página no disponible: '+expr)}
 await ready("document.getElementById('result') && document.getElementById('result').textContent!=='Pendiente'");
 assert.equal(await evalJS("document.getElementById('result').textContent"),'PASS','Revisión reversible de documentos en el paquete');
 // Test the complete packaged Running UI in a separate anonymous document.
 // Domain fixture only, no account, diary storage, session, or network.
 await cmd('Page.navigate',{url:'about:blank'});
 await ready("location.href==='about:blank'&&document.readyState==='complete'");
 const runDomain=readFileSync(new URL('../../V11.42-INTEGRACION/src/running1174.js',import.meta.url),'utf8');
 const runUI=readFileSync(root+'assets/v11.42/diary/running1174-ui.js','utf8');
 const longHistory=await evalJS(`(()=>{
  ${runDomain}
  const goals={version:2,primary:'',items:[]},R=window.asiaRunning1174,date=()=> '2026-12-02';
  window.asiaExtras830={goals101:()=>goals};window.asiaSchedule829={planned:()=>null};window.asiaNutrition103={};
  for(const id of ['training','home42']){const e=document.createElement('div');e.id=id;document.body.append(e);}
  let data={settings:{goals101:goals},running1174:R.empty()},refresh=()=>{},writes=0;
  const persist=()=>{writes++;throw Error('El historial no debe guardar')};
  for(let i=0;i<41;i++){
   const row={id:'run-'+i.toString(16).padStart(32,'0'),day:new Date(Date.UTC(2026,9,1+i)).toISOString().slice(0,10),time:'08:00',mode:'Exterior',type:'Rodaje suave',distanceM:5000,seconds:1800,rpe:i===0?4:null,heartRate:i===0?140:null,elevationM:i===0?0:null,notes:i===0?'Nota sintética antigua':''};
   data.running1174=R.addSession(data.running1174,row,goals,date());
  }
  const before=JSON.stringify(data),check=(ok,msg)=>{if(!ok)throw Error(msg)};
  ${runUI}
  const get=id=>document.getElementById(id),panel=get('running1174'),hist=get('runHistory1174'),prev=get('runHistoryPrev1174'),next=get('runHistoryNext1174'),rows=()=>[...hist.querySelectorAll(':scope > div > details')],stamp=()=>hist.querySelector('[role="status"]').textContent;
  panel.open=true;
  check(stamp()==='Carreras 1–20 de 41'&&rows().length===20&&prev.disabled&&!next.disabled,'Primera página Running');
  check(rows()[0].querySelector('summary').textContent.startsWith('2026-11-10'),'Orden descendente Running');
  next.click();check(stamp()==='Carreras 21–40 de 41'&&rows().length===20&&!prev.disabled&&!next.disabled,'Segunda página Running');
  next.click();check(stamp()==='Carreras 41–41 de 41'&&rows().length===1&&next.disabled&&!prev.disabled,'Última página Running');
  const oldest=rows()[0];oldest.querySelector('summary').click();check(oldest.open&&oldest.textContent.includes('2026-10-01')&&oldest.textContent.includes('6:00 min/km')&&oldest.textContent.includes('30 min 0 s')&&oldest.textContent.includes('Nota sintética antigua')&&oldest.textContent.includes('140 lpm')&&oldest.textContent.includes('4/10')&&oldest.textContent.includes('0 m'),'Detalle antiguo íntegro');
  next.click();check(stamp()==='Carreras 41–41 de 41','Límite de página');
  prev.click();prev.click();check(stamp()==='Carreras 1–20 de 41'&&prev.disabled,'Regreso a primera página');
  check(JSON.stringify(data)===before&&writes===0,'Consulta modificó datos');
  next.click();data={...data,running1174:R.empty()};refresh();check(rows().length===0&&stamp()==='Todavía no registraste carreras. Cuando completes una, registrala en Running para verla acá.'&&prev.disabled&&next.disabled&&prev.parentElement.hidden,'Estado vacío');
  check(writes===0,'Render vacío escribió datos');
  return 'PASS';
 })()`);
 assert.equal(longHistory,'PASS','Historial largo Running en Chrome');
 // Running review cancellation: packaged UI + real domain, isolated synthetic read promises.
 await cmd('Page.navigate',{url:'about:blank'});
 await ready("location.href==='about:blank'&&document.readyState==='complete'");
 const runningReview=await evalJS(`(async()=>{
  ${runDomain}
  const R=window.asiaRunning1174,today='2026-12-02',date=()=>today,id='goal-'+'a'.repeat(32),pid='runplan-'+'b'.repeat(32);
  const goals={version:2,primary:id,items:[{id,title:'Meta sintética',kind:'Running',target:'10 km',motivation:'',start:today,deadline:'2027-01-30',status:'Activa',closedOn:'',result:''}]};
  const settings={goals101:goals,personalCalendar1173:today},S={planned:()=>null};
  window.asiaExtras830={goals101:()=>goals};window.asiaSchedule829=S;window.asiaNutrition103={};
  for(const name of ['training','home42']){const e=document.createElement('div');e.id=name;document.body.append(e)}
  let data={settings,running1174:R.addTarget(undefined,{goalId:id,distanceM:10000,raceDate:'2027-01-30',targetSeconds:3000},goals),work:{}},refresh=()=>{},pending=null,reads=0,writes=0,discards=0;
  const persist=()=>{writes++;throw Error('No guardar en revisión')},confirm=()=>false;
  window.asiaCoachPersist1184={review:(kind,request)=>{reads++;return new Promise((resolve,reject)=>{pending={kind,request,resolve,reject}})},apply:()=>{writes++;throw Error('No aplicar en revisión')},discard:()=>{discards++}};
  const check=(ok,msg)=>{if(!ok)throw Error(msg)},tick=()=>new Promise(r=>setTimeout(r,0)),get=id=>document.getElementById(id);
  const finish=async(fail=false)=>{check(!!pending,'Revisión no iniciada');const p=pending;pending=null;if(fail)p.reject(Error('Lectura sintética fallida'));else p.resolve();await tick();};
  ${runUI}
  const panel=get('running1174'),generate=get('runGenerate1174'),activate=get('runActivate1174'),preview=get('runPreview1174'),review=get('runReviewRecovery1197'),apply=get('runApplyRecovery1197'),reject=get('runRejectRecovery1197'),recPreview=get('runRecoveryPreview1197'),recPanel=recPreview.closest('details'),consent=get('runRecoveryConfirm1197'),recoveryStart=get('runRecoveryStart1197');
  const edit=(field,value)=>{field.value=value;field.dispatchEvent(new Event('change',{bubbles:true}))};
  const planForm={goalId:id,start:today,end:'2027-01-20',days:[1,3,6],weeklyMinutes:120,longestMinutes:45,profile:{level:'Habitual',surface:'Exterior',availableMinutes:45,progress:false,symptoms:'Sin síntomas preocupantes',quality:'Intervalos'}};
  panel.open=true;await tick();
  for(const [k,v] of Object.entries({runPlanGoal1174:id,runStart1174:today,runEnd1174:planForm.end,runVolume1174:'120',runLongest1174:'45',runLevel1175:'Habitual',runSurface1175:'Exterior',runAvailable1175:'45',runSymptoms1175:'Sin síntomas preocupantes',runQuality1196:'Intervalos'}))get(k).value=v;
  for(const day of planForm.days)get('runWeekday1174-'+day).checked=true;
  const beforeQuality=JSON.stringify(data),volume=get('runVolume1174');
  generate.click();check(pending?.kind==='runningQuality'&&activate.disabled,'Revisión calidad no iniciada');
  edit(volume,'130');edit(volume,'120');await finish();check(activate.disabled&&!preview.textContent,'Edición revertida restauró revisión calidad');
  generate.click();check(!!pending,'No se puede volver a revisar calidad');panel.open=false;await tick();await finish(true);check(activate.disabled&&!preview.textContent&&!get('runStatus1174').textContent.includes('Lectura sintética fallida'),'Error obsoleto después del cierre');
  panel.open=true;await tick();generate.click();await finish();check(!activate.disabled&&preview.textContent.includes('Borrador'),'Revisión nueva de calidad no disponible');
  panel.open=false;await tick();check(activate.disabled&&!preview.textContent&&JSON.stringify(data)===beforeQuality,'Cerrar revisión calidad altera datos');
  // Seed an active block with the actual domain; no application storage or provider.
  data={...data,running1174:R.activate(data.running1174,R.draft(planForm,data.running1174,goals,settings,today,S),pid,goals,settings,today,S)};
  const beforeRecovery=JSON.stringify(data);
  panel.open=true;recPanel.open=true;await tick();refresh();get('runRecoveryPlan1197').value=pid;recoveryStart.value='2026-12-12';consent.checked=true;
  check(apply.disabled,'Recuperación aplicable sin revisión');
  review.click();check(pending?.kind==='runningRecovery','Revisión recuperación no iniciada');
  consent.checked=false;consent.dispatchEvent(new Event('change',{bubbles:true}));consent.checked=true;consent.dispatchEvent(new Event('change',{bubbles:true}));await finish();check(apply.disabled&&!recPreview.textContent,'Revocar consentimiento restauró recuperación');
  review.click();check(!!pending,'No se puede volver a revisar recuperación');reject.click();await finish();check(apply.disabled&&!recPreview.textContent&&discards===0,'Descartar lectura pendiente conservó propuesta o tocó revisión compartida');
  review.click();recPanel.open=false;await tick();await finish();check(apply.disabled&&!recPreview.textContent,'Cerrar recuperación restauró revisión');
  recPanel.open=true;await tick();review.click();await finish();check(!apply.disabled&&recPreview.textContent.includes('Antes y después'),'Revisión nueva de recuperación no disponible');
  apply.click();await tick();check(!apply.disabled&&JSON.stringify(data)===beforeRecovery,'Rechazar confirmación alteró recuperación');
  reject.click();check(apply.disabled&&!recPreview.textContent&&discards===1,'Descartar propuesta revisada no limpió estado');
  review.click();await finish();check(!apply.disabled,'Revisión tras descartar no disponible');
  data={...data,work:{'2026-12-03_1':{}}};refresh();check(apply.disabled&&!recPreview.textContent,'Cambio de diario conserva revisión');
  check(JSON.stringify({...data,work:{}})===beforeRecovery&&writes===0&&reads===8,'Las revisiones modificaron registros o número de consultas inesperado: '+reads);
  return 'PASS';
 })()`,true);
 assert.equal(runningReview,'PASS','Running: revisión asíncrona, cancelación y recuperación sin guardar');
 // Exercise the packaged local meal planner with an anonymous, synthetic library.
 await cmd('Page.navigate',{url:'about:blank'});
 await ready("location.href==='about:blank'&&document.readyState==='complete'");
 const menuDomain=readFileSync(root+'assets/v11.42/diary/nutrition-menu.js','utf8'),menuUI=readFileSync(root+'assets/v11.42/diary/nutrition-menu-ui.js','utf8');
 const menuDrafts=await evalJS(`(()=>{
  ${menuDomain}
  const strategy={id:'fixture',name:'Estrategia sintética',calories:2000,protein:120,fat:60,shares:[25,25,25,25]};
  window.asiaNutrition103={validate:()=>({plans:[strategy]}),preview:p=>({carbs:245,meals:p.shares.map(s=>({calories:p.calories*s/100,protein:p.protein*s/100}))})};
  const date=()=> '2026-12-02',key='fixture',disk600='fixture',localStorage={getItem:()=>disk600},blocked600=false;
  let refresh=()=>{},confirmations=0,allowDiscard=false;
  const confirm=()=>{confirmations++;return allowDiscard};
  const data={settings:{nutrition103:{fixture:true},favorites52:[{name:'Alimento sintético',basis:'1 porción',source:'manual',kcal:500,protein:30,carbs:60,fat:15}],recipes52:[]}};
  const before=JSON.stringify(data),check=(ok,msg)=>{if(!ok)throw Error(msg)};
  const anchor=document.createElement('div');anchor.id='nutrition103';document.body.append(anchor);
  ${menuUI}
  const el=id=>document.getElementById(id),panel=el('nutritionMenu'),status=el('nutritionMenuStatus'),output=el('nutritionMenuOutput');
  const set=(id,value,type)=>{const e=el(id);e.value=value;e.dispatchEvent(new Event(type,{bubbles:true}))};
  const food=(i,j=0)=>'nutritionMenuFood-'+i+'-'+j,qty=(i,j=0)=>'nutritionMenuFactor-'+i+'-'+j,add=i=>el('nutritionMenuAdd-'+i).click();
  panel.open=true;panel.dispatchEvent(new Event('toggle'));
  check(!el(food(0))&&!el(food(1))&&!el(food(2))&&!el(food(3)),'Comidas cerradas no construyen selectores');
  const openMeal=i=>{const box=el('nutritionMenuMeal-'+i);box.open=true;box.dispatchEvent(new Event('toggle'));};openMeal(0);
  check(!!el(food(0))&&!el(food(1))&&!el(food(2))&&!el(food(3)),'Abrir desayuno no construye otras comidas');
  set('nutritionMenuStrategy','fixture','change');
  set(food(0),'favorite-0','change');set(qty(0),'1','input');set(qty(0,1),'2','input');add(0);
  check(status.textContent.includes('Elegí un alimento')&&!el('nutritionMenuRemove-0-0')&&el(qty(0,1)).value==='2','No ignorar cantidad sin alimento');
  set(qty(0,1),'','input');add(0);check(!!el('nutritionMenuRemove-0-0'),'Alternativa válida conservada');
  openMeal(1);set(food(1),'favorite-0','change');add(1);check(!el('nutritionMenuRemove-1-0')&&status.textContent==='Ingresá una cantidad entre 0,01 y 20, con hasta dos decimales.'&&el(qty(1)).getAttribute('aria-invalid')==='true'&&document.activeElement===el(qty(1))&&el(food(1)).value==='favorite-0'&&el(qty(1)).value===''&&JSON.stringify(data)===before,'No aceptar alimento sin cantidad');
  for(let i=1;i<4;i++){openMeal(i);set(food(i),'favorite-0','change');set(qty(i),'1','input');add(i);}
  el('nutritionMenuCompare').click();check(output.textContent.includes('2000 kcal')&&output.textContent.includes('120 g proteína'),'Comparación con dominio real');
  const generate=el('nutritionShoppingGenerate-0');check(!!generate,'Lista disponible desde el menú real');check(el('nutritionShoppingList-0').hidden&&el('nutritionShoppingList-0').childElementCount===0&&generate.getAttribute('aria-expanded')==='false','No generar ni mostrar lista sin petición explícita');generate.click();
  const shopping=el('nutritionShoppingList-0');check(!shopping.hidden&&!shopping.querySelector('input[type=checkbox]'),'Elegir período antes de generar');el('nutritionShoppingBuild-0').click();const checks=shopping.querySelectorAll('input[type=checkbox]');
  check(!shopping.hidden&&generate.getAttribute('aria-expanded')==='true'&&checks.length===4&&shopping.textContent.includes('Alimentos o platos a revisar')&&shopping.textContent.includes('1 × (1 porción)'),'Cuatro bases del menú preservadas sin inventar ingredientes');
  checks[0].click();check(checks[0].checked&&JSON.stringify(data)===before,'Marcar compra no registra ingesta');
  generate.click();check(shopping.querySelector('input[type=checkbox]')===checks[0]&&checks[0].checked,'Reabrir lista visible conserva las compras marcadas');
  el('nutritionShoppingClose-0').click();check(shopping.hidden&&shopping.childElementCount===0&&generate.getAttribute('aria-expanded')==='false','Cerrar descarta y oculta lista');
  generate.click();el('nutritionShoppingBuild-0').click();check(!shopping.hidden&&!shopping.querySelector('input[type=checkbox]').checked,'Nueva petición crea un nuevo borrador');
  set('nutritionShoppingPeriod-0','next7','change');check(!shopping.querySelector('input[type=checkbox]')&&!status.textContent.includes('generada'),'Cambiar período invalida lista y confirmación anterior');el('nutritionShoppingBuild-0').click();check(status.textContent.includes('cada día')&&!shopping.querySelector('input[type=checkbox]'),'No repetir menú sin confirmación');
  el('nutritionShoppingRepeat-0').click();el('nutritionShoppingBuild-0').click();check(shopping.querySelectorAll('input[type=checkbox]').length===28&&shopping.textContent.includes('7/7 días con menú'),'Semana con repetición explícita');
  set('nutritionShoppingPeriod-0','custom','change');set('nutritionShoppingStart-0','2026-12-05','change');set('nutritionShoppingEnd-0','2026-12-01','change');el('nutritionShoppingRepeat-0').click();check(status.textContent.includes('fechas')&&!shopping.querySelector('input[type=checkbox]'),'No aplicar repetición a período inválido');
  set(food(3),'favorite-0','change');check(output.childElementCount===0,'No mostrar resultados previos durante edición');
  generate.click();check(output.childElementCount===0&&!el('nutritionShoppingList-0')&&status.textContent.includes('Volvé a comparar'),'No reabrir una lista invalidada');
  el('nutritionMenuCompare').click();check(output.childElementCount===0&&status.textContent.includes('pendientes'),'No comparar omitiendo borrador');
  el('nutritionMenuRefresh').click();check(confirmations===1&&el(food(3)).value==='favorite-0'&&!!el('nutritionMenuRemove-0-0'),'Cancelar actualización conserva trabajo');
  allowDiscard=true;el('nutritionMenuRefresh').click();check(confirmations===2&&el(food(3)).value===''&&!el('nutritionMenuRemove-0-0'),'Descartar confirmado limpia alternativas');
  check(JSON.stringify(data)===before,'Planificación alteró el diario');
  return 'PASS';
 })()`);
 assert.equal(menuDrafts,'PASS','Planificador de comidas: borradores completos y comparación reversible en Chrome');

 // Real packaged calendar domain/UI, with controlled asynchronous synthetic PRO reads.
 await cmd('Page.navigate',{url:'about:blank'});
 await ready("location.href==='about:blank'&&document.readyState==='complete'");
 const calendarDomain=readFileSync(root+'assets/v11.42/diary/calendar1198.js','utf8'),calendarUI=readFileSync(root+'assets/v11.42/diary/calendar1198-ui.js','utf8');
 const calendarRace=await evalJS(`(async()=>{
  ${calendarDomain}
  const day=()=> '2026-12-02',date=day,key='fixture',disk600='fixture',localStorage={getItem:()=>disk600},blocked600=false;
  let refresh=()=>{},reads=0,resolveRead=null;
  const data={settings:{},work:{}},before=JSON.stringify(data);
  window.asiaRunning1174={validate:()=>({sessions:{}}),effectiveRows:()=>[]};window.asiaSport1177={validate:()=>({sessions:{}}),effective:()=>[],eventsOn:()=>[]};
  window.asiaSchedule829={planned:()=>null};window.asiaExtras830={goals101:()=>({items:[]})};
  const asiaCandidateSession={moduleStore:{read:()=>{reads++;return new Promise(r=>{resolveRead=()=>{resolveRead=null;r({revision:0})}})}}};
  const anchor=document.createElement('div');anchor.id='training';document.body.append(anchor);
  ${calendarUI}
  const get=id=>document.getElementById(id),p=get('calendar1198'),field=get('calendarStart1198'),rows=get('calendarRows1198'),status=get('calendarStatus1198');
  const check=(ok,msg)=>{if(!ok)throw Error(msg)},tick=()=>new Promise(r=>setTimeout(r,0)),wait=async f=>{for(let i=0;i<100;i++){if(f())return;await tick()}throw Error('Consulta no iniciada')};
  const finish=async()=>{check(!!resolveRead,'Consulta faltante');resolveRead();await tick();};
  p.open=true;await wait(()=>resolveRead);
  get('calendarNext1198').click();check(field.value==='2026-12-16'&&rows.childElementCount===0,'Navegación durante consulta');
  await finish();await wait(()=>resolveRead);check(rows.childElementCount===0,'Respuesta anterior visible');
  await finish();check(rows.childElementCount===14&&rows.firstElementChild.textContent.startsWith('2026-12-16'),'Período nuevo no mostrado');
  get('calendarPrev1198').click();await wait(()=>resolveRead);p.open=false;await tick();await finish();check(rows.childElementCount===0,'Respuesta después de cerrar');
  p.open=true;await wait(()=>resolveRead);refresh();await finish();check(rows.childElementCount===0&&status.textContent.includes('Actualizá'),'Refresh no invalida consulta');
  field.value='';field.dispatchEvent(new Event('change'));check(!resolveRead&&get('calendarPrev1198').disabled&&get('calendarNext1198').disabled&&status.textContent.includes('fecha válida'),'Fecha inválida consulta PRO');
  get('calendarToday1198').click();await wait(()=>resolveRead);await finish();check(rows.firstElementChild.textContent.startsWith(day())&&get('calendarToday1198').disabled,'Volver a hoy');
  field.value=field.min;field.dispatchEvent(new Event('change'));await wait(()=>resolveRead);await finish();check(get('calendarPrev1198').disabled&&rows.childElementCount===14,'Límite inferior');
  field.value=field.max;field.dispatchEvent(new Event('change'));await wait(()=>resolveRead);await finish();check(get('calendarNext1198').disabled&&rows.childElementCount===14,'Límite superior');
  check(JSON.stringify(data)===before&&reads===7,'Consulta alteró datos o leyó de más: '+reads);
  return 'PASS';
 })()`,true);
 assert.equal(calendarRace,'PASS','Agenda: navegación y consultas obsoletas en Chrome');

 // Exercise sport form state without writing or accessing any account.
 await cmd('Page.navigate',{url:'about:blank'});
 await ready("location.href==='about:blank'&&document.readyState==='complete'");
 const sportUI=readFileSync(root+'assets/v11.42/diary/sport1177-ui.js','utf8');
 const sportDrafts=await evalJS(`(()=>{
  const p1='profile1',p2='profile2',id='plan1',today='2026-12-02',date=()=>today,key='fixture',disk600='fixture',localStorage={getItem:()=>disk600},blocked600=false;
  const g={items:[{id:'goal1',title:'Meta sintética',kind:'Rendimiento deportivo',status:'Activa'}]},row={day:today,drills:[{exerciseId:'exercise1'}]},plan={id,profileId:p1,start:today,end:today,rows:[row],days:[3]};
  let data={settings:{goals101:g},sport1177:{profiles:{[p1]:{id:p1,sport:'Fútbol',location:'Cancha',created:today,goalId:'goal1'},[p2]:{id:p2,sport:'Fútbol',location:'Cancha',created:today,goalId:'goal1'}},plans:{[id]:plan},events:{},sessions:{},metrics:{}}},writes=0,refresh=()=>{};
  const persist=()=>{writes++;return true},check=(ok,msg)=>{if(!ok)throw Error(msg)};
  window.asiaGym84Ready=true;window.asiaGoals101={validate:x=>x};window.asiaRunning1174={};window.asiaSchedule829={};
  window.asiaSport1177={sports:['Fútbol'],levels:[],locations:[],surfaces:['Césped'],symptoms:[],capacities:[],equipment:[],eventTypes:['Partido'],metricKinds:{'Sprint 10 m':'s'},catalog:[],add:()=>today,validate:x=>x,find:()=>({name:'Ejercicio sintético'}),metricComparisons:()=>[],effective:()=>[],assertCalendar(){},put:(b,k,row)=>{if(!Number.isFinite(row.minutes??row.value))throw Error('Resultado requerido');return {...b,[k]:{...b[k],[row.id]:row}}}};
  const confirm=()=>true;
  const anchor=document.createElement('div');anchor.id='home42';document.body.append(anchor);
  ${sportUI}
  const e=id=>document.getElementById(id),f=id=>e('sp1177-'+id),panel=e('sport1177');
  const change=(id,value)=>{f(id).value=value;f(id).dispatchEvent(new Event('change'));};
  const logBox=f('logPlan').parentElement,drills=()=>[...logBox.querySelectorAll('input[type=checkbox]')];
  panel.open=true;change('profile',p1);change('logPlan',id);
  check(drills().length===1,'Ejercicio planificado ausente');drills()[0].checked=true;refresh();
  check(drills()[0].checked,'Refresco borró ejercicios seleccionados');
  change('logDay','2026-12-01');check(drills().length===0,'Ejercicio de fecha anterior visible');
  change('logDay',today);check(drills().length===1&&!drills()[0].checked,'Selección heredada de otra fecha');
  drills()[0].checked=true;f('logMinutes').value='30';f('rpe').value='4';f('notes').value='Nota sintética';
  e('sportSaveSession1177').click();check(writes===1&&!f('logMinutes').value&&!f('rpe').value&&!f('notes').value&&!drills()[0].checked,'Registro no limpiado tras guardar');
  e('sportSaveSession1177').click();check(writes===1,'Sesión duplicada sin duración nueva');
  f('eventMinutes').value='45';f('eventType').value='Partido';f('eventNotes').value='Evento sintético';
  e('sportSaveEvent1177').click();check(writes===2&&!f('eventMinutes').value&&!f('eventNotes').value,'Evento no limpiado');
  e('sportSaveEvent1177').click();check(writes===2,'Evento duplicado sin duración nueva');
  f('metricValue').value='3';f('protocol').value='Protocolo';f('side').value='No aplica';f('logMinutes').value='35';f('eventMinutes').value='20';drills()[0].checked=true;
  change('profile',p2);check(!f('metricValue').value&&!f('protocol').value&&!f('side').value&&!f('logMinutes').value&&!f('eventMinutes').value&&!f('logPlan').value&&!drills().length,'Datos pendientes heredados entre perfiles');
  check(writes===2&&Object.keys(data.sport1177.sessions).length===1&&Object.keys(data.sport1177.events).length===1,'Cambio de perfil alteró registros');
  return 'PASS';
 })()`);
 assert.equal(sportDrafts,'PASS','Rendimiento deportivo: formularios y ejercicios sin duplicación');
 await cmd('Page.navigate',{url:home});
 await ready("location.href==="+JSON.stringify(home)+"&&document.readyState==='complete'&&typeof document.getElementById('openAccount')?.onclick==='function'");
 // Check the actual anonymous layout at phone width before testing the same auth flow.
 for(const width of [320,390,430]){
  await cmd('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});
  const layout=await evalJS(`(()=>{
   const login=document.getElementById('googleLogin'),rect=login.getBoundingClientRect();
   return {viewport:document.documentElement.clientWidth,content:document.documentElement.scrollWidth,
    visible:!login.hidden&&rect.width>0&&rect.height>=44&&rect.left>=0&&rect.right<=${width}+1,
    ready:document.getElementById('unlock').hidden&&document.getElementById('accessStatus').dataset.state==='ready'};
  })()`);
  assert.equal(layout.viewport,width,'El acceso debe respetar el ancho del dispositivo');
  assert.ok(layout.content<=width+1&&layout.visible&&layout.ready,'Acceso móvil a '+width+' px: '+JSON.stringify(layout));
 }
 await cmd('Emulation.clearDeviceMetricsOverride');
 const result=await evalJS('('+async function(){
  const check=(x,m)=>{if(!x)throw Error(m)},el=id=>document.getElementById(id),wait=async(f,m)=>{for(let i=0;i<200;i++){if(f())return;await new Promise(r=>setTimeout(r,100))}throw Error(m+' | '+(el('message1140')?.textContent||'sin mensaje')+' | '+(el('status1140')?.textContent||'sin estado'))};
  const phrase='frase sintética paquete completo';
  check((await fetch('/v11.42/app.mjs')).status===401,'Asset anónimo');
  el('phrase').value=phrase;el('openAccount').click();await wait(()=>!el('openAccount').disabled,'Acceso anónimo no terminó');check(!el('shell1140'),'Shell anónimo');
  await fetch('/__ci/a');check((await fetch('/v11.11/auth/me')).ok,'Cookie sintética no disponible');
  check(!el('advancedUnlock').checked,'Herramientas avanzadas activadas por defecto');
  el('phrase').value=phrase;el('openAccount').click();await wait(()=>!!el('open1140'),'Shell no inicializado: '+el('entryStatus').textContent);
  await wait(()=>{if(el('message1140').textContent.startsWith('No se completó:'))throw Error(el('message1140').textContent);return document.querySelector('iframe')?.contentWindow?.asiaGym84Ready===true&&!el('close1140').disabled},'Diario empaquetado no inició');
  check(!document.querySelector('iframe').inert,'Interacción no habilitada tras verificar Gym');
  if(document.querySelector('iframe').contentDocument.querySelector('img[src*="12345678"]'))check(document.querySelector('iframe').contentDocument.readyState!=='complete','La prueba no ejercitó apertura con carga secundaria pendiente');
  const d=document.querySelector('iframe').contentDocument;
  check(!d.getElementById('pilotGoals1149').hidden,'Alta local vacía sin opción explícita de metas');
  // Read-only native hydration summary, no invented default or recorded zero.
  const waterDate=d.getElementById('waterDate52'),waterSummary=d.querySelector('#water52 > summary'),waterPlus=d.getElementById('water25052'),waterToday=waterDate.value;
  check(waterSummary.textContent.includes('Hoy')&&waterSummary.textContent.includes('Sin registro')&&!waterPlus.disabled,'Hidratación inicial sin dato');
  check(d.getElementById('water52').open,'Hidratación nativa visible sin desplegar');
  const selectWater=value=>{waterDate.value=value;waterDate.dispatchEvent(new d.defaultView.Event('change',{bubbles:true}));};
  selectWater('');check(waterPlus.disabled&&d.getElementById('waterSave52').disabled&&d.getElementById('waterClear52').disabled&&waterSummary.textContent.includes('Fecha inválida'),'Fecha vacía no habilita escritura');
  selectWater('1900-01-01');check(waterSummary.textContent.includes('1900-01-01')&&!waterPlus.disabled,'Fecha histórica explícita');
  d.getElementById('waterDiaryDateV12').click();check(waterDate.value===d.getElementById('day').value&&!waterPlus.disabled,'Vincular explícitamente la fecha de hidratación al diario');
  selectWater('2199-12-31');check(waterPlus.disabled&&waterSummary.textContent.includes('Fecha inválida'),'Fecha futura no permite escribir');
  d.getElementById('waterToday880').click();check(waterDate.value===waterToday&&waterSummary.textContent.includes('Hoy')&&!waterPlus.disabled,'Volver a hoy recupera controles');
  d.getElementById('water52').open=false;selectWater(waterToday);check(!d.getElementById('water52').open&&waterSummary.textContent.includes('Hoy'),'Respetar plegado manual del usuario');d.getElementById('water52').open=true;
  // Hydration round-trip in disposable synthetic account A only.
  // Keep today's untouched diary separate from the fixed historical fixture.
  const waterFixtureDateV12='2001-02-03',readWaterFixtureV12=()=>JSON.parse(globalThis.__asiaCandidateFixture.storage.getItem('asia2027-v1')||'{}').diet?.[waterFixtureDateV12];
  selectWater(waterFixtureDateV12);check(waterSummary.textContent.includes('Sin registro')&&!readWaterFixtureV12(),'Fecha de hidratación sintética no está vacía');
  for(const [id,total,deltas] of [['water25052',250,[250]],['water50052',750,[250,500]],['waterMinus100880',650,[250,500,-100]]]){
   d.getElementById(id).click();
   await wait(()=>readWaterFixtureV12()?.water52===total&&el('status1140').textContent.includes('saved'),'Movimiento de hidratación no guardado: '+id);
   const record=readWaterFixtureV12(),ledger=record.waterHistory880;
   check(ledger?.base===0&&JSON.stringify(ledger.entries.map(e=>e.delta))===JSON.stringify(deltas)&&ledger.entries.every(e=>Number.isSafeInteger(e.at)&&e.at>=0),'Historial de agua no coincide con movimientos únicos');
   check(d.getElementById('waterTotal52').textContent===total+' ml','Total visible distinto del diario de hidratación');
  }
  d.getElementById('waterToday880').click();check(waterDate.value===waterToday&&waterSummary.textContent.includes('Sin registro'),'El agua histórica alteró hoy');
  selectWater(waterFixtureDateV12);check(d.getElementById('waterTotal52').textContent==='650 ml','Cambiar fecha perdió hidratación guardada');d.getElementById('waterToday880').click();
  const savedWaterHistoryV12=JSON.stringify(readWaterFixtureV12().waterHistory880.entries.map(e=>[e.at,e.delta]));

  const routine=d.getElementById('routine');routine.value='0';routine.dispatchEvent(new Event('change'));
  const reference=d.querySelector('.gymPhoto571[data-photo="Barbell_Bench_Press_-_Medium_Grip"]');
  check(reference,'Referencia original de press banca no disponible');
  reference.open=true;
  await wait(()=>{const images=[...reference.querySelectorAll('.gymPhotoGrid571 img')];return images.length===2&&images.every(x=>x.complete&&x.naturalWidth>0)},'No cargaron las dos posiciones de Gym');
  const tiles=[...reference.querySelectorAll('.gymPhotoTile571')];check(tiles.length===2&&tiles.every(x=>!x.disabled),'No se habilitó ampliación de fotos');
  check(tiles[0].querySelector('img').src.endsWith('/Barbell_Bench_Press_-_Medium_Grip/0.jpg'),'Se cambió URL original');
  tiles[0].click();const dialog=d.querySelector('.gymPhotoDialog571');check(dialog.open,'No se amplió la foto original');dialog.close();reference.open=false;
  // A different path on the same origin must remain blocked by both CSPs.
  const forbidden=d.createElement('img');forbidden.hidden=true;
  const violation=new Promise(resolve=>{d.addEventListener('securitypolicyviolation',e=>{if(e.effectiveDirective==='img-src')resolve(true)},{once:true})});
  forbidden.src='https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/README.md';d.body.append(forbidden);
  check(await Promise.race([violation,new Promise(r=>setTimeout(()=>r(false),3000))]),'No se bloqueó ruta externa ajena a fotos');forbidden.remove();
  d.getElementById('height').value='1.86';d.getElementById('saveHeight').click();
  await wait(()=>el('status1140').textContent.includes('saved'),'No guardó');
  const heading=d.querySelector('header .brand h1');check(heading.textContent==='Mi progreso','Cuenta sin nombre no conserva título');
  const profile=d.getElementById('profile100'),welcome=d.getElementById('pilotWelcome1146');
  check(welcome&&!welcome.hidden,'Cuenta nueva sin invitación a personalizar nombre');
  const avatar=d.getElementById('meteleProfileV12');check(avatar?.tagName==='BUTTON'&&avatar.type==='button'&&avatar.getAttribute('aria-controls')==='profile100'&&avatar.dataset.named==='false'&&avatar.querySelector('.metele-avatar-initials').textContent==='', 'Avatar neutral o acceso accesible ausente');
  avatar.click();check(profile.open&&d.activeElement===d.getElementById('profile100-displayName'),'Acceso directo desde el avatar no funcional');
  const brand=d.querySelector('.metele-name-v12'),goalLabel=d.getElementById('goalBrand101').textContent;check(brand?.textContent==='metele'&&brand.querySelector('.metele-dot-v12'),'Identidad separada del nombre ausente');
  const name=d.getElementById('profile100-displayName'),form=d.getElementById('profileForm100');
  name.value='Usuario A <b>prueba</b>';name.dispatchEvent(new Event('input',{bubbles:true}));form.requestSubmit();
  await wait(()=>heading.textContent==='Usuario A <b>prueba</b>'&&el('status1140').textContent.includes('saved'),'No guardó nombre de perfil');
  check(heading.children.length===0,'Nombre interpretado como HTML');check(welcome.hidden,'Invitación sigue visible con nombre guardado');
  name.value='  Usuario   A  ';name.dispatchEvent(new Event('input',{bubbles:true}));form.requestSubmit();
  await wait(()=>heading.textContent==='Usuario   A'&&avatar.dataset.named==='true'&&avatar.querySelector('.metele-avatar-initials').textContent==='UA'&&el('status1140').textContent.includes('saved'),'Nombre con espacios o iniciales incorrectos');
  check(brand.textContent==='metele'&&d.getElementById('goalBrand101').textContent===goalLabel,'Editar apodo modificó marca o meta');
  name.value='Usuario A';name.dispatchEvent(new Event('input',{bubbles:true}));form.requestSubmit();
  await wait(()=>heading.textContent==='Usuario A'&&el('status1140').textContent.includes('saved'),'No actualizó nombre');
  const mode=d.getElementById('meteleAvatarModeV12'),design=d.getElementById('meteleAvatarPresetV12'),tone=d.getElementById('meteleAvatarToneV12');const preview=d.querySelector('.metele-avatar-preview');const setAvatar=(field,value)=>{field.value=value;field.dispatchEvent(new d.defaultView.Event('change',{bubbles:true}));};
  check(mode.value==='auto'&&!avatar.dataset.preset,'Avatar inicial inesperado');setAvatar(mode,'preset');setAvatar(design,'mountain');setAvatar(tone,'cloud');check(preview.dataset.tone==='cloud'&&preview.querySelector('svg')&&!avatar.dataset.preset,'Vista previa modifica avatar guardado');
  const confirmAvatar=d.defaultView.confirm;try{d.defaultView.confirm=()=>true;form.querySelector('button[type=button]').click();}finally{d.defaultView.confirm=confirmAvatar;}check(mode.value==='auto'&&!avatar.dataset.preset,'Descartar no restauró el avatar');
  setAvatar(mode,'preset');setAvatar(design,'mountain');setAvatar(tone,'cloud');form.requestSubmit();await wait(()=>avatar.dataset.preset==='true'&&avatar.dataset.tone==='cloud'&&el('status1140').textContent.includes('saved'),'No guardó el avatar');check(heading.textContent==='Usuario A'&&brand.textContent==='metele','Avatar alteró identidad o nombre');

  // Exercise real classic and Gym PRO timers in the actual candidate DOM.
  // Fake only time and the remote scheduling callback: no historic push service.
  const w=d.defaultView,realNow=w.Date.now,realHook=w.asiaRestWatch533,realConfirm=w.confirm;
  let offset=0;const restCalls=[];
  const click=id=>d.getElementById(id).click(),clock=id=>d.getElementById(id).textContent;
  const advance=ms=>{offset+=ms;d.dispatchEvent(new Event('visibilitychange'))};
  try{
   w.Date.now=()=>realNow()+offset;w.confirm=()=>true;w.asiaRestWatch533=due=>restCalls.push(due);
   d.querySelector('#timerBlock button[data-rest="60"]').click();
   check(restCalls.at(-1)>w.Date.now()&&clock('restClock')!=='00:00','Descanso clásico no programó');
   advance(61000);
   check(clock('restClock')==='00:00'&&d.getElementById('toast').textContent==='Descanso terminado','No avisó fin de descanso clásico');
   d.querySelector('#timerBlock button[data-rest="60"]').click();click('stopRest');
   check(restCalls.at(-1)===0&&clock('restClock')==='00:00','Cancelación clásica no propagada');
   click('gymStart53');check(d.getElementById('gymCardioChoiceV12').hidden,'Cuenta sin cardio configurado muestra elección');click('gymBegin53');
   check(w.asiaGymHasSession532(),'Gym PRO no inició');
   check(w.asiaGymRest532(30)&&restCalls.at(-1)>w.Date.now(),'Gym PRO no programó descanso');
   click('gymPause53');check(restCalls.at(-1)===0&&clock('gymPause53')==='Reanudar','Pausa PRO no canceló aviso');
   advance(35000);check(clock('gymRestClock53')!=='00:00','Descanso pausado venció');
   click('gymPause53');const resumed=restCalls.at(-1);check(resumed>w.Date.now(),'Reanudación no reprogramó aviso');
   click('gymAdd53');check(restCalls.at(-1)===resumed+30000,'Ampliación no reprogramó aviso');
   click('gymSkip53');check(restCalls.at(-1)===0&&clock('gymRestClock53')==='00:00','Omitir no canceló aviso');
   w.asiaGymRest532(30);advance(31000);
   check(clock('gymRestClock53')==='00:00'&&d.getElementById('toast').textContent==='Descanso terminado','No avisó fin de descanso PRO');
   click('gymDiscard53');check(!w.asiaGymHasSession532()&&restCalls.at(-1)===0,'Sesión descartada conserva aviso');
   if(!d.getElementById('gymExit53').hidden)click('gymExit53');
   // Create a real personal routine with a reusable default, not the original reference.
   const templatesCardio=d.getElementById('gymTemplates826');templatesCardio.open=true;d.getElementById('gymName826').value='Prueba cardio personal';d.getElementById('gymDocumentNotesEditorV12').value='Tempo de prueba <texto literal>';
   const tplOn=d.getElementById('gymTemplateCardioV12'),tplOrder=d.getElementById('gymTemplateCardioOrderV12');check(tplOrder.disabled,'Rutina sin cardio muestra orden activo');tplOn.checked=true;tplOn.dispatchEvent(new w.Event('change',{bubbles:true}));tplOrder.value='after';
   [...templatesCardio.querySelectorAll('button')].find(x=>x.textContent==='Guardar nueva versión').click();
   const cardioRaw=()=>JSON.parse(globalThis.__asiaCandidateFixture.storage.getItem('asia2027-v1'));check(cardioRaw().settings.routines826.at(-1).cardioPlanV12==='after','No guardó orden habitual');check(cardioRaw().settings.routines826.at(-1).documentNotesV12==='Tempo de prueba <texto literal>','No guardó las indicaciones');check(d.getElementById('gymDocumentNotesEditorV12').value==='Tempo de prueba <texto literal>','El editor no recuperó las indicaciones');
   const cardioRoutine=d.getElementById('routine');cardioRoutine.value=String(4+cardioRaw().settings.routines826.length-1);cardioRoutine.dispatchEvent(new w.Event('change',{bubbles:true}));
   // Optional manual day: mark cardio, auto-fill default and override this day only.
   click('gymStart53');const dayOn=d.getElementById('gymCardioDayV12'),dayOrder=d.getElementById('gymCardioOrderV12');const notesGuide=d.getElementById('gymDocumentGuideV12');check(!notesGuide.hidden&&notesGuide.textContent.includes('Tempo de prueba <texto literal>')&&!notesGuide.querySelector('texto'),'No muestra las indicaciones como texto literal');
   check(!d.getElementById('gymCardioChoiceV12').hidden&&!dayOn.checked&&dayOrder.hidden,'Día no previsto muestra orden');
   dayOn.checked=true;dayOn.dispatchEvent(new w.Event('change',{bubbles:true}));check(!dayOrder.hidden&&dayOrder.value==='after','No heredó orden habitual');
   dayOrder.value='before';dayOrder.dispatchEvent(new w.Event('change',{bubbles:true}));click('gymBegin53');
   check(!d.getElementById('gymCardio901').hidden&&d.getElementById('gymExerciseSlot571').hidden&&d.getElementById('gymFinish53').hidden,'Cardio previo no abrió primero');
   click('gymCardioToggle904');advance(65000);click('gymCardioContinueV12');check(d.getElementById('gymExerciseSlot571').hidden,'Continuó con reloj activo');
   click('gymCardioToggle904');click('gymCardioUse904');check(d.getElementById('cardioMin').value==='1','Minutos reales no copiables');click('gymCardioContinueV12');
   check(!d.getElementById('gymExerciseSlot571').hidden,'No pasó de cardio a fuerza');
   const raw=()=>JSON.parse(globalThis.__asiaCandidateFixture.storage.getItem('asia2027-v1')),workKeyV12=d.getElementById('trainDay').value+'_'+d.getElementById('routine').value;
   check(raw().work[workKeyV12].cardioOrderV12==='before'&&raw().work[workKeyV12].cardioMin==='1','Registro de cardio previo no persistió');
   click('gymExit53');click('gymStart53');check(!d.getElementById('gymExerciseSlot571').hidden,'Retomar cambió fase fuerza');check(!notesGuide.hidden&&notesGuide.textContent.includes('Tempo de prueba <texto literal>'),'No recuperó indicaciones al retomar');
   click('gymToCardio904');check(!d.getElementById('gymFinish53').hidden&&d.getElementById('gymCardioClockBox904').hidden,'Cierre previo reabrió temporizador');
   click('gymDiscard53');check(!w.asiaGymHasSession532(),'No descartó cardio previo');if(!d.getElementById('gymExit53').hidden)click('gymExit53');
   // None: never creates synthetic zero, nor alters existing cardio history.
   click('gymStart53');check(!dayOn.checked&&dayOrder.hidden&&cardioRaw().settings.routines826.at(-1).cardioPlanV12==='after','Excepción modificó rutina o nueva sesión');click('gymBegin53');check(w.asiaGymHasSession532()&&!d.getElementById('gymExerciseSlot571').hidden,'Sin cardio no inició fuerza');
   click('gymToCardio904');check(!d.getElementById('gymFinish53').hidden&&d.getElementById('cardioMin').closest('.grid').hidden&&d.getElementById('gymCardioClockBox904').hidden,'Sin cardio muestra reloj/campos o impide finalizar');
   click('gymDiscard53');if(!d.getElementById('gymExit53').hidden)click('gymExit53');
  }finally{w.Date.now=realNow;w.confirm=realConfirm;w.asiaRestWatch533=realHook}
  await wait(()=>el('status1140').textContent.includes('saved'),'Temporizadores no se guardaron');
  check(d.getElementById('reminders821')&&d.getElementById('reminderConfig821')&&d.getElementById('pushReminders845'),'Paneles originales de recordatorios ausentes');
  const reminder=w.asiaReminders821,initial=reminder.clean();
  check(Object.values(initial.enabled).every(x=>x===false)&&Object.values(initial.cloudEnabled).every(x=>x===false),'Cuenta nueva hereda avisos activos');
  check(reminder.clean({enabled:{weight:true},cloudEnabled:{weight:false},times:{weight:'06:35'}}).enabled.weight===true&&!reminder.clean({enabled:{weight:true},cloudEnabled:{weight:false}}).cloudEnabled.weight,'Preferencia explícita no preservada');
  const cfg=d.getElementById('reminderConfig821');cfg.open=true;
  await new Promise(r=>setTimeout(r,100));
  for(const c of cfg.querySelectorAll('input[id^="reminderEnabled821_"],input[id^="reminderCloud95_"]'))check(!c.checked,'Aviso preactivado en la interfaz');
  d.getElementById('reminderEnabled821_weight').checked=true;
  d.getElementById('reminderCloud95_weight').checked=true;
  d.getElementById('reminderTime821_weight').value='06:35';
  d.getElementById('reminderSave821').click();
  await wait(()=>el('status1140').textContent.includes('saved'),'Preferencias de avisos no guardadas');
  check(d.getElementById('reminderTime821_weight').value==='06:35','Horario personalizado perdido');

  check(localStorage.getItem('asia2027-v1')===null,'Diario en almacenamiento nativo');
  const versionPanel=el('meteleUpdateV12'),versionApply=el('meteleApplyUpdateV12'),versionCheck=el('meteleCheckUpdateV12'),versionLabel=el('meteleVersionV12'),versionStatus=versionPanel.querySelector('[role="status"]');
  await wait(()=>!versionCheck.disabled&&versionStatus.textContent.includes('versión disponible'),'No detecta versión inicial');
  check(versionApply.hidden&&versionLabel.textContent.includes('Versión aplicada:'),'Versión inicial incorrecta');
  const versionBefore=versionLabel.textContent,newVersion=await (await fetch('/__ci/version-next')).text();
  window.dispatchEvent(new Event('online'));await wait(()=>!versionCheck.disabled&&!versionApply.hidden,'Reconexión no detectó versión nueva');
  check(versionApply.disabled&&versionLabel.textContent===versionBefore&&versionStatus.textContent.includes(newVersion.slice(0,12)),'Actualización disponible interrumpe edición o cambia versión aplicada');
  el('metelePostponeUpdateV12').click();
  check(versionApply.hidden&&versionStatus.textContent.includes('pospuesta')&&versionLabel.textContent===versionBefore,'Posponer alteró la versión instalada');
  window.dispatchEvent(new Event('online'));
  await wait(()=>!versionCheck.disabled&&versionStatus.textContent.includes('pospuesta'),'Reconexión descartó el aplazamiento');
  versionCheck.click();
  await wait(()=>!versionCheck.disabled&&!versionApply.hidden,'La búsqueda manual no recuperó la actualización');
  check(versionApply.disabled,'Buscar durante la edición habilitó la recarga');
  const closedFixture=globalThis.__asiaCandidateFixture;closedFixture.sessionStorage.setItem('ci-isolation','synthetic-A');
  el('close1140').click();await wait(()=>!document.querySelector('iframe')&&!el('reconcile1140').disabled&&!versionApply.disabled,'No cerró');
  for(const storage of [closedFixture.storage,closedFixture.sessionStorage]){
   let rejected=false;try{storage.getItem('ci-isolation')}catch{rejected=true}
   check(rejected,'Adaptador del diario cerrado devolvió datos');
  }
  check(!globalThis.__asiaCandidateFixture,'El cierre conservó la referencia al diario');
  const originalConfirm=window.confirm;
  try{
   window.confirm=()=>false;versionApply.click();check(versionLabel.textContent===versionBefore&&!!el('shell1140'),'Cancelar actualiza aplicación');
   window.confirm=()=>true;versionApply.click();await wait(()=>!versionCheck.disabled&&versionStatus.textContent.includes('cambios u operaciones pendientes'),'No bloqueó actualización con rama pendiente');
   check(versionLabel.textContent===versionBefore&&!!el('shell1140'),'Actualización prematura');
  }finally{window.confirm=originalConfirm}
  const maintenance=el('maintenance1141'),archiveField=el('phrase1141'),backupField=el('backupPhrase1141'),archiveFile=el('archive1141');
  maintenance.open=true;await new Promise(r=>setTimeout(r,50));
  archiveField.value='borrador sintético';backupField.value='respaldo sintético';const transfer=new DataTransfer();transfer.items.add(new File(['{}'],'synthetic.json',{type:'application/json'}));archiveFile.files=transfer.files;archiveField.dispatchEvent(new Event('input',{bubbles:true}));check(versionApply.disabled,'Formulario de recuperación no protege actualización');
  maintenance.open=false;await wait(()=>!archiveField.value&&!backupField.value&&!archiveFile.files.length&&!versionApply.disabled,'Cerrar recuperación no limpió borrador ni desbloqueó actualización');
  maintenance.open=true;await new Promise(r=>setTimeout(r,50));check(!archiveField.value&&!backupField.value&&!archiveFile.files.length,'Reabrir recuperación recuperó secretos del borrador');
  maintenance.open=false;
  el('reconcile1140').click();await wait(()=>!el('reconcile1140').disabled,'No concilió');
  el('sync1140').click();await wait(()=>!el('apply1140').disabled,'Sync no preparado');el('apply1140').click();await wait(()=>el('message1140').textContent.includes('confirmada'),'Sync no completó');
  await navigator.serviceWorker.ready;await wait(()=>!!navigator.serviceWorker.controller,'SW sin control');
  const keys=await caches.keys();check(keys.length===1&&keys[0]==='asia-v1142-public-notice-v1','Caché inesperada');
  const entries=await (await caches.open(keys[0])).keys();check(entries.length===1&&new URL(entries[0].url).pathname==='/v11.42/offline.html','Caché privada');
  return savedWaterHistoryV12;
 }.toString()+')()',true);const savedWaterEntriesV12=JSON.parse(result);assert.deepEqual(savedWaterEntriesV12.map(e=>e[1]),[250,500,-100]);assert.ok(savedWaterEntriesV12.every(e=>Number.isSafeInteger(e[0])&&e[0]>=0));assert.ok(photoRequests.has(photoSource+'Barbell_Bench_Press_-_Medium_Grip/0.jpg'));assert.ok(photoRequests.has(photoSource+'Barbell_Bench_Press_-_Medium_Grip/1.jpg'));assert.deepEqual(unexpectedPhotoRequests,[],'Se permitió tráfico no autorizado a proveedor de fotos');if(slowMode)assert.ok(slowRequested,'Recurso lento no solicitado');
 // Confirm the new version from the real shell, after reconciliation and sync.
 await ready("document.getElementById('meteleApplyUpdateV12')?.hidden===false&&!document.getElementById('meteleApplyUpdateV12').disabled");
 await evalJS("window.confirm=()=>true;setTimeout(()=>document.getElementById('meteleApplyUpdateV12').click(),0);true");
 await ready("document.readyState==='complete'&&typeof document.getElementById('openAccount')?.onclick==='function'&&!document.getElementById('shell1140')");
 const wrongPhrase=await evalJS('('+async function(expectedWaterHistoryV12){
  const el=id=>document.getElementById(id),wait=async(f,m)=>{for(let i=0;i<200;i++){if(f())return;await new Promise(r=>setTimeout(r,100))}throw Error(m+' | '+(el('message1140')?.textContent||'sin mensaje')+' | '+(el('status1140')?.textContent||'sin estado'))};
  el('phrase').value='frase sintética incorrecta';el('openAccount').click();await wait(()=>!el('openAccount').disabled,'Frase incorrecta no rechazó');if(el('shell1140'))throw Error('Frase incorrecta abrió la bóveda');
  el('phrase').value='frase sintética paquete completo';el('openAccount').click();await wait(()=>!!el('open1140'),'Frase correcta no abrió');
  await wait(()=>document.querySelector('iframe')?.contentWindow?.asiaGym84Ready===true&&!el('close1140').disabled,'No reabrió diario');
  const versionLabel=el('meteleVersionV12'),versionStatus=el('meteleUpdateV12').querySelector('[role="status"]');
  await wait(()=>versionStatus.textContent.includes('versión disponible'),'Versión actualizada no reconocida');
  const actualVersion=(await (await fetch('/v11.42/entry.js',{cache:'no-store',credentials:'omit'})).text()).split('asia-pilot-package-sha256: ').at(-1).trim().slice(0,12);
  if(!versionLabel.textContent.endsWith(actualVersion)||!el('meteleApplyUpdateV12').hidden)throw Error('Recarga no adoptó versión sintética nueva');
  if(document.querySelector('iframe').contentDocument.getElementById('height').value!=='1.86')throw Error('Registro perdido tras reinicio');
  if(document.querySelector('iframe').contentDocument.querySelector('header .brand h1').textContent!=='Usuario A')throw Error('Nombre perdido al reabrir');
  const diaryA=document.querySelector('iframe').contentDocument;
  const waterReopenedA=JSON.parse(globalThis.__asiaCandidateFixture.storage.getItem('asia2027-v1')).diet?.['2001-02-03'];
  if(waterReopenedA?.water52!==650||waterReopenedA.waterHistory880?.base!==0||JSON.stringify(waterReopenedA.waterHistory880.entries.map(e=>e.delta))!=='[250,500,-100]')throw Error('Hidratación histórica perdida al reabrir cuenta A');
  if(JSON.stringify(waterReopenedA.waterHistory880.entries.map(e=>[e.at,e.delta]))!==expectedWaterHistoryV12)throw Error('Reapertura cambió marcas de tiempo originales de hidratación');
  const dateReopenedA=diaryA.getElementById('waterDate52');dateReopenedA.value='2001-02-03';dateReopenedA.dispatchEvent(new diaryA.defaultView.Event('change',{bubbles:true}));
  if(diaryA.getElementById('waterTotal52').textContent!=='650 ml')throw Error('Hidratación histórica no visible tras reinicio');
  diaryA.getElementById('waterToday880').click();
  if(diaryA.getElementById('meteleProfileV12')?.dataset.named!=='true'||diaryA.querySelector('.metele-avatar-initials')?.textContent!=='UA')throw Error('Iniciales no restauradas al reabrir');
  if(diaryA.getElementById('meteleProfileV12')?.dataset.preset!=='true'||diaryA.getElementById('meteleProfileV12')?.dataset.tone!=='cloud')throw Error('Avatar no restaurado al reabrir');
  if(!diaryA.getElementById('pilotWelcome1146').hidden)throw Error('Invitación reaparece con perfil persistente');
  if(diaryA.getElementById('pilotGoals1149').hidden||diaryA.getElementById('goalBrand101').textContent!=='Sin meta principal'||!diaryA.getElementById('countdown').hidden)throw Error('Cuenta sin meta explícita hereda objetivo original');
  if(diaryA.getElementById('reminderTime821_weight').value!=='06:35'||!diaryA.getElementById('reminderEnabled821_weight').checked||!diaryA.getElementById('reminderCloud95_weight').checked)throw Error('Preferencias de avisos perdidas al reabrir');

  el('close1140').click();await wait(()=>!document.querySelector('iframe')&&!el('reconcile1140').disabled,'No cerró');
  el('reconcile1140').click();await wait(()=>!el('logout1140').disabled,'Conciliación no terminó');
  // Simulate a new device in this disposable CI browser ONLY: remove the
  // synthetic confirmed A row after proving its cloud copy exists. No app
  // code deletes any local record and the remote fixture remains intact.
  if((await (await fetch('/v11.38/sync')).json()).head!==1)throw Error('Falta copia remota sintética');
  const fixtureDb=await new Promise((ok,fail)=>{const q=indexedDB.open('asia-v1134-unified-synthetic-staging',1);q.onsuccess=()=>ok(q.result);q.onerror=()=>fail(q.error)});
  try{await new Promise((ok,fail)=>{const t=fixtureDb.transaction('accounts','readwrite');t.objectStore('accounts').delete('acct_'+'a'.repeat(32));t.oncomplete=ok;t.onabort=()=>fail(t.error)})}finally{fixtureDb.close()}
  await fetch('/__ci/version-current');await fetch('/__ci/head-fail');return true;
 }.toString()+')('+JSON.stringify(result)+')',true);assert.equal(wrongPhrase,true);
 await cmd('Page.navigate',{url:home});await ready("document.readyState==='complete'&&typeof document.getElementById('openAccount')?.onclick==='function'&&!document.getElementById('shell1140')");
 await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 const freshDevice=await evalJS('('+async function(expectedWaterHistoryV12){
  const el=id=>document.getElementById(id),wait=async(f,m)=>{for(let i=0;i<200;i++){if(f())return;await new Promise(r=>setTimeout(r,100))}throw Error(m+' | '+(el('message1140')?.textContent||'sin mensaje'))};
  el('phrase').value='frase sintética paquete completo';el('openAccount').click();await wait(()=>el('unlock').hidden&&!!el('open1140')&&!el('open1140').disabled,'No terminó preflight');
  if(document.querySelector('iframe')||!el('message1140').textContent.includes('No se pudo verificar'))throw Error('Red no verificada abrió diario');
  await fetch('/__ci/head-resume');el('open1140').click();await wait(()=>!el('open1140').disabled,'No terminó segundo preflight');
  if(document.querySelector('iframe')||!el('message1140').textContent.includes('ya tiene una copia'))throw Error('Copia existente no protegida');
  const {openOfflineRepository}=await import('/v11.42/staging/source/V11.37-INTEGRACION/src/offline-repository.mjs');const pending=await openOfflineRepository();try{if(await pending.inspect('acct_'+'a'.repeat(32)))throw Error('Se inicializó una rama antes de recuperar')}finally{pending.close()}
  el('sync1140').click();await wait(()=>!el('apply1140').disabled,'No preparó recuperación');el('apply1140').click();await wait(()=>el('message1140').textContent.includes('confirmada'),'Recuperación explícita no completó');
  el('open1140').click();await wait(()=>document.querySelector('iframe')?.contentWindow?.asiaGym84Ready===true&&!el('close1140').disabled,'No abrió copia recuperada');
  const d=document.querySelector('iframe').contentDocument;if(d.getElementById('height').value!=='1.86'||d.querySelector('header .brand h1').textContent!=='Usuario A'||d.getElementById('reminderTime821_weight').value!=='06:35')throw Error('Datos remotos no preservados');if(d.getElementById('meteleProfileV12')?.dataset.preset!=='true'||d.getElementById('meteleProfileV12')?.dataset.tone!=='cloud')throw Error('Avatar no recuperado en otro dispositivo');
  const frame=document.querySelector('iframe'),frameRect=frame.getBoundingClientRect(),viewport=document.documentElement.clientWidth;
  const waterRecoveredA=JSON.parse(globalThis.__asiaCandidateFixture.storage.getItem('asia2027-v1')).diet?.['2001-02-03'];
  if(waterRecoveredA?.water52!==650||waterRecoveredA.waterHistory880?.base!==0||JSON.stringify(waterRecoveredA.waterHistory880.entries.map(e=>e.delta))!=='[250,500,-100]')throw Error('Recuperación sintética de A perdió hidratación o duplicó movimientos');
  if(JSON.stringify(waterRecoveredA.waterHistory880.entries.map(e=>[e.at,e.delta]))!==expectedWaterHistoryV12)throw Error('Recuperación cambió marcas de tiempo originales de hidratación');
  const dateRecoveredA=d.getElementById('waterDate52');dateRecoveredA.value='2001-02-03';dateRecoveredA.dispatchEvent(new d.defaultView.Event('change',{bubbles:true}));
  if(d.getElementById('waterTotal52').textContent!=='650 ml')throw Error('Hidratación recuperada no visible en móvil');
  d.getElementById('waterToday880').click();
  if(viewport!==390||document.documentElement.scrollWidth>viewport+1||frameRect.left<0||frameRect.right>viewport+1)throw Error('La copia recuperada desborda el contenedor móvil');
  const diaryWidth=d.documentElement.clientWidth,profile=d.getElementById('meteleProfileV12'),profileRect=profile.getBoundingClientRect();
  if(diaryWidth<=0||d.documentElement.scrollWidth>diaryWidth+1||profileRect.width<=0||profileRect.left<0||profileRect.right>diaryWidth+1)throw Error('El diario recuperado o el acceso al perfil desbordan en móvil');
  el('close1140').click();await wait(()=>!document.querySelector('iframe')&&!el('reconcile1140').disabled,'No cerró');el('reconcile1140').click();await wait(()=>!el('logout1140').disabled,'No concilió');el('logout1140').click();return true;
 }.toString()+')('+JSON.stringify(result)+')',true);assert.equal(freshDevice,true);
 await cmd('Emulation.clearDeviceMetricsOverride');
 await ready("document.readyState==='complete'&&typeof document.getElementById('openAccount')?.onclick==='function'&&!document.getElementById('shell1140')");
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM sync_v1138_objects WHERE account_id=?').get(A).n,1);
 const expectedExtendedDeadline=await evalJS('('+async function(){
  const el=id=>document.getElementById(id),wait=async(f,m)=>{for(let i=0;i<200;i++){if(f())return;await new Promise(r=>setTimeout(r,100))}throw Error(m+' | '+(el('message1140')?.textContent||'sin mensaje')+' | '+(el('status1140')?.textContent||'sin estado'))};
  if((await fetch('/v11.42/diary/index.html')).status!==401)throw Error('Logout no revocó acceso');
  await fetch('/__ci/b');el('phrase').value='frase sintética paquete completo';el('openAccount').click();await wait(()=>!!el('open1140'),'B no abrió shell');
  await wait(()=>document.querySelector('iframe')?.contentWindow?.asiaGym84Ready===true&&!el('close1140').disabled,'B no abrió diario');
  if(document.querySelector('iframe').contentDocument.getElementById('height').value==='1.86')throw Error('Datos cruzados');
  if(document.querySelector('iframe').contentDocument.querySelector('header .brand h1').textContent!=='Mi progreso')throw Error('Nombre cruzado entre cuentas');
  const diaryB=document.querySelector('iframe').contentDocument;
  const waterIsolatedB=JSON.parse(globalThis.__asiaCandidateFixture.storage.getItem('asia2027-v1')||'{}').diet?.['2001-02-03'];
  const dateIsolatedB=diaryB.getElementById('waterDate52');dateIsolatedB.value='2001-02-03';dateIsolatedB.dispatchEvent(new diaryB.defaultView.Event('change',{bubbles:true}));
  if(waterIsolatedB||!diaryB.querySelector('#water52 > summary').textContent.includes('Sin registro'))throw Error('Hidratación cruzada entre cuentas A y B');
  diaryB.getElementById('waterToday880').click();
  if(diaryB.getElementById('meteleProfileV12')?.dataset.named!=='false'||diaryB.getElementById('meteleProfileV12')?.dataset.preset||diaryB.querySelector('.metele-avatar-initials')?.textContent!=='')throw Error('Avatar o iniciales cruzados entre cuentas');
  if(diaryB.getElementById('pilotWelcome1146').hidden)throw Error('Cuenta B hereda personalización de A');
  diaryB.getElementById('meteleProfileV12').click();const profileB=diaryB.getElementById('profile100');if(!profileB.open||!diaryB.getElementById('firstGoal100').hidden||diaryB.getElementById('profileSummary100').textContent.includes('2000 kcal')||diaryB.getElementById('profileSummary100').textContent.includes('2.000 kcal'))throw Error('Perfil nuevo hereda referencia o metas nutricionales');profileB.open=false;
  if(diaryB.getElementById('reminderTime821_weight').value==='06:35'||[...diaryB.querySelectorAll('input[id^="reminderEnabled821_"],input[id^="reminderCloud95_"]')].some(x=>x.checked))throw Error('Horario o preferencias cruzadas entre cuentas');

  if((await (await fetch('/v11.38/sync')).json()).head!==0)throw Error('Nube cruzada');
  const w=diaryB.defaultView,setup=diaryB.getElementById('pilotGoals1149'),own=diaryB.getElementById('pilotOwnGoals1149');if(setup.hidden||diaryB.getElementById('goalBrand101').textContent!=='Sin meta principal'||!diaryB.getElementById('countdown').hidden||diaryB.getElementById('goalTarget101').textContent.includes('72 kg'))throw Error('B hereda cuenta regresiva');const runPanel=diaryB.getElementById('homeRunningPanel1174'),sportPanel=diaryB.getElementById('sport1177');if(runPanel.tagName!=='DETAILS'||runPanel.className!==sportPanel.className||runPanel.firstElementChild.tagName!=='SUMMARY'||Math.abs(runPanel.getBoundingClientRect().width-sportPanel.getBoundingClientRect().width)>1)throw Error('Formato Running inconsistente');runPanel.open=true;if(!diaryB.getElementById('homeRunning1174').getClientRects().length)throw Error('Acceso Running no visible');
  if(diaryB.getElementById('homeWorkout42').textContent!=='Sin entrenamiento previsto'||diaryB.getElementById('homePhase42').textContent.includes('Asia 2027')||diaryB.getElementById('trendTitleV12').textContent!=='Evolución de peso'||diaryB.getElementById('bodyGoalV12').textContent.includes('72 kg')||!diaryB.getElementById('progress').parentElement.hidden||diaryB.getElementById('bodyControlV12').textContent!=='Seguimiento personal')throw Error('Cuenta nueva hereda plan o proyección corporal');
  w.asiaRenderHome42();const configuration=w.asiaNutritionConfigurationV12();if(configuration.configured||configuration.reference||configuration.explicitEnergy||configuration.explicitProtein)throw Error('Cuenta sintética nueva contiene configuración nutricional: '+JSON.stringify(configuration));if(!diaryB.querySelector('.metele-name-v12 .metele-dot-v12')||diaryB.querySelector('header .brand img'))throw Error('Identidad Metele o avatar neutral no disponible');const expectedNeutral={homeKcalGoal600:'Sin meta aplicable',homeProteinGoal600:'Sin meta aplicable',stepGoal42:'',kcal103:'',protein103:''};for(const [id,expected] of Object.entries(expectedNeutral)){const n=diaryB.getElementById(id),actual=n?.tagName==='INPUT'?n.value:n?.textContent;if(actual!==expected)throw Error('Objetivo heredado o estado inicial incorrecto en '+id+' (valor de prueba: '+JSON.stringify(actual)+')');}
  w.asiaRenderExtras44();for(const id of ['homeKcalGoal600','homeProteinGoal600'])if(diaryB.getElementById(id).textContent!=='Sin meta aplicable')throw Error('Extras del Home sobrescriben la meta personal');
  if(!diaryB.getElementById('vacation44').hidden||w.asiaVacation44('2026-12-30')||w.asiaVacationContext44().active)throw Error('Cuenta nueva hereda vacaciones del programa original');
  if(['homeKcalBar42','homeProteinBar42','homeStepsBar42'].some(id=>!diaryB.getElementById(id).parentElement.hidden))throw Error('Extras reactivan barras sin objetivo o sin registro');
  const unconfigured=w.asiaNutritionDay871('2026-12-01','2026-12-01',{intakeKcal:1000,proteinG:50},{calories:2000,protein:150});if(unconfigured.compare||unconfigured.calories!==null||unconfigured.proteinGoal!==null||unconfigured.kcal!==1000||unconfigured.protein!==50)throw Error('Metas nutricionales de referencia filtradas o ingesta alterada');
  const oldConfirm=w.confirm;try{w.confirm=()=>false;own.click();if(setup.hidden||diaryB.getElementById('goalBrand101').textContent!=='Sin meta principal'||!diaryB.getElementById('countdown').hidden)throw Error('Cancelar modificó las metas');w.confirm=()=>true;own.click()}finally{w.confirm=oldConfirm}
  await wait(()=>setup.hidden&&diaryB.getElementById('goalBrand101').textContent==='Sin meta principal'&&el('status1140').textContent.includes('saved'),'Libro vacío no guardado');
  const weeklyBefore=globalThis.__asiaCandidateFixture.storage.getItem('asia2027-v1');diaryB.getElementById('reportPreview').click();
  const weeklyView=diaryB.getElementById('weeklyView');if(!weeklyView.querySelector('.weeklyReportV12')||!weeklyView.textContent.includes('Informe semanal')||weeklyView.textContent.includes('72 kg')||weeklyView.textContent.includes('Asia 2027'))throw Error('Informe semanal personal contiene referencia ajena');
  if(weeklyView.querySelector('#weeklyImportedDietV12'))throw Error('Cuenta nueva muestra seguimiento de dieta inexistente');
   if(globalThis.__asiaCandidateFixture.storage.getItem('asia2027-v1')!==weeklyBefore)throw Error('Vista de informe semanal alteró diario');
  const todayB=diaryB.getElementById('runDay1174').value;
  const addDay=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10);
  const raceDate=addDay(todayB,35);
  const strengthDeadline=addDay(todayB,60);
  const extendedDeadline=addDay(todayB,90);
  for(const [k,v] of Object.entries({title:'Mi meta B',kind:'Fuerza',target:'5 dominadas',motivation:'Constancia',deadline:strengthDeadline}))diaryB.getElementById('goal101-'+k).value=v;
  diaryB.getElementById('goalForm101').requestSubmit();await wait(()=>diaryB.getElementById('goalBrand101').textContent==='Meta principal · Mi meta B'&&!diaryB.getElementById('countdown').hidden&&el('status1140').textContent.includes('saved'),'Primera meta propia no guardada o sin cuenta regresiva');
  await wait(()=>!!w.asiaGoalLifecycleV12,'Interfaz de informes no disponible');
  const goalRead=()=>{const raw=globalThis.__asiaCandidateFixture.storage.getItem('asia2027-v1');if(typeof raw!=='string'||w.localStorage.getItem('asia2027-v1')!==null||localStorage.getItem('asia2027-v1')!==null)throw Error('Diario metas no verificado');return raw};
  diaryB.getElementById('goalNew101').click();diaryB.getElementById('goal101-title').value='Meta de informe B';diaryB.getElementById('goalForm101').requestSubmit();
  await wait(()=>diaryB.getElementById('goalActive101').textContent.includes('Meta de informe B')&&el('status1140').textContent.includes('saved'),'Meta de informe no guardada');
  const goalId=JSON.parse(goalRead()).settings.goals101.items.find(x=>x.title==='Meta de informe B').id;
  const actionGoal=kind=>diaryB.querySelector('[data-goal-id="'+goalId+'"][data-goal-lifecycle="'+kind+'"]');
  const goalBefore=goalRead();actionGoal('extend').click();diaryB.getElementById('goalLifecycleDeadlineV12').value=extendedDeadline;diaryB.getElementById('goalLifecycleReviewV12').click();
  await wait(()=>!!diaryB.getElementById('goalLifecycleApplyV12'),'No revisó extensión');
  if(goalRead()!==goalBefore)throw Error('Revisar extensión escribió sin autorización');
  diaryB.getElementById('goalLifecycleApplyV12').click();await wait(()=>diaryB.getElementById('goalReportsV12').textContent.includes(extendedDeadline)&&el('status1140').textContent.includes('saved'),'Extensión no guardada');
  const extendedGoal=goalRead();actionGoal('close').click();diaryB.getElementById('goalLifecycleOutcomeV12').value='partial';diaryB.getElementById('goalLifecycleReflectionV12').value='Aprendizaje B';
   const nutritionChoice=diaryB.getElementById('goalLifecycleInclude-nutrition'),reviewGoal=diaryB.getElementById('goalLifecycleReviewV12');
   if(!nutritionChoice||nutritionChoice.checked)throw Error('Nutrición no es opcional o heredó selección');
   reviewGoal.click();await wait(()=>!!diaryB.getElementById('goalLifecycleApplyV12'),'No revisó cierre sin nutrición');
   if(diaryB.getElementById('goalLifecyclePreviewV12').textContent.includes('Dieta importada del período'))throw Error('Indicador no seleccionado aparece en revisión');
   const emptyPreview=diaryB.getElementById('goalLifecyclePreviewV12').textContent;
   if(!emptyPreview.includes('Fecha objetivo: '+extendedDeadline)||!emptyPreview.includes('No elegiste indicadores para este informe.'))throw Error('Fecha de meta o ausencia explícita de indicadores no visible');
   nutritionChoice.click();if(diaryB.getElementById('goalLifecycleApplyV12'))throw Error('Cambiar indicadores no invalidó revisión');
   for(const id of ['running','strength','sport'])diaryB.getElementById('goalLifecycleInclude-'+id).click();
   reviewGoal.click();
  await wait(()=>!!diaryB.getElementById('goalLifecycleApplyV12'),'No revisó cierre');
  if(goalRead()!==extendedGoal)throw Error('Revisión cerró sin autorización');
   const dietPreview=diaryB.getElementById('goalLifecyclePreviewV12').textContent;
   if(!dietPreview.includes('Sin comidas previstas')||!dietPreview.includes('Cumplimiento no evaluable sin registros'))throw Error('Ausencia de dieta no se distingue de incumplimiento');
   for(const label of ['Sin duración registrada','Sin ritmo evaluable','registros clásicos','Sin tiempo registrado','perfiles vinculados'])if(!dietPreview.includes(label))throw Error('Indicador detallado no visible: '+label);
   if(dietPreview.includes('No elegiste indicadores'))throw Error('Aviso vacío con indicadores seleccionados');
  diaryB.getElementById('goalLifecycleApplyV12').click();await wait(()=>diaryB.getElementById('goalReportsV12').textContent.includes('Aprendizaje B')&&el('status1140').textContent.includes('saved'),'Informe no guardado');
  const closedGoal=JSON.parse(goalRead());if(closedGoal.goalHistoryV12.entries.length!==2||closedGoal.goalHistoryV12.entries[1].report.outcome!=='partial'||closedGoal.settings.goals101.primary===goalId||actionGoal('close'))throw Error('Historial incorrecto o cierre duplicable');
  const dietSnapshot=closedGoal.goalHistoryV12.entries[1].report.activity;
   if(dietSnapshot.version!==2||dietSnapshot.nutrition?.attribution!=='period-only'||['scheduled','recorded','followed','partial','skipped','unrecorded'].some(k=>dietSnapshot.nutrition[k]!==0))throw Error('Snapshot de nutrición vacío incorrecto');
   if(JSON.stringify(closedGoal.importedDietV12)!==JSON.stringify(JSON.parse(goalBefore).importedDietV12)||JSON.stringify(closedGoal.diet)!==JSON.stringify(JSON.parse(goalBefore).diet))throw Error('Cerrar meta escribió ingestas o dieta');
   if(JSON.stringify(closedGoal.running1174)!==JSON.stringify(JSON.parse(goalBefore).running1174)||JSON.stringify(closedGoal.work)!==JSON.stringify(JSON.parse(goalBefore).work))throw Error('Cierre alteró entrenamiento');
  const training=diaryB.getElementById('training102');training.open=true;diaryB.getElementById('goalPlanning1173').click();await wait(()=>!diaryB.getElementById('personalPlanning1173').hidden,'Calendario personal no disponible');
  const personal=diaryB.getElementById('activatePersonal1173'),dateInput=diaryB.getElementById('personalStart1173');const originalConfirm=w.confirm;
  try{w.confirm=()=>false;personal.click();if(personal.hidden)throw Error('Cancelación activó calendario');w.confirm=()=>true;personal.click()}finally{w.confirm=originalConfirm}
  await wait(()=>personal.hidden&&el('status1140').textContent.includes('saved'),'Calendario personal no guardado');
  if(diaryB.getElementById('programStart102').value!==dateInput.value)throw Error('Inicio propio no aplicado');
  diaryB.getElementById('programGenerate102').click();if(!diaryB.getElementById('programActivate102'))throw Error('Borrador no disponible');
  const pc0=diaryB.getElementById('programCardioV12-0'),po0=diaryB.getElementById('programCardioOrderV12-0');if(!po0.disabled)throw Error('Orden de cardio sin marcar día');pc0.checked=true;pc0.dispatchEvent(new w.Event('change',{bubbles:true}));po0.value='before';po0.dispatchEvent(new w.Event('change',{bubbles:true}));
  try{w.confirm=()=>true;diaryB.getElementById('programActivate102').click()}finally{w.confirm=originalConfirm}
  await wait(()=>diaryB.getElementById('programList102').textContent.includes('Mi próximo programa')&&el('status1140').textContent.includes('saved'),'Programa personal no guardado');
  const cardioB=JSON.parse(globalThis.__asiaCandidateFixture.storage.getItem('asia2027-v1')).settings,firstProgram=cardioB.programmes102[0],firstSlot=firstProgram.days[0].slot;
  if(cardioB.routines826[firstSlot-4].cardioPlanV12!=='before'||cardioB.routines826[firstProgram.days[1].slot-4].cardioPlanV12!=='none')throw Error('Cardio no configurado por día de programa');
  diaryB.getElementById('homeRunning1174').click();diaryB.getElementById('runCreateGoal1174').click();
  for(const [k,v] of Object.entries({title:'10K de prueba',kind:'Running',target:'10 km',deadline:raceDate}))diaryB.getElementById('goal101-'+k).value=v;
  diaryB.getElementById('goalForm101').requestSubmit();diaryB.getElementById('homeRunning1174').click();
  const rg=diaryB.getElementById('runGoal1174');if(!rg.value)throw Error('Meta Running no asociada');
  const distanceInput=diaryB.getElementById('runDistance1174'),timeInput=diaryB.getElementById('runTime1174');
  const weekdays=Array.from({length:7},(_,day)=>diaryB.getElementById('runWeekday1174-'+day));
  const runMode=diaryB.getElementById('runMode1174'),runType=diaryB.getElementById('runType1174');
  if(distanceInput.value!==''||timeInput.value!==''||runMode.value||runType.value||weekdays.some(input=>input.checked))throw Error('El formulario de Running precargó decisiones personales');
  const beforeInvalidDistance=goalRead();
   diaryB.getElementById('runSaveGoal1174').click();
   const distanceError=diaryB.getElementById('runDistance1174-numericError');
   const expectedDistanceError='Revisá la distancia objetivo: ingresá un número entre 0 y 200.';
   if(diaryB.getElementById('runStatus1174').textContent!==expectedDistanceError||!distanceError||distanceError.hidden||distanceError.textContent!==expectedDistanceError||distanceInput.getAttribute('aria-invalid')!=='true'||distanceInput.value!==''||goalRead()!==beforeInvalidDistance)throw Error('Distancia ausente aceptada o validación incompleta');
  distanceInput.value='10';
  diaryB.getElementById('runRace1174').value=raceDate;diaryB.getElementById('runTargetTime1174').value='50';
  try{w.confirm=()=>true;diaryB.getElementById('runSaveGoal1174').click()}finally{w.confirm=originalConfirm}
  if(!diaryB.getElementById('runTargets1174').textContent.includes('5:00 min/km'))throw Error('Objetivo running no guardado');
  diaryB.getElementById('runKm1174').value='5';diaryB.getElementById('runMinutes1174').value='30';diaryB.getElementById('runSave1174').click();
  if(!diaryB.getElementById('runStatus1174').textContent.includes('Ingresá la hora'))throw Error('Hora ausente aceptada');
  const beforeRun=goalRead();timeInput.value='08:00';diaryB.getElementById('runSave1174').click();if(!diaryB.getElementById('runStatus1174').textContent.includes('Elegí la modalidad')||goalRead()!==beforeRun)throw Error('Carrera sin modalidad aceptada');
  runMode.value='Exterior';diaryB.getElementById('runSave1174').click();if(!diaryB.getElementById('runStatus1174').textContent.includes('Elegí el tipo')||goalRead()!==beforeRun)throw Error('Carrera sin tipo aceptada');
  if(timeInput.value!=='08:00'||runMode.value!=='Exterior'||diaryB.getElementById('runKm1174').value!=='5')throw Error('Rechazo borró datos válidos del formulario');runType.value='Rodaje suave';diaryB.getElementById('runSave1174').click();
  await wait(()=>diaryB.getElementById('runHistory1174').textContent.includes('6:00 min/km')&&el('status1140').textContent.includes('saved'),'Registro exterior no guardado');
  if(goalRead()===beforeRun)throw Error('Registro Running aceptado no modificó diario aislado');if(timeInput.value||runMode.value||runType.value||diaryB.getElementById('runKm1174').value||diaryB.getElementById('runMinutes1174').value)throw Error('Nuevo registro Running conserva datos de la carrera guardada');
  const runHistory=diaryB.getElementById('runHistory1174'),historyBefore=goalRead();
  if(!runHistory.textContent.includes('Carreras 1–1 de 1')||!runHistory.textContent.includes('Rodaje suave · 30 min 0 s')||!diaryB.getElementById('runHistoryPrev1174').disabled||!diaryB.getElementById('runHistoryNext1174').disabled)throw Error('Historial de carrera único incorrecto');
  const runDetails=runHistory.querySelector(':scope > div > details');if(!runDetails||!runDetails.querySelector('summary'))throw Error('Detalle de carrera ausente');
  runDetails.open=true;if(goalRead()!==historyBefore)throw Error('Consultar carrera alteró el diario');
  for(const [k,v] of Object.entries({runStart1174:todayB,runEnd1174:addDay(todayB,14),runVolume1174:'90',runLongest1174:'40',runLevel1175:'Habitual',runSurface1175:'Cinta',runAvailable1175:'40',runSymptoms1175:'Sin síntomas preocupantes',runNutritionAction1175:'Guardar sin aplicar',runEnergy1175:'2300',runProtein1175:'110',runFat1175:'65','runShare1175-0':'20','runShare1175-1':'30','runShare1175-2':'20','runShare1175-3':'30'}))diaryB.getElementById(k).value=v;
  weekdays[3].checked=true;weekdays[6].checked=true;
  const runNutritionBefore=goalRead(),runNutritionAction=diaryB.getElementById('runNutritionAction1175'),runNutritionPreview=diaryB.getElementById('runPreview1174');
  const runRoot=diaryB.getElementById('running1174'),runApply=diaryB.getElementById('runActivate1174'),recoveryApply=diaryB.getElementById('runApplyRecovery1197');
  if(!runApply.disabled||!recoveryApply.disabled)throw Error('Running permite aplicar sin revisar');
  if(w.asiaNutritionConfigurationV12().configured)throw Error('La cuenta B adquirió metas nutricionales antes de elegirlas');
  diaryB.getElementById('runGenerate1174').click();
  await wait(()=>diaryB.getElementById('running1174').getAttribute('aria-busy')==='false'&&runNutritionPreview.textContent.includes('2300 kcal'),'No hay borrador híbrido/nutricional: '+diaryB.getElementById('runStatus1174').textContent);
  if(runNutritionPreview.textContent.includes('→')||!runNutritionPreview.textContent.includes('65 g grasas')||!runNutritionPreview.textContent.includes('sin cambiar tus objetivos vigentes')||goalRead()!==runNutritionBefore)throw Error('Guardar estrategia muestra objetivos ficticios o altera datos');
  if(runApply.disabled)throw Error('Borrador Running válido no habilita activación');
  const runEnergy=diaryB.getElementById('runEnergy1175');runEnergy.value='2400';runEnergy.dispatchEvent(new w.Event('input',{bubbles:true}));
  if(!runApply.disabled||runNutritionPreview.textContent||goalRead()!==runNutritionBefore)throw Error('Editar estrategia Running conserva propuesta o escribe datos');
  runEnergy.value='2300';runEnergy.dispatchEvent(new w.Event('input',{bubbles:true}));
  if(!runApply.disabled||runNutritionPreview.textContent)throw Error('Revertir edición reactivó borrador Running');
  runNutritionAction.value='Guardar y aplicar';diaryB.getElementById('runGenerate1174').click();
  await wait(()=>diaryB.getElementById('running1174').getAttribute('aria-busy')==='false'&&runNutritionPreview.textContent.includes('primeros objetivos nutricionales'),'Primera aplicación no distinguida');
  if(runNutritionPreview.textContent.includes('→')||goalRead()!==runNutritionBefore)throw Error('Primera meta tiene referencia heredada o revisión escribió diario');
  runRoot.open=false;await wait(()=>runApply.disabled&&!runNutritionPreview.textContent,'Cerrar Running conserva borrador');
  if(goalRead()!==runNutritionBefore)throw Error('Cerrar Running escribió datos');runRoot.open=true;
  runNutritionAction.value='Guardar sin aplicar';diaryB.getElementById('runGenerate1174').click();
  await wait(()=>diaryB.getElementById('running1174').getAttribute('aria-busy')==='false'&&runNutritionPreview.textContent.includes('sin cambiar tus objetivos vigentes'),'No volvió a estrategia sin aplicar');
  try{w.confirm=()=>false;diaryB.getElementById('runActivate1174').click();await wait(()=>diaryB.getElementById('running1174').getAttribute('aria-busy')==='false','Rechazo Running no terminó');if(diaryB.getElementById('runAgenda1174').textContent.includes('Rodaje suave'))throw Error('Rechazo activó plan');w.confirm=()=>true;diaryB.getElementById('runActivate1174').click()}finally{w.confirm=originalConfirm}
  await wait(()=>diaryB.getElementById('runStatus1174').textContent==='Bloque guardado.'&&el('status1140').textContent.includes('saved'),'Plan híbrido no guardado');
  if(!runApply.disabled||runNutritionPreview.textContent)throw Error('Activar Running conserva borrador aplicable');
  if(w.asiaNutritionConfigurationV12().configured||w.asiaNutritionConfigurationV12().explicitEnergy||w.asiaNutritionConfigurationV12().explicitProtein)throw Error('Guardar estrategia Running sin aplicar configuró objetivos');
  const onboard=diaryB.getElementById('onboard1176');if(onboard.hidden)throw Error('Asistente manual no disponible');onboard.open=true;
  const ob=id=>diaryB.getElementById('ob1176-'+id),obStart=addDay(todayB,60),obEnd=addDay(obStart,21);
  const trainingDays=['sd','rd'].flatMap(prefix=>Array.from({length:7},(_,day)=>ob(prefix+day)));
  if(['kind','objective','equipment','strengthMinutes','nutKind'].some(id=>ob(id).value)||trainingDays.some(x=>x.checked))throw Error('Preferencias personales precargadas en el asistente');
  const ci=diaryB.getElementById('coachIntake11991');if(!ci||ci.hidden)throw Error('Conversación inicial no disponible');ci.open=true;
  const ciGet=id=>diaryB.getElementById('coachIntake'+id+'11991');
  diaryB.getElementById('ci11991-question').value='Meta sintética B';ciGet('Prepare').click();
  diaryB.getElementById('ci11991-consent').checked=true;ciGet('Sample').click();
  await wait(()=>!!diaryB.getElementById('ci11991-answer-0')&&ci.getAttribute('aria-busy')==='false','Pregunta inicial ausente');
  diaryB.getElementById('ci11991-answer-0').value='5 km ficticios';diaryB.getElementById('ci11991-answer-1').value='3 días ficticios';ciGet('Continue').click();
  diaryB.getElementById('ci11991-consent').checked=true;ciGet('Sample').click();
  await wait(()=>!!ciGet('Transfer')&&ci.getAttribute('aria-busy')==='false','Meta inicial ausente');
  const intakeBefore=goalRead();
  try{w.confirm=()=>true;ciGet('Transfer').click()}finally{w.confirm=originalConfirm}
  if(ob('title').value!=='Preparar 10K de prueba'||ob('mode').value!=='Solo meta'||goalRead()!==intakeBefore)throw Error('Traspaso inicial no fue solo borrador');
  const transfer=w.asiaOnboardDraft11991;
  const newGoal={title:'Meta de prueba',kind:'Running',target:'5K'};
  const chosen={dates:{start:obStart,end:obEnd,deadline:''},strength:{objective:'Bienestar general',equipment:'Mancuernas y banco',minutes:45,days:[1,4]},running:null,nutrition:null};
  transfer.loadGoal(newGoal,chosen);
  if(ob('mode').value!=='Fuerza'||ob('strengthMinutes').value!=='45'||!ob('sd1').checked||!ob('sd4').checked)throw Error('El traspaso perdió la fuerza revisada');
  ob('weekly').value='90';ob('progress').checked=true;ob('kcal').value='2400';ob('rd3').checked=true;
  transfer.loadGoal(newGoal);
  if(ob('mode').value!=='Solo meta'||['strengthMinutes','equipment','objective','weekly','kcal'].some(id=>ob(id).value)||ob('progress').checked||trainingDays.some(x=>x.checked)||goalRead()!==intakeBefore)throw Error('La meta nueva heredó datos del borrador anterior o modificó el diario');
  ci.open=false;
  for(const [k,v] of Object.entries({title:'Plan manual B',kind:'Running',target:'5K',start:obStart,end:obEnd,mode:'Híbrido',strengthName:'Fuerza manual B',distance:'5',weekly:'80',longest:'35',level:'Habitual',surface:'Exterior',available:'35',symptoms:'Sin síntomas preocupantes',nutritionAction:'Guardar',kcal:'2400',protein:'120',fat:'70',share0:'20',share1:'30',share2:'20',share3:'30'}))ob(k).value=v;
  ob('objective').value='Bienestar general';ob('equipment').value='Mancuernas y banco';ob('strengthMinutes').value='45';ob('nutKind').value='Mantenimiento';for(const d of [1,4])ob('sd'+d).checked=true;for(const d of [3,6])ob('rd'+d).checked=true;
  const review=diaryB.getElementById('onboardReview1176'),apply=diaryB.getElementById('onboardApply1176'),obStatus=diaryB.getElementById('onboardStatus1176');
  if(!apply.disabled)throw Error('El asistente permite aplicar sin revisar');
  review.click();await wait(()=>diaryB.getElementById('onboardPreview1176').textContent.includes('Fuerza manual B')&&onboard.getAttribute('aria-busy')==='false','Asistente sin propuesta: '+obStatus.textContent);
  if(apply.disabled)throw Error('No habilitó propuesta revisada');
  ob('title').value='Plan modificado B';ob('title').dispatchEvent(new w.Event('input',{bubbles:true}));
  if(!apply.disabled||diaryB.getElementById('onboardPreview1176').childElementCount||!obStatus.textContent.includes('Revisá nuevamente')||goalRead()!==intakeBefore)throw Error('Edición conserva propuesta obsoleta');
  ob('title').value='Plan manual B';ob('title').dispatchEvent(new w.Event('input',{bubbles:true}));
  review.click();await wait(()=>!apply.disabled&&diaryB.getElementById('onboardPreview1176').textContent.includes('Fuerza manual B')&&onboard.getAttribute('aria-busy')==='false','No se recuperó revisión tras editar');
  const weeks=diaryB.getElementById('onboardHybridWeeks'),weekCards=[...weeks.querySelectorAll('details')];
  if(weekCards.length<2||!weekCards[0].open||weekCards.slice(1).some(card=>card.open||card.querySelector('li')))throw Error('Carga inicial semanal no acotada');
  for(const card of weekCards)card.open=true;
  await wait(()=>weekCards.every(card=>card.querySelector('li')),'No se cargaron las semanas abiertas');
  const sessions=[...weeks.querySelectorAll('li')],days=sessions.map(li=>li.querySelector('time').dateTime);
  if(!sessions.some(li=>li.textContent.includes('Fuerza ·'))||!sessions.some(li=>li.textContent.includes('Running ·')))throw Error('Vista híbrida incompleta');
  if(days.some((day,i)=>day<obStart||day>obEnd||(i>0&&day<=days[i-1])))throw Error('Fechas híbridas fuera de orden o del borrador');
  for(const card of weekCards.slice(1))card.open=false;
  await wait(()=>weekCards.slice(1).every(card=>!card.querySelector('li')),'Las semanas cerradas conservan filas innecesarias');
  if(goalRead()!==intakeBefore)throw Error('La revisión semanal modificó el diario');
  diaryB.getElementById('onboardReject1176').click();if(!obStatus.textContent.includes('Sin cambios')||!apply.disabled)throw Error('Rechazo no disponible o aplicación habilitada');review.click();await wait(()=>diaryB.getElementById('onboardPreview1176').textContent.includes('Fuerza manual B')&&onboard.getAttribute('aria-busy')==='false','Segunda revisión no disponible');
  try{w.confirm=()=>false;apply.click();await wait(()=>onboard.getAttribute('aria-busy')==='false','Cancelación no terminó');if(apply.disabled||goalRead()!==intakeBefore)throw Error('Cancelar confirmación alteró el borrador o diario');w.confirm=()=>true;apply.click()}finally{w.confirm=originalConfirm}
  await wait(()=>obStatus.textContent==='Plan personal guardado.'&&el('status1140').textContent.includes('saved'),'Asistente no aplicó plan: '+obStatus.textContent);
  const sport=diaryB.getElementById('sport1177');sport.open=true;const sp=id=>diaryB.getElementById('sp1177-'+id),spStatus=diaryB.getElementById('sportStatus1177');
  if(sp('eventType').value||sp('metric').value||sp('side').value||sp('metricValue').value||!diaryB.getElementById('sportMetricUnit1177').textContent.includes('Elegí una prueba'))throw Error('Rendimiento deportivo hereda selecciones');
  for(const [k,v] of Object.entries({title:'Fútbol B',sport:'Fútbol',position:'Extremo',level:'Habitual',strength:'Habitual',plyo:'Habitual',context:'Recreativo',location:'Cancha',surface:'Césped',minutes:'40',symptoms:'Sin síntomas preocupantes'}))sp(k).value=v;
  for(const k of ['safe','known','cap0','cap3','cap5','cap10','eq0','eq3'])sp(k).checked=true;
  try{w.confirm=()=>true;diaryB.getElementById('sportSaveProfile1177').click()}finally{w.confirm=originalConfirm}
  await wait(()=>spStatus.textContent==='Perfil guardado.'&&el('status1140').textContent.includes('saved'),'Perfil deportivo no guardado: '+spStatus.textContent);
  const sportBefore=goalRead();sp('eventMinutes').value='30';diaryB.getElementById('sportSaveEvent1177').click();await wait(()=>spStatus.textContent.includes('Evento deportivo inválido')&&sport.getAttribute('aria-busy')==='false','Evento sin tipo no rechazado');if(goalRead()!==sportBefore)throw Error('Evento incompleto modificó diario');sp('eventMinutes').value='';
  sp('start').value=addDay(obEnd,10);sp('end').value=addDay(obEnd,23);sp('day2').checked=true;sp('day4').checked=true;
  diaryB.getElementById('sportReview1177').click();await wait(()=>diaryB.getElementById('sportPreview1177').textContent.includes('Calentamiento')&&sport.getAttribute('aria-busy')==='false','Bloque deportivo no generado: '+spStatus.textContent);
  diaryB.getElementById('sportReject1177').click();diaryB.getElementById('sportReview1177').click();await wait(()=>diaryB.getElementById('sportPreview1177').textContent.includes('Calentamiento')&&sport.getAttribute('aria-busy')==='false','Bloque no revisado nuevamente');
  try{w.confirm=()=>true;diaryB.getElementById('sportApply1177').click()}finally{w.confirm=originalConfirm}
  await wait(()=>spStatus.textContent==='Bloque deportivo guardado.'&&el('status1140').textContent.includes('saved'),'Bloque deportivo no guardado: '+spStatus.textContent);
  const reductionSelect=sp('reducePlan');reductionSelect.value=[...reductionSelect.options].find(o=>o.value).value;reductionSelect.dispatchEvent(new w.Event('change'));
  sp('reduceStart').value=addDay(obEnd,11);sp('reduceDay4').checked=false;sp('reduceConfirm').checked=true;
  diaryB.getElementById('sportReviewReduction1192').click();await wait(()=>spStatus.textContent==='Reducción revisada. Sin guardar.'&&sport.getAttribute('aria-busy')==='false','Reducción no revisada: '+spStatus.textContent);
  diaryB.getElementById('sportRejectReduction1192').click();if(!spStatus.textContent.includes('Sin cambios'))throw Error('Reducción no descartada');
  diaryB.getElementById('sportReviewReduction1192').click();await wait(()=>spStatus.textContent==='Reducción revisada. Sin guardar.'&&sport.getAttribute('aria-busy')==='false','Reducción no revisada nuevamente');
  try{w.confirm=()=>true;diaryB.getElementById('sportApplyReduction1192').click()}finally{w.confirm=originalConfirm}
  await wait(()=>spStatus.textContent==='Reducción deportiva guardada.'&&el('status1140').textContent.includes('saved'),'Reducción no guardada: '+spStatus.textContent);
  const metricToday=sp('metricDay').value,comparison=diaryB.getElementById('sportComparisons1191');comparison.closest('details').open=true;
  const metricUnit=diaryB.getElementById('sportMetricUnit1177'),metricBefore=goalRead();
  for(const [k,v] of Object.entries({metricDay:addDay(metricToday,-1),metricValue:'2.5',protocol:'Cronómetro sintético B',metricSurface:'Césped',side:'No aplica'}))sp(k).value=v;
  diaryB.getElementById('sportSaveMetric1177').click();await wait(()=>spStatus.textContent.includes('Medición deportiva inválida')&&sport.getAttribute('aria-busy')==='false','Medición sin prueba no rechazada');if(goalRead()!==metricBefore)throw Error('Medición incompleta modificó diario');
  try{w.confirm=()=>true;sp('metric').value='Salto horizontal';sp('metric').dispatchEvent(new w.Event('change'));}finally{w.confirm=originalConfirm}if(metricUnit.textContent!=='Unidad: cm'||sp('metricValue').value||sp('side').value||sp('protocol').value)throw Error('Cambio de prueba no limpia valores anteriores');sp('metricValue').value='180';sp('side').value='No aplica';sp('protocol').value='Protocolo de salto sintético';try{w.confirm=()=>false;sp('metric').value='Sprint 10 m';sp('metric').dispatchEvent(new w.Event('change'));if(sp('metric').value!=='Salto horizontal'||sp('metricValue').value!=='180'||sp('protocol').value!=='Protocolo de salto sintético')throw Error('Cancelar cambio perdió medición');w.confirm=()=>true;sp('metric').value='Sprint 10 m';sp('metric').dispatchEvent(new w.Event('change'));}finally{w.confirm=originalConfirm}if(metricUnit.textContent!=='Unidad: s'||sp('metricValue').value||sp('side').value||sp('protocol').value)throw Error('Cambio de unidad conserva valores anteriores');sp('metricValue').value='2.5';sp('protocol').value='Cronómetro sintético B';
  diaryB.getElementById('sportSaveMetric1177').click();await wait(()=>spStatus.textContent.includes('Medición deportiva inválida')&&sport.getAttribute('aria-busy')==='false','Medición sin lado no rechazada');if(goalRead()!==metricBefore)throw Error('Medición sin lado modificó diario');sp('side').value='No aplica';
  diaryB.getElementById('sportSaveMetric1177').click();await wait(()=>spStatus.textContent==='Medición deportiva guardada.'&&el('status1140').textContent.includes('saved'),'Medición B no guardada: '+spStatus.textContent);
  if(goalRead()===metricBefore)throw Error('Medición aceptada no modificó diario aislado');if(!comparison.textContent.includes('Sin comparación temporal: registrá otra medición en una fecha distinta y en las mismas condiciones.')||!comparison.textContent.includes('Cronómetro sintético B')||!comparison.textContent.includes('Mejor marca: 2,5 s')||!comparison.textContent.includes('1 intento registrado.')||comparison.textContent.includes('Tiempo menor:')||comparison.textContent.includes('Tiempo mayor:'))throw Error('Comparación inicial inválida: '+comparison.textContent);
  if(sp('metricValue').value||sp('protocol').value!=='Cronómetro sintético B'||sp('side').value!=='No aplica')throw Error('No se limpió solo el resultado guardado');
  const firstMetricSaved=goalRead();diaryB.getElementById('sportSaveMetric1177').click();await wait(()=>spStatus.textContent.includes('Medición deportiva inválida')&&sport.getAttribute('aria-busy')==='false','Repetición de medición no rechazada');if(goalRead()!==firstMetricSaved)throw Error('Doble registro de medición');
  sp('metricDay').value=metricToday;sp('metricValue').value='2';
  diaryB.getElementById('sportSaveMetric1177').click();await wait(()=>comparison.textContent.includes('Tiempo menor: 0,5 s')&&comparison.textContent.includes('no demuestra por sí sola una tendencia')&&el('status1140').textContent.includes('saved'),'Marcas comparables no visibles');
  const sportHistory=diaryB.getElementById('sportHistory1177'),sportHistoryBefore=goalRead();
  const sportRows=[...sportHistory.querySelectorAll('[data-sport-day]')],plannedRows=sportRows.filter(x=>x.dataset.sportKind==='planned'),metricRows=sportRows.filter(x=>x.dataset.sportKind==='measurement');
  if(!sportHistory.textContent.includes('Próximas actividades')||!sportHistory.textContent.includes('Hoy e historial')||!plannedRows.length||plannedRows.some(x=>!x.textContent.includes('Previsto')||x.textContent.includes('Realizado'))||metricRows.length!==2||metricRows[0].dataset.sportDay!==metricToday||metricRows[1].dataset.sportDay!==addDay(metricToday,-1)||metricRows.some(x=>!x.textContent.includes('Fútbol B')||!x.textContent.includes('Cronómetro sintético B')))throw Error('Agenda o historial deportivo no contextualizado');
  if(plannedRows.some((x,i)=>i&&x.dataset.sportDay<plannedRows[i-1].dataset.sportDay)||goalRead()!==sportHistoryBefore)throw Error('Orden de agenda incorrecto o consulta escribió diario');
  const cat=diaryB.getElementById('catalog1178');cat.open=true;const catSearch=diaryB.getElementById('catalogSearch1178'),catCount=diaryB.getElementById('catalogCount1178'),catRows=diaryB.getElementById('catalogRows1178');
  if(!catCount.textContent.includes('391 ejercicios'))throw Error('Catálogo incompleto: '+catCount.textContent);
  catSearch.value='Remo unilateral con mancuerna';catSearch.dispatchEvent(new w.Event('input'));await wait(()=>[...catRows.querySelectorAll('details')].some(x=>x.querySelector('summary')?.textContent==='Remo unilateral con mancuerna'),'Búsqueda de remo unilateral no actualizada');const unilateralCat=[...catRows.querySelectorAll('details')].find(x=>x.querySelector('summary')?.textContent==='Remo unilateral con mancuerna');if(!unilateralCat||[...unilateralCat.querySelectorAll('button')].some(x=>x.textContent==='Agregar a biblioteca clásica'))throw Error('Unilateral superior indebidamente habilitado');
  catSearch.value='Remo inclinado con dos mancuernas';catSearch.dispatchEvent(new w.Event('input'));await wait(()=>[...catRows.querySelectorAll('details')].some(x=>x.querySelector('summary')?.textContent==='Remo inclinado con dos mancuernas'),'Búsqueda de remo inclinado no actualizada');
  const catRow=[...catRows.querySelectorAll('details')].find(x=>x.querySelector('summary')?.textContent==='Remo inclinado con dos mancuernas');if(!catRow)throw Error('Ficha nueva no localizada');catRow.open=true;
  try{w.confirm=()=>true;[...catRow.querySelectorAll('button')].find(x=>x.textContent==='Agregar a biblioteca clásica').click()}finally{w.confirm=originalConfirm}
  await wait(()=>diaryB.getElementById('catalogStatus1178').textContent.includes('Ficha agregada a la biblioteca clásica.')&&el('status1140').textContent.includes('saved'),'Alta catálogo clásico no guardada');
  const coach=diaryB.getElementById('coachActions1179');coach.open=true;const ca=k=>diaryB.getElementById('ca1179-'+k),caStatus=diaryB.getElementById('coachStatus1179');let changeDay=obStart;while(![1,4].includes(new Date(changeDay+'T00:00:00Z').getUTCDay()))changeDay=addDay(changeDay,1);
  if(['type','sets','min','max','rest'].some(k=>ca(k).value)||!diaryB.getElementById('coachApply1179').disabled)throw Error('Ajuste manual precarga decisiones o permite aplicar sin revisión');
  ca('day').value=changeDay;diaryB.getElementById('coachLoad1179').click();if(!diaryB.getElementById('coachCurrent1179').textContent.includes('Fuerza manual B'))throw Error('Coach no cargó rutina: '+caStatus.textContent);
  const beforeCoach=goalRead();diaryB.getElementById('coachReview1179').click();await wait(()=>caStatus.textContent.includes('Elegí la acción'),'Acción vacía aceptada');
  ca('type').value='remove';ca('type').dispatchEvent(new w.Event('change'));diaryB.getElementById('coachReview1179').click();await wait(()=>caStatus.textContent.includes('Elegí la posición'),'Posición vacía aceptada');if(goalRead()!==beforeCoach)throw Error('Ajuste incompleto modificó diario');
  ca('type').value='dose';ca('type').dispatchEvent(new w.Event('change'));ca('at').value='0';diaryB.getElementById('coachReview1179').click();await wait(()=>caStatus.textContent.includes('Ingresá series'),'Dosis vacía aceptada');if(goalRead()!==beforeCoach)throw Error('Dosis incompleta modificó diario');
  ca('type').value='remove';ca('type').dispatchEvent(new w.Event('change'));ca('at').value='0';ca('reason').value='Ajuste sintético B';diaryB.getElementById('coachReview1179').click();await wait(()=>caStatus.textContent==='Propuesta sin guardar.','No revisó ajuste: '+caStatus.textContent);
  const caApply=diaryB.getElementById('coachApply1179'),caPreview=diaryB.getElementById('coachPreview1179');
  if(caApply.disabled||!caPreview.textContent.includes('Antes y después'))throw Error('Revisión de ajuste no habilitada');
  ca('reason').value='Cambio posterior';ca('reason').dispatchEvent(new w.Event('input'));if(!caApply.disabled||caPreview.textContent||!caStatus.textContent.includes('Revisá nuevamente'))throw Error('Edición conserva revisión anterior');
  ca('reason').value='Ajuste sintético B';ca('reason').dispatchEvent(new w.Event('input'));if(!caApply.disabled||goalRead()!==beforeCoach)throw Error('Restaurar formulario reactivó una revisión anterior');
  diaryB.getElementById('coachReview1179').click();await wait(()=>caStatus.textContent==='Propuesta sin guardar.'&&!caApply.disabled,'No revisó tras edición');
  diaryB.getElementById('coachReject1179').click();if(!caStatus.textContent.includes('Sin cambios')||!caApply.disabled||caPreview.textContent)throw Error('Rechazo de ajuste falló');diaryB.getElementById('coachReview1179').click();await wait(()=>caStatus.textContent==='Propuesta sin guardar.'&&!caApply.disabled,'No repitió ajuste');
  try{w.confirm=()=>true;diaryB.getElementById('coachApply1179').click()}finally{w.confirm=originalConfirm}
  await wait(()=>caStatus.textContent==='Ajuste guardado.'&&el('status1140').textContent.includes('saved'),'Ajuste no guardado: '+caStatus.textContent);
  if(goalRead()===beforeCoach)throw Error('Ajuste aceptado no modificó diario aislado');
  const bundle=diaryB.getElementById('coachBundle1180');bundle.open=true;const cb=k=>diaryB.getElementById('cb1180-'+k),bs=diaryB.getElementById('bundleStatus1180');
  await wait(()=>cb('runGoal').options.length>1,'Selector de metas no disponible');if(['strengthType','sets','min','max','rest','nutKind'].some(k=>cb(k).value))throw Error('Propuesta conjunta precarga decisiones');
  for(const k of ['running','nutrition']){cb(k).checked=true;cb(k).dispatchEvent(new w.Event('change'))}
  const bundleGoal=[...cb('runGoal').options].find(o=>o.textContent==='Plan manual B');if(!bundleGoal)throw Error('Meta sintética sin fecha de carrera no disponible');cb('runGoal').value=bundleGoal.value;cb('runGoal').dispatchEvent(new w.Event('change'));
  for(const [k,v] of Object.entries({runStart:addDay(obEnd,35),runEnd:addDay(obEnd,48),weekly:'60',longest:'30',runLevel:'Habitual',surface:'Cinta',available:'30',symptoms:'Sin síntomas preocupantes',nutName:'Conjunto nutricional B',nutKind:'Mantenimiento',calories:'2300',protein:'120',fat:'65',share0:'20',share1:'30',share2:'20',share3:'30'}))cb(k).value=v;
  cb('rd2').checked=true;cb('rd5').checked=true;cb('nutConfirm').checked=true;const beforeBundle=goalRead();cb('nutKind').value='';diaryB.getElementById('bundleReview1180').click();await wait(()=>bs.textContent.includes('Elegí el objetivo nutricional'),'Objetivo nutricional vacío aceptado');if(goalRead()!==beforeBundle)throw Error('Propuesta incompleta modificó diario');cb('nutKind').value='Mantenimiento';
  if(w.asiaNutritionConfigurationV12().configured)throw Error('Cuenta B adquirió objetivos sin elegirlos antes de propuesta conjunta');
  const bundlePreview=diaryB.getElementById('bundlePreview1180');cb('nutApply').checked=true;
  diaryB.getElementById('bundleReview1180').click();await wait(()=>bs.textContent==='Conjunto revisado. Sin cambios guardados.'&&bundlePreview.textContent.includes('primeros objetivos nutricionales'),'Primera aplicación conjunta no distinguida: '+bs.textContent);
  if(bundlePreview.textContent.includes('→')||goalRead()!==beforeBundle)throw Error('Primera aplicación muestra meta heredada o modifica diario');
  diaryB.getElementById('bundleReject1180').click();cb('nutApply').checked=false;
  diaryB.getElementById('bundleReview1180').click();await wait(()=>bs.textContent==='Conjunto revisado. Sin cambios guardados.','Conjunto no revisado: '+bs.textContent);
  if(bundlePreview.textContent.includes('→')||!bundlePreview.textContent.includes('sin cambiar tus objetivos vigentes')||!bundlePreview.textContent.includes('65 g grasas')||goalRead()!==beforeBundle)throw Error('Guardar propuesta conjunta muestra objetivos ficticios o altera datos');
  diaryB.getElementById('bundleReject1180').click();if(!bs.textContent.includes('Sin cambios'))throw Error('No rechazó conjunto');
  diaryB.getElementById('bundleReview1180').click();await wait(()=>bs.textContent==='Conjunto revisado. Sin cambios guardados.','No repitió revisión conjunta');
  try{w.confirm=()=>true;diaryB.getElementById('bundleApply1180').click()}finally{w.confirm=originalConfirm}
  await wait(()=>bs.textContent==='Conjunto guardado.'&&el('status1140').textContent.includes('saved'),'Conjunto no guardado: '+bs.textContent);
  if(goalRead()===beforeBundle)throw Error('Propuesta aceptada no modificó diario aislado');
  if(w.asiaNutritionConfigurationV12().configured)throw Error('Guardar conjunto sin aplicar configuró objetivos');
  // Explicit fixed local response, never represented as AI. Exercise real reviewed commit.
  const cc=diaryB.getElementById('coachConversation1185');await wait(()=>!!diaryB.getElementById('coachConversation1185'),'Conversación candidata no montada');diaryB.getElementById('coachConversation1185').open=true;
  const ccf=k=>diaryB.getElementById('cc1185-'+k),ccs=diaryB.getElementById('coachConversationStatus1185'),ccb=k=>diaryB.getElementById('coachConversation'+k+'1185');
  const ccReady=()=>diaryB.getElementById('coachConversation1185').getAttribute('aria-busy')==='false';
  ccf('day').value=addDay(changeDay,7);ccf('question').value='Prueba fija local B';ccb('Prepare').click();await wait(()=>ccReady()&&!!ccb('Sample'),'Contexto de conversación no preparado');
  if(!ccb('Send')?.disabled||!ccb('Sample'))throw Error('Proveedor real indebidamente habilitado');
  ccf('consent').checked=true;ccb('Sample').click();await wait(()=>ccReady()&&!!ccb('Review')&&!ccb('Review').disabled,'Respuesta fija no visible: '+ccs.textContent);
  ccb('Reject').click();await wait(()=>ccReady()&&ccs.textContent.includes('Sin cambios'),'No descartó conversación');
  ccb('Prepare').click();await wait(()=>ccReady()&&!!ccb('Sample'),'No repitió contexto');ccf('consent').checked=true;ccb('Sample').click();await wait(()=>ccReady()&&!!ccb('Review')&&!ccb('Review').disabled,'No repitió conversación');
  ccf('material').checked=true;ccb('Review').click();await wait(()=>ccReady()&&!!ccb('Apply')&&!ccb('Apply').disabled,'No revisó efecto: '+ccs.textContent);
  try{w.confirm=()=>true;ccb('Apply').click()}finally{w.confirm=originalConfirm}
  await wait(()=>ccs.textContent.includes('guardada localmente')&&el('status1140').textContent.includes('saved'),'No guardó conversación: '+ccs.textContent);
  // Hybrid conversation: two explicit nutrition alternatives from existing manual form.
  await wait(()=>!!diaryB.getElementById('coachHybrid1188'),'Interfaz híbrida no montada');const hp=diaryB.getElementById('coachHybrid1188');hp.open=true;
  const hb=k=>diaryB.getElementById('coachHybrid'+k+'1188'),hf=k=>diaryB.getElementById('ch1188-'+k),hs=hb('Status'),hr=()=>hp.getAttribute('aria-busy')==='false';
  cb('running').checked=false;cb('running').dispatchEvent(new w.Event('change'));cb('nutName').value='Alternativa híbrida B1';hb('Capture').click();await wait(()=>hr()&&hb('Alternatives').textContent.includes('Alternativa 1'),'No capturó alternativa 1');
  cb('nutName').value='Alternativa híbrida B2';cb('calories').value='2400';hb('Capture').click();await wait(()=>hr()&&hb('Alternatives').textContent.includes('Alternativa 2'),'No capturó alternativa 2');
  hf('question').value='Comparación sintética';
  async function hybridReview(){hb('Prepare').click();await wait(()=>hr()&&!!hb('Sample'),'No preparó conversación híbrida');if(!hb('Send').disabled)throw Error('Proveedor híbrido habilitado');hf('consent').checked=true;hb('Sample').click();await wait(()=>hr()&&!!hb('Follow'),'No mostró aclaración híbrida');hf('answer0').value='Prueba local';hb('Follow').click();await wait(()=>hr()&&!!hb('Sample'),'No revisó segundo contexto');hf('consent').checked=true;hb('Sample').click();await wait(()=>hr()&&!!hb('Review'),'No mostró elección híbrida');hf('choice').value='a2';hf('confirm').checked=true;hb('Review').click();await wait(()=>hr()&&!!hb('Apply'),'No revisó alternativa 2');if(!hb('ReviewView').textContent.includes('Alternativa híbrida B2'))throw Error('No eligió segunda alternativa')}
  await hybridReview();hb('Reject').click();await wait(()=>hr()&&hs.textContent.includes('Sin cambios'),'No descartó híbrida');
  await hybridReview();try{w.confirm=()=>true;hb('Apply').click()}finally{w.confirm=originalConfirm}
  await wait(()=>hr()&&hs.textContent==='Conjunto de prueba guardado localmente.'&&el('status1140').textContent.includes('saved'),'No guardó alternativa híbrida');
  // Generate calendar alternatives without changing the diary. New future block after the existing manual one.
  cb('running').checked=true;cb('running').dispatchEvent(new w.Event('change'));cb('nutrition').checked=false;cb('nutrition').dispatchEvent(new w.Event('change'));
  cb('runStart').value=addDay(obEnd,56);cb('runEnd').value=addDay(obEnd,69);for(let i=0;i<7;i++)cb('rd'+i).checked=true;
  hf('runFrequency').value='2';hb('Generate').click();await wait(()=>hr()&&hs.textContent.includes('combinaciones verificadas'),'No generó alternativas de calendario');
  if(!hb('Alternatives').textContent.includes('Alternativa 1')||!hs.textContent.includes('Sin cambios guardados.'))throw Error('Generación no produjo borradores');
  hb('Clear').click();await wait(()=>hr()&&hb('Alternatives').textContent.includes('Alternativas locales · 0'),'No descartó alternativas generadas');
  // Independent synthetic account exercises actual IndexedDB paired CAS.
  const {openOfflineRepository:openCoachFence}=await import('/v11.42/staging/source/V11.37-INTEGRACION/src/offline-repository.mjs');
  const {encrypt84:encryptCoachFence}=await import('/v11.42/model84.mjs');
  const fence=await openCoachFence(),fid='acct_'+'f'.repeat(32),phraseFence='frase sintética fence coach';
  const localRow=async(revision,tag)=>({revision,envelope:await encryptCoachFence({format:'asia-v1126-local-vault-v1',accountId:fid,revision,entries:[['asia2027-v1',JSON.stringify({body:{},diet:{},work:{},settings:{tag}})]]},phraseFence)});
  const moduleRow=async(revision)=>({revision,envelope:await encryptCoachFence({format:'asia-v1128-modules-v1',accountId:fid,revision,modules:{}},phraseFence)});
  const expectReject=async fn=>{let rejected=false;try{await fn()}catch{rejected=true}if(!rejected)throw Error('Fence Coach aceptó conflicto')};
  try{
   const base={local:await localRow(1,'original'),modules:await moduleRow(1),baseline:{remote:0,local:1,modules:1,namespace:'objects-v1138'}};
   const a=await fence.begin(fid,base,'fence-lease-test-0001'),old=await a.readCoachPair(),newLocal=await localRow(2,'ajuste'),newModule=await moduleRow(2);
   await a.modules.compareAndSwap(fid,1,newModule);
   await expectReject(()=>a.commitCoachLocal(old,newLocal));
   const current=await a.readCoachPair();if(JSON.stringify(current.local)!==JSON.stringify(base.local)||JSON.stringify(current.modules)!==JSON.stringify(newModule))throw Error('Conflicto alteró bóvedas');
   const ack=await a.commitCoachLocal(current,newLocal);if(ack.accountId!==fid||ack.revision!==2||ack.proRevision!==2)throw Error('Recibo Coach inválido');
   await expectReject(()=>a.commitCoachLocal(current,newLocal));
   const current2=await a.readCoachPair(),newer=await localRow(3,'otro');
   const b=await fence.begin(fid,base,'fence-lease-test-0002');await expectReject(()=>a.commitCoachLocal(current2,newer));
   const frozen=await fence.freeze(fid);await expectReject(()=>b.commitCoachLocal(current2,newer));
   if(JSON.stringify(frozen.base)!==JSON.stringify(base)||JSON.stringify(frozen.working.local)!==JSON.stringify(newLocal)||JSON.stringify(frozen.working.modules)!==JSON.stringify(newModule))throw Error('Fence perdió datos');
   await fence.finish(fid,frozen);
  }finally{fence.close()}
  // Freeze a real B pending branch through the existing repository API. This
  // exercises the recovery gate, not a fabricated successful reconciliation.
  el('close1140').click();await wait(()=>!document.querySelector('iframe')&&!el('reconcile1140').disabled,'B no cerró');
  const {openOfflineRepository}=await import('/v11.42/staging/source/V11.37-INTEGRACION/src/offline-repository.mjs');
  const repo=await openOfflineRepository();try{await repo.freeze('acct_'+'b'.repeat(32));}finally{repo.close()}
  return extendedDeadline;
 }.toString()+')()',true);assert.match(expectedExtendedDeadline,/^\d{4}-\d{2}-\d{2}$/);
 await cmd('Page.navigate',{url:home});await ready("document.readyState==='complete'&&typeof document.getElementById('openAccount')?.onclick==='function'&&!document.getElementById('shell1140')");
 const recovery=await evalJS('('+async function(){
  const el=id=>document.getElementById(id),wait=async(f,m)=>{for(let i=0;i<200;i++){if(f())return;await new Promise(r=>setTimeout(r,100))}throw Error(m+' | '+(el('message1140')?.textContent||'sin mensaje'))};
  el('phrase').value='frase sintética paquete completo';el('openAccount').click();await wait(()=>el('unlock').hidden&&!!el('reconcile1140')&&!el('reconcile1140').disabled,'Recuperación no disponible');
  if(document.querySelector('iframe')||!el('message1140').textContent.includes('Rama en conciliación'))throw Error('Rama congelada abrió o perdió diagnóstico');
  const {openOfflineRepository}=await import('/v11.42/staging/source/V11.37-INTEGRACION/src/offline-repository.mjs');
  const repo=await openOfflineRepository();try{if((await repo.inspect('acct_'+'b'.repeat(32)))?.phase!=='frozen')throw Error('Rama congelada perdida')}finally{repo.close()}
  el('reconcile1140').click();await wait(()=>!el('open1140').disabled,'Conciliación explícita no terminó');
  if(el('message1140').textContent.startsWith('No se completó:'))throw Error(el('message1140').textContent);
  el('sync1140').click();await wait(()=>!el('apply1140').disabled,'No preparó sync de metas v2');el('apply1140').click();await wait(()=>el('message1140').textContent.includes('confirmada'),'Sync v2 no confirmado');
  if((await (await fetch('/v11.38/sync')).json()).head!==1)throw Error('Copia v2 ausente');
  return true;
 }.toString()+')()',true);assert.equal(recovery,true);
 await cmd('Page.navigate',{url:home});await ready("document.readyState==='complete'&&typeof document.getElementById('openAccount')?.onclick==='function'&&!document.getElementById('shell1140')");
 const advanced=await evalJS('('+async function(extendedDeadline){
  const el=id=>document.getElementById(id),wait=async(f,m)=>{for(let i=0;i<200;i++){if(f())return;await new Promise(r=>setTimeout(r,100))}throw Error(m)};
  el('advancedUnlock').checked=true;el('phrase').value='frase sintética paquete completo';el('openAccount').click();await wait(()=>el('unlock').hidden&&!!el('open1140')&&!el('open1140').disabled,'Herramientas avanzadas no disponibles');
  if(document.querySelector('iframe')||!el('maintenance1141')||!el('import1141')||!el('restore1141')||!el('review1167')||el('review1167').disabled||!el('reviewFile1167').disabled||!el('recover1169')||el('recover1169').disabled||!el('reload1169').hidden)throw Error('Apertura avanzada no preservó recuperación');
  el('open1140').click();await wait(()=>document.querySelector('iframe')?.contentWindow?.asiaGym84Ready===true&&!el('close1140').disabled,'Apertura manual no disponible');
  const d=document.querySelector('iframe').contentDocument;d.getElementById('goals101').open=true;await wait(()=>d.getElementById('goalActive101').textContent.includes('Constancia'),'Motivación no persistió');
  const restoredDiaryRaw=globalThis.__asiaCandidateFixture.storage.getItem('asia2027-v1');
   if(typeof restoredDiaryRaw!=='string')throw Error('Diario recuperado ausente');
   const restoredGoalBook=JSON.parse(restoredDiaryRaw).goalHistoryV12;
   if(!Array.isArray(restoredGoalBook?.entries)||restoredGoalBook.entries.length!==2)throw Error('Historial de metas no preservado');
   const restoredClosure=restoredGoalBook.entries.find(e=>e.kind==='closure'&&e.report?.reflection==='Aprendizaje B');
   if(!restoredClosure||restoredClosure.report.outcome!=='partial')throw Error('Informe de cierre no preservado en los datos');
   if(!restoredGoalBook.entries.some(e=>e.kind==='extension'&&e.newDeadline===extendedDeadline))throw Error('Extension de meta no preservada');
   const reportHistory=d.getElementById('goalReportsV12');
   if(!reportHistory)throw Error('Apartado de informes ausente');
   reportHistory.open=true;
   await wait(()=>reportHistory.textContent.includes('Aprendizaje B'),'Informe persistido pero no visible al desplegar historial');
   if(globalThis.__asiaCandidateFixture.storage.getItem('asia2027-v1')!==restoredDiaryRaw)throw Error('Consultar historial modifico diario');
   if(!reportHistory.textContent.includes('Sin comidas previstas')||!reportHistory.textContent.includes('Cumplimiento no evaluable sin registros'))throw Error('Indicadores nutricionales perdidos al reabrir');
   for(const label of ['Fecha objetivo: '+extendedDeadline,'Sin duración registrada','Sin ritmo evaluable','registros clásicos','Sin tiempo registrado','perfiles vinculados'])if(!reportHistory.textContent.includes(label))throw Error('Detalle guardado no visible al reabrir: '+label);
   const exportButton=reportHistory.querySelector('button[id^="goalPdf-"]'),dw=d.defaultView;
   if(!exportButton)throw Error('Exportación PDF ausente');
   const priorDiary=globalThis.__asiaCandidateFixture.storage.getItem('asia2027-v1'),priorConfirm=dw.confirm,priorCreate=dw.URL.createObjectURL,priorClick=dw.HTMLAnchorElement.prototype.click;
   let pdfBlob=null,pdfName=null;
   try{
    dw.URL.createObjectURL=function(blob){if(blob.type==='application/pdf')pdfBlob=blob;return priorCreate.call(this,blob);};
    dw.HTMLAnchorElement.prototype.click=function(){if(this.download.endsWith('.pdf')){pdfName=this.download;return;}return priorClick.call(this);};
    dw.confirm=()=>false;exportButton.click();if(pdfBlob||pdfName)throw Error('Cancelar exportación produjo PDF');
    dw.confirm=()=>true;exportButton.click();
   }finally{dw.confirm=priorConfirm;dw.URL.createObjectURL=priorCreate;dw.HTMLAnchorElement.prototype.click=priorClick;}
   if(!pdfBlob||!/^metele-informe-\d{4}-\d{2}-\d{2}-[a-f0-9]{8}\.pdf$/.test(pdfName||''))throw Error('Exportación no generó Blob PDF local');
   const pdfHeader=new TextDecoder().decode(await pdfBlob.slice(0,8).arrayBuffer());
   if(pdfHeader!=='%PDF-1.4'||globalThis.__asiaCandidateFixture.storage.getItem('asia2027-v1')!==priorDiary)throw Error('PDF incorrecto o exportación alteró diario');
  if(!d.getElementById('pilotGoals1149').hidden||d.getElementById('goalBrand101').textContent!=='Meta principal · Mi meta B'||d.getElementById('goalActive101').textContent.includes('Asia 2027'))throw Error('Meta v2 perdida o heredada');d.getElementById('training102').open=true;await wait(()=>d.getElementById('programList102').textContent.includes('Mi próximo programa')&&d.getElementById('activatePersonal1173').hidden,'Calendario propio no persistió');d.getElementById('homeRunning1174').click();if(!d.getElementById('runHistory1174').textContent.includes('6:00 min/km')||!d.getElementById('runTargets1174').textContent.includes('5:00 min/km'))throw Error('Running no persistió');if(!d.getElementById('runAgenda1174').textContent.includes('Rodaje suave'))throw Error('Plan running no persistió');d.getElementById('nutrition103').open=true;await wait(()=>d.getElementById('nutrition103').textContent.includes('Estrategia running')&&d.getElementById('nutrition103').textContent.includes('Estrategia Plan manual B'),'Estrategia nutricional no persistió');d.getElementById('goals101').open=true;await wait(()=>d.getElementById('goalActive101').textContent.includes('Plan manual B'),'Meta onboarding perdida');d.getElementById('training102').open=false;d.getElementById('training102').open=true;await wait(()=>d.getElementById('programList102').textContent.includes('Fuerza manual B'),'Fuerza onboarding perdida');d.getElementById('sport1177').open=true;await wait(()=>d.getElementById('sportHistory1177').textContent.includes('Deportivo')&&d.getElementById('sp1177-profile').textContent.includes('Fútbol'),'Perfil/plan deportivo no persistió');d.getElementById('exerciseLibrary104').open=true;const search=d.getElementById('exerciseSearch104');search.value='Remo inclinado con dos mancuernas';search.dispatchEvent(new d.defaultView.Event('input'));await wait(()=>d.getElementById('exerciseList104').textContent.includes('Remo inclinado con dos mancuernas'),'Ficha de catálogo no persistió');d.getElementById('coachActions1179').open=true;await wait(()=>d.getElementById('coachHistory1179').textContent.includes('Ajuste sintético B'),'Versión del Coach no persistió');await wait(()=>d.getElementById('nutrition103').textContent.includes('Conjunto nutricional B')&&d.getElementById('nutrition103').textContent.includes('Alternativa híbrida B2')&&!d.getElementById('nutrition103').textContent.includes('Alternativa híbrida B1'),'Estrategia conjunta no persistió');const bundleRestored=d.getElementById('coachBundle1180');bundleRestored.open=true;const bg=d.getElementById('cb1180-runGoal');await wait(()=>[...bg.options].some(o=>o.textContent==='Plan manual B'),'Meta conjunta no persistió');bg.value=[...bg.options].find(o=>o.textContent==='Plan manual B').value;bg.dispatchEvent(new d.defaultView.Event('change'));await wait(()=>d.getElementById('cb1180-runReplace').options.length===3,'Bloque Running conjunto no persistió');return true;
 }.toString()+')('+JSON.stringify(expectedExtendedDeadline)+')',true);assert.equal(advanced,true);
 const finishB=await evalJS('('+async function(){
  const el=id=>document.getElementById(id),wait=async(f,m)=>{for(let i=0;i<200;i++){if(f())return;await new Promise(r=>setTimeout(r,100))}throw Error(m)};
  el('close1140').click();await wait(()=>!document.querySelector('iframe')&&!el('reconcile1140').disabled,'B no cerró');el('reconcile1140').click();await wait(()=>!el('logout1140').disabled,'B no concilió');el('logout1140').click();return true;
 }.toString()+')()',true);assert.equal(finishB,true);
 await ready("document.readyState==='complete'&&typeof document.getElementById('openAccount')?.onclick==='function'&&!document.getElementById('shell1140')");
 await evalJS("fetch('/__ci/c').then(r=>r.text())",true);await cmd('Page.navigate',{url:home});
 await ready("document.querySelector('iframe')?.contentWindow?.asiaGym84Ready===true&&!document.getElementById('close1140').disabled");
 // Two actual top-level tabs, same origin and disposable Chrome profile.
 // The second tab only uses the writer lease; no diary, login, storage or sync.
 const lockPage=await (await fetch('http://127.0.0.1:'+port+'/json/new?'+encodeURIComponent(origin+'/__ci/writer-tab'),{method:'PUT'})).json();
 const lockWS=new WebSocket(lockPage.webSocketDebuggerUrl);
 try{
  await new Promise((ok,fail)=>{lockWS.addEventListener('open',ok,{once:true});lockWS.addEventListener('error',fail,{once:true})});
  let lockSeq=0;
  function lockEval(expression){return new Promise((ok,fail)=>{
   const id=++lockSeq,timer=setTimeout(()=>{lockWS.removeEventListener('message',listen);fail(Error('Timeout pestaña de bloqueo'))},20000);
   function listen(e){const m=JSON.parse(e.data);if(m.id!==id)return;clearTimeout(timer);lockWS.removeEventListener('message',listen);if(m.error||m.result?.exceptionDetails)fail(Error(JSON.stringify(m.error||m.result.exceptionDetails)));else ok(m.result.result.value)}
   lockWS.addEventListener('message',listen);lockWS.send(JSON.stringify({id,method:'Runtime.evaluate',params:{expression,awaitPromise:true,returnByValue:true}}));
  })}
  let tabReady=false;for(let i=0;i<100;i++){try{tabReady=await lockEval("location.pathname==='/__ci/writer-tab'&&document.readyState==='complete'");if(tabReady)break}catch{}await sleep(100)}
  assert.ok(tabReady,'Pestaña secundaria no disponible');
  const locked=await lockEval('('+async function(){
   const {acquireAccountWriter1171}=await import('/v11.42/staging/source/V11.40-INTEGRACION/src/account-writer1171.mjs');
   let busy=false;try{const wrong=await acquireAccountWriter1171('acct_'+'c'.repeat(32));await wrong.release()}catch(e){busy=e.code==='WRITER_BUSY'}
   if(!busy)throw Error('Segunda pestaña pudo adquirir la cuenta C');
   globalThis.ciWriterD=await acquireAccountWriter1171('acct_'+'d'.repeat(32));
   return true;
  }.toString()+')()');
  assert.equal(locked,true);
  assert.equal(await evalJS('('+async function(){
   const {acquireAccountWriter1171}=await import('/v11.42/staging/source/V11.40-INTEGRACION/src/account-writer1171.mjs');
   try{const wrong=await acquireAccountWriter1171('acct_'+'d'.repeat(32));await wrong.release();return false}catch(e){return e.code==='WRITER_BUSY'}
  }.toString()+')()',true),true,'La primera pestaña ignoró bloqueo de cuenta D');
 }finally{
  lockWS.close();
  const closed=await fetch('http://127.0.0.1:'+port+'/json/close/'+lockPage.id);assert.ok(closed.ok,'No cerró pestaña secundaria');
 }
 assert.equal(await evalJS('('+async function(){
  const {acquireAccountWriter1171}=await import('/v11.42/staging/source/V11.40-INTEGRACION/src/account-writer1171.mjs');
  for(let i=0;i<100;i++){try{const lease=await acquireAccountWriter1171('acct_'+'d'.repeat(32));await lease.release();return true}catch(e){if(e.code!=='WRITER_BUSY')throw e;await new Promise(r=>setTimeout(r,100))}}return false;
 }.toString()+')()',true),true,'Cerrar la segunda pestaña no liberó su cuenta');
 console.log('Chrome multi-tab: same account excluded, independent account lease, release on tab close PASS');
 const managed=await evalJS('('+async function(){
  const el=id=>document.getElementById(id),wait=async(f,m)=>{for(let i=0;i<200;i++){if(f())return;await new Promise(r=>setTimeout(r,100))}throw Error(m)};
  if(!el('unlock').hidden||el('phrase').value)throw Error('C solicitó frase');
  const {acquireAccountWriter1171}=await import('/v11.42/staging/source/V11.40-INTEGRACION/src/account-writer1171.mjs');
  let refused=false;try{const unexpected=await acquireAccountWriter1171('acct_'+'c'.repeat(32));await unexpected.release()}catch(e){refused=e.code==='WRITER_BUSY'}
  if(!refused)throw Error('Otra pestaña podría escribir la misma cuenta');
  const other=await acquireAccountWriter1171('acct_'+'d'.repeat(32));await other.release();
  const reopened=await acquireAccountWriter1171('acct_'+'d'.repeat(32));await reopened.release();
  let unsupported=false;try{await acquireAccountWriter1171('acct_'+'d'.repeat(32),{})}catch(e){unsupported=e.code==='WRITER_UNAVAILABLE'}
  if(!unsupported)throw Error('No se bloqueó navegador sin coordinación');
  const d=document.querySelector('iframe').contentDocument;if(d.getElementById('height').value==='1.86'||d.getElementById('goalBrand101').textContent.includes('Mi meta B'))throw Error('Datos cruzados C');
  d.getElementById('pilotName1146').click();const name=d.getElementById('profile100-displayName');name.value='Usuario C';name.dispatchEvent(new Event('input',{bubbles:true}));d.getElementById('profileForm100').requestSubmit();
  await wait(()=>d.querySelector('header .brand h1').textContent==='Usuario C'&&el('status1140').textContent.includes('saved'),'C no guardó nombre');
  if(el('saveSync1170').hidden||el('saveSync1170').disabled)throw Error('Guardado gestionado no disponible');el('saveSync1170').click();await wait(()=>!document.querySelector('iframe')&&el('message1140').textContent.includes('confirmada'),'C no confirmó guardado y sincronización');if(!el('syncStatus1170').textContent.includes('revisión 1'))throw Error('Revisión no confirmada');return true;
 }.toString()+')()',true);assert.equal(managed,true);
 const managedRow=db.prepare('SELECT envelope FROM managed_account_keys_v1152 WHERE account_id=?').get(C).envelope;assert.ok(managedRow);
 await cmd('Page.navigate',{url:home});await ready("document.querySelector('iframe')?.contentWindow?.asiaGym84Ready===true&&!document.getElementById('close1140').disabled");
 assert.equal(await evalJS("document.querySelector('iframe').contentDocument.querySelector('header .brand h1').textContent"),'Usuario C');
 assert.equal(await evalJS("document.getElementById('unlock').hidden&&document.getElementById('phrase').value===''"),true);
 assert.equal(db.prepare('SELECT envelope FROM managed_account_keys_v1152 WHERE account_id=?').get(C).envelope,managedRow);
 const remoteC=db.prepare('SELECT * FROM sync_v1138_objects WHERE account_id=?').all(C);assert.equal(remoteC.length,1);
 const cloudC=Buffer.from(objects.get(remoteC[0].object_key));
 const newManagedDevice=await evalJS('('+async function(){
  const el=id=>document.getElementById(id),wait=async(f,m)=>{for(let i=0;i<200;i++){if(f())return;await new Promise(r=>setTimeout(r,100))}throw Error(m)};
  el('close1140').click();await wait(()=>!document.querySelector('iframe')&&!el('reconcile1140').disabled,'C no cerró');el('reconcile1140').click();await wait(()=>!el('logout1140').disabled,'C no concilió');
  // Only disposable test IndexedDB. Never remove local records in application code.
  const fixtureDb=await new Promise((ok,fail)=>{const q=indexedDB.open('asia-v1134-unified-synthetic-staging',1);q.onsuccess=()=>ok(q.result);q.onerror=()=>fail(q.error)});
  try{await new Promise((ok,fail)=>{const t=fixtureDb.transaction('accounts','readwrite');t.objectStore('accounts').delete('acct_'+'c'.repeat(32));t.oncomplete=ok;t.onabort=()=>fail(t.error)})}finally{fixtureDb.close()}
  await fetch('/__ci/head-fail');return true;
 }.toString()+')()',true);assert.equal(newManagedDevice,true);
 await cmd('Page.navigate',{url:home});await ready("document.getElementById('message1140')?.textContent.includes('No se pudo verificar')&&!document.getElementById('open1140').disabled");
 const recoveredManaged=await evalJS('('+async function(){
  const el=id=>document.getElementById(id),wait=async(f,m)=>{for(let i=0;i<200;i++){if(f())return;await new Promise(r=>setTimeout(r,100))}throw Error(m+' | '+el('message1140')?.textContent)};
  const id='acct_'+'c'.repeat(32);
  const {openUnifiedRepository}=await import('/v11.42/staging/source/V11.34-INTEGRACION/src/unified-repository.mjs');
  const {openOfflineRepository}=await import('/v11.42/staging/source/V11.37-INTEGRACION/src/offline-repository.mjs');
  const repo=await openUnifiedRepository(),pending=await openOfflineRepository();
  try{
   if(document.querySelector('iframe')||!el('unlock').hidden||!await repo.empty(id)||await pending.inspect(id))throw Error('Fallo remoto inicializó datos C');
   await fetch('/__ci/head-resume');el('open1140').click();
   await wait(()=>document.querySelector('iframe')?.contentWindow?.asiaGym84Ready===true&&!el('close1140').disabled,'Recuperación gestionada no abrió');
   const d=document.querySelector('iframe').contentDocument,row=await repo.readSync(id);
   if(d.querySelector('header .brand h1').textContent!=='Usuario C'||d.getElementById('pilotGoals1149').hidden||d.getElementById('goalBrand101').textContent!=='Sin meta principal'||!d.getElementById('countdown').hidden||!el('unlock').hidden||!row.local||!row.modules||row.baseline?.remote!==1)throw Error('C no recuperó la copia confirmada');
   if((await (await fetch('/v11.38/sync')).json()).head!==1)throw Error('Recuperación hizo escritura remota');
   return true;
  }finally{repo.close();pending.close()}
 }.toString()+')()',true);assert.equal(recoveredManaged,true);
 assert.deepEqual(db.prepare('SELECT * FROM sync_v1138_objects WHERE account_id=?').all(C),remoteC);
 assert.deepEqual(Buffer.from(objects.get(remoteC[0].object_key)),cloudC);
 // Internal client migration test on isolated fixture accounts in real
 // Chromium IndexedDB. No production endpoint or real account is created.
 const localRekey=await evalJS('('+async function(){
  const {prepareLocalCommit1158}=await import('/v11.42/staging/source/V11.42-INTEGRACION/src/local-rekey1158.mjs');
  const {openUnifiedRepository}=await import('/v11.42/staging/source/V11.34-INTEGRACION/src/unified-repository.mjs');
  const {openOfflineRepository}=await import('/v11.42/staging/source/V11.37-INTEGRACION/src/offline-repository.mjs');
  const {encrypt84,decrypt84,checksum84}=await import('/v11.42/model84.mjs');
  const {hashBytes}=await import('/v11.42/staging/source/V11.38-INTEGRACION/src/large-sync.mjs');
  const repo=await openUnifiedRepository(),pending=await openOfflineRepository(),oldPhrase='frase anterior sintética browser',newSecret='X'.repeat(43);
  const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),check=(x,m)=>{if(!x)throw Error(m)};
  const rejects=async(fn,m)=>{let failed=false;try{await fn()}catch{failed=true}check(failed,m)};
  try{
   for(const [letter,scenario] of [['d','success'],['e','dirty'],['f','pending'],['1','stale'],['2','remote-change']]){
    const id='acct_'+letter.repeat(32),identity={accountId:id,csrf:'z'.repeat(43)},readSession=async()=>identity;
    const diary={body:{'2026-11-26':{weight:81}},diet:{},work:{},settings:{},photos:{}};
    const entries=[['asia2027-v1',JSON.stringify(diary)]],modules={coach:{history:['preservar']},visual:{photos:['referencia']}};
    const localPlain={format:'asia-v1126-local-vault-v1',accountId:id,revision:1,entries:[...entries,['asia-timers-v4','null']]};
    const modulesPlain={format:'asia-v1128-modules-v1',accountId:id,revision:1,modules:Object.fromEntries(Object.entries(modules).map(([name,payload])=>[name,{name,revision:1,payload}]))};
    await repo.initialize(id,{revision:1,envelope:await encrypt84(localPlain,oldPhrase)},{revision:1,envelope:await encrypt84(modulesPlain,oldPhrase)});
    const source=await repo.readSync(id);
    const plain={format:'asia-v1136-sync-v1',accountId:id,payload:{entries,modules:scenario==='dirty'?{...modules,coach:{history:['otra rama']}}:modules}};
    const old=await encrypt84(plain,oldPhrase),next=await encrypt84(plain,newSecret);
    const sha=x=>hashBytes(new TextEncoder().encode(JSON.stringify(x)));
    const receipt={operationId:crypto.randomUUID(),phase:'committed',sourceRevision:1,sourceSha:await sha(old),revision:2,targetSha:await sha(next)};
    let head=2;const request=async(method,body,revision)=>{check(method==='GET','Escritura remota no permitida');return revision?{ok:true,revision,envelope:revision===1?old:next}:{ok:true,head,versions:[{revision:head,bytes:100,created_at:new Date().toISOString()}]}};
    const options={readSession,repository:repo,pending,policy:globalThis.asiaAccounts106,oldPhrase,newSecret,operationId:receipt.operationId,readReceipt:async()=>receipt,request,maintenanceConfirmed:true};
    if(scenario==='pending'){await pending.begin(id,source,crypto.randomUUID());await rejects(()=>prepareLocalCommit1158(options),'Rama pendiente no bloqueó');check(eq(await repo.readSync(id),source)&&await pending.inspect(id),'Rama perdida');continue}
    const plan=await prepareLocalCommit1158(options);
    if(scenario==='dirty'){check(plan.kind==='conflict'&&eq(await repo.readSync(id),source)&&!await repo.readRekey(id),'Divergencia reemplazada');continue}
    check(plan.kind==='ready','Plan no disponible');
    if(scenario==='stale'){await repo.local.compareAndSwap(id,1,{revision:2,envelope:await encrypt84({...localPlain,revision:2},oldPhrase)});const changed=await repo.readSync(id);await rejects(()=>plan.apply({confirmed:true}),'CAS local no bloqueó');check(eq(await repo.readSync(id),changed)&&!await repo.readRekey(id),'Cambios concurrentes perdidos');continue}
    if(scenario==='remote-change'){head=3;await rejects(()=>plan.apply({confirmed:true}),'CAS remoto no bloqueó');check(eq(await repo.readSync(id),source)&&!await repo.readRekey(id),'Cambio remoto ignorado');continue}
    check((await plan.apply({confirmed:true})).kind==='applied','No confirmó local');
    const row=await repo.readSync(id),backup=await repo.readRekey(id);
    check(row.local.revision===2&&row.modules.revision===2&&row.baseline.remote===2&&eq(backup.source,source)&&eq(backup.receipt,receipt),'Transacción o respaldo incorrecto');
    check(await checksum84(await decrypt84(row.local.envelope,newSecret))===await checksum84({...localPlain,revision:2})&&await checksum84(await decrypt84(row.modules.envelope,newSecret))===await checksum84({...modulesPlain,revision:2}),'Contenido local cambiado');
    await rejects(()=>repo.local.compareAndSwap(id,1,{revision:2,envelope:source.local.envelope}),'Escritor antiguo no bloqueado');
    check((await prepareLocalCommit1158(options)).kind==='already-applied','No recuperó comprobante local');
    check(eq(await repo.readRekey(id),backup),'Respaldo sobrescrito');
   }
   return true;
  }finally{repo.close();pending.close()}
 }.toString()+')()',true);assert.equal(localRekey,true);
 // Real IndexedDB recovery CAS and immutable backup, no production network.
 const recoveryCAS=await evalJS('('+async function(){
  const {openUnifiedRepository}=await import('/v11.42/staging/source/V11.34-INTEGRACION/src/unified-repository.mjs');
  const {encrypt84,decrypt84}=await import('/v11.42/model84.mjs');
  const repo=await openUnifiedRepository(),phrase='frase sintética recuperación CAS';
  const check=(ok,m)=>{if(!ok)throw Error(m)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const rejects=async f=>{try{await f()}catch{return true}return false};
  try{
   for(const [letter,stale] of [['3',false],['4',true]]){
    const id='acct_'+letter.repeat(32),localPlain={format:'asia-v1126-local-vault-v1',accountId:id,revision:1,entries:[]},modulesPlain={format:'asia-v1128-modules-v1',accountId:id,revision:1,modules:{}};
    await repo.initialize(id,{revision:1,envelope:await encrypt84(localPlain,phrase)},{revision:1,envelope:await encrypt84(modulesPlain,phrase)});
    const source=await repo.readSync(id),target={local:{revision:2,envelope:await encrypt84({...localPlain,revision:2},phrase)},modules:{revision:2,envelope:await encrypt84({...modulesPlain,revision:2},phrase)},baseline:{remote:3,local:2,modules:2,namespace:'objects-v1138'}};
    const proof={format:'asia-v1162-additive-recovery-v1',archiveSha:'a'.repeat(64),remoteSha:'b'.repeat(64),remoteRevision:3};
    if(stale){
     await repo.local.compareAndSwap(id,1,target.local);const changed=await repo.readSync(id);
     check(await rejects(()=>repo.commitRecovery(id,source,target,proof))&&eq(await repo.readSync(id),changed)&&!await repo.readRecovery(id),'CAS de recuperación ignorado');
     continue;
    }
    check(await repo.commitRecovery(id,source,target,proof)==='applied','No confirmó recuperación');
    const backup=await repo.readRecovery(id);
    check(eq(backup,{source,proof})&&eq(await repo.readSync(id),target),'Respaldo o transacción incorrecta');
    check(await repo.commitRecovery(id,source,target,proof)==='already-applied','Repetición local no idempotente');
    check(await rejects(()=>repo.local.compareAndSwap(id,1,target.local)),'Escritor viejo no rechazado');
    check(await rejects(()=>repo.commitRecovery(id,source,target,{...proof,archiveSha:'c'.repeat(64)})),'Reemplazó respaldo');
    check(eq(await repo.readRecovery(id),backup),'Respaldo alterado');
    check(eq(await decrypt84((await repo.readSync(id)).local.envelope,phrase),{...localPlain,revision:2}),'Bóveda inválida');
   }
   return true;
  }finally{repo.close()}
 }.toString()+')()',true);assert.equal(recoveryCAS,true);
 const pendingCAS=await evalJS('('+async function(){
  const {openUnifiedRepository}=await import('/v11.42/staging/source/V11.34-INTEGRACION/src/unified-repository.mjs');
  const {openOfflineRepository}=await import('/v11.42/staging/source/V11.37-INTEGRACION/src/offline-repository.mjs');
  const {encrypt84}=await import('/v11.42/model84.mjs');
  const repo=await openUnifiedRepository(),pending=await openOfflineRepository(),phrase='frase sintética pending CAS';
  const check=(ok,m)=>{if(!ok)throw Error(m)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),rejects=async f=>{try{await f()}catch{return true}return false};
  try{
   const id='acct_'+'5'.repeat(32),localPlain={format:'asia-v1126-local-vault-v1',accountId:id,revision:1,entries:[]},modulesPlain={format:'asia-v1128-modules-v1',accountId:id,revision:1,modules:{}};
   const local=async revision=>({revision,envelope:await encrypt84({...localPlain,revision},phrase)}),modules=async revision=>({revision,envelope:await encrypt84({...modulesPlain,revision},phrase)});
   await repo.initialize(id,await local(1),await modules(1));
   const source=await repo.readSync(id),adapters=await pending.begin(id,source,crypto.randomUUID()),inspected=await pending.inspect(id);
   const next=await local(2);await adapters.local.compareAndSwap(id,1,next);
   check(await rejects(()=>pending.freezeReviewed(id,inspected)),'Congeló una rama cambiada');
   const frozen=await pending.freezeReviewed(id,await pending.inspect(id));
   check(frozen.phase==='frozen'&&eq(frozen.working.local,next),'Rama no congelada');
   const third=await local(3);check(await rejects(()=>adapters.local.compareAndSwap(id,2,third)),'Lease antiguo escribió tras congelar');
   const target={local:third,modules:await modules(2),baseline:{remote:3,local:3,modules:2,namespace:'objects-v1138'}},proof={format:'asia-v1163-pending-recovery-v1',archiveSha:'a'.repeat(64),remoteSha:'b'.repeat(64),remoteRevision:3};
   check(await repo.commitPendingRecovery(id,source,target,proof,frozen,null)==='applied','No confirmó rama');
   const backup=await repo.readRecovery(id);
   check(eq(backup,{source,proof,branch:frozen})&&eq(await repo.readSync(id),target)&&eq(await pending.inspect(id),frozen),'Respaldo/commit incorrecto');
   check(await repo.commitPendingRecovery(id,source,target,proof,frozen,null)==='already-applied','Commit no idempotente');
   check(await rejects(()=>pending.finish(id,{base:source,working:source})),'Finalizó rama incorrecta');
   await pending.finish(id,{base:frozen.base,working:frozen.working});
   check(!await pending.inspect(id)&&eq(await repo.readRecovery(id),backup),'Rama archivada perdida');
   check(await rejects(()=>repo.commitPendingRecovery(id,source,target,{...proof,archiveSha:'c'.repeat(64)},frozen,null)),'Respaldo reemplazado');
   return true;
  }finally{repo.close();pending.close()}
 }.toString()+')()',true);assert.equal(pendingCAS,true);


 await evalJS("globalThis.ciRevokedFixture=globalThis.__asiaCandidateFixture;ciRevokedFixture.sessionStorage.setItem('ci-isolation','synthetic-C');true");
 db.prepare('DELETE FROM auth_oidc_sessions_v1111 WHERE account_id=?').run(C);
 await evalJS("window.dispatchEvent(new Event('focus'));true",true);await ready("document.getElementById('status1140')?.textContent==='Sesión bloqueada'&&!document.querySelector('iframe')&&!globalThis.__asiaCandidateFixture&&!document.getElementById('unlock1172').hidden");
 assert.equal(await evalJS("(()=>{return [ciRevokedFixture.storage,ciRevokedFixture.sessionStorage].every(store=>{try{store.getItem('asia2027-v1');return false}catch{return true}})})()"),true);
 await evalJS("fetch('/__ci/offline').then(r=>r.text())",true);await cmd('Page.navigate',{url:home});await ready("document.body?.textContent.includes('Volvé a conectarte para verificar tu cuenta')");
 console.log('Chrome paquete generado: autorización, diario, guardado, conciliación, Worker sync, logout, aislamiento, caché pública y fallback offline.');
}catch(error){
 browserFailure=error;
 console.error('ERROR ORIGINAL DE CHROMIUM:',error);
 throw error;
}finally{
 if(ws?.readyState===WebSocket.OPEN){
  try{
   ws.send(JSON.stringify({id:2147483647,method:'Browser.close'}));
   if(chrome&&chrome.exitCode===null)
    await Promise.race([once(chrome,'exit'),sleep(3000)]);
  }catch(e){console.error('CDP close:',e.message)}
 }
 ws?.close();
 if(chrome&&chrome.exitCode===null){
  chrome.kill();
  await Promise.race([once(chrome,'exit'),sleep(5000)]);
 }
 server?.closeAllConnections();
 server?.close();
 db.close();
 try{
  await rm(dir,{recursive:true,force:true,maxRetries:20,retryDelay:250});
 }catch(cleanupError){
  console.error('LIMPIEZA PENDIENTE:',cleanupError);
  if(!browserFailure)throw cleanupError;
 }
}
