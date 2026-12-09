import {fileURLToPath} from 'node:url';
import {weeklyRecoverySourceV12} from './weekly-recovery-source-v12.mjs';
import {personalReminders,personalAgenda} from './personal-reminder-patch.mjs';
import {personalBodyHTML} from './patch-planning1173.mjs';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {createContext,runInContext} from 'node:vm';
import worker from '../dist/server/index.mjs';
import {digest} from '../dist/server/staging/source/official/V11.24-STAGING/src/security1111.mjs';
const root=fileURLToPath(new URL('../dist/assets',import.meta.url)),origin='https://asia-v1142-candidate-staging.example.workers.dev',A='acct_'+'a'.repeat(32),token='A'.repeat(43);
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON;');
for(const n of ['0001_staging.sql','0006_identity_oidc.sql','0007_synthetic_journal_v115.sql','0009_large_sync.sql'])db.exec(readFileSync(new URL('../dist/migrations/'+n,import.meta.url),'utf8'));
db.prepare('INSERT INTO accounts_v11(account_id,issuer,subject,created_at) VALUES(?,?,?,?)').run(A,'https://accounts.google.com','synthetic-subject',new Date().toISOString());
db.prepare('INSERT INTO auth_oidc_sessions_v1111(token_digest,account_id,csrf,expires_at,email_digest,created_at) VALUES(?,?,?,?,?,?)').run(await digest(token),A,'a'.repeat(43),Date.now()+60000,await digest('a@example.invalid'),Date.now());
const env={STAGING_MODE:'asia-v1111-identity-private',STAGING_ORIGIN:origin,STAGING_ALLOW_V1142_TESTS:'true',STAGING_GOOGLE_CLIENT_ID:'test.apps.googleusercontent.com',STAGING_GOOGLE_CLIENT_SECRET:'synthetic-only',STAGING_ALLOWED_EMAILS:'a@example.invalid',STAGING_DB:{prepare(sql){let a=[];return {bind(...args){a=args;return this},async first(){return db.prepare(sql).get(...a)||null},async run(){return db.prepare(sql).run(...a)}}}},STAGING_PWA_ASSETS:{async fetch(r){const p=root+new URL(r.url).pathname;return existsSync(p)?new Response(readFileSync(p)):new Response(null,{status:404})}}};
const req=(p,auth=false,e=env)=>worker.fetch(new Request(origin+p,{headers:auth?{Cookie:'__Host-asia1111_session='+token}:{}}),e);
const prefix='/v11.42/';
assert.equal((await req(prefix+'index.html')).status,200);const m=await (await req(prefix+'manifest.json')).json();assert.equal(m.scope,prefix);assert.equal(m.start_url,prefix+'index.html');assert.equal(m.display,'standalone');assert.equal(m.icons.length,2);
const publicIndex=await (await req(prefix+'index.html')).text();
assert.ok(publicIndex.includes('<title>Metele · V11.99.3</title>'),'Versión exacta del título');
assert.ok(publicIndex.includes('<p>V11.99.3 · Pruebas privadas. Solo datos sintéticos.</p>'),'Versión visible exacta');
assert.equal(m.id,prefix);assert.equal(m.short_name,'Metele');assert.match(publicIndex,/class="metele-word"/);assert.match(publicIndex,/class="metele-dot"/);
assert.match(publicIndex,/class="access-layout"/);assert.match(publicIndex,/id="googleLogin"[^>]*href="\/v11\.11\/auth\/start"/);assert.match(publicIndex,/id="entryStatus" role="status" aria-live="polite"/);assert.match(publicIndex,/id="unlock"[^>]*hidden/);assert.equal((await req(prefix+'shell.css')).status,200);

