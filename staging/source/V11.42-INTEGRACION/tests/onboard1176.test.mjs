import {fileURLToPath as meteleLocalFileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {makePortable88,readPortable88,inspectLegacy88} from '../dist/assets/v11.42/migration88.mjs';
const dir=meteleLocalFileURLToPath(new URL('../dist/assets/v11.42/diary/',import.meta.url)),ctx=createContext({module:{exports:{}}});
for(const n of ['core105.js','extras830.js','gym826.js','schedule829.js','goals101.js','training102.js','nutrition103.js','onboard1176.js']){
 ctx.module.exports={};runInContext(readFileSync(dir+n,'utf8'),ctx,{filename:n});if(n==='goals101.js')ctx.goalApi=ctx.module.exports;
}
const api={G:ctx.goalApi,S:ctx.asiaSchedule829,T:ctx.asiaTraining102,R:ctx.asiaRunning1174,N:ctx.asiaNutrition103,gym:ctx.asiaGym826},O=ctx.asiaOnboard1176;
const plain=x=>JSON.parse(JSON.stringify(x)),today='2026-11-26',ids={goal:'goal-'+'a'.repeat(32),program:'prog-'+'b'.repeat(32),running:'runplan-'+'c'.repeat(32),nutrition:'nut-'+'d'.repeat(32)};
const original={body:{'2026-11-20':{weight:80}},diet:{'2026-11-20':{}},work:{},settings:{goals101:{version:2,primary:'',items:[]}},photos:{},journal96:{'2026-11-20':'Histórico'}};
const raw={goal:{title:'Mi carrera',kind:'Running',target:'10K',motivation:'Bienestar',start:today,deadline:'2027-01-07'},primary:true,personalStart:today,strength:{config:{name:'Mi fuerza',objective:'Bienestar general',equipment:'Mancuernas y banco',minutes:45,start:today,end:'2027-01-06',days:[1,4]},templates:null},running:{distanceM:10000,targetSeconds:null,raceDate:'2027-01-07',start:today,end:'2027-01-06',days:[3,6],weeklyMinutes:90,longestMinutes:40,profile:{level:'Habitual',surface:'Cinta',availableMinutes:40,progress:false,symptoms:'Sin síntomas preocupantes'}},nutrition:{apply:true,plan:{name:'Mi estrategia',kind:'Rendimiento deportivo',review:'',calories:2400,protein:120,fat:70,shares:[20,30,20,30]}}};
const current={calories:2000,protein:150},before=JSON.stringify(original);
const p=plain(O.review(original,raw,ids,today,api,current));assert.equal(JSON.stringify(original),before);assert.ok(p.view.training&&p.view.run&&p.view.nutrition);
const next=plain(O.apply(original,p,today,api,current));assert.equal(JSON.stringify(original),before);
for(const k of ['body','diet','work','photos','journal96'])assert.deepEqual(next[k],original[k]);
assert.equal(next.settings.goals101.primary,ids.goal);assert.equal(next.settings.programmes102.length,1);assert.equal(next.settings.coachKcal50,2400);assert.equal(next.settings.nutrition103.history.length,1);assert.equal(next.settings.nutrition103.history[0].previousCalories,null);assert.equal(next.settings.nutrition103.history[0].previousProtein,null);assert.equal(ctx.asiaExtras830.configuredNutritionV12(original.settings),false);assert.equal(ctx.asiaExtras830.configuredNutritionV12(next.settings),true);assert.equal(ctx.asiaExtras830.configuredNutritionV12({coachKcal50:2100}),false);assert.equal(ctx.asiaExtras830.configuredNutritionV12({goals101:{version:1}}),true);assert.equal(ctx.asiaExtras830.configuredStepsV12({}),false);assert.equal(ctx.asiaExtras830.configuredStepsV12({stepsGoal42:6500}),true);assert.throws(()=>ctx.asiaExtras830.nutrition103({...next.settings.nutrition103,history:[{...next.settings.nutrition103.history[0],previousProtein:150}]}));assert.ok(next.running1174.plans[ids.running]);
assert.throws(()=>O.apply(next,p,today,api,current));assert.throws(()=>O.apply(original,{...p,view:{...p.view,run:null}},today,api,current));
assert.throws(()=>O.apply({...original,settings:{...original.settings,other:1}},p,today,api,current));
assert.throws(()=>O.review(original,{...raw,running:{...raw.running,days:[1,4]}},ids,today,api,current));
assert.throws(()=>O.review(original,{...raw,running:{...raw.running,profile:{...raw.running.profile,symptoms:'Sí / no estoy seguro'}}},ids,today,api,current));
// Missing book now means unconfigured, not the historical Asia plan.
const unconfigured={...original,settings:{}},unconfiguredBefore=JSON.stringify(unconfigured);
const fresh=plain(O.apply(unconfigured,O.review(unconfigured,raw,ids,today,api,current),today,api,current));
assert.equal(JSON.stringify(unconfigured),unconfiguredBefore);assert.equal(fresh.settings.goals101.version,2);assert.equal(fresh.settings.goals101.items.length,1);assert.equal(fresh.settings.goals101.primary,ids.goal);
assert.equal(fresh.settings.personalCalendar1173,today);assert.deepEqual(fresh.body,original.body);
const explicitLegacy={version:1,primary:'asia-2027',items:[{id:'asia-2027',title:'Asia 2027',kind:'Peso corporal',target:'72 kg',motivation:'',start:'2026-11-16',deadline:'2027-03-08',status:'Activa',closedOn:'',result:''}]};
assert.throws(()=>O.review({...original,settings:{goals101:explicitLegacy}},raw,ids,today,api,current),/libro de metas propio/);
assert.throws(()=>O.review({...original,work:{[today+'_0']:{ex:{}}}},raw,ids,today,api,current));
inspectLegacy88(next);
const pair={preferences:{revision:0,payload:{}},gym:{revision:0,payload:{}}},phrase='frase sintetica onboarding';
assert.deepEqual((await readPortable88(await makePortable88(next,pair,phrase),phrase)).legacy,next);
console.log('Manual onboarding: review/reject, atomic diary proposal, stable goal/program/run IDs, nutrition, stale and duplicate rejection, hybrid and archive PASS');

const ids2={goal:'goal-'+'e'.repeat(32),program:'prog-'+'f'.repeat(32),running:'runplan-'+'1'.repeat(32),nutrition:'nut-'+'2'.repeat(32)};
const onlyGoal={goal:{title:'Hábitos propios',kind:'Hábitos',target:'',motivation:'',start:today,deadline:''},primary:false,personalStart:null,strength:null,running:null,nutrition:null};
const goalOnly=plain(O.apply(original,O.review(original,onlyGoal,ids2,today,api,current),today,api,current));
assert.equal(Object.hasOwn(goalOnly,'running1174'),false);assert.equal(Object.hasOwn(goalOnly.settings,'nutrition103'),false);assert.equal(Object.hasOwn(goalOnly.settings,'programmes102'),false);assert.equal(goalOnly.settings.goals101.primary,ids2.goal);
const nextGoal=plain(O.apply(next,O.review(next,onlyGoal,ids2,today,api,{calories:2400,protein:120}),today,api,{calories:2400,protein:120}));
assert.equal(nextGoal.settings.goals101.primary,ids.goal);assert.deepEqual(nextGoal.settings.goals101.items[0],next.settings.goals101.items[0]);assert.deepEqual(nextGoal.running1174,next.running1174);assert.deepEqual(nextGoal.settings.nutrition103,next.settings.nutrition103);assert.deepEqual(nextGoal.settings.programmes102,next.settings.programmes102);
console.log('Optional goal-only onboarding does not create unused modules or change prior goals and plans PASS');

function testHybridPreview(source){
 const start=source.indexOf('function showHybridWeeks('),end=source.indexOf('\nfunction show(p)',start);
 assert.ok(start>=0&&end>start);
 function append(...x){this.children.push(...x)}
 function replaceChildren(...x){this.children=x}
 const n=(tag,text='')=>({tag,text,children:[],append,replaceChildren});
 const preview=n('div'),O={add:(d,k)=>new Date(Date.parse(d)+k*86400000).toISOString().slice(0,10)};
 const show=new Function('n','preview','O',source.slice(start,end)+';return showHybridWeeks;')(n,preview,O);
 const training={config:{start:'2026-12-29',end:'2027-01-05'},templates:[{weekday:2,routine:{name:'Torso'}},{weekday:4,routine:{name:'Piernas'}}]};
 const run={rows:[{day:'2026-12-30',type:'Rodaje suave',minutes:30},{day:'2027-01-02',type:'Fondo suave',minutes:45},{day:'2027-01-05',type:'Rodaje suave',minutes:20}]};
 const original=JSON.stringify([training,run]);show(training,run);
 const section=preview.children[0],weeks=section.children.filter(x=>x.tag==='details');
 assert.equal(section.id,'onboardHybridWeeks');
 assert.ok(section.children.some(x=>x.tag==='p'&&x.text.includes('no son entrenamientos realizados')));
 assert.equal(weeks.length,2);assert.equal(weeks[0].open,true);assert.equal(weeks[1].open,false);
 assert.match(weeks[0].children[0].text,/2026.*2027.*2 fuerza \/ 2 Running/);
 assert.match(weeks[1].children[0].text,/2027.*1 fuerza \/ 1 Running/);
 const first=weeks[0].children[1].children;assert.equal(weeks[1].children[1].children.length,0);
 weeks[0].ontoggle();assert.equal(weeks[0].children[1].children,first);assert.equal(first.length,4);
 weeks[1].open=true;weeks[1].ontoggle();const second=weeks[1].children[1].children;
 assert.deepEqual(first.map(x=>x.children[0].dateTime),['2026-12-29','2026-12-30','2026-12-31','2027-01-02']);
 assert.equal(second.length,1);assert.equal(second[0].children[0].dateTime,'2027-01-05');
 assert.match(second[0].children[1],/Fuerza.*Torso.*Running.*20 min/);
 weeks[1].ontoggle();assert.equal(weeks[1].children[1].children,second);assert.equal(second.length,1);
 weeks[1].open=false;weeks[1].ontoggle();assert.equal(weeks[1].children[1].children.length,0);assert.equal(weeks[0].children[1].children,first);
 weeks[1].open=true;weeks[1].ontoggle();assert.deepEqual(weeks[1].children[1].children,second);
 weeks[0].open=false;weeks[0].ontoggle();assert.equal(weeks[0].children[1].children.length,0);weeks[0].open=true;weeks[0].ontoggle();assert.deepEqual(weeks[0].children[1].children,first);
 assert.equal(JSON.stringify([training,run]),original);
 const empty=n('div');new Function('n','preview','O',source.slice(start,end)+';return showHybridWeeks;')(n,empty,O)({config:{start:'2027-01-01',end:'2027-01-01'},templates:[]},{rows:[]});
 assert.equal(empty.children[0].children.filter(x=>x.tag==='details').length,0);
 const longTraining={config:{start:'2026-10-05',end:'2027-01-02'},templates:[{weekday:1,routine:{name:'Torso'}},{weekday:3,routine:{name:'Piernas'}}]},longRun={rows:Array.from({length:12},(_,i)=>({day:O.add('2026-10-09',i*7),type:'Rodaje suave',minutes:30}))};
 const large=n('div');new Function('n','preview','O',source.slice(start,end)+';return showHybridWeeks;')(n,large,O)(longTraining,longRun);
 const all=large.children[0].children.filter(x=>x.tag==='details');assert.equal(all.length,13);assert.equal(all.reduce((sum,w)=>sum+w.children[1].children.length,0),3);
 const dates=[];for(const w of all){w.open=true;w.ontoggle();dates.push(...w.children[1].children.map(li=>li.children[0].dateTime));w.open=false;w.ontoggle();assert.equal(w.children[1].children.length,0);}
 assert.equal(dates.length,38);assert.equal(new Set(dates).size,38);assert.deepEqual(dates,[...dates].sort());
}

testHybridPreview(readFileSync(new URL('../src/onboard1176-ui.js',import.meta.url),'utf8'));
console.log('Hybrid weekly preview: explicit planned sessions, counts, partial weeks, year boundary, same-day labels and no mutation PASS');

function testOnboardMobileFields(source,assert){
 const start=source.indexOf('const field='),end=source.indexOf('let flight=',start);
 assert.ok(start>=0&&end>start);
 const n=(tag,text)=>({tag,text,attrs:{},events:{},add(o){(this.options??=[]).push(o)},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},addEventListener(k,v){this.events[k]=v}});
 const field=new Function('n','Option',source.slice(start,end)+'return field;')(n,function(label,value){this.label=label;this.value=value});
 const parent={children:[],append(...x){this.children.push(...x)}};
 for(const id of ['distance','time']){const x=field(parent,id,'Cantidad','number');assert.equal(x.inputMode,'decimal');assert.equal(x.step,'any');assert.equal(x.value,'')}
 for(const id of ['strengthMinutes','weekly','longest','available','kcal','protein','fat','share0','share3']){const x=field(parent,id,'Cantidad','number');assert.equal(x.inputMode,'numeric');assert.equal(x.step,'1')}
 const date=field(parent,'start','Inicio','date','2026-12-07');assert.equal(date.value,'2026-12-07');assert.equal(date.inputMode,undefined);
 assert.equal(field(parent,'mode','Entrenamiento','select','Solo meta',['Solo meta','Fuerza']).options.length,2);
 assert.equal(field(parent,'sd1','Lunes','checkbox').type,'checkbox');assert.equal(parent.children[0].htmlFor,'ob1176-distance');const x=parent.children[1],error=parent.children[2];assert.equal(x.attrs['aria-describedby'],error.id);x.numericFeedback('Error');assert.equal(error.hidden,false);assert.equal(x.attrs['aria-invalid'],'true');x.events.input();assert.equal(error.hidden,true);assert.equal(x.attrs['aria-invalid'],undefined);
}

