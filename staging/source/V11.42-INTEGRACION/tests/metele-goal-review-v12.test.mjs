import assert from 'node:assert/strict';
import {inspectLegacy88,makePortable88,readPortable88} from '../dist/assets/v11.42/migration88.mjs';
import '../dist/assets/v11.42/goals11993.js';
import {validateGym,seedGym} from '../dist/assets/v11.42/gym84.mjs';
import {prepareGoalReviewV12} from '../src/metele-goal-review-v12.mjs';
const today='2026-11-26',id='goal-'+'a'.repeat(32),other='goal-'+'b'.repeat(32),sportId='goal-'+'c'.repeat(32),profileId='sportprofile-'+'d'.repeat(32);
const goal={id,title:'10K',kind:'Running',target:'10 km',motivation:'Constancia',start:today,deadline:'2027-01-07',status:'Activa',closedOn:'',result:''};
const weight={...goal,id:other,title:'Peso',kind:'Peso corporal',target:'75 kg'},sportGoal={...goal,id:sportId,title:'Fútbol',kind:'Rendimiento deportivo',target:'Equilibrio'};
const book={version:2,primary:id,items:[goal,weight,sportGoal]},settings={goals101:book,personalCalendar1173:today};
const R=globalThis.asiaRunning1174,A=globalThis.asiaSport1177,S=globalThis.asiaSchedule829;
const apis={validateDiary:inspectLegacy88,goals:globalThis.asiaGoals101,profile:globalThis.asiaExtras830.profile100,running:R,sport:A,diet:globalThis.asiaImportedDiet,validateGym};
const target=R.addTarget(undefined,{goalId:id,distanceM:10000,raceDate:'2027-01-07',targetSeconds:3000},book);
const running=R.addSession(target,{id:'run-'+'e'.repeat(32),day:today,time:'08:00',distanceM:5000,seconds:1800,mode:'Exterior',type:'Rodaje suave',rpe:null,heartRate:null,elevationM:null,notes:''},book,today);
const input={goalId:id,start:today,end:'2026-12-10',days:[3,6],weeklyMinutes:90,longestMinutes:40};
const plan=R.activate(running,R.draft(input,running,book,settings,today,S),'runplan-'+'f'.repeat(32),book,settings,today,S);
const profile={id:profileId,goalId:sportId,created:today,sport:'Fútbol',other:'',position:'Extremo',level:'Habitual',strength:'Habitual',plyometrics:'Habitual',context:'Recreativo',priorities:['Equilibrio'],location:'Cancha',surface:'Césped',inventory:[],minutes:40,symptoms:'Sin síntomas preocupantes',safeSpace:true};
const sport=A.put(undefined,'profiles',profile,book,today),event=A.put(sport,'events',{id:'sportevent-'+'a'.repeat(32),profileId,day:'2026-12-06',type:'Partido',minutes:90,notes:''},book,today);
const diary={body:{[today]:{weight:81}},diet:{},work:{},settings,running1174:running,sport1177:event},before=JSON.stringify(diary),close={type:'close',outcome:'partial',reflection:'Avancé'};
let n=0;const check=x=>{assert.ok(x,'Goal review '+(n+1));n++},reject=f=>{assert.throws(f);n++};
const args={diary,goalId:id,today,action:close,apis,include:['running','strength','sport'],gym:seedGym()};
const result=prepareGoalReviewV12(args);
check(result.state==='review'&&result.after.primary===''&&result.after.items[0].status==='Cerrada');
check(result.report.outcome==='partial'&&result.report.activity.running.distanceM===5000&&result.report.activity.running.paceSecondsPerKm===360);
check(result.report.activity.running.attribution==='period-only'&&result.report.activity.strength.combinedTotal===null);
check(result.report.activity.sport.profiles===0&&result.report.activity.strength.pro.sessions===0);
check(JSON.stringify(diary)===before&&result.changesTraining===false);
const blocked=prepareGoalReviewV12({...args,diary:{...diary,running1174:plan}});
check(blocked.state==='blocked'&&blocked.after===null&&blocked.blockers[0].kind==='running'&&blocked.blockers[0].dates.length>0);
const sportBlocked=prepareGoalReviewV12({...args,goalId:sportId});
check(sportBlocked.state==='blocked'&&sportBlocked.after===null&&sportBlocked.blockers.some(b=>b.kind==='sport-events'));
const extension=prepareGoalReviewV12({...args,diary:{...diary,running1174:plan},action:{type:'extend',deadline:'2027-02-01'},include:[]});
check(extension.state==='review'&&extension.newDeadline==='2027-02-01'&&extension.previousDeadline===goal.deadline&&extension.report===null);
const weightReview=prepareGoalReviewV12({...args,goalId:other,include:[],includeWeight:true});
check(weightReview.report.weight.observations===1&&weightReview.report.weight.changeKg===null);
check(weightReview.after.primary===id&&weightReview.after.items[0].status==='Activa');
reject(()=>prepareGoalReviewV12({...args,apis:{...apis,sport:undefined}}));
reject(()=>prepareGoalReviewV12({...args,include:['running','running']}));
reject(()=>prepareGoalReviewV12({...args,action:{type:'extend',deadline:'2027-02-01'}}));
reject(()=>prepareGoalReviewV12({...args,diary:{...diary,body:{[today]:{weight:1}}}}));
reject(()=>prepareGoalReviewV12({...args,goalId:'goal-'+'0'.repeat(32)}));
const proposed={...diary,settings:{...settings,goals101:result.after}};
inspectLegacy88(proposed);check(JSON.stringify(proposed.running1174)===JSON.stringify(diary.running1174)&&JSON.stringify(proposed.sport1177)===JSON.stringify(diary.sport1177));
const pair={preferences:{revision:0,payload:{}},gym:{revision:0,payload:{}}},phrase='solo prueba sintética metas';
const restored=await readPortable88(await makePortable88(proposed,pair,phrase),phrase);
assert.deepEqual(restored.legacy,proposed);n++;
console.log('Goal review compiled native engines and backup:',n,'checks passed');