const originalHtml=readFileSync('index.html','utf8'),packagedHtml=readFileSync(root+prefix+'diary/index.html','utf8');
const scriptBlocks=html=>[...html.matchAll(/<script\b[^>]*>[\s\S]*?<\/script>/gi)].map(m=>m[0]);
const visibleMarkup=html=>html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link rel="manifest" href="manifest.json">/,'');
const {patchCardioHTMLV12,patchCardioGymV12}=await import('./patch-cardio-order-v12.mjs');
const expectedPersonalHtml=patchCardioHTMLV12(personalBodyHTML(originalHtml));
assert.notEqual(expectedPersonalHtml,originalHtml,'Personalización corporal ausente');
assert.equal(visibleMarkup(packagedHtml),visibleMarkup(expectedPersonalHtml),'Conservar HTML y CSS salvo cambios corporales y de cardio explícitos');
assert.ok(visibleMarkup(packagedHtml).includes('id="bodyControlV12"'));
assert.ok(visibleMarkup(packagedHtml).includes('id="bodyGoalV12"'));
const originalBlocks=scriptBlocks(expectedPersonalHtml),packagedBlocks=scriptBlocks(packagedHtml);
assert.equal(originalBlocks.length,53);
const expectedPersist="const next=JSON.stringify(data);localStorage.setItem(key,next);disk600=next;return true",expectedGuard="if(disk600!==null){const previous=JSON.parse(disk600);if(JSON.stringify(previous.settings??{})!==JSON.stringify(data.settings??{})){window.asiaGym826.compatibleSettings(previous.settings,data.settings,previous.work);const programmes=window.asiaSchedule829.programmes(data.settings);window.asiaCoachActions1179.validate(data.settings,window.asiaGym826,programmes);}}";
assert.equal(originalBlocks[5].split(expectedPersist).length,2,'Marcador de persistencia original único');
originalBlocks[5]=originalBlocks[5].replace(expectedPersist,()=>expectedGuard+expectedPersist);
let originalPosition=0;for(const block of packagedBlocks)if(block===originalBlocks[originalPosition])originalPosition++;
assert.equal(originalPosition,originalBlocks.length,'Conservar los 53 scripts originales del HTML en orden');