testOnboardMobileFields(readFileSync(new URL('../src/onboard1176-ui.js',import.meta.url),'utf8'),assert);
console.log('Onboarding: mobile decimal and integer keyboard hints, native controls and labels PASS');


function testOnboardRunningQuantitiesV12(source,assert){
 const start=source.indexOf('function onboardNumericError('),end=source.indexOf('function input(){',start);
 assert.ok(start>=0&&end>start);
 const read=new Function(source.slice(start,end)+'return readOnboardRunningV12;')();
 const section={open:false},input=(value,badInput=false)=>({value,validity:{badInput},numericFeedback(v){this.error=v},closest:()=>section,focus(){this.focused=true}});
 const quantity=(km,min)=>read(input(km),input(min));
 assert.deepEqual(quantity('10','50'),{distanceM:10000,targetSeconds:3000});
 assert.deepEqual(quantity('0',''),{distanceM:0,targetSeconds:null});
 assert.deepEqual(quantity('200','10080'),{distanceM:200000,targetSeconds:604800});
 assert.deepEqual(quantity('21.0975','90.5'),{distanceM:21098,targetSeconds:5430});
 for(const km of ['200.0001','-0.0001','','Infinity','NaN'])assert.throws(()=>quantity(km,'50'));
 for(const min of ['10080.001','0.999','0','-1','Infinity','NaN'])assert.throws(()=>quantity('10',min));
 assert.throws(()=>read(input('10'),input('',true)));
 const bad=input('',true);assert.throws(()=>read(bad,input('50')));assert.ok(bad.focused);assert.ok(section.open);assert.match(bad.error,/Revisá la distancia/);bad.value='10';bad.validity.badInput=false;read(bad,input('50'));assert.equal(bad.error,'');
 assert.ok(source.includes('running:r?{...readOnboardRunningV12(distance,time),'));
}
testOnboardRunningQuantitiesV12(readFileSync(new URL('../src/onboard1176-ui.js',import.meta.url),'utf8'),assert);
console.log('Onboarding Running: raw bounds before conversion, malformed optional input and legitimate zero PASS');