import {createCoachCommit1184} from '../dist/assets/v11.42/staging/source/V11.42-INTEGRACION/src/coach-commit1184.mjs';
import {calculateGoalCommitV12} from '../dist/assets/v11.42/staging/source/V11.42-INTEGRACION/src/metele-goal-commit-v12.mjs';
const accountId='acct_'+'a'.repeat(32),eventId='goal-event-'+'a'.repeat(32);
let sn={accountId,revision:1,proRevision:0,diary:before},writes=0;
const editing={coachSnapshot:async()=>structuredClone(sn),moduleStore:{read:async()=>({revision:sn.proRevision,payload:seedGym()})},commitCoachDiary:async(s,diary)=>{assert.deepEqual(s,sn);sn={...sn,revision:s.revision+1,diary};writes++;return structuredClone(sn)}};
const controller=createCoachCommit1184({editing,verify:async()=>{},today:()=>today,canUse:()=>true});
const reviewExtension=prepareGoalReviewV12({...args,action:{type:'extend',deadline:'2027-02-01'},include:[],gym:undefined});
const extensionCommand={id:eventId,goalId:id,action:{type:'extend',deadline:'2027-02-01'},include:[],includeWeight:false,view:reviewExtension};
await controller.review('goalLifecycle',extensionCommand,before);assert.equal(writes,0);
await assert.rejects(()=>controller.apply('goalLifecycle',{...extensionCommand,id:'goal-event-'+'b'.repeat(32)},before));
await controller.review('goalLifecycle',extensionCommand,before);const savedExtension=await controller.apply('goalLifecycle',extensionCommand,before);assert.equal(writes,1);
const extended=JSON.parse(savedExtension.diary);assert.equal(extended.goalHistoryV12.entries[0].previousDeadline,goal.deadline);
await assert.rejects(()=>controller.review('goalLifecycle',extensionCommand,savedExtension.diary));
const reviewClosure=prepareGoalReviewV12({...args,diary:extended,gym:undefined});
const closureCommand={id:'goal-event-'+'c'.repeat(32),goalId:id,action:close,include:args.include,includeWeight:false,view:reviewClosure};
await controller.review('goalLifecycle',closureCommand,savedExtension.diary);sn={...sn,proRevision:1};await assert.rejects(()=>controller.apply('goalLifecycle',closureCommand,savedExtension.diary));assert.equal(writes,1);
sn={...sn,proRevision:0};await controller.review('goalLifecycle',closureCommand,savedExtension.diary);const savedClosure=await controller.apply('goalLifecycle',closureCommand,savedExtension.diary);
const final=JSON.parse(savedClosure.diary);assert.equal(writes,2);assert.equal(final.goalHistoryV12.entries.length,2);assert.equal(final.goalHistoryV12.entries[1].report.outcome,'partial');
assert.deepEqual(final.running1174,diary.running1174);assert.deepEqual(final.sport1177,diary.sport1177);assert.deepEqual(final.body,diary.body);
assert.deepEqual(final,calculateGoalCommitV12(extended,closureCommand,today,apis,undefined));
const altered=structuredClone(final);altered.goalHistoryV12.entries[1].report.activity.running.distanceM=999;assert.throws(()=>inspectLegacy88(altered));
const invalid=structuredClone(final);invalid.goalHistoryV12.entries.push(invalid.goalHistoryV12.entries[1]);assert.throws(()=>inspectLegacy88(invalid));
const immutable=structuredClone(final);immutable.body[today].weight=79;inspectLegacy88(immutable);assert.deepEqual(immutable.goalHistoryV12,final.goalHistoryV12);
const restoredHistory=await readPortable88(await makePortable88(final,pair,phrase),phrase);assert.deepEqual(restoredHistory.legacy,final);
console.log('Goal history: exact CAS, extension, immutable closure snapshot, stale/duplicate rejection and encrypted backup PASS');