assert.match(readFileSync(root+prefix+'index.html','utf8'),/id="advancedUnlock" type="checkbox" autocomplete="off"/);
// The pre-auth entry imports exactly this public, data-free helper.
const entrySource=await (await req(prefix+'entry.js')).text();
assert.match(entrySource,/from '\.\/managed-entry1153\.mjs'/);
const bootstrap=await req(prefix+'managed-entry1153.mjs');
assert.equal(bootstrap.status,200);assert.equal(bootstrap.headers.get('cache-control'),'no-store');
assert.equal((await bootstrap.text()).includes('STAGING_MANAGED_KEK_1152'),false);
assert.equal((await req(prefix+'managed-entry1153.mjs/anything')).status,404);
assert.equal((await req(prefix+'app.mjs')).status,401);assert.equal((await req(prefix+'diary/index.html')).status,401);assert.equal((await req(prefix+'diary/index.html',true)).headers.get('cache-control'),'no-store');assert.match((await req(prefix+'diary/index.html',true)).headers.get('content-security-policy'),/connect-src 'none'/);
// Restore only the exact V10.6 public photo source, never broad network access.
const diaryCsp=(await req(prefix+'diary/index.html',true)).headers.get('content-security-policy');
const shellCsp=(await req(prefix+'index.html')).headers.get('content-security-policy');
const directive=(csp,n)=>csp.split(';').map(x=>x.trim()).find(x=>x.startsWith(n+' '));
assert.equal(directive(diaryCsp,'img-src'),"img-src 'self' data: blob: https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/");
assert.equal(directive(shellCsp,'img-src'),"img-src 'self' data: blob:");
assert.equal(directive(diaryCsp,'connect-src'),"connect-src 'none'");
assert.equal(directive(diaryCsp,'worker-src'),"worker-src 'none'");
assert.equal(readFileSync(root+prefix+'diary/gym571.js','utf8'),readFileSync('gym571.js','utf8'),'Gym original no debe modificarse');
for(const n of ['push.js','rest533.js'])assert.equal(readFileSync(root+prefix+'diary/'+n,'utf8'),readFileSync(n,'utf8'),'Regresión de notificaciones: '+n);
assert.equal(readFileSync(root+prefix+'diary/gym53.js','utf8'),patchCardioGymV12(readFileSync('gym53.js','utf8')),'Regresión fuera de cambios de cardio autorizados');
// Only the explicitly approved product-header and weekly report substitutions may differ.
// The rest of v4.js, including timers, notifications and shortcuts, remains byte-identical.
let expectedV4=readFileSync('v4.js','utf8');
for(const [from,to] of [["<img src=\"asia-icon-v4-180.png\" alt=\"Asia 2027\"><div><small>PROYECTO PERSONAL · V10.6</small>","<button class=\"metele-profile-placeholder\" id=\"meteleProfileV12\" type=\"button\" aria-label=\"Abrir mi perfil\" aria-controls=\"profile100\" data-named=\"false\"><svg class=\"metele-avatar-neutral\" aria-hidden=\"true\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\"><circle cx=\"12\" cy=\"8\" r=\"3.5\"/><path d=\"M5 20v-1a7 7 0 0 1 14 0v1\"/></svg><span class=\"metele-avatar-initials\" aria-hidden=\"true\"></span></button><div><small class=\"metele-name-v12\">metele<span class=\"metele-dot-v12\" aria-hidden=\"true\"></span></small>"],["if(document.getElementById('release831'))document.querySelector('header .brand small').textContent='PROYECTO PERSONAL · V10.6';","// Preserve product identity in the candidate header."]]){assert.equal(expectedV4.split(from).length,2,'Marcador de marca único');expectedV4=expectedV4.replace(from,()=>to);}
const reportStart=expectedV4.indexOf('function weekReport(){'),reportEnd=expectedV4.indexOf(";$('weeklyDate').onchange=weekReport;",reportStart);
assert.ok(reportStart>=0&&reportEnd>reportStart,'Marcador de informe semanal único');
expectedV4=expectedV4.slice(0,reportStart)+weeklyRecoverySourceV12(readFileSync('recovery819.js','utf8'),readFileSync(new URL('../src/metele-weekly-recovery-v12.mjs',import.meta.url),'utf8'))+readFileSync(new URL('../src/metele-weekly-report-v12.js',import.meta.url),'utf8').trimEnd()+expectedV4.slice(reportEnd);
// The approved report preview/print handlers are exact substitutions, not an exclusion.
for(const [before,after] of [
 ["$('reportPreview').onclick=weekReport;$('reportPrint').onclick=()=>{if(!weekReport())return;", "let weeklyRequestBusyV12=false;async function requestWeeklyV12(print=false){if(weeklyRequestBusyV12)return;weeklyRequestBusyV12=true;try{if(!await weeklyWithProV12())return;if(!print)return;"],
 ["setTimeout(()=>document.body.classList.remove('printWeekly'),3000)}};window.addEventListener('afterprint'", "setTimeout(()=>document.body.classList.remove('printWeekly'),3000)}}finally{weeklyRequestBusyV12=false}};$('reportPreview').onclick=()=>requestWeeklyV12();$('reportPrint').onclick=()=>requestWeeklyV12(true);window.addEventListener('afterprint'"]
]){assert.equal(expectedV4.split(before).length,2,'Marcador de acción de informe único');expectedV4=expectedV4.replace(before,()=>after);}
assert.equal(readFileSync(root+prefix+'diary/v4.js','utf8'),expectedV4,'Regresión fuera del encabezado y del informe semanal Metele');

