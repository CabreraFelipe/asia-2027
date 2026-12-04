import {weeklyRecoverySourceV12} from './weekly-recovery-source-v12.mjs';
import {personalReminders,personalAgenda} from './personal-reminder-patch.mjs';
// Produces a disposable deploy directory; never writes root/original files.
import {cpSync,mkdirSync,readFileSync,writeFileSync,readdirSync,existsSync,statSync} from 'node:fs';
import {join,dirname,resolve,relative} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {runInNewContext} from 'node:vm';
import {patchPlanning1173} from './patch-planning1173.mjs';
import {patchPersonalNutritionV12} from './personal-nutrition-patch.mjs';
import {patchRoutine1190} from './patch-routine1190.mjs';
import {patchPersonalGoalConsumersV12} from './personal-goal-consumers-v12.mjs';
import {patchCardioOrderV12} from './patch-cardio-order-v12.mjs';
import {patchProCardioV12} from './patch-pro-cardio-v12.mjs';
import {verifyPortraitDirectory} from './verify-portrait-assets.mjs';
import {patchPortraitProfileV12} from './patch-portrait-profile-v12.mjs';
const base='staging/source/V11.42-INTEGRACION',out=base+'/dist',web=out+'/assets/v11.42',candidate='staging/source/V11.29-INTEGRACION/tests/candidate';
if(existsSync(out))throw Error('Build debe ser nuevo');
mkdirSync(web,{recursive:true});cpSync(base+'/web',web,{recursive:true});
const rootFiles=readdirSync('.').filter(n=>/\.(mjs|js)$/.test(n)&&n!=='sw.js'&&statSync(n).isFile());
for(const n of rootFiles)if(n==='accounts106.js'||n.endsWith('.mjs'))cpSync(n,web+'/'+n);
for(const n of ['asia-icon-v4-192.png','asia-icon-v4-512.png','asia-icon-v4-180.png'])cpSync(n,web+'/'+n);
const manifest=JSON.parse(readFileSync('manifest.json','utf8'));manifest.id='/v11.42/';manifest.start_url='/v11.42/index.html';manifest.scope='/v11.42/';manifest.name='Metele · Pruebas privadas';manifest.short_name='Metele';delete manifest.shortcuts;writeFileSync(web+'/manifest.json',JSON.stringify(manifest));
cpSync(candidate,web+'/diary',{recursive:true});
const origin='asia-v1142-candidate-staging';
for(const n of ['candidate-preload.js','candidate-store.mjs']){const p=web+'/diary/'+n,s=readFileSync(p,'utf8');if(!s.includes("location.hostname!=='127.0.0.1'"))throw Error('Preload inesperado');writeFileSync(p,s.replace("location.hostname!=='127.0.0.1'","!/^asia-v1142-candidate-staging\\.[a-z0-9-]+\\.workers\\.dev$/.test(location.hostname)"))}
// Candidate-only diagnostic; do not alter original release831.mjs.
// Codes are categorical, never raw exception messages or user records.
const releaseFile=web+'/diary/release831.mjs';
const releaseText=readFileSync(releaseFile,'utf8'),catchMarker="catch{window.asiaGym84Ready=false;";
if(releaseText.split(catchMarker).length!==2)throw Error('Marcador de diagnóstico Gym no único');
writeFileSync(releaseFile,releaseText.replace(catchMarker,`catch(e){const m=String(e?.message||'');window.asiaPilotGymDiagnostic=/Rama bloqueada|Permiso local vencido/.test(m)?'LEASE':/Sesión|sesión|Diario bloqueado/.test(m)?'SESSION':/Revisión Gym/.test(m)?'REVISION':/Registro inicial/.test(m)?'INITIAL':/Esquema|Límite de registros|ID duplicado/.test(m)?'SCHEMA':/Candidato CI|Contexto incompleto|openStore|store\.read|store\.close/.test(m)?'ADAPTER':/read|lectura|Transacción/.test(m)?'READ':'OTHER';window.asiaGym84Ready=false;`));
// Candidate defaults to an empty goal book. Explicit v1 books retain their
// original semantics; no persisted account is migrated or initialized here.
// Both the diary and the shell backup/sync validators must use the same bytes.
const extrasSource=readFileSync('extras830.js','utf8');
let extras1148=extrasSource;
function replaceExtras(from,to){if(extras1148.split(from).length!==2)throw Error('Marcador de metas no único: '+from);extras1148=extras1148.replace(from,()=>to)}
replaceExtras('const target103=core105.manualTarget;',"const target103=core105.manualTarget;const configuredNutritionV12=s=>{const historical=s?.goals101?.version===1;const calories=s?.coachKcal50??(historical?core105.defaults.calories:null),protein=s?.coachProtein50??(historical?core105.defaults.protein:null);return target103({calories,protein});};const configuredStepsV12=s=>s?.goals101?.version===1||(Number.isInteger(s?.stepsGoal42)&&s.stepsGoal42>=1000&&s.stepsGoal42<=30000);");
replaceExtras('const api={nutrition103,','const api={configuredNutritionV12,configuredStepsV12,nutrition103,');
replaceExtras('target103({calories:h.previousCalories,protein:h.previousProtein})','(h.previousCalories===null&&h.previousProtein===null||target103({calories:h.previousCalories,protein:h.previousProtein}))');
replaceExtras('function goals101(raw){','function emptyGoals1148(){return {version:2,primary:"",items:[]};}function goals101(raw){');
replaceExtras("if(raw===undefined)return {version:1,primary:'asia-2027',items:[{id:'asia-2027',title:'Asia 2027',kind:'Peso corporal',target:'72 kg',motivation:'',start:'2026-11-16',deadline:'2027-03-08',status:'Activa',closedOn:'',result:''}]};",'if(raw===undefined)return emptyGoals1148();');
replaceExtras('raw.version===1&&typeof raw.primary', '[1,2].includes(raw.version)&&typeof raw.primary');
replaceExtras('raw.items.length>=1&&raw.items.length<=100','raw.items.length>=(raw.version===1?1:0)&&raw.items.length<=100');
replaceExtras("(g.id==='asia-2027'||/^goal-[a-f0-9]{32}$/.test(g.id))","((raw.version===1&&g.id==='asia-2027')||/^goal-[a-f0-9]{32}$/.test(g.id))");
replaceExtras("check(ids.has('asia-2027')&&(raw.primary===''||items.some(g=>g.id===raw.primary&&g.status==='Activa'))","check((raw.version===2||ids.has('asia-2027'))&&(raw.primary===''||items.some(g=>g.id===raw.primary&&g.status==='Activa'))");
replaceExtras('return {version:1,primary:raw.primary,items};','return {version:raw.version,primary:raw.primary,items};');
replaceExtras('profile100,goals101,goalDay101','profile100,goals101,emptyGoals1148,goalDay101');
// Candidate profile: optional backwards-compatible preset selection; no photos or external URLs.
replaceExtras("function profile100(raw){if(raw===undefined)return {version:1,displayName:'',personalContext:'',motivation:''};check(obj(raw)&&Object.keys(raw).length===4&&Object.hasOwn(raw,'version')&&raw.version===1&&Object.keys(profileLimits100).every(k=>own(raw,k)&&typeof raw[k]==='string'&&raw[k].length<=profileLimits100[k]),'Perfil personal inválido');return {version:1,displayName:raw.displayName,personalContext:raw.personalContext,motivation:raw.motivation};}","function avatarV12(raw){if(raw===undefined)return undefined;if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Avatar inválido');const keys=Object.keys(raw);if(raw.mode==='default'||raw.mode==='initials'){if(keys.length!==1||!Object.hasOwn(raw,'mode'))throw Error('Avatar inválido');return {mode:raw.mode};}if(raw.mode!=='preset'||keys.length!==3||!['mode','id','variant'].every(k=>Object.hasOwn(raw,k))||typeof raw.id!=='string'||!/^[a-z][a-z0-9-]{0,39}$/.test(raw.id)||typeof raw.variant!=='string'||!/^[a-z][a-z0-9-]{0,23}$/.test(raw.variant))throw Error('Avatar inválido');return {mode:'preset',id:raw.id,variant:raw.variant};}\nfunction profile100(raw){if(raw===undefined)return {version:1,displayName:'',personalContext:'',motivation:''};check(obj(raw)&&(Object.keys(raw).length===4||Object.keys(raw).length===5&&own(raw,'avatarV12'))&&Object.hasOwn(raw,'version')&&raw.version===1&&Object.keys(profileLimits100).every(k=>own(raw,k)&&typeof raw[k]==='string'&&raw[k].length<=profileLimits100[k]),'Perfil personal inválido');return {version:1,displayName:raw.displayName,personalContext:raw.personalContext,motivation:raw.motivation,...(own(raw,'avatarV12')?{avatarV12:avatarV12(raw.avatarV12)}:{})};}");
const avatarValidator=runInNewContext("(function avatarV12(raw){if(raw===undefined)return undefined;if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Avatar inválido');const keys=Object.keys(raw);if(raw.mode==='default'||raw.mode==='initials'){if(keys.length!==1||!Object.hasOwn(raw,'mode'))throw Error('Avatar inválido');return {mode:raw.mode};}if(raw.mode!=='preset'||keys.length!==3||!['mode','id','variant'].every(k=>Object.hasOwn(raw,k))||typeof raw.id!=='string'||!/^[a-z][a-z0-9-]{0,39}$/.test(raw.id)||typeof raw.variant!=='string'||!/^[a-z][a-z0-9-]{0,23}$/.test(raw.variant))throw Error('Avatar inválido');return {mode:'preset',id:raw.id,variant:raw.variant};})");if(avatarValidator(undefined)!==undefined||avatarValidator({mode:'initials'}).mode!=='initials'||avatarValidator({mode:'preset',id:'future-avatar',variant:'future-tone'}).id!=='future-avatar')throw Error('Contrato avatar inválido');for(const invalid of [null,{mode:'custom',url:'https://example.com'},{mode:'preset',id:'https://example.com',variant:'orange'},{mode:'initials',extra:1}]){let rejected=false;try{avatarValidator(invalid)}catch{rejected=true}if(!rejected)throw Error('Avatar no permitido');}
replaceExtras("['Peso corporal','Fuerza','Hábitos','Bienestar','Otro']","['Peso corporal','Fuerza','Hábitos','Bienestar','Otro','Running','Rendimiento deportivo']");
replaceExtras('function diary(d){','function diary(d){globalThis.asiaRunning1174.validate(d.running1174,goals101(d.settings?.goals101));if(d.running1174)globalThis.asiaRunning1174.validateHybrid(d.running1174,d.settings,globalThis.asiaSchedule829);globalThis.asiaSport1177.validate(d.sport1177,goals101(d.settings?.goals101));globalThis.asiaSport1177.assertCalendar(d.sport1177,d.settings,d.running1174,globalThis.asiaSchedule829,globalThis.asiaRunning1174);if(Object.hasOwn(d.settings??{},\'coachRoutine1179\'))globalThis.asiaCoachActions1179.validate(d.settings,globalThis.asiaGym826,globalThis.asiaSchedule829.programmes(d.settings));');
replaceExtras("for(const w of Object.values(d.work||{}))workout(w.extras830,Object.keys(w.ex));","for(const w of Object.values(d.work||{})){if(own(w,'cardioOrderV12'))check(['before','after','none'].includes(w.cardioOrderV12),'Orden de cardio inválido');workout(w.extras830,Object.keys(w.ex));}");
replaceExtras("day>='2026-11-23'&&day<='2027-03-08'&&new Date(day+'T00:00:00Z').getUTCDay()===1","globalThis.asiaPersonalGoalPolicyV12.reviewWeek(day,'2199-12-31')");
// Optional goal event history in all compiled diary validators.
replaceExtras('function diary(d){','function diary(d){globalThis.asiaValidateGoalHistoryV12(d.goalHistoryV12,d.settings?.goals101,goals101);');
const goalHistorySource=readFileSync(base+'/src/metele-goal-history-v12.mjs','utf8');
const pureGoalHistory='(function(){\n'+goalHistorySource.replace(/^export /gm,'')+'\nglobalThis.asiaValidateGoalHistoryV12=validateGoalHistoryV12;})();\n';
// Generate the same pure diet validator for classic diary, backup shell and Worker.
replaceExtras('function diary(d){','function diary(d){globalThis.asiaImportedDiet.validateDietPlanBook(d.importedDietV12);');
const importSource=readFileSync(base+'/src/document-plan-import.mjs','utf8'),dietSource=readFileSync(base+'/src/document-diet-plan.mjs','utf8');
const dietImport="import {validateExtractedPlan} from './document-plan-import.mjs';";
if(dietSource.split(dietImport).length!==2)throw Error('Marcador de dieta importada');
const pureImports='(function(){\n'+importSource.replace(/^export /gm,'')+'\nglobalThis.asiaDocumentPlan=Object.freeze({validateExtractedPlan,reviewNativeRoutines,applyNativeRoutines,reviewRoutineProgramme,applyRoutineProgramme});})();\n';
const pureDiet='(function(){\nconst {validateExtractedPlan}=globalThis.asiaDocumentPlan;\n'+dietSource.replace(dietImport,'').replace(/^export /gm,'')+'\nglobalThis.asiaImportedDiet=Object.freeze({validateDietPlanBook,reviewDietPlan,applyDietPlan,dietDay,recordDietMeal,dietAdherence,dietAdherenceForPeriod,dietScheduleCoverage,reviewDietMealEntry,reviewDietShoppingV12,buildDietShoppingV12});})();\n';
extras1148=readFileSync(base+'/src/coach-actions1179.js','utf8')+'\n'+readFileSync(base+'/src/sport1177.js','utf8')+'\n'+readFileSync(base+'/src/running1174.js','utf8')+'\n'+pureImports+pureDiet+pureGoalHistory+readFileSync(base+'/src/metele-personal-goal-policy-v12.js','utf8')+'\n'+extras1148;
writeFileSync(web+'/diary/extras830.js',extras1148);
execFileSync(process.execPath,['--check',web+'/diary/extras830.js'],{stdio:'inherit'});
// V11.49: first-use invitation only with an explicitly verified empty local
// context and remote index. Undefined is displayed as empty; explicit v1 stays intact.
const preloadFile=web+'/diary/candidate-preload.js';
const preloadText=readFileSync(preloadFile,'utf8');
if(preloadText.split('moduleStore:f.moduleStore,').length!==2)throw Error('Marcador preload metas');
writeFileSync(preloadFile,preloadText.replace('moduleStore:f.moduleStore,','initialGoalSetup:f.initialGoalSetup===true,coachCommit:f.coachCommit,coachInference:f.coachInference,coachSyntheticOnly:true,healthSources:f.healthSources,foodLookup:f.foodLookup,moduleStore:f.moduleStore,'));
const goalsFile=web+'/diary/goals101.js';
let goalsText=readFileSync(goalsFile,'utf8');
function replaceGoals(from,to){if(goalsText.split(from).length!==2)throw Error('Marcador onboarding metas no único: '+from);goalsText=goalsText.replace(from,to)}
replaceGoals("const newBtn=make('button','+ Crear nueva meta');","const setup=make('section',undefined,'card');setup.id='pilotGoals1149';setup.append(make('h3','Elegí tus propias metas'),make('p','Todavía no tenés metas personales. Elegí tu primera meta cuando quieras. Configurá tu entrenamiento y tus objetivos. Los objetivos nutricionales de referencia aún no son recomendaciones personales.','meta'));const startOwn=make('button','Configurar mis metas');startOwn.type='button';startOwn.id='pilotOwnGoals1149';setup.append(startOwn);el('home42').prepend(setup);const eligible=()=>data.settings?.goals101===undefined;const newBtn=make('button','+ Crear nueva meta');");
replaceGoals("function renderHeader(){const g=primary(book());","function renderHeader(){const b=book();const reference=el('goalPlan101');if(b.version===2)reference.textContent='Calendario del piloto: programa de referencia aún no personalizado';const g=primary(b);");
replaceGoals("const n=el('countdown'),label=el('countdownLabel');if(!g){n.textContent='—';label.textContent='Tu historial continúa';return;}","const n=el('countdown'),label=el('countdownLabel');n.hidden=!g?.deadline;n.style.display=g?.deadline?'':'none';if(!g){n.textContent='';label.textContent='Configurá una meta a tu ritmo';return;}");
replaceGoals("function render(){renderHeader();if(!panel.open)return;","function render(){renderHeader();setup.hidden=!eligible();if(!panel.open)return;");
replaceGoals("const next=upsert(book(),g,date());","const previous=book();let next=upsert(previous,g,date());if(previous.version===2&&previous.items.length===0)next=select(next,g.id);");
replaceGoals("newBtn.onclick=()=>begin(null);","startOwn.onclick=()=>{try{if(!eligible())throw Error('Configuración inicial no disponible.');if(!canDiscard())return;if(!confirm('¿Comenzar con un libro de metas propio y vacío? No cambia tus registros ni rutinas guardadas.'))return;commit(validation.emptyGoals1148());endForm();panel.open=true;refresh();begin(null);message.textContent='Libro propio creado. Podés elegir una meta ahora o más adelante.';}catch(e){panel.open=true;message.textContent=e.message;}};newBtn.onclick=()=>begin(null);");
// The classic editor must not bypass the reviewed lifecycle action.
replaceGoals("o.disabled=!g&&o.value!=='Activa'","o.disabled=(!g&&o.value!=='Activa')||['Alcanzada','Cerrada'].includes(o.value)");
replaceGoals("const previous=book();let next=upsert(previous,g,date());","const previous=book();const priorGoal=previous.items.find(x=>x.id===g.id);if(terminal(g))throw Error('Usá Cerrar con informe desde la meta.');if(priorGoal&&g.deadline&&(!priorGoal.deadline||g.deadline>priorGoal.deadline))throw Error('Usá Extender plazo desde la meta.');let next=upsert(previous,g,date());");
replaceGoals("row.append(action('Editar',()=>begin(book().items.find(x=>x.id===g.id))));","row.append(action('Editar',()=>begin(book().items.find(x=>x.id===g.id))));for(const [kind,label] of [['extend','Extender plazo'],['close','Cerrar con informe']]){const button=action(label,()=>{if(!canDiscard())return;if(!window.asiaGoalLifecycleV12){message.textContent='Informes aún no disponibles.';return}endForm();window.asiaGoalLifecycleV12.open(g.id,kind)});button.dataset.goalLifecycle=kind;button.dataset.goalId=g.id;row.append(button)}");
writeFileSync(goalsFile,goalsText);
execFileSync(process.execPath,['--check',goalsFile],{stdio:'inherit'});
// Candidate-only header personalization uses the existing encrypted diary profile.
// Never derive a display name from email or expose Google profile claims.
const profileFile=web+'/diary/profile100.js';
let profileText=readFileSync(profileFile,'utf8');
const replaceProfile=(from,to)=>{if(profileText.split(from).length!==2)throw Error('Marcador de perfil no único');profileText=profileText.replace(from,()=>to)};
replaceProfile("function render(){if(!panel.open)return;", "const welcome=make('section',undefined,'card');welcome.id='pilotWelcome1146';welcome.append(make('h2','Personalizá tu espacio'),make('p','Elegí el nombre que querés ver en tu aplicación. Podés cambiarlo cuando quieras desde Mi perfil.','meta'));const chooseName=make('button','Elegir mi nombre');chooseName.id='pilotName1146';chooseName.type='button';chooseName.onclick=()=>{panel.open=true;render();panel.scrollIntoView({block:'start'});inputs.displayName.focus({preventScroll:true});};welcome.append(chooseName);el('home42').prepend(welcome);function renderHeaderName(){const name=window.asiaExtras830.profile100(data.settings?.profile100).displayName.trim();const h=document.querySelector('header .brand h1');if(h){h.textContent=name||'Mi progreso';h.style.overflowWrap='anywhere';}welcome.hidden=!!name;const avatar=el('meteleProfileV12');if(avatar){const initials=name.split(/\\s+/).filter(Boolean).slice(0,2).map(part=>Array.from(part)[0]).join('').toLocaleUpperCase('es-UY');avatar.querySelector('.metele-avatar-initials').textContent=initials;avatar.dataset.named=initials?'true':'false';paintSavedAvatarV12(avatar,window.asiaExtras830.profile100(data.settings?.profile100).avatarV12,initials);}}function render(){renderHeaderName();if(!panel.open)return;");
replaceProfile("load();panel.addEventListener('toggle',render);","load();renderHeaderName();panel.addEventListener('toggle',render);");
replaceProfile("Mi perfil y primera meta","Mi perfil");
replaceProfile("Tu perfil es independiente del viaje. Asia 2027 sigue siendo el primer objetivo del programa actual.","Tu perfil es independiente de tus metas. Podés actualizarlo cuando quieras.");
replaceProfile("¿Por qué es importante Asia 2027 para vos? (opcional)","¿Qué te motiva? (opcional)");
replaceProfile("const x=view(data,window.asiaGoals50?.(),date());display.replaceChildren();","const x=view(data,window.asiaGoals50?.(),date());if(!window.asiaExtras830.configuredNutritionV12(data.settings)){x.calories=null;x.protein=null;}if(!window.asiaExtras830.configuredStepsV12(data.settings))x.steps=null;display.replaceChildren();");
replaceProfile("if(stored()!==snapshot){if(dirty)","goal.hidden=data.settings?.goals101?.version!==1;if(stored()!==snapshot){if(dirty)");
replaceProfile("load();renderHeaderName();panel.addEventListener('toggle',render);","document.addEventListener('click',event=>{const button=event.target.closest?.('#meteleProfileV12');if(!button)return;if(panel.closest('[hidden],.hiddenPanel51,.personalHidden822')){notify('El perfil está oculto. Podés habilitarlo desde Personalizar.');return;}if(el('home42').classList.contains('hide'))tab('home');window.asiaRevealPanel541?.(panel);panel.open=true;render();panel.scrollIntoView({block:'start'});inputs.displayName.focus({preventScroll:true});});load();renderHeaderName();panel.addEventListener('toggle',render);");
replaceProfile("let snapshot='',dirty=false;","let snapshot='',dirty=false;\nconst avatarCatalogV12=Object.freeze({mountain:['Montaña','M3 19 9 7l4 7 3-4 5 9H3'],sun:['Sol','M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6l1.4 1.4m10 10 1.4 1.4M5.6 18.4 7 17m10-10 1.4-1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z'],compass:['Brújula','M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4 6-2 6-6 2 2-6 6-2Z'],waves:['Ondas','M3 8c3-4 6 4 9 0s6-4 9 0M3 13c3-4 6 4 9 0s6-4 9 0M3 18c3-4 6 4 9 0s6-4 9 0'],strength:['Fuerza','M5 7v10M3 10v4m16-7v10m2-7v4M5 12h14'],ball:['Fútbol','M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 5 4 3-1.5 5h-5L8 10l4-3ZM12 2v5m9 2-5 1m2 10-3.5-5m-9 5 4-5M3 9l5 1']});\nconst avatarTonesV12=Object.freeze({orange:['Naranja','#FFB037','#0B1422'],cloud:['Claro','#F2F5FA','#0B1422'],blue:['Azul','#152235','#F2F5FA']});\nconst knownAvatarV12=a=>a?.mode==='preset'&&Object.hasOwn(avatarCatalogV12,a.id)&&Object.hasOwn(avatarTonesV12,a.variant);\nfunction avatarArtV12(a){const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('class','metele-preset-art');path.setAttribute('d',avatarCatalogV12[a.id][1]);path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','1.65');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');svg.append(path);return svg;}\nfunction paintSavedAvatarV12(host,a,initials){host.querySelector('.metele-preset-art')?.remove();delete host.dataset.preset;delete host.dataset.tone;if(a?.mode==='default')host.dataset.named='false';if(knownAvatarV12(a)){host.dataset.preset='true';host.dataset.tone=a.variant;host.append(avatarArtV12(a));}else if(a?.mode==='initials')host.dataset.named=initials?'true':'false';}\nconst avatarSection=make('fieldset',undefined,'metele-avatar-editor');avatarSection.append(make('legend','Tu avatar'));const avatarMode=make('select');avatarMode.id='meteleAvatarModeV12';const presetSelect=make('select');presetSelect.id='meteleAvatarPresetV12';const toneSelect=make('select');toneSelect.id='meteleAvatarToneV12';const preview=make('div',undefined,'metele-avatar-preview');preview.setAttribute('aria-live','polite');const note=make('p','','tiny');\nfunction avatarOption(select,value,label){const option=make('option',label);option.value=value;select.append(option);}\nfunction avatarField(label,input){const l=make('label',label);l.htmlFor=input.id;avatarSection.append(l,input);}\nfor(const [id,label] of [['auto','Automático'],['default','Icono neutral'],['initials','Iniciales'],['preset','Elegir diseño']])avatarOption(avatarMode,id,label);\nfor(const [id,[label]] of Object.entries(avatarCatalogV12))avatarOption(presetSelect,id,label);\nfor(const [id,[label]] of Object.entries(avatarTonesV12))avatarOption(toneSelect,id,label);\navatarField('Tipo de avatar',avatarMode);avatarField('Diseño',presetSelect);avatarField('Color',toneSelect);avatarSection.append(preview,note);form.insertBefore(avatarSection,actions);\nlet unknownAvatarV12;\nfunction loadAvatarV12(a){unknownAvatarV12=a?.mode==='preset'&&!knownAvatarV12(a)?a:undefined;let unavailable=avatarMode.querySelector('option[value=unavailable]');if(unknownAvatarV12&&!unavailable){avatarOption(avatarMode,'unavailable','Conservar diseño no disponible');}else if(!unknownAvatarV12&&unavailable){unavailable.remove();}avatarMode.value=unknownAvatarV12?'unavailable':a?.mode||'auto';presetSelect.value=knownAvatarV12(a)?a.id:'mountain';toneSelect.value=knownAvatarV12(a)?a.variant:'orange';renderAvatarPreviewV12();}\nfunction draftAvatarV12(){if(unknownAvatarV12)return unknownAvatarV12;if(avatarMode.value==='auto')return undefined;if(avatarMode.value==='preset')return {mode:'preset',id:presetSelect.value,variant:toneSelect.value};return {mode:avatarMode.value};}\nfunction renderAvatarPreviewV12(){const a=draftAvatarV12(),isPreset=avatarMode.value==='preset';presetSelect.disabled=!isPreset;toneSelect.disabled=!isPreset;preview.replaceChildren();delete preview.dataset.tone;if(knownAvatarV12(a)){preview.dataset.tone=a.variant;preview.append(avatarArtV12(a));}else{const initials=inputs.displayName.value.trim().split(/\\s+/).filter(Boolean).slice(0,2).map(x=>Array.from(x)[0]).join('').toLocaleUpperCase('es-UY');if(a?.mode==='default'||!initials){const neutral=el('meteleProfileV12')?.querySelector('.metele-avatar-neutral');if(neutral){const icon=neutral.cloneNode(true);icon.setAttribute('class','metele-preset-art');preview.append(icon);}else preview.textContent='○';}else preview.textContent=initials;}note.textContent=unknownAvatarV12?'Tu diseño guardado no está disponible en esta versión. Se conserva hasta que elijas otro.':'La vista previa no cambia el encabezado hasta guardar el perfil.';}\nfor(const n of [avatarMode,presetSelect,toneSelect])n.addEventListener('change',()=>{if(avatarMode.value!=='unavailable'){unknownAvatarV12=undefined;avatarMode.querySelector('option[value=unavailable]')?.remove();}renderAvatarPreviewV12();try{dirty=JSON.stringify(draft())!==snapshot;status.textContent=dirty?'Cambios sin guardar.':'';}catch(e){dirty=true;status.textContent=e.message;}});\ninputs.displayName.addEventListener('input',renderAvatarPreviewV12);");
replaceProfile("for(const k of Object.keys(inputs))inputs[k].value=raw[k];dirty=false;","for(const k of Object.keys(inputs))inputs[k].value=raw[k];loadAvatarV12(raw.avatarV12);dirty=false;");
replaceProfile("return window.asiaExtras830.profile100({version:1,...Object.fromEntries(Object.entries(inputs).map(([k,n])=>[k,n.value.trim()]))});","const avatar=draftAvatarV12();return window.asiaExtras830.profile100({version:1,...Object.fromEntries(Object.entries(inputs).map(([k,n])=>[k,n.value.trim()])),...(avatar===undefined?{}:{avatarV12:avatar})});");
const verifiedPortraitAssets=verifyPortraitDirectory(base+'/web/avatars-v12');
profileText=patchPortraitProfileV12(profileText,{version:1,assets:verifiedPortraitAssets});
writeFileSync(profileFile,profileText);
execFileSync(process.execPath,['--check',profileFile],{stdio:'inherit'});
// Candidate only: new accounts opt in to reminders. Explicit imported
// preferences remain authoritative; default times are suggestions, not schedules.
const remindersFile=web+'/diary/reminders821.js';
let remindersText=readFileSync(remindersFile,'utf8');
const replaceReminder=(from,to)=>{if(remindersText.split(from).length!==2)throw Error('Marcador de recordatorios no único');remindersText=remindersText.replace(from,to)};
replaceReminder("cloudKeys.includes(k)?raw?.enabled?.[k]!==false:raw?.enabled?.[k]===true","raw?.enabled?.[k]===true");
replaceReminder("typeof raw?.cloudEnabled?.[k]==='boolean'?raw.cloudEnabled[k]:raw?.enabled?.[k]!==false","typeof raw?.cloudEnabled?.[k]==='boolean'?raw.cloudEnabled[k]:raw?.enabled?.[k]===true");
replaceReminder("Horarios en Uruguay. Elegí qué mostrar al abrir la app y qué programar en la nube.","Horarios en Uruguay. Cada cuenta elige sus propios avisos; los horarios sugeridos no activan notificaciones. Elegí qué mostrar al abrir la app y qué programar en la nube.");
writeFileSync(remindersFile,personalReminders(remindersText));
const reminderAgendaFile=web+'/diary/reminders845.js';writeFileSync(reminderAgendaFile,personalAgenda(readFileSync(reminderAgendaFile,'utf8')));
execFileSync(process.execPath,['--check',reminderAgendaFile],{stdio:'inherit'});
execFileSync(process.execPath,['--check',remindersFile],{stdio:'inherit'});
const diary=web+'/diary/index.html';writeFileSync(diary,readFileSync(diary,'utf8').replace(/<link rel="manifest" href="manifest.json">/,''));
const patch=s=>s.replaceAll('asia-v1111-identity-staging',origin);
const dirs=readdirSync('staging/source').filter(n=>/^V11\.(?:2[5-9]|3[0-9]|4[01])-INTEGRACION$/.test(n));
for(const d of dirs){const src='staging/source/'+d+'/src';if(!existsSync(src))continue;for(const n of readdirSync(src).filter(n=>n.endsWith('.mjs'))){const p=web+'/'+src+'/'+n;mkdirSync(dirname(p),{recursive:true});writeFileSync(p,patch(readFileSync(src+'/'+n,'utf8')))}}
// Verify the actual browser dependency graph, including original pure classic scripts
// imported for their side effects by migration88. Do not copy arbitrary missing files.
const visited=new Set(),assetRoot=resolve(web);
function dependencies(file){
 const abs=resolve(file);if(visited.has(abs))return;visited.add(abs);
 checkPath(abs);const source=readFileSync(abs,'utf8');
 const imports=[...source.matchAll(/^\s*(?:import\s+(?:[^'";\n]*?\s+from\s+)?|export\s+[^'";\n]*?\s+from\s+)['"]([^'"]+)['"]/gm)].map(m=>m[1]);
 for(const spec of imports){
  if(!spec.startsWith('.'))throw Error('Import no local: '+spec);
  const target=resolve(dirname(abs),spec);checkPath(target);
  if(!existsSync(target)){
   const rel=relative(assetRoot,target);
   if(!rel.includes('/')&&['core105.js','extras830.js','gym826.js','schedule829.js'].includes(rel)&&rootFiles.includes(rel))cpSync(rel,target);
   else throw Error('Dependencia de shell ausente: '+rel);
  }
  dependencies(target);
 }
}
function checkPath(p){if(!p.startsWith(assetRoot+'/'))throw Error('Dependencia fuera del paquete');}
// Private migration primitives; the review panel exposes only read-only comparison.
for(const n of ['prepare-rekey1153.mjs','local-rekey1158.mjs','rekey-client1159.mjs','recovery-review1161.mjs','recovery-apply1162.mjs']){
 const path=web+'/staging/source/V11.42-INTEGRACION/src/'+n;
 mkdirSync(dirname(path),{recursive:true});cpSync(base+'/src/'+n,path);
}
dependencies(web+'/app.mjs');
dependencies(web+'/staging/source/V11.42-INTEGRACION/src/rekey-client1159.mjs');
dependencies(web+'/staging/source/V11.42-INTEGRACION/src/recovery-review1161.mjs');
dependencies(web+'/staging/source/V11.42-INTEGRACION/src/recovery-apply1162.mjs');
const schedule1173=patchPlanning1173(web);
patchPersonalNutritionV12(web);
// Keep the candidate's V6 estimate on the exact legacy performance path.
const gymHistoryFile=web+'/diary/gym84_lab.mjs';
const gymHistorySource=readFileSync(gymHistoryFile,'utf8');
const gymEstimateMarker="r.estimated1RM?.toFixed(1)";
if(gymHistorySource.split(gymEstimateMarker).length!==2)throw Error('Marcador 1RM histórico ausente');
writeFileSync(gymHistoryFile,gymHistorySource.replace(gymEstimateMarker,
 "(historySource==='V6'?window.asiaGymPerformance94?.records93(window.asiaGymPerformance94.performance93(old,state.library.find(e=>e.id===selectedEx)?.name,date(),data.settings)).estimate:r.estimated1RM)?.toFixed(1)"));

// No fallback targets in a personal account without explicit nutrition goals.
const nutritionFileV12=web+'/diary/v42.js';let nutritionSourceV12=readFileSync(nutritionFileV12,'utf8');
for(const [before,after] of [["const configured=window.asiaExtras830.configuredNutritionV12(data.settings),g=goals||{},calories=core105.valid(g.calories,'calories')?g.calories:core105.defaults.calories,proteinGoal=core105.valid(g.protein,'protein')?g.protein:core105.defaults.protein;","const configured=window.asiaExtras830.configuredNutritionV12(data.settings),g=goals||{},calories=configured?(core105.valid(g.calories,'calories')?g.calories:core105.defaults.calories):null,proteinGoal=configured?(core105.valid(g.protein,'protein')?g.protein:core105.defaults.protein):null;"],["!window.asiaExtras830.configuredNutritionV12(data.settings)&&n.mode==='today'","!window.asiaExtras830.configuredNutritionV12(data.settings)&&['today','reference'].includes(n.mode)"],["bar('homeKcalBar42',r.intakeKcal,goals.calories);bar('homeProteinBar42',r.proteinG,goals.protein);","bar('homeKcalBar42',r.intakeKcal,nutrition.compare?nutrition.calories:null);bar('homeProteinBar42',r.proteinG,nutrition.compare?nutrition.proteinGoal:null);"],["metricRing902('homeKcalBar42',nutrition.kcal,goals.calories,nutrition.compare);metricRing902('homeProteinBar42',nutrition.protein,goals.protein,nutrition.compare);","metricRing902('homeKcalBar42',nutrition.kcal,nutrition.calories,nutrition.compare);metricRing902('homeProteinBar42',nutrition.protein,nutrition.proteinGoal,nutrition.compare);"]]){if(nutritionSourceV12.split(before).length!==2)throw Error('Marcador nutricional V12: '+before.slice(0,90));nutritionSourceV12=nutritionSourceV12.replace(before,()=>after);}
writeFileSync(nutritionFileV12,nutritionSourceV12);execFileSync(process.execPath,['--check',nutritionFileV12],{stdio:'inherit'});
// v42 owns normal nutrition rendering. Legacy vacation extras must not overwrite it.
const extrasHomeFileV12=web+'/diary/v44.js';let extrasHomeV12=readFileSync(extrasHomeFileV12,'utf8');
for(const [before,after] of [["vacation=core105.vacation, start=","vacation=d=>window.asiaSchedule829.referenceAt(d,data.settings)&&core105.vacation(d), start="],["const d=date(),active=vacation(d),r=data.diet[d]||{};el('vacState44')","const d=date(),active=vacation(d),r=data.diet[d]||{};v.hidden=!window.asiaSchedule829.referenceAt(d,data.settings);el('vacState44')"],["}else{el('homeKcal42').nextElementSibling.textContent='Meta vigente: '+(window.asiaGoals50?.().calories??2000).toLocaleString('es-UY')+' kcal';el('homeProtein42').nextElementSibling.textContent='Meta vigente: '+(window.asiaGoals50?.().protein??150)+' g';for(const id of ['homeKcalBar42','homeStepsBar42','homeProteinBar42'])el(id).parentElement.hidden=false;}const m=milestones","}const m=milestones"],["window.asiaVacationContext44=()=>({active:vacation(date()),start:'2026-12-26',end:'2027-01-07',normal_resume:'2027-01-08',guidance:","window.asiaVacationContext44=()=>!window.asiaSchedule829.referenceAt(date(),data.settings)?{active:false,start:null,end:null,normal_resume:null,guidance:''}:({active:vacation(date()),start:'2026-12-26',end:'2027-01-07',normal_resume:'2027-01-08',guidance:"]]){if(extrasHomeV12.split(before).length!==2)throw Error('Marcador extras Home: '+before.slice(0,90));extrasHomeV12=extrasHomeV12.replace(before,()=>after);}
writeFileSync(extrasHomeFileV12,extrasHomeV12);execFileSync(process.execPath,['--check',extrasHomeFileV12],{stdio:'inherit'});
// Product wordmark and independent personal heading. Keep the original app icon until approved assets are ready.
patchPersonalGoalConsumersV12(web);
const meteleV4=web+'/diary/v4.js';let meteleHeader=readFileSync(meteleV4,'utf8');
const meteleReplace=(a,b)=>{if(meteleHeader.split(a).length!==2)throw Error('Marcador Metele: '+a);meteleHeader=meteleHeader.replace(a,()=>b)};
meteleReplace('<img src="asia-icon-v4-180.png" alt="Asia 2027"><div><small>PROYECTO PERSONAL · V10.6</small>', '<button class="metele-profile-placeholder" id="meteleProfileV12" type="button" aria-label="Abrir mi perfil" aria-controls="profile100" data-named="false"><svg class="metele-avatar-neutral" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="8" r="3.5"/><path d="M5 20v-1a7 7 0 0 1 14 0v1"/></svg><span class="metele-avatar-initials" aria-hidden="true"></span></button><div><small class="metele-name-v12">metele<span class="metele-dot-v12" aria-hidden="true"></span></small>');
meteleReplace("if(document.getElementById('release831'))document.querySelector('header .brand small').textContent='PROYECTO PERSONAL · V10.6';","// Preserve product identity in the candidate header.");
const weeklyStart=meteleHeader.indexOf('function weekReport(){'),weeklyEnd=meteleHeader.indexOf(";$('weeklyDate').onchange=weekReport;",weeklyStart);
if(weeklyStart<0||weeklyEnd<=weeklyStart)throw Error('Marcador informe semanal');
meteleHeader=meteleHeader.slice(0,weeklyStart)+weeklyRecoverySourceV12(readFileSync('recovery819.js','utf8'),readFileSync(base+'/src/metele-weekly-recovery-v12.mjs','utf8'))+readFileSync(base+'/src/metele-weekly-report-v12.js','utf8').trimEnd()+meteleHeader.slice(weeklyEnd);
// Explicit weekly preview / export shares the same verified PRO summary.
meteleReplace("$('reportPreview').onclick=weekReport;$('reportPrint').onclick=()=>{if(!weekReport())return;", "let weeklyRequestBusyV12=false;async function requestWeeklyV12(print=false){if(weeklyRequestBusyV12)return;weeklyRequestBusyV12=true;try{if(!await weeklyWithProV12())return;if(!print)return;");
meteleReplace("setTimeout(()=>document.body.classList.remove('printWeekly'),3000)}};window.addEventListener('afterprint'", "setTimeout(()=>document.body.classList.remove('printWeekly'),3000)}}finally{weeklyRequestBusyV12=false}};$('reportPreview').onclick=()=>requestWeeklyV12();$('reportPrint').onclick=()=>requestWeeklyV12(true);window.addEventListener('afterprint'");
writeFileSync(meteleV4,meteleHeader);execFileSync(process.execPath,['--check',meteleV4],{stdio:'inherit'});
const meteleCSS=web+'/diary/v4.css';
writeFileSync(meteleCSS,readFileSync(meteleCSS,'utf8')+'\n.metele-portrait-art{width:100%!important;height:100%!important;object-fit:contain;border-radius:inherit}.metele-avatar-preview,.metele-profile-placeholder{overflow:hidden}\n');writeFileSync(meteleCSS,readFileSync(meteleCSS,'utf8')+'\n'+readFileSync(base+'/src/metele-weekly-report-v12.css','utf8'));writeFileSync(meteleCSS,readFileSync(meteleCSS,'utf8')+'\n'+'.metele-name-v12,.metele-profile-placeholder{display:inline-flex;align-items:flex-end;gap:.09em;white-space:nowrap;font-family:system-ui,sans-serif;font-weight:900;font-style:italic;letter-spacing:-.06em;color:#f2f5fa}.metele-name-v12{font-size:20px!important;line-height:1.1}.metele-profile-placeholder{flex:none;width:56px;height:56px;justify-content:center;align-items:center;background:#f2f5fa;color:#0b1422;border-radius:16px;font-size:30px;line-height:1}.metele-dot-v12{display:inline-block;flex:none;width:.15em;height:.15em;background:#ffb037;border-radius:50%;margin-bottom:.12em}.metele-profile-placeholder .metele-dot-v12{align-self:center;transform:translateY(.27em)}header .brand{min-width:0}header .brand>div{min-width:0}header .brand h1{font-size:clamp(22px,5vw,30px);line-height:1.15;margin:4px 0}header .brand #goalBrand101{font-size:13px;overflow-wrap:anywhere} #home42 .experienceDay902 h2{letter-spacing:-.02em} #home42 .experienceDay902 .metric{box-shadow:none} #home42 .homeActions857>button:not(:first-child){background:var(--panel,#152235);border:1px solid var(--edge,#2c3c52)}\n');

// Profile access stays distinct from the product wordmark. No persisted avatar schema changes.
writeFileSync(meteleCSS,readFileSync(meteleCSS,'utf8')+"\nheader .brand button.metele-profile-placeholder{padding:0;border:1px solid #40516a;background:#152235;color:#f2f5fa;font:750 20px/1 system-ui,sans-serif;letter-spacing:0;box-shadow:none;cursor:pointer} .metele-avatar-neutral{width:27px;height:27px} .metele-avatar-initials{display:none} .metele-profile-placeholder[data-named=true] .metele-avatar-neutral{display:none} .metele-profile-placeholder[data-named=true] .metele-avatar-initials{display:block} header .brand button.metele-profile-placeholder:focus-visible{outline:2px solid #ffbd55;outline-offset:3px} @media(max-width:390px){header .brand button.metele-profile-placeholder{width:44px;height:44px;border-radius:13px}}\n");
writeFileSync(meteleCSS,readFileSync(meteleCSS,'utf8')+"\n.metele-avatar-editor{border:1px solid #40516a;border-radius:14px;padding:12px;display:grid;gap:8px;min-width:0}.metele-avatar-editor legend{font-weight:700}.metele-avatar-preview{width:64px;height:64px;border-radius:16px;background:#152235;color:#F2F5FA;display:grid;place-items:center;font-weight:750;font-size:22px}.metele-preset-art{width:65%;height:65%}.metele-profile-placeholder[data-preset=true] .metele-avatar-neutral,.metele-profile-placeholder[data-preset=true] .metele-avatar-initials{display:none!important}header .brand button.metele-profile-placeholder[data-tone=orange],.metele-avatar-preview[data-tone=orange]{background:#FFB037;color:#0B1422}header .brand button.metele-profile-placeholder[data-tone=cloud],.metele-avatar-preview[data-tone=cloud]{background:#F2F5FA;color:#0B1422}header .brand button.metele-profile-placeholder[data-tone=blue],.metele-avatar-preview[data-tone=blue]{background:#152235;color:#F2F5FA}\n");
patchRoutine1190(web);
patchCardioOrderV12(web);
// Catalog discovery generated from pinned metadata and immutable original/sports IDs.
const legacyCatalog=runInNewContext(readFileSync('gym84_catalog.mjs','utf8').replace('export const catalog','const catalog')+'\n;catalog;');
const sportContext={};runInNewContext(readFileSync(base+'/src/sport1177.js','utf8'),sportContext);
const catalogData=JSON.parse(readFileSync(base+'/src/catalog1178-data.json','utf8')),catalogReview=JSON.parse(readFileSync(base+'/src/catalog1178-review.json','utf8'));
let catalog1178=readFileSync(base+'/src/catalog1178.template.js','utf8');
for(const [marker,value] of [['__DATA1178__',catalogData],['__REVIEW1178__',catalogReview],['__LEGACY1178__',legacyCatalog.library],['__SPORT1178__',sportContext.asiaSport1177.catalog]]){if(catalog1178.split(marker).length!==2)throw Error('Marcador catálogo');catalog1178=catalog1178.replace(marker,()=>JSON.stringify(value,null,2));}
writeFileSync(web+'/diary/catalog1178.js',catalog1178);writeFileSync(web+'/catalog1178.js',catalog1178);
cpSync(base+'/src/catalog1178-ui.js',web+'/diary/catalog1178-ui.js');
for(const n of ['catalog1178.js','catalog1178-ui.js'])execFileSync(process.execPath,['--check',web+'/diary/'+n],{stdio:'inherit'});
const runningUI=web+'/diary/running1174-ui.js';cpSync(base+'/src/running1174-ui.js',runningUI);execFileSync(process.execPath,['--check',runningUI],{stdio:'inherit'});
// Reuse the V10.6 barcode UI and local decoder, route only the confirmed external query through a shell capability.
const foodFile=web+'/diary/nutrition52.js';let foodText=readFileSync(foodFile,'utf8');
const foodPatch=(a,b)=>{if(foodText.split(a).length!==2)throw Error('Marcador consulta alimento');foodText=foodText.replace(a,()=>b)};
foodPatch('Se envía solamente el código del producto y tu navegador realiza la conexión externa.','Se consulta solamente el código del producto mediante el servicio de tu cuenta.');
foodPatch("const u=new URL('https://world.openfoodfacts.org/api/v2/product/'+raw+'.json');u.searchParams.set('fields','code,product_name,product_name_es,nutriments,nutrition_data_per');const res=await fetch(u.href,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error'});","const service=asiaCandidateSession.foodLookup;if(!service?.available?.())throw Error('Consulta externa no habilitada');const result=await service.lookup(raw,true);const res={status:result.status===0?404:200,ok:result.status===1,json:async()=>result};");
writeFileSync(foodFile,foodText);
execFileSync(process.execPath,['--check',foodFile],{stdio:'inherit'});
const runningIndex=readFileSync(diary,'utf8');const runningAnchor='<script src="nutrition103.js?v=1060"></script>';if(runningIndex.split(runningAnchor).length!==2)throw Error('Marcador Running');writeFileSync(diary,runningIndex.replace(runningAnchor,runningAnchor+'<script src="running1174-ui.js"></script>'));
for(const file of ['onboard1176.js','onboard1176-ui.js','sport1177-ui.js','coach-actions1179-ui.js','coach-bundle1180.js','coach-bundle1180-ui.js','coach-context1181.js','coach-persist1184.js','calendar1198.js','calendar1198-ui.js','coach-intake-params11992.js','nutrition-menu.js','nutrition-menu-ui.js','document-import-ui.js']){const to=web+'/diary/'+file;cpSync(base+'/src/'+file,to);execFileSync(process.execPath,['--check',to],{stdio:'inherit'});}
for(const file of ['coach-contract1185.mjs','coach-conversation1185.mjs','coach-conversation1185-ui.mjs','coach-hybrid-contract1187.mjs','coach-hybrid1187.mjs','coach-hybrid-sample1188.mjs','coach-hybrid1188-ui.mjs','coach-calendar1189.mjs','coach-intake1199.mjs','coach-intake-flow11991.mjs','coach-intake11991-ui.mjs','coach-transport1181.mjs','coach-client-policy.mjs','health-sources.mjs','health-source-view.mjs','health-source-ui.mjs','metele-goal-history-v12.mjs','metele-goal-commit-v12.mjs','metele-goal-review-v12.mjs','metele-goal-reports-v12.mjs','metele-goal-activity-v12.mjs','metele-goal-lifecycle-ui-v12.mjs','metele-goal-pdf-v12.mjs']){const to=web+'/diary/'+file;cpSync(base+'/src/'+file,to);execFileSync(process.execPath,['--check',to],{stdio:'inherit'});}
const obIndex=readFileSync(diary,'utf8'),obAnchor='<script src="running1174-ui.js"></script>';if(obIndex.split(obAnchor).length!==2)throw Error('Marcador onboarding');writeFileSync(diary,obIndex.replace(obAnchor,obAnchor+'<script src="onboard1176.js"></script><script src="onboard1176-ui.js"></script><script src="sport1177-ui.js"></script><script src="catalog1178.js"></script><script src="catalog1178-ui.js"></script><script src="coach-persist1184.js"></script><script src="coach-actions1179-ui.js"></script><script src="coach-bundle1180.js"></script><script src="coach-bundle1180-ui.js"></script><script src="coach-context1181.js"></script><script type="module" src="coach-conversation1185-ui.mjs"></script><script type="module" src="coach-hybrid1188-ui.mjs"></script><script src="calendar1198.js"></script><script src="calendar1198-ui.js"></script><script src="coach-intake-params11992.js"></script><script type="module" src="coach-intake11991-ui.mjs"></script><script src="nutrition-menu.js"></script><script src="nutrition-menu-ui.js"></script><script src="document-import-ui.js"></script><script type="module" src="health-source-ui.mjs"></script><script type="module" src="metele-goal-lifecycle-ui-v12.mjs"></script>'));
const planner1174=web+'/diary/planner820.js';let plannerText1174=readFileSync(planner1174,'utf8');const anchor1174='for(const s of d.sessions){';if(plannerText1174.split(anchor1174).length!==2)throw Error('Marcador agenda Running');plannerText1174=plannerText1174.replace(anchor1174,"const run=window.asiaRunning1174.planned(data.running1174,d.date);if(run){card.append(make('p','Running · '+run.type+' · '+run.minutes+' min'+(d.routine!==null?' · Revisá coincidencia con fuerza':'')));action(card,'Abrir Running',()=>window.asiaOpenRunning1174?.());}const sport=window.asiaSport1177.planned(data.sport1177,d.date),events=window.asiaSport1177.eventsOn(data.sport1177,d.date);if(sport||events.length){if(sport)card.append(make('p','Deportivo · '+sport.minutes+' min'));for(const e of events)card.append(make('p',e.type+' · '+e.minutes+' min'));action(card,'Abrir rendimiento deportivo',()=>window.asiaOpenSport1177?.());}for(const s of d.sessions){");writeFileSync(planner1174,plannerText1174);
// Candidate-only shell engine; no DOM in parent. The same generated schedule/extras are shared.
const shellCoach1184=web+'/staging/source/V11.42-INTEGRACION/src/coach-commit1184.mjs';
cpSync(base+'/src/coach-commit1184.mjs',shellCoach1184);
for(const file of ['metele-goal-history-v12.mjs','metele-goal-commit-v12.mjs','metele-goal-review-v12.mjs','metele-goal-reports-v12.mjs','metele-goal-activity-v12.mjs']){const to=web+'/staging/source/V11.42-INTEGRACION/src/'+file;cpSync(base+'/src/'+file,to);execFileSync(process.execPath,['--check',to],{stdio:'inherit'});}
const training1184=readFileSync(web+'/diary/training102.js','utf8'),trainingMarker1184="const el=id=>document.getElementById(id),anchor=el('gymTemplates826')";if(training1184.split(trainingMarker1184).length!==2)throw Error('Marcador fuerza shell');writeFileSync(web+'/training1184.js',training1184.slice(0,training1184.indexOf(trainingMarker1184))+'})(globalThis);\n');
let nut1184=readFileSync(web+'/diary/nutrition103.js','utf8');const nutMarker1184='const el=id=>document.getElementById(id)';if(nut1184.split(nutMarker1184).length!==2)throw Error('Marcador nutrición shell');writeFileSync(web+'/nutrition1184.js',nut1184.slice(0,nut1184.indexOf(nutMarker1184))+'})();\n');
cpSync(base+'/src/coach-bundle1180.js',web+'/coach-bundle1184.js');
const goalShell11993=readFileSync(web+'/diary/goals101.js','utf8'),goalMarker11993="const el=id=>document.getElementById(id),make=";
if(goalShell11993.split(goalMarker11993).length!==2)throw Error('Marcador goals shell');
const goalHead11993=goalShell11993.slice(0,goalShell11993.indexOf(goalMarker11993));
const goalCjs11993="if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}";
if(goalHead11993.split(goalCjs11993).length!==2)throw Error('Marcador CommonJS metas shell');
const goalPure11993=goalHead11993.replace(goalCjs11993,'');
writeFileSync(web+'/goals11993.js',goalPure11993+'globalThis.asiaGoals101=Object.freeze(api);})();\n');
cpSync(base+'/src/onboard1176.js',web+'/onboard11993.js');
for(const n of ['goals11993.js','onboard11993.js'])execFileSync(process.execPath,['--check',web+'/'+n],{stdio:'inherit'});
const ctrl1184=web+'/staging/source/V11.40-INTEGRACION/src/controller.mjs';let ctrlText1184=readFileSync(ctrl1184,'utf8');
function coachReplace1184(a,b){if(ctrlText1184.split(a).length!==2)throw Error('Marcador controller Coach '+a);ctrlText1184=ctrlText1184.replace(a,b)}
ctrlText1184="import {createCoachCommit1184,guardProPlan1195,createLocalPlanningFence1195} from '../../V11.42-INTEGRACION/src/coach-commit1184.mjs';\n"+ctrlText1184;
coachReplace1184('const fixture=Object.freeze({storage,','const today1195=()=>{const d=new Date(now());return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")};const fence1195=createLocalPlanningFence1195();const coachCommit=createCoachCommit1184({editing,verify,today:today1195,canUse:()=>!closing&&!locked&&state==="editing"});const fixture=Object.freeze({coachCommit:Object.freeze({review:guarded(coachCommit.review),apply:guarded(coachCommit.apply),discard:()=>coachCommit.discard()}),storage,');
coachReplace1184('apply:guarded(coachCommit.apply)','apply:guarded(async(...a)=>{try{return await fence1195(()=>coachCommit.apply(...a))}catch(e){if(editing?.status?.phase==="locked")lock();throw e}})');
coachReplace1184('write:guarded(m.write),readPair:guarded(m.readPair),replacePair:guarded(m.replacePair)', 'write:guarded((name,revision,next)=>fence1195(async()=>{if(name==="gym"){const prior=await m.read("gym");check(prior.revision===revision,"Cambió Gym PRO");guardProPlan1195(storage.getItem("asia2027-v1"),revision?prior.payload:null,next,today1195());}return m.write(name,revision,next)})),readPair:guarded(m.readPair),replacePair:guarded((...a)=>fence1195(()=>m.replacePair(...a)))');
writeFileSync(ctrl1184,ctrlText1184);
const shellSchedule=web+'/schedule829.js';if(readFileSync(shellSchedule,'utf8')!==readFileSync('schedule829.js','utf8'))throw Error('Validador calendario inesperado');writeFileSync(shellSchedule,schedule1173);
for(const n of ['schedule829.js','training102.js','planner820.js','v42.js','goals101.js'])execFileSync(process.execPath,['--check',web+'/diary/'+n],{stdio:'inherit'});
const shellExtras=web+'/extras830.js';if(readFileSync(shellExtras,'utf8')!==extrasSource)throw Error('Validador de shell inesperado');writeFileSync(shellExtras,extras1148);
console.log('Shell static dependency graph:',visited.size,'modules; original pure JS dependencies included');
// Server modules isolated from static asset binding. Preserve relative paths for imports.
const server=out+'/server',sroot=server+'/staging/source';
for(const d of dirs){const src='staging/source/'+d+'/src';if(!existsSync(src))continue;for(const n of readdirSync(src).filter(n=>n.endsWith('.mjs'))){const p=server+'/'+src+'/'+n;mkdirSync(dirname(p),{recursive:true});writeFileSync(p,patch(readFileSync(src+'/'+n,'utf8')))}}
for(const n of rootFiles.filter(n=>n.endsWith('.mjs')))cpSync(n,server+'/'+n);
// Server-side remote rekey uses the exact same pure domain validators as
// the candidate shell, including independent v2 goals. No originals edited.
for(const n of ['core105.js','extras830.js','gym826.js','schedule829.js','catalog1178.js'])cpSync(web+'/'+n,server+'/'+n);
const official='staging/source/official/V11.24-STAGING/src';for(const n of readdirSync(official).filter(n=>n.endsWith('.mjs'))){const p=server+'/'+official+'/'+n;mkdirSync(dirname(p),{recursive:true});writeFileSync(p,patch(readFileSync(official+'/'+n,'utf8')))}
// V11.51: only the packaged identity Worker gets the persistent session
// policy. Original identity sources, existing schema and cookie name intact.
const identityFile=server+'/'+official+'/worker1124.mjs';
let identityText=readFileSync(identityFile,'utf8');
function replaceIdentity(from,to){if(identityText.split(from).length!==2)throw Error('Marcador identidad no único: '+from);identityText=identityText.replace(from,to)}
replaceIdentity('SESSION_MS=3600000,','SESSION_MS=30*86400000,SESSION_ABSOLUTE_MS=180*86400000,');
replaceIdentity('cookie(SESSION_COOKIE,raw,3600)','cookie(SESSION_COOKIE,raw,SESSION_MS/1000)');
replaceIdentity('const noBody=r=>r.body===null;',"async function emptyRequestBody(request){\n const length=request.headers.get('Content-Length');\n if(length!==null&&length!=='0')return false;\n if(request.body===null)return true;\n const reader=request.body.getReader();\n try{\n  // An empty stream and a null body represent the same zero-byte POST.\n  // Never buffer a payload; reject the first nonempty chunk and bound empty reads.\n  for(let i=0;i<8;i++){\n   const {done,value}=await reader.read();\n   if(done)return true;\n   if(value?.byteLength!==0)return false;\n  }\n  return false;\n }catch{return false}\n finally{try{void reader.cancel().catch(()=>{});reader.releaseLock()}catch{}}\n}\nconst noBody=emptyRequestBody;");
const renewRoute=`  if(path==='/v11.11/auth/renew'&&request.method==='POST'&&!u.search){
   try{
    const s=await basic(request,env);if(!s)return err(401,'NO_AUTORIZADO');
    if(!validWrite(request,env,s))return err(403,'CSRF_INVALIDO');
    if(!await noBody(request))return err(400,'CUERPO_NO_PERMITIDO');
    const now=Date.now();
    // Single conditional UPDATE; no INSERT and no renewal of a deleted,
    // expired or differently authenticated session. Preserve CSRF/token
    // while operations are in flight; rotation is a separate future gate.
    const row=await env.STAGING_DB.prepare('UPDATE auth_oidc_sessions_v1111 SET expires_at=MIN(created_at+?,MAX(expires_at,?)) WHERE token_digest=? AND account_id=? AND csrf=? AND expires_at>? AND created_at+?>? RETURNING expires_at').bind(SESSION_ABSOLUTE_MS,now+SESSION_MS,s.digest,s.id,s.csrf,now,SESSION_ABSOLUTE_MS,now).first();
    if(!row||!Number.isSafeInteger(row.expires_at)||row.expires_at<=now)return err(401,'NO_AUTORIZADO');
    return json({ok:true,expiresAt:row.expires_at},200,{'Set-Cookie':cookie(SESSION_COOKIE,readCookie(request,SESSION_COOKIE),Math.floor((row.expires_at-now)/1000))});
   }catch{return err(503,'RENOVACION_NO_DISPONIBLE');}
  }
`;
replaceIdentity("  if(path==='/v11.11/auth/logout'&&request.method==='POST'&&!u.search)",renewRoute+"  if(path==='/v11.11/auth/logout'&&request.method==='POST'&&!u.search)");
// Only the verified Google callback may resolve the explicitly created successor.
replaceIdentity("    phase='SESION_D1';","    let activeOwner=owner;\n    if(env.STAGING_ALLOW_PILOT_FRESH_PROFILE_V12==='true'&&env.STAGING_ALLOW_MANAGED_KEYS_1152==='true'){\n     const fresh=await env.STAGING_DB.prepare(\"SELECT p.fresh_account_id FROM pilot_fresh_profiles_v12 p JOIN accounts_v11 a ON a.account_id=p.fresh_account_id JOIN managed_account_keys_v1152 k ON k.account_id=a.account_id WHERE p.legacy_account_id=? AND a.issuer='urn:asia:synthetic-fresh-profile-v12' AND a.subject=? AND k.enrollment_kind='new'\").bind(owner,owner).first();\n     if(fresh){if(!/^acct_[a-f0-9]{32}$/.test(fresh.fresh_account_id))throw Error('Perfil inválido');activeOwner=fresh.fresh_account_id;}\n    }\n    phase='SESION_D1';");
replaceIdentity(".bind(await digest(raw),owner,csrf,await digest(id.email),now,now+SESSION_MS)",".bind(await digest(raw),activeOwner,csrf,await digest(id.email),now,now+SESSION_MS)");
identityText=identityText.replaceAll('!noBody(request)','!await noBody(request)');
writeFileSync(identityFile,identityText);
execFileSync(process.execPath,['--check',identityFile],{stdio:'inherit'});
const worker=sroot+'/V11.42-INTEGRACION/src/worker.mjs';mkdirSync(dirname(worker),{recursive:true});cpSync(base+'/src/worker.mjs',worker);
for(const n of ['fresh-pilot-profile.mjs','account-key1150.mjs','managed-key1152.mjs','remote-rekey1157.mjs','remote-rekey-route1159.mjs','coach-contract1185.mjs','coach-inference1181.mjs','coach-quota1186.mjs','coach-grants-v12.mjs','coach-route1186.mjs','coach-hybrid-contract1187.mjs','coach-intake1199.mjs'])cpSync(base+'/src/'+n,dirname(worker)+'/'+n);
// Extract policy from the immutable V10.6 source without evaluating DOM code
// in the Worker. The server sees only portable keys and presentation groups.
const policyContext={module:{exports:{}}};runInNewContext(readFileSync('accounts106.js','utf8'),policyContext);
const accountPolicy=policyContext.module.exports;
if(!Array.isArray(accountPolicy.portable)||!Array.isArray(accountPolicy.groups?.presentation))throw Error('Política original inválida');
writeFileSync(dirname(worker)+'/rekey-policy.generated.mjs','export default '+JSON.stringify({portable:accountPolicy.portable,groups:{presentation:accountPolicy.groups.presentation}})+';\n');
function walk(dir){return readdirSync(dir).flatMap(n=>{const p=join(dir,n);return statSync(p).isDirectory()?walk(p):[p]})}
patchProCardioV12(web,server);
// Public entry carries a fingerprint of the complete private and public asset set.
// Compute before adding the comment, so the build is reproducible and noncircular.
const fingerprint=createHash('sha256');
for(const p of walk(web).sort()){
 const bytes=readFileSync(p);fingerprint.update(JSON.stringify([relative(web,p),bytes.length])+String.fromCharCode(10));fingerprint.update(bytes);
}
// Also bind the public fingerprint to the server source; a CSP-only change
// must not pass the smoke check using an older Worker with identical assets.
for(const p of walk(server).sort()){
 const bytes=readFileSync(p);fingerprint.update(JSON.stringify(['server',relative(server,p),bytes.length])+String.fromCharCode(10));fingerprint.update(bytes);
}
const packageHash=fingerprint.digest('hex'),appFile=web+'/app.mjs',appText=readFileSync(appFile,'utf8'),hashMarker='__METELE_PACKAGE_HASH_V12__';
if(appText.split(hashMarker).length!==2)throw Error('Marcador de versión local inválido');writeFileSync(appFile,appText.replace(hashMarker,packageHash));
const entryFile=web+'/entry.js',lf=String.fromCharCode(10);writeFileSync(entryFile,readFileSync(entryFile,'utf8')+lf+'// asia-pilot-package-sha256: '+packageHash+lf);
execFileSync(process.execPath,['--check',entryFile],{stdio:'inherit'});
const paths=walk(web).map(p=>'/'+p.slice((out+'/assets/').length)).filter(p=>!p.endsWith('/diary/manifest.json'));
writeFileSync(server+'/index.mjs',"import {createPwaWorker} from './staging/source/V11.42-INTEGRACION/src/worker.mjs';\nexport default createPwaWorker({assetPaths:new Set("+JSON.stringify(paths)+")});\n");
cpSync(base+'/wrangler.template.toml',out+'/wrangler.template.toml');
mkdirSync(out+'/migrations');
for(const [dir,n] of [
 ['staging/source/official/V11.9-LAB/migrations','0001_staging.sql'],
 ['staging/source/official/V11.24-STAGING/migrations','0006_identity_oidc.sql'],
 ['staging/source/official/V11.24-STAGING/migrations','0007_synthetic_journal_v115.sql'],
 ['staging/source/V11.38-INTEGRACION/migrations','0009_large_sync.sql']
])cpSync(dir+'/'+n,out+'/migrations/'+n);
// Fail during packaging, not minutes later in a runtime job, if a test's
// generated server dependency was omitted from the explicit copy allowlist.
let checkedServerImports=0;
for(const file of readdirSync(base+'/tests').filter(n=>n.endsWith('.test.mjs'))){
 const testPath=base+'/tests/'+file;
 const code=readFileSync(testPath,'utf8');
 for(const m of code.matchAll(/(?:\bfrom\s*|\bimport\s*)['"](\.\.\/dist\/server\/[^'"]+)['"]/g)){
  const target=resolve(dirname(testPath),m[1]);
  if(!existsSync(target)||!statSync(target).isFile())throw Error('Dependencia del paquete servidor ausente: '+file+' -> '+m[1]);
  checkedServerImports++;
 }
}
if(!checkedServerImports)throw Error('No se verificaron dependencias de pruebas del servidor');
console.log('Generated server test imports verified:',checkedServerImports);
console.log('PWA isolated package:',paths.length,'exact assets, no original changes');