const legacyGoal=apis.goals.validate({version:1,primary:'asia-2027',items:[{id:'asia-2027',title:'Asia 2027',kind:'Peso corporal',target:'72 kg',motivation:'',start:'2026-11-16',deadline:'2027-03-08',status:'Activa',closedOn:'',result:''}]});
const legacy={body:{},work:{},diet:{},settings:{goals101:legacyGoal}};
const legacyApis={...apis,profile:()=>({motivation:'Motivación de prueba'})};
const legacyView=prepareGoalReviewV12({diary:legacy,goalId:'asia-2027',today,action:close,apis:legacyApis});
const legacyCommand={id:'goal-event-'+'d'.repeat(32),goalId:'asia-2027',action:close,include:[],includeWeight:false,view:legacyView};
const legacyClosed=calculateGoalCommitV12(legacy,legacyCommand,today,legacyApis,undefined);
assert.equal(legacyClosed.goalHistoryV12.entries[0].report.goal.motivation,'Motivación de prueba');inspectLegacy88(legacyClosed);
console.log('Goal lifecycle: legacy motivation preserved without duplicating active profile data PASS');

import {createGoalReportPdfV12} from '../dist/assets/v11.42/diary/metele-goal-pdf-v12.mjs';
const pdfArgs={history:final.goalHistoryV12,book:final.settings.goals101,validateGoals:apis.goals.validate,eventId:final.goalHistoryV12.entries[1].id};
const pdf=createGoalReportPdfV12(pdfArgs),ascii=new TextDecoder().decode(pdf.bytes);
assert.match(ascii,/^%PDF-1\.4/);assert.match(pdf.filename,/^metele-informe-\d{4}-\d{2}-\d{2}-[a-f0-9]{8}\.pdf$/);
const xref=Number(ascii.match(/startxref\n(\d+)/)[1]);assert.equal(ascii.slice(xref,xref+4),'xref');
const offsets=ascii.slice(xref).split('\n').filter(x=>/^\d{10} 00000 n /.test(x));offsets.forEach((s,i)=>assert.ok(ascii.slice(Number(s.slice(0,10))).startsWith((i+1)+' 0 obj\n')));
for(const m of ascii.matchAll(/\/Length (\d+) >>\nstream\n([\s\S]*?)endstream/g))assert.equal(Number(m[1]),m[2].length);
const displayed=Array.from(ascii.matchAll(/<([a-f0-9]+)> Tj/g),m=>Buffer.from(m[1],'hex').toString('latin1')).join('\n');
assert.match(displayed,/Parcialmente alcanzada/);assert.match(displayed,/Running del período/);assert.match(displayed,/Avancé/);assert.ok(!displayed.includes('acct_'));
assert.deepEqual(createGoalReportPdfV12(pdfArgs).bytes,pdf.bytes);
assert.throws(()=>createGoalReportPdfV12({...pdfArgs,eventId:final.goalHistoryV12.entries[0].id}));
assert.throws(()=>createGoalReportPdfV12({...pdfArgs,history:altered.goalHistoryV12}));
const unicode=structuredClone(final),report=unicode.goalHistoryV12.entries[1].report;report.reflection='😀 '+('Texto largo y reflexión. '.repeat(19));unicode.settings.goals101.items.find(x=>x.id===id).result=report.reflection;
const unicodePdf=createGoalReportPdfV12({...pdfArgs,history:unicode.goalHistoryV12,book:unicode.settings.goals101});assert.equal(unicodePdf.encodingNotice,true);
const unicodeText=Array.from(new TextDecoder().decode(unicodePdf.bytes).matchAll(/<([a-f0-9]+)> Tj/g),m=>Buffer.from(m[1],'hex').toString('latin1')).join('\n');assert.match(unicodeText,/\[U\+1F600\]/);assert.match(unicodeText,/Nota de exportación/);
const long=structuredClone(final);const rr=long.goalHistoryV12.entries[1].report;rr.reflection='Línea\n'.repeat(70);long.settings.goals101.items.find(x=>x.id===id).result=rr.reflection;
assert.ok(createGoalReportPdfV12({...pdfArgs,history:long.goalHistoryV12,book:long.settings.goals101}).pages>1);
console.log('Goal PDF: validated saved report, A4, local bytes, pagination, xref, Unicode notation and explicit missing indicators PASS');

assert.match(ascii,/\/BaseFont \/Helvetica/);assert.ok(!ascii.includes('/BaseFont /Courier'));
assert.match(displayed,/Lo que te propusiste/);assert.match(displayed,/Lo que te llev/);assert.match(displayed,/Tu recorrido en n/);
const weeklySource=await (await import('node:fs/promises')).readFile(new URL('../dist/assets/v11.42/diary/v4.js',import.meta.url),'utf8');
assert.match(weeklySource,/weeklyReportV12/);assert.ok(!weeklySource.includes('Asia 2027 · Informe semanal'));assert.ok(!weeklySource.includes('Diferencia respecto a 72 kg'));assert.match(weeklySource,/Referencia actual \(no histórica\)/);
console.log('Metele report design hierarchy and personal weekly reference PASS');