const originalReminders=readFileSync('reminders821.js','utf8');
const expectedReminders=originalReminders.replace("cloudKeys.includes(k)?raw?.enabled?.[k]!==false:raw?.enabled?.[k]===true","raw?.enabled?.[k]===true").replace("typeof raw?.cloudEnabled?.[k]==='boolean'?raw.cloudEnabled[k]:raw?.enabled?.[k]!==false","typeof raw?.cloudEnabled?.[k]==='boolean'?raw.cloudEnabled[k]:raw?.enabled?.[k]===true").replace("Horarios en Uruguay. Elegí qué mostrar al abrir la app y qué programar en la nube.","Horarios en Uruguay. Cada cuenta elige sus propios avisos; los horarios sugeridos no activan notificaciones. Elegí qué mostrar al abrir la app y qué programar en la nube.");
assert.equal(readFileSync(root+prefix+'diary/reminders821.js','utf8'),personalReminders(expectedReminders),'Solo se permite adaptar consentimiento y calendario personal');
assert.equal(readFileSync(root+prefix+'diary/reminders845.js','utf8'),personalAgenda(readFileSync('reminders845.js','utf8')),'Solo adaptación de horizonte de agenda personal');
const candidateProfile=readFileSync(root+prefix+'diary/profile100.js','utf8');
assert.match(candidateProfile,/h\.textContent=name\|\|'Mi progreso'/);
assert.match(candidateProfile,/welcome\.hidden=!!name/);
assert.match(candidateProfile,/inputs\.displayName\.focus/);
assert.equal((await req(prefix+'diary/profile100.js')).status,401);
assert.match(readFileSync(root+prefix+'diary/goals101.js','utf8'),/const eligible=\(\)=>data\.settings\?\.goals101===undefined/);
assert.equal((await req(prefix+'diary/goals101.js')).status,401);
assert.equal((await req(prefix+'sw.js')).headers.get('service-worker-allowed'),prefix);assert.equal((await req(prefix+'diary/sw.js',true)).status,404);assert.equal((await req('/v11.24/',true)).status,404);assert.equal((await req(prefix+'app.mjs',true,{...env,STAGING_ALLOW_V1142_TESTS:'false'})).status,403);
assert.equal((await req('/v11.11/auth/me',true)).status,200);
// Real packaged Worker and SQLite: persistent cookie, rolling expiry,
// absolute cap, invalid requests, isolation and no resurrection on logout.
const dayMs=86400000,sessionDigest=await digest(token),csrf='a'.repeat(43);
const renew=(options={})=>worker.fetch(new Request(origin+'/v11.11/auth/renew',{method:'POST',headers:{...(options.anonymous?{}:{Cookie:'__Host-asia1111_session='+token}),Origin:options.origin??origin,'X-Asia-CSRF':options.csrf??csrf},...(options.body?{body:'invalid'}:{})}),env);
const sessionRow=()=>db.prepare('SELECT * FROM auth_oidc_sessions_v1111 WHERE token_digest=?').get(sessionDigest);
const before=sessionRow();
assert.equal((await renew({anonymous:true})).status,401);
assert.equal((await renew({csrf:'wrong'})).status,403);
assert.equal((await renew({origin:'https://example.invalid'})).status,403);
assert.equal((await renew({body:true})).status,400);
assert.deepEqual(sessionRow(),before);
const renewed=await renew(),renewedBody=await renewed.json(),cookie=renewed.headers.get('set-cookie');
assert.equal(renewed.status,200);assert.equal(renewed.headers.get('cache-control'),'no-store');
assert.ok(cookie.includes('Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age='));
assert.ok(renewedBody.expiresAt>Date.now()+29*dayMs);assert.equal(sessionRow().expires_at,renewedBody.expiresAt);
assert.equal(sessionRow().csrf,csrf);assert.equal(sessionRow().account_id,A);
const capStart=Date.now()-179*dayMs;
db.prepare('UPDATE auth_oidc_sessions_v1111 SET created_at=?,expires_at=? WHERE token_digest=?').run(capStart,Date.now()+60000,sessionDigest);
const capped=await renew();assert.equal(capped.status,200);assert.equal((await capped.json()).expiresAt,capStart+180*dayMs);
db.prepare('UPDATE auth_oidc_sessions_v1111 SET expires_at=? WHERE token_digest=?').run(Date.now()-1000,sessionDigest);
assert.equal((await renew()).status,401);assert.equal((await req('/v11.11/auth/me',true)).status,401);
db.prepare('UPDATE auth_oidc_sessions_v1111 SET created_at=?,expires_at=? WHERE token_digest=?').run(Date.now()-1000,Date.now()+60000,sessionDigest);
const logout=await worker.fetch(new Request(origin+'/v11.11/auth/logout',{method:'POST',headers:{Cookie:'__Host-asia1111_session='+token,Origin:origin,'X-Asia-CSRF':csrf}}),env);
assert.equal(logout.status,200);assert.match(logout.headers.get('set-cookie'),/Max-Age=0/);assert.equal((await renew()).status,401);assert.equal(sessionRow(),undefined);
assert.equal((await req(prefix+'diary/index.html',true)).status,401);
console.log('Session renewal: persistent cookie, 30d rolling/180d cap, expiry, CSRF and logout verified.');
db.close();console.log('Package, manifest, isolated origin, Worker auth, no-store, CSP, revoked access and route allowlist verified.');
// Test the actual packaged domain and encrypted portable archive, not a second
// reimplementation of validation. Keep V10.6 source and legacy book immutable.
const dir=root+prefix+'diary/',extrasText=readFileSync(dir+'extras830.js','utf8');
assert.equal(extrasText,readFileSync(root+prefix+'extras830.js','utf8'),'Shell y diario usan validadores distintos');
function domain(path){
 const ctx=createContext({module:{exports:{}}});
 for(const n of ['core105.js','extras830.js','goals101.js'])runInContext(readFileSync(path+n,'utf8'),ctx,{filename:n});
 return {extras:ctx.asiaExtras830,goals:ctx.module.exports};
}
const legacy=domain(''),current=domain(dir),{extras,goals}=current,plain=x=>JSON.parse(JSON.stringify(x));
// Validate the actual packaged profile contract; v1 profiles are preserved exactly.
const legacyProfile={version:1,displayName:'Apodo',personalContext:'',motivation:''};
assert.deepEqual(plain(extras.profile100(legacyProfile)),legacyProfile);
assert.deepEqual(plain(extras.profile100({...legacyProfile,avatarV12:{mode:'preset',id:'mountain',variant:'cloud'}})),{...legacyProfile,avatarV12:{mode:'preset',id:'mountain',variant:'cloud'}});
assert.deepEqual(plain(extras.profile100({...legacyProfile,avatarV12:{mode:'preset',id:'future-avatar',variant:'future-tone'}})).avatarV12,{mode:'preset',id:'future-avatar',variant:'future-tone'});
for(const invalid of [null,{mode:'preset',id:'https://example.invalid',variant:'cloud'},{mode:'default',url:'https://example.invalid'},{mode:'custom',url:'https://example.invalid'}])assert.throws(()=>extras.profile100({...legacyProfile,avatarV12:invalid}));
const old=plain(legacy.goals.validate(undefined));
assert.deepEqual(plain(goals.validate(undefined)),{version:2,primary:'',items:[]});
assert.deepEqual(plain(goals.validate(old)),old);
assert.throws(()=>goals.validate({version:1,primary:'',items:[]}));
const empty=extras.emptyGoals1148();
assert.deepEqual(plain(goals.validate(empty)),{version:2,primary:'',items:[]});
assert.equal(goals.primary(empty),null);
const today='2026-11-26',g={id:'goal-'+'a'.repeat(32),title:'Fuerza',kind:'Fuerza',target:'5 dominadas',motivation:'Entrenar con constancia',start:today,deadline:'2027-05-01',status:'Activa',closedOn:'',result:''};
const h={...g,id:'goal-'+'b'.repeat(32),title:'Hábitos',kind:'Hábitos',target:'Caminar',motivation:'Bienestar',deadline:''};
const a=goals.select(goals.upsert(empty,g,today),g.id),b=goals.select(goals.upsert(extras.emptyGoals1148(),h,today),h.id);
assert.equal(goals.primary(a).title,'Fuerza');assert.equal(goals.primary(b).deadline,'');
assert.equal(goals.phase(h,today),'Sin plazo');assert.equal(a.items.length,1);assert.equal(b.items.length,1);
assert.equal(empty.items.length,0);assert.equal(a.version,2);assert.equal(b.version,2);
for(const bad of [{...a,version:3},{...a,primary:h.id},{...a,items:[g,g]},{...a,items:[{...g,deadline:'2020-01-01'}]},{...a,items:[{...g,deadline:'2027-02-30'}]},{version:2,primary:'asia-2027',items:old.items}])assert.throws(()=>goals.validate(bad));
const closed=goals.upsert(a,{...g,status:'Alcanzada',closedOn:today,result:'Conseguida'},today);
assert.equal(closed.primary,'');assert.equal(closed.items[0].result,'Conseguida');
assert.throws(()=>goals.upsert(closed,g,today));assert.equal(goals.primary(a).status,'Activa');
const {inspectLegacy88,makePortable88,readPortable88}=await import('../dist/assets/v11.42/migration88.mjs');
const {checksum84}=await import('../dist/assets/v11.42/model84.mjs');
const fixture=book=>({body:{[today]:{weight:81.2}},diet:{[today]:{}},work:{},settings:{goals101:plain(book)},photos:{}});
const pair={preferences:{revision:0,payload:{}},gym:{revision:0,payload:{}}},phrase='frase sintética metas independiente';
for(const book of [old,empty,a,b,closed]){
 const data=fixture(book),inventory=inspectLegacy88(data),hash=await checksum84(data);
 const encrypted=await makePortable88(data,pair,phrase),restored=await readPortable88(encrypted,phrase);
 assert.equal(await checksum84(restored.legacy),hash);assert.deepEqual(inspectLegacy88(restored.legacy),inventory);assert.deepEqual(restored.legacy,data);
}
assert.throws(()=>inspectLegacy88(fixture({version:2,primary:'asia-2027',items:old.items})));
console.log('Goal books v1/v2: explicit empty, independent goals, validation, immutable history, and five encrypted portable round trips verified.');