// UX-017: real presentation and input functions, preserving drafts and native review contract.
function testOnboardSections(source,assert){
 const from=source.indexOf('function syncOnboardSections('),to=source.indexOf("const preview=n('div');",from);
 const a=source.indexOf('function onboardNumericError('),z=source.indexOf('function busy()',a);
 assert.ok(from>=0&&to>from&&a>=0&&z>a);
 const f=(value='',checked=false)=>({value,checked,hidden:false,open:false,textContent:'',validity:{badInput:false}});
 const controls={mode:f('Solo meta'),kind:f('Hábitos'),strength:f(),run:f(),blockDates:f(),nutritionFields:f(),action:f('Sin estrategia'),nutritionActionHelp:f(),modeHelp:f(),title:f('Meta propia'),target:f(''),motivation:f(''),start:f('2026-12-07'),deadline:f(''),end:f('2027-01-03'),primary:f('',false),personal:f('',false),name:f('Mi plan'),objective:f('Bienestar general'),equipment:f('Mancuernas y banco'),strengthMinutes:f('45'),distance:f('10'),time:f('50'),weekly:f('90'),longest:f('40'),available:f('45'),level:f('Habitual'),surface:f('Exterior'),progress:f('',false),symptoms:f('Sin síntomas preocupantes'),kcal:f('2200'),protein:f('120'),fat:f('70'),nutKind:f('Rendimiento deportivo'),shares:[f('20'),f('30'),f('20'),f('30')]};
 const api=new Function(...Object.keys(controls),'value','num','strengthDays','runningDays',source.slice(from,to)+source.slice(a,z)+'return {syncOnboardSections,input};')(...Object.values(controls),x=>x.value.trim(),x=>x.value===''?NaN:Number(x.value),()=>[1,4],()=>[3,6]);
 const c=controls,update=()=>api.syncOnboardSections(true);
 assert.equal(c.strength.hidden,true);assert.equal(c.run.hidden,true);assert.equal(c.blockDates.hidden,true);assert.equal(c.nutritionFields.hidden,true);assert.match(c.nutritionActionHelp.textContent,/No hace falta/);
 let raw=api.input();assert.equal(raw.strength,null);assert.equal(raw.running,null);assert.equal(raw.nutrition,null);assert.equal(raw.goal.title,'Meta propia');
 c.mode.value='Fuerza';update();assert.equal(c.strength.hidden,false);assert.equal(c.strength.open,true);assert.equal(c.run.hidden,true);assert.equal(c.blockDates.hidden,false);assert.equal(api.input().strength.config.minutes,45);assert.equal(api.input().running,null);
 c.mode.value='Running';update();assert.equal(c.strength.hidden,true);assert.equal(c.run.hidden,false);assert.equal(c.run.open,true);assert.match(c.modeHelp.textContent,/meta de tipo Running/);assert.equal(api.input().running.distanceM,10000);assert.equal(api.input().strength,null);
 c.kind.value='Running';update();assert.ok(!c.modeHelp.textContent.includes('meta de tipo Running'));
 c.mode.value='Híbrido';update();assert.equal(c.strength.hidden,false);assert.equal(c.run.hidden,false);assert.match(c.modeHelp.textContent,/días diferentes/);assert.equal(api.input().strength.config.minutes,45);assert.equal(api.input().running.targetSeconds,3000);
 c.strength.open=false;update();assert.equal(c.strength.open,false);
 c.action.value='Guardar';update();assert.match(c.nutritionActionHelp.textContent,/sin aplicarla ahora/);assert.equal(c.nutritionFields.hidden,false);assert.equal(api.input().nutrition.apply,false);assert.equal(api.input().nutrition.plan.calories,2200);
 c.action.value='Sin estrategia';c.mode.value='Solo meta';update();raw=api.input();assert.equal(raw.nutrition,null);assert.equal(raw.strength,null);assert.equal(raw.running,null);assert.equal(c.nutritionFields.hidden,true);assert.equal(c.blockDates.hidden,true);
 c.mode.value='Híbrido';c.action.value='Guardar y aplicar';update();assert.match(c.nutritionActionHelp.textContent,/aplicala.*al confirmar/);assert.equal(api.input().nutrition.apply,true);assert.equal(api.input().strength.config.minutes,45);assert.equal(api.input().running.distanceM,10000);assert.equal(c.kcal.value,'2200');c.kcal.value='1199';assert.throws(()=>api.input());c.kcal.value='2200';c.strengthMinutes.value='30.5';assert.throws(()=>api.input());c.strengthMinutes.value='30';c.weekly.value='0';assert.equal(api.input().running.weeklyMinutes,0);c.weekly.validity.badInput=true;assert.throws(()=>api.input());c.weekly.validity.badInput=false;c.action.value='Sin estrategia';c.kcal.value='';assert.equal(api.input().nutrition,null);c.mode.value='Solo meta';c.strengthMinutes.value='';assert.equal(api.input().strength,null);
 assert.ok(source.includes("syncOnboardSections(true);if(action.value!=='Sin estrategia')nutrition.open=true;panel.open=true;"));
 assert.ok(source.includes("if(e.target===mode||e.target===action||e.target===kind)syncOnboardSections(e.target===mode)"));
}
testOnboardSections(readFileSync(new URL('../src/onboard1176-ui.js',import.meta.url),'utf8'),assert);