// Weekly report runs during the early classic refresh, before goals101.js mounts its UI.
assert.match(weeklySource,/book=window\.asiaExtras830\.goals101\(data\.settings\?\.goals101\)/);
assert.ok(!weeklySource.includes('book=window.asiaGoals101.validate'));

// Nutrition is opt-in, a frozen period snapshot, not a new intake record or a goal outcome.
const D=globalThis.asiaImportedDiet;
const nutritionDoc={version:1,kind:'diet',name:'Dieta sintética para informe',notes:null,uncertainties:[],days:[{label:'Día tipo',weekday:null,sections:[{label:'Desayuno',items:[{name:'Avena',quantity:'50 g',source:'50 g avena'}]},{label:'Almuerzo',items:[{name:'Arroz',quantity:null,source:'Arroz'}]}]}]};
const planId='dietplan-'+'a'.repeat(32),pastPlan='dietplan-'+'b'.repeat(32);
function addDiet(raw,id,day){const dayMap=Array(7).fill(null);dayMap[new Date(day+'T00:00:00Z').getUTCDay()]=0;return D.applyDietPlan(raw,D.reviewDietPlan(raw,nutritionDoc,{id,start:day,end:day,dayMap},day),day,{confirmed:true});}
let nutritionBook=addDiet(undefined,pastPlan,'2024-01-01');
nutritionBook=addDiet(nutritionBook,planId,today);
nutritionBook=D.recordDietMeal(nutritionBook,{planId,day:today,meal:0,choice:0,status:'followed'},today,{confirmed:true});
assert.equal(D.dietAdherenceForPeriod(nutritionBook,'2024-01-01',today,today).scheduled,4);
assert.throws(()=>D.dietAdherence(nutritionBook,'2024-01-01',today,today));
assert.throws(()=>D.dietAdherenceForPeriod(nutritionBook,today,'2026-11-27',today));
const nutritionDiary={...diary,importedDietV12:nutritionBook};
const nutritionBefore=JSON.stringify(nutritionDiary);
const nutritionView=prepareGoalReviewV12({...args,diary:nutritionDiary,include:['nutrition'],gym:undefined});
assert.equal(nutritionView.report.activity.version,2);
assert.deepEqual(nutritionView.report.activity.nutrition,{attribution:'period-only',scheduled:2,recorded:1,followed:1,partial:0,skipped:0,unrecorded:1});
assert.equal(nutritionView.report.outcome,close.outcome);
assert.equal(JSON.stringify(nutritionDiary),nutritionBefore);
const noNutrition=prepareGoalReviewV12({...args,diary:nutritionDiary,include:[],gym:undefined});
assert.equal(noNutrition.report.activity.version,1);assert.ok(!Object.hasOwn(noNutrition.report.activity,'nutrition'));
const noPlan=prepareGoalReviewV12({...args,include:['nutrition'],gym:undefined});
assert.equal(noPlan.report.activity.nutrition.scheduled,0);
const nutritionCommand={id:'goal-event-'+'e'.repeat(32),goalId:id,action:close,include:['nutrition'],includeWeight:false,view:nutritionView};
const nutritionClosed=calculateGoalCommitV12(nutritionDiary,nutritionCommand,today,apis,undefined);
assert.deepEqual(nutritionClosed.importedDietV12,nutritionBook);
assert.deepEqual(nutritionClosed.diet,diary.diet);
inspectLegacy88(nutritionClosed);
const nutritionHistory=structuredClone(nutritionClosed.goalHistoryV12),nutritionPdfArgs={history:nutritionHistory,book:nutritionClosed.settings.goals101,validateGoals:apis.goals.validate,eventId:nutritionCommand.id};
const nutritionPdf=createGoalReportPdfV12(nutritionPdfArgs);
const nutritionText=Array.from(new TextDecoder().decode(nutritionPdf.bytes).matchAll(/<([a-f0-9]+)> Tj/g),m=>Buffer.from(m[1],'hex').toString('latin1')).join('\n');
assert.match(nutritionText,/Dieta importada del per/);
assert.match(nutritionText,/1 cumplidas/);
assert.match(nutritionText,/1 sin registrar/);
const afterNewLog={...nutritionClosed,importedDietV12:D.recordDietMeal(nutritionBook,{planId,day:today,meal:1,choice:null,status:'skipped'},today,{confirmed:true})};
inspectLegacy88(afterNewLog);
assert.deepEqual(afterNewLog.goalHistoryV12,nutritionHistory);
assert.deepEqual(createGoalReportPdfV12({...nutritionPdfArgs,history:afterNewLog.goalHistoryV12}).bytes,nutritionPdf.bytes);
assert.throws(()=>calculateGoalCommitV12({...nutritionDiary,importedDietV12:afterNewLog.importedDietV12},nutritionCommand,today,apis,undefined));
for(const mutate of [a=>{a.version=1},a=>{delete a.nutrition},a=>{a.nutrition.recorded=0},a=>{a.nutrition.unrecorded=2},a=>{a.nutrition.attribution='goal-only'}]){
 const bad=structuredClone(nutritionClosed);mutate(bad.goalHistoryV12.entries[0].report.activity);assert.throws(()=>inspectLegacy88(bad));
}
const nutritionRestored=await readPortable88(await makePortable88(nutritionClosed,pair,phrase),phrase);
assert.deepEqual(nutritionRestored.legacy,nutritionClosed);
// Existing version-1 snapshots are still validated and exported by the same package.
inspectLegacy88(final);assert.deepEqual(createGoalReportPdfV12(pdfArgs).bytes,pdf.bytes);
console.log('Goal nutrition: opt-in versioned snapshots, multi-year coverage, zero data, stale review, PDF and encrypted restoration PASS');