// Foundation test only: no managed-key route or secret deployed.
await import('./account-key1150.test.mjs');

await import('./managed-key1152.test.mjs');
await import('./fresh-profile-oidc.test.mjs');

await import('./rekey1153.test.mjs');

await import('./write-fence1156.test.mjs');

await import('./remote-rekey1157.test.mjs');

await import('./rekey-transport1159.test.mjs');

await import('./recovery-review1161.test.mjs');

await import('./recovery-apply1162.test.mjs');

await import('./pending-recovery1163.test.mjs');
await import('./diary-recovery1164.test.mjs');
await import('./gym-recovery1165.test.mjs');
await import('./book-recovery1166.test.mjs');

await import('./managed-sync1170.test.mjs');
await import('../../V11.40-INTEGRACION/tests/account-session.test.mjs');
await import('./metele-update-v12.test.mjs');

await import('./planning1173.test.mjs');

// Run candidate-only tests in a fresh process: prior suites intentionally
// import original V10.6 and server classic modules that share global names.
// Never reassign production validators or skip actual recovery verification.
const {execFileSync:runIsolated1174}=await import('node:child_process');
runIsolated1174(process.execPath,[fileURLToPath(new URL('./metele-pro-cardio-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./metele-cardio-order-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./running1174.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./calendar1198.test.mjs',import.meta.url))],{stdio:'inherit'});