// Exact historical validator, copied unchanged from 7b803e5 (Git blob 2394408674c09e19a4b2c6b0352b1208080573b1).
// This is a read-only fixture, never an application asset or a rollback operation.
const {validateGoalHistoryV12:validateV1History}=await import('./fixtures/goal-history-before-nutrition.mjs');
assert.deepEqual(validateV1History(final.goalHistoryV12,final.settings.goals101,apis.goals.validate),final.goalHistoryV12);
const v2Before=JSON.stringify(nutritionClosed);
assert.throws(()=>validateV1History(nutritionClosed.goalHistoryV12,nutritionClosed.settings.goals101,apis.goals.validate),/Historial de metas inválido/);
assert.equal(JSON.stringify(nutritionClosed),v2Before);

// A single real diary can contain both historical formats, with distinct closed goals.
const mixedStart={...final,importedDietV12:nutritionBook};
const mixedBefore=JSON.stringify(mixedStart);
const mixedView=prepareGoalReviewV12({...args,diary:mixedStart,goalId:other,include:['nutrition'],gym:undefined});
assert.equal(mixedView.state,'review');
const mixedCommand={id:'goal-event-'+'f'.repeat(32),goalId:other,action:close,include:['nutrition'],includeWeight:false,view:mixedView};
const mixed=calculateGoalCommitV12(mixedStart,mixedCommand,today,apis,undefined);
assert.equal(JSON.stringify(mixedStart),mixedBefore);
assert.deepEqual(mixed.goalHistoryV12.entries.slice(0,2),final.goalHistoryV12.entries);
assert.deepEqual(mixed.goalHistoryV12.entries.filter(e=>e.kind==='closure').map(e=>e.report.activity.version),[1,2]);
assert.deepEqual(mixed.importedDietV12,nutritionBook);
inspectLegacy88(mixed);
const mixedJSON=JSON.stringify(mixed);
assert.throws(()=>validateV1History(mixed.goalHistoryV12,mixed.settings.goals101,apis.goals.validate),/Historial de metas inválido/);
assert.equal(JSON.stringify(mixed),mixedJSON);
const mixedArchive=await makePortable88(mixed,pair,phrase);
const recoveredMixed=(await readPortable88(mixedArchive,phrase)).legacy;
assert.deepEqual(recoveredMixed,mixed);
assert.deepEqual(createGoalReportPdfV12({...pdfArgs,history:recoveredMixed.goalHistoryV12,book:recoveredMixed.settings.goals101}).bytes,pdf.bytes);
const mixedPdfArgs={history:mixed.goalHistoryV12,book:mixed.settings.goals101,validateGoals:apis.goals.validate,eventId:mixedCommand.id};
assert.deepEqual(createGoalReportPdfV12({...mixedPdfArgs,history:recoveredMixed.goalHistoryV12,book:recoveredMixed.settings.goals101}).bytes,createGoalReportPdfV12(mixedPdfArgs).bytes);
const future=structuredClone(mixed);future.goalHistoryV12.entries[2].report.activity.version=3;
assert.throws(()=>inspectLegacy88(future));
console.log('Goal recovery: mixed activity v1/v2, frozen historical reader rejection, encrypted round trip and both PDFs PASS');

 
// UI cancellation regression: exact packaged renderer with synthetic DOM and delayed reads.
// No real data, provider, persistence or migration.
{
 const {readFileSync}=await import('node:fs');
 const {runInNewContext}=await import('node:vm');
 const source=readFileSync(new URL('../dist/assets/v11.42/diary/metele-goal-lifecycle-ui-v12.mjs',import.meta.url),'utf8').replace(/^import .*;\n/gm,'');
 class Element {
  constructor(tag){this.tag=tag;this.children=[];this.listeners={};this.value='';this.checked=false;this.disabled=false;this.open=true;this.hidden=false;this._text='';this.isConnected=true;}
  set textContent(v){this._text=String(v);this.children=[]}
  get textContent(){return this._text+this.children.map(x=>x.textContent??'').join(' ')}
  append(...x){this.children.push(...x)} prepend(x){this.children.unshift(x)} add(x){this.children.push(x)}
  replaceChildren(...x){this.children=x;this._text=''}
  setAttribute(){} scrollIntoView(){}
  addEventListener(k,fn){(this.listeners[k]??=[]).push(fn)}
  emit(k){for(const fn of this.listeners[k]??[])fn();this['on'+k]?.()}
  querySelectorAll(){return []}
 }
 const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve}};
 const find=(e,id)=>e?.id===id?e:(e?.children??[]).map(x=>find(x,id)).find(Boolean);
 for(const stage of ['read','bridge'])for(const action of ['close','cancel']){
  const host=new Element('details');host.id='goals101';
  const g={id:'g',title:'Meta de prueba',start:'2026-12-02',deadline:'2026-12-20',status:'Activa',kind:'Fuerza'};
  const diary={settings:{goals101:{items:[g]}}},disk=JSON.stringify(diary),el=id=>find(host,id),slow=deferred(),entered=deferred();
  let writes=0,discards=0;
  const pause=()=>{entered.resolve();return slow.promise};
  const window={asiaGoals101:{validate:()=>({items:[g]})},asiaExtras830:{profile100:()=>{},diary:d=>d},asiaGym84Ready:true,asiaCoachPersist1184:{review:stage==='bridge'?pause:async()=>{},apply:async()=>{writes++},discard:()=>{discards++}},addEventListener(){}};
  const context={window,document:{getElementById:el,createElement:t=>new Element(t)},Option:class{constructor(text,value){this.textContent=text;this.value=value}},crypto:{getRandomValues:a=>a.fill(1)},blocked600:false,disk600:disk,key:'fixture',localStorage:{getItem:()=>disk},data:diary,date:()=> '2026-12-02',asiaCandidateSession:{moduleStore:{read:stage==='read'?pause:async()=>({revision:0})}},validateGym:x=>x,validateGoalHistoryV12:()=>({entries:[]}),prepareGoalReviewV12:()=>({state:'review',previousDeadline:'2026-12-20',newDeadline:'2027-01-20'}),calculateGoalCommitV12:()=>diary,refresh:()=>{},confirm:()=>true,notify:()=>{},dl:()=>{},createGoalReportPdfV12:()=>{}};
  runInNewContext(source,context);
  window.asiaGoalLifecycleV12.open('g','extend');el('goalLifecycleDeadlineV12').value='2027-01-20';el('goalLifecycleReviewV12').onclick();
  await entered.promise;
  if(action==='close'){host.open=false;host.emit('toggle');host.open=true;host.emit('toggle')}else el('goalLifecycleCancelV12').onclick();
  slow.resolve({revision:0});for(let i=0;i<12;i++)await Promise.resolve();
  assert.equal(el('goalLifecycleV12').hidden,true,stage+' '+action);
  assert.equal(el('goalLifecycleApplyV12'),undefined,stage+' '+action+' reactivated stale proposal');
  assert.equal(writes,0);assert.equal(discards,stage==='bridge'?1:0);assert.equal(JSON.stringify(diary),disk);
 }
 console.log('Goal lifecycle UI: cancellation during module read and coordinated review, no stale proposal and no writes PASS');
}


// UX-024: exact history renderer, independent of the coordinated writer and PDF creation.
function testGoalHistoryPages(source,validateHistory,assert){
 const start=source.indexOf(' const historyCount=n('),end=source.indexOf(' function open(goalId,kind)',start);assert.ok(start>=0&&end>start);
 const doc={activeElement:null};const n=(tag,text='')=>({tag,textContent:text,children:[],dataset:{},value:'',open:true,hidden:false,disabled:false,append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},contains(node){return this===node||this.children.some(x=>x===node||x.contains?.(node))},setAttribute(k,v){this[k]=v},add(o){this.children.push(o)},focus(){doc.activeElement=this}});
 const host=n('details'),history=n('details'),list=n('div'),nodes={},btn=(p,id,t,fn)=>{const x=n('button',t);x.id=id;x.onclick=fn;p.append(x);nodes[id]=x;return x},Option=function(text,value){this.textContent=text;this.value=value};
 const gid='goal-'+'a'.repeat(32),closedId='goal-'+'b'.repeat(32),g={id:gid,title:'Meta sintética de fútbol',status:'Activa'},closed={id:closedId,title:'Cierre sintético',kind:'Hábitos',target:'',motivation:'',start:'2026-01-01',deadline:'',status:'Cerrada',closedOn:'2026-12-07',result:''};
 const report={version:1,goal:{...closed,status:'Activa',closedOn:'',result:''},closedOn:'2026-12-07',outcome:'partial',reflection:'',coverage:{from:'2026-01-01',to:'2026-12-07',plannedDays:341},weight:null,activity:{version:1,scope:{from:'2026-01-01',to:'2026-12-07'},running:null,strength:null,sport:null}};
 const extension=i=>({id:'goal-event-'+i.toString(16).padStart(32,'0'),goalId:gid,kind:'extension',day:'2026-01-01',previousDeadline:'',newDeadline:'2027-01-01',report:null});
 const closure={id:'goal-event-'+'f'.repeat(32),goalId:closedId,kind:'closure',day:'2026-12-07',previousDeadline:null,newDeadline:null,report};
 const entries=[...Array.from({length:1999},(_,i)=>extension(i)),closure],data={goalHistoryV12:{version:1,entries},settings:{goals101:{version:2,primary:gid,items:[g,closed]}}};
 const before=JSON.stringify(data);let validated=0,reports=0,exports=0,goalValidations=0,downloads=0,allowExport=false,onConfirm=()=>{};
 const validateGoals=x=>{goalValidations++;return x},validate=(...args)=>{validated++;return validateHistory(...args)},showReport=(p,r)=>{reports++;p.append(n('p',r.goal.title))};
 const api=new Function('n','host','history','list','btn','Option','document','data','apis','validateGoalHistoryV12','showReport','active','check','createGoalReportPdfV12','confirm','dl','notify','let disposed=false,historyBasis=null;'+source.slice(start,end)+'return {renderHistory,releaseHistory,historyCount,historyKind,historyNav,historySearch};')(n,host,history,list,btn,Option,doc,data,{goals:{validate:validateGoals}},validate,showReport,()=>true,(ok,m)=>{if(!ok)throw Error(m)},()=>{exports++;return {filename:'synthetic.pdf',bytes:new Uint8Array(),encodingNotice:false}},()=>{onConfirm();return allowExport},()=>{downloads++},()=>{});
 history.open=false;api.renderHistory();assert.equal(validated,0);assert.equal(list.children.length,0);
 history.open=true;api.renderHistory();assert.equal(validated,1);assert.equal(list.children.length,20);assert.equal(reports,1);assert.equal(exports,0);
 const prev=nodes.goalReportsPrevV12,next=nodes.goalReportsNextV12,visible=()=>list.children.map(x=>x.dataset.goalEvent);
 const reverse=entries.slice().reverse();next.focus();
 for(let i=0;i<100;i++){assert.deepEqual(visible(),reverse.slice(i*20,i*20+20).map(x=>x.id));assert.ok(list.children.length<=20);if(i<99)next.onclick();}
 assert.equal(validated,1);assert.equal(goalValidations,3);assert.equal(next.disabled,true);assert.equal(doc.activeElement,prev);assert.equal(exports,0);
 api.historyKind.focus();api.historyKind.value='closure';api.historyKind.onchange();assert.deepEqual(visible(),[closure.id]);assert.equal(doc.activeElement,api.historyKind);assert.equal(api.historyNav.hidden,true);
 const same=list.children;api.renderHistory();assert.equal(list.children,same);assert.equal(JSON.stringify(data),before);
 const search=api.historySearch;search.focus();search.value='sintetico 2026-12';search.oninput();assert.deepEqual(visible(),[closure.id]);assert.equal(doc.activeElement,search);
 api.historyKind.value='';api.historyKind.onchange();search.value='FUTBOL 2026-01';search.oninput();assert.equal(list.children.length,20);assert.match(api.historyCount.textContent,/1999/);assert.equal(goalValidations,3);
 search.value='no existe';search.oninput();assert.equal(list.children.length,0);assert.match(api.historyCount.textContent,/Limpiar filtros/);assert.equal(api.historyNav.hidden,true);
 nodes.goalReportsClearV12.focus();nodes.goalReportsClearV12.onclick();assert.equal(doc.activeElement,search);assert.equal(search.value,'');assert.equal(api.historyKind.value,'');assert.equal(list.children.length,20);assert.equal(nodes.goalReportsClearV12.disabled,true);assert.equal(exports,0);
 assert.equal(api.historyKind['aria-controls'],list.id);assert.equal(nodes.goalReportsClearV12['aria-controls'],list.id);assert.equal(search['aria-describedby'],api.historyCount.id);assert.equal(api.historyKind['aria-describedby'],api.historyCount.id);
 const unchanged=list.children;search.value='   ';search.oninput();assert.equal(nodes.goalReportsClearV12.disabled,false);assert.equal(list.children,unchanged);nodes.goalReportsClearV12.onclick();assert.equal(search.value,'');assert.equal(doc.activeElement,search);assert.equal(nodes.goalReportsClearV12.disabled,true);
 search.value='futbol';search.oninput();data.settings.goals101.items[0].title='Meta de resistencia';api.renderHistory();assert.equal(list.children.length,0);assert.equal(validated,2);search.value='resistencia';search.oninput();assert.equal(list.children.length,20);
 nodes.goalReportsClearV12.onclick();
 api.historyKind.value='extension';api.historyKind.onchange();assert.equal(list.children.length,20);assert.match(api.historyCount.textContent,/1999/);
 data.goalHistoryV12.entries=[closure];api.renderHistory();assert.equal(list.children.length,0);assert.match(api.historyCount.textContent,/No hay registros/);assert.equal(validated,3);
 history.open=false;api.renderHistory();assert.equal(list.children.length,0);history.open=true;api.historyKind.value='';api.renderHistory();assert.deepEqual(visible(),[closure.id]);assert.equal(validated,4);
 search.value='sintetico';search.oninput();history.open=false;api.renderHistory();nodes.goalReportsClearV12.onclick();assert.equal(search.value,'sintetico');assert.equal(list.children.length,0);history.open=true;api.renderHistory();assert.deepEqual(visible(),[closure.id]);
 host.open=false;api.renderHistory();assert.equal(list.children.length,0);assert.equal(exports,0);
 const detached=nodes['goalPdf-'+closure.id];detached.onclick();assert.equal(exports,0);assert.equal(downloads,0);
 host.open=true;api.renderHistory();const exportButton=nodes['goalPdf-'+closure.id];exportButton.onclick();assert.equal(exports,1);assert.equal(downloads,0);
 allowExport=true;onConfirm=()=>{history.open=false;api.renderHistory()};exportButton.onclick();assert.equal(exports,2);assert.equal(downloads,0);
 history.open=true;api.renderHistory();onConfirm=()=>{data.settings.goals101.items[0].title='Cambio durante confirmación'};nodes['goalPdf-'+closure.id].onclick();assert.equal(exports,3);assert.equal(downloads,0);
 api.renderHistory();onConfirm=()=>{};nodes['goalPdf-'+closure.id].onclick();assert.equal(exports,4);assert.equal(downloads,1);
}
{
 const {readFileSync}=await import('node:fs');
 const {validateGoalHistoryV12}=await import('../src/metele-goal-history-v12.mjs');
 testGoalHistoryPages(readFileSync(new URL('../src/metele-goal-lifecycle-ui-v12.mjs',import.meta.url),'utf8'),validateGoalHistoryV12,assert);
}