runIsolated1174(process.execPath,[fileURLToPath(new URL('./onboard1176.test.mjs',import.meta.url))],{stdio:'inherit'});

runIsolated1174(process.execPath,[fileURLToPath(new URL('./sport1177.test.mjs',import.meta.url))],{stdio:'inherit'});

runIsolated1174(process.execPath,[fileURLToPath(new URL('./catalog1178.test.mjs',import.meta.url))],{stdio:'inherit'});

runIsolated1174(process.execPath,[fileURLToPath(new URL('./coach-actions1179.test.mjs',import.meta.url))],{stdio:'inherit'});

runIsolated1174(process.execPath,[fileURLToPath(new URL('./coach-bundle1180.test.mjs',import.meta.url))],{stdio:'inherit'});

// Provider and transport tests inject fake fetch; no secret or route is enabled.
runIsolated1174(process.execPath,[fileURLToPath(new URL('./coach-inference1181.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./coach-intake1199.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./coach-intake-flow11991.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./coach-intake-params11992.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./coach-transport1181.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./coach-client-policy.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./nutrition-menu.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./nutrition-shopping-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./notification-queue.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./notification-push-route.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./notification-device-revoke-route.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./notification-calendar-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./notification-client-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./notification-client-route.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./notification-browser-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./notification-receiver.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./notification-click-handoff.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./notification-action-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./notification-action-route.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./notification-webpush-provider.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./notification-end-to-end.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./notification-dispatch-gone.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./document-plan-import.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./document-diet-plan.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./document-plan-persistence.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./document-import-provider.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./document-upload-reader.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./document-import-client.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./document-file-inspector.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./health-sources.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./metele-goal-reports-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./metele-goal-activity-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./metele-weekly-recovery-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./metele-quick-actions-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./metele-pro-progression-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./metele-gym-history-inventory-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./metele-gym-configuration-inventory-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./metele-nutrition-history-inventory-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./metele-unified-history-projection-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./metele-history-reconciliation-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./metele-history-metrics-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./metele-single-writer-plan-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./metele-gym-finalized-edit-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./metele-gym-active-parity-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./metele-nutrition-closure-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./metele-weekly-performance-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./metele-goal-review-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./metele-portraits.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./metele-portrait-assets.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./metele-brand-assets.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./metele-portrait-profile.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./metele-portrait-assembly.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./health-daily-adapter-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./health-ingestion-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./health-repository-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./health-source-view.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./food-lookup.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./coach-provider-integration.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./personal-reminders.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./personal-goal-consumers-v12.test.mjs',import.meta.url))],{stdio:'inherit'});
runIsolated1174(process.execPath,[fileURLToPath(new URL('./coach-context1181.test.mjs',import.meta.url))],{stdio:'inherit'});

runIsolated1174(process.execPath,[fileURLToPath(new URL('./coach-review1182.test.mjs',import.meta.url))],{stdio:'inherit'});

runIsolated1174(process.execPath,[fileURLToPath(new URL('./coach-commit1184.test.mjs',import.meta.url))],{stdio:'inherit'});

runIsolated1174(process.execPath,[fileURLToPath(new URL('./coach-conversation1185.test.mjs',import.meta.url))],{stdio:'inherit'});

runIsolated1174(process.execPath,[fileURLToPath(new URL('./coach-hybrid1187.test.mjs',import.meta.url))],{stdio:'inherit'});

runIsolated1174(process.execPath,[fileURLToPath(new URL('./coach-hybrid-sample1188.test.mjs',import.meta.url))],{stdio:'inherit'});

runIsolated1174(process.execPath,[fileURLToPath(new URL('./coach-calendar1189.test.mjs',import.meta.url))],{stdio:'inherit'});

runIsolated1174(process.execPath,[fileURLToPath(new URL('./routine-reference1190.test.mjs',import.meta.url))],{stdio:'inherit'});