// UX-028: contextual goal prompts, with the real form construction and a synthetic DOM.
function testGoalActionCopy(source,assert){
 const a=source.indexOf(' function open(goalId,kind)'),z=source.indexOf(' async function apply()',a);assert.ok(a>=0&&z>a);
 const n=(tag,text='')=>({tag,textContent:text,children:[],value:'',events:{},append(...xs){this.children.push(...xs)},prepend(x){this.children.unshift(x)},add(x){this.children.push(x)},addEventListener(k,f){this.events[k]=f},scrollIntoView(){}});
 const form=n('div'),area=n('section'),outcomes={achieved:'Alcanzada',partial:'Parcialmente alcanzada','not-achieved':'No alcanzada','not-assessable':'No evaluable'},g={id:'g',title:'Meta sintética',kind:'Hábitos',start:'2026-12-01',deadline:'2026-12-31',status:'Activa'};
 const walk=(x,id)=>x.id===id?x:(x.children??[]).map(c=>walk(c,id)).find(Boolean);
 const btn=(p,id,text,fn)=>{const x=n('button',text);x.id=id;x.onclick=fn;p.append(x);return x};
 const check=(ok,m)=>{if(!ok)throw Error(m)},reset=()=>{form.children=[];area.hidden=true};
 const open=new Function('n','form','area','outcomes','btn','check','reset','active','apis','data','date','disk600','Option','invalidate','status','let busy=false,disposed=false,stamp=null,saving=false;'+source.slice(a,z)+'return open;')(n,form,area,outcomes,btn,check,reset,()=>true,{goals:{validate:()=>({items:[g]})}},{settings:{}},()=> '2026-12-07','synthetic',function(t,v){this.textContent=t;this.value=v},()=>{},n('p'));
 open('g','close');const outcome=walk(form,'goalLifecycleOutcomeV12'),reflection=walk(form,'goalLifecycleReflectionV12');
 assert.equal(reflection.placeholder,'Contanos cómo te fue con tu meta…');assert.equal(walk(form,'goalLifecycleReviewV12').textContent,'Revisar cierre');
 reflection.value='Mi reflexión';for(const [v,t] of [['achieved','Contanos qué te ayudó a alcanzar tu meta…'],['partial','Contanos qué lograste y qué te quedó pendiente…'],['not-achieved','Contanos qué dificultades encontraste…'],['not-assessable','Contanos por qué no pudiste evaluar el resultado…'],['','Contanos cómo te fue con tu meta…']]){outcome.value=v;outcome.events.change();assert.equal(reflection.placeholder,t);assert.equal(reflection.value,'Mi reflexión');}
 open('g','extend');assert.equal(walk(form,'goalLifecycleReviewV12').textContent,'Revisar extensión');assert.equal(walk(form,'goalLifecycleReflectionV12'),undefined);assert.equal(walk(form,'goalLifecycleDeadlineV12').min,'2027-01-01');
}
{const {readFileSync}=await import('node:fs');testGoalActionCopy(readFileSync(new URL('../src/metele-goal-lifecycle-ui-v12.mjs',import.meta.url),'utf8'),assert);}
