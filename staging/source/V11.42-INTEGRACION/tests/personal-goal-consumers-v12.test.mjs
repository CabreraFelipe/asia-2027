import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {inspectLegacy88} from '../dist/assets/v11.42/migration88.mjs';
import '../dist/assets/v11.42/goals11993.js';
const validate=globalThis.asiaGoals101.validate,policy=globalThis.asiaPersonalGoalPolicyV12,core=globalThis.asiaCore105;
const day='2027-05-10',id='goal-'+'a'.repeat(32),g={id,title:'Meta personal',kind:'Peso corporal',target:'83,5 kg',motivation:'',start:'2027-04-01',deadline:'2027-06-30',status:'Activa',closedOn:'',result:''};
const settings={goals101:{version:2,primary:id,items:[g]}};
const other={goals101:{version:2,primary:id,items:[{...g,target:'61 kg',deadline:''}]}};
const no={goals101:{version:2,primary:'',items:[]}};
assert.equal(policy.policy(no,validate,day).weight,null);assert.equal(policy.policy(settings,validate,day).weight.kg,83.5);assert.equal(policy.policy(other,validate,day).weight.kg,61);assert.equal(policy.policy(other,validate,day).weight.deadline,null);
assert.equal(policy.policy({goals101:{...settings.goals101,items:[{...g,kind:'Running',target:'10 km'}]}},validate,day).weight,null);
assert.equal(policy.policy({goals101:{...settings.goals101,items:[{...g,target:'peso saludable'}]}},validate,day).weight,null);
assert.equal(policy.reviewWeek(day,day),true);assert.equal(policy.reviewWeek('2027-05-11',day),false);assert.equal(policy.reviewWeek('2027-05-17',day),false);
const d={body:{},work:{},diet:{[day]:{weeklyReview896:{priority:'Mantener hábitos',note:'Semana personal'}}},settings:no};inspectLegacy88(d);
const invalid=structuredClone(d);invalid.diet={'2027-05-11':d.diet[day]};assert.throws(()=>inspectLegacy88(invalid));
const dir=new URL('../dist/assets/v11.42/diary/',import.meta.url);
const ctx={asiaCore105:core,asiaPersonalGoalPolicyV12:policy,module:{exports:{}}};runInNewContext(readFileSync(new URL('progress818.js',dir),'utf8'),ctx);const progress=ctx.module.exports;
const week=progress.weekly887({settings:no,body:{'2027-05-09':{weight:83}},work:{},diet:{}},day,day,()=>null);
assert.equal(week.current.report.weight.value,83);assert.equal(week.current.outside,7);assert.equal(week.current.eligible,0);assert.equal(week.current.evaluated,0);assert.equal(week.current.vacation,0);
ctx.module={exports:{}};runInNewContext(readFileSync(new URL('features896.js',dir),'utf8'),ctx);const features=ctx.module.exports;
const milestones=features.milestones({settings:no,body:{'2027-05-09':{weight:83}},work:{},diet:{}},day);
assert.ok(milestones.some(x=>x.title==='Primer pesaje'&&x.date==='2027-05-09'));assert.ok(!milestones.some(x=>/viaje|Regreso al programa|72 kg/.test(x.title)));
const sim=readFileSync(new URL('simulator825.js',dir),'utf8');assert.match(sim,/goal:p\.weight\.kg/);assert.ok(!sim.includes('Explorá escenarios hipotéticos hacia los 72 kg'));assert.ok(!sim.includes('chart(out,h,r,today);'));
console.log('Personal goals: account-specific targets, dates, weekly validation and recorded milestones PASS');

const readCoach=readFileSync(new URL('coach.js',dir),'utf8');
assert.ok(!readCoach.includes('target_kg:72'));assert.match(readCoach,/goalPolicy\.weight\?\.kg/);assert.match(readCoach,/legacyScenario\)return \{ok:false/);
const emptyGoals=policy.coachGoals(no,{calories:2000,protein:150,steps:8000,training:'maintain'},{configuredNutritionV12:()=>false,configuredStepsV12:()=>false});
assert.equal(emptyGoals.calories,null);assert.equal(emptyGoals.protein,null);assert.equal(emptyGoals.steps,null);
ctx.module={exports:{}};runInNewContext(readFileSync(new URL('coach89.js',dir),'utf8'),ctx);
const guidance=ctx.module.exports.guidance;const ownGuidance=guidance({today:'2027-05-10',reference:false,slot:4,routine:'Fuerza personal'});
assert.match(ownGuidance.training,/Fuerza personal: sesión prevista/);assert.ok(!ownGuidance.training.includes('fecha final'));
const winter=guidance({today:'2026-12-27',reference:false,slot:4,routine:'Rutina propia'});assert.match(winter.training,/Rutina propia/);assert.ok(!winter.training.includes('Vacaciones'));
const original=guidance({today:'2026-12-27',slot:0,routine:'Rutina anterior'});assert.match(original.training,/Vacaciones/);
ctx.module={exports:{}};runInNewContext(readFileSync(new URL('adaptive823.js',dir),'utf8'),ctx);
const ownNutrition=ctx.module.exports.nutrition({settings:no,body:{},diet:{}},day,emptyGoals);
assert.equal(ownNutrition.target,null);assert.equal(ownNutrition.sufficient,false);assert.equal(ownNutrition.recent.adherent,null);
console.log('Personal Coach: explicit nutrition, own weight target, daily guidance and descriptive nutrition PASS');

// Personal presentation must not imply the reference programme or a fixed target.
assert.match(policy.bodyGoalText(settings,validate,day),/83,5 kg.*2027-06-30/);
assert.match(policy.bodyGoalText(other,validate,day),/61 kg.*sin fecha límite/);
assert.match(policy.bodyGoalText(no,validate,day),/sin objetivo de peso predefinido/);
assert.ok(!policy.bodyGoalText(undefined,validate,day).includes('72 kg'));
const training=readFileSync(new URL('training102.js',dir),'utf8'),progressUI=readFileSync(new URL('progress54.js',dir),'utf8');
assert.ok(training.includes("if(schedule.usesReference(data.settings))list.append(n('p','Asia 2027 · programa original, conservado.'))"));
assert.ok(training.includes('Todavía no guardaste programas de entrenamiento.'));
assert.ok(progressUI.includes("data.settings?.goals101?.version===1?'asia-2027-informe-':'metele-informe-'"));
assert.ok(progressUI.includes("data.settings?.goals101?.version===1?' · '+w.vacation+' días de vacaciones':''"));
const html=readFileSync(new URL('index.html',dir),'utf8');
assert.ok(html.includes('asiaPersonalGoalPolicyV12?.bodyGoalText(data.settings,window.asiaExtras830.goals101,today)'));
console.log('Personal body target, programme labels and progress exports PASS');

function plateFixture(source){
 const begin=source.indexOf("el('plate880').onchange=()=>"),end=source.indexOf('\nfunction goalSnapshot880',begin);
 assert.ok(begin>=0&&end>begin);
 class E{constructor(tag,text=''){this.tag=tag;this.textContent=text;this.children=[];this.value='';this.validity={badInput:false};this.disabled=false}append(...x){this.children.push(...x)}replaceChildren(){this.children=[]}contains(x){return this===x||this.children.some(y=>y.contains(x))}}
 const plate=new E('select'),root=new E('div'),el=id=>id==='plate880'?plate:root;
 let day='2026-12-05',meal='Almuerzo',rows=[],writes=0,errors=[];
 const node=(t,v)=>new E(t,v),btn=(t,f)=>Object.assign(new E('button',t),{click:f});
 const run=new Function('el','plates880','selected','getMeal','guide880','food880','node','btn','entry880','num','rules817','fmt','macroText901','tryMeal880','saveRows880','raw817',source.slice(begin,end).replaceAll('meal880','getMeal()'));
 run(el,[['A'],['B']],()=>day,()=>meal,()=>({message:'Referencia',rows:[['a',100],['b',50]]}),{a:{name:'A',unit:'g'},b:{name:'B',unit:'g'}},node,btn,(id,q)=>({id,q,kcal:q,protein:q/10}),(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b,{total:a=>({kcal:a.reduce((s,x)=>s+x.kcal,0),protein:a.reduce((s,x)=>s+x.protein,0)})},String,()=>'',f=>{try{f()}catch(e){errors.push(e.message)}},x=>{rows=x;writes++;return true},()=>rows);
 const open=v=>{plate.value=v;plate.onchange();return {inputs:root.children.filter(x=>x.tag==='div').map(x=>x.children[1]),save:root.children.at(-1),sum:root.children.at(-2)}};
 const a=open('0');assert.equal(a.save.disabled,false);
 a.inputs[0].value='';a.inputs[0].oninput();assert.equal(a.save.disabled,true);assert.match(a.sum.textContent,/Revisá/);
 a.save.click();assert.equal(writes,0);
 a.inputs[0].value='100';a.inputs[0].validity.badInput=true;a.inputs[0].oninput();assert.equal(a.save.disabled,true);a.save.click();assert.equal(writes,0);
 a.inputs[0].validity.badInput=false;a.inputs[0].value='0';a.inputs[1].value='0';a.inputs[1].oninput();assert.equal(a.save.disabled,true);a.save.click();assert.equal(writes,0);
 const b=open('1');a.inputs[0].value='100';a.save.click();assert.equal(writes,0);
 b.inputs[0].value='125';b.inputs[1].value='0';b.inputs[0].oninput();assert.equal(b.save.disabled,false);
 meal='Cena';b.save.click();assert.equal(writes,0);meal='Almuerzo';day='2026-12-04';b.save.click();assert.equal(writes,0);day='2026-12-05';
 b.save.click();assert.equal(writes,1);assert.deepEqual(rows,[{id:'a',q:125,kcal:125,protein:12.5}]);b.save.click();assert.equal(writes,1);
 assert.ok(errors.some(x=>x.includes('Cambió la revisión')));
}
plateFixture(readFileSync(new URL('nutrition52.js',dir),'utf8'));
console.log('Meal plate: invalid quantities, stale draft, changed destination and repeated save guard PASS');


function testActivityMilestonesV12(features,Running,Sport,assert,context){
 const today='2027-05-10',goal='goal-'+'a'.repeat(32),pid='sportprofile-'+'b'.repeat(32);
 const goals={version:2,primary:goal,items:[{id:goal,title:'Fútbol',kind:'Rendimiento deportivo',target:'Mejorar',motivation:'',start:'2027-04-30',deadline:'',status:'Activa',closedOn:'',result:''}]};
 context.asiaExtras830={goals101:()=>goals};context.asiaRunning1174=Running;context.asiaSport1177=Sport;
 const diary={settings:{goals101:goals},body:{'2027-05-01':{weight:83}},work:{},diet:{},running1174:Running.empty(),sport1177:Sport.empty()};
 for(let i=0;i<11;i++){const id='run-'+i.toString(16).padStart(32,'0'),day=new Date(Date.parse('2027-04-30')+i*86400000).toISOString().slice(0,10);diary.running1174.sessions[id]={id,day,time:'08:00',mode:'Exterior',type:'Rodaje suave',distanceM:5000,seconds:1800,rpe:null,heartRate:null,elevationM:null,notes:''};}
 const future='run-'+'f'.repeat(32);diary.running1174.sessions[future]={...diary.running1174.sessions['run-'+'0'.repeat(32)],id:future,day:'2027-05-11',distanceM:200000,seconds:72000};
 const prof={id:pid,goalId:goal,created:'2027-04-30',sport:'Fútbol',other:'',position:'Extremo',level:'Habitual',strength:'Habitual',plyometrics:'Habitual',context:'Recreativo',priorities:['Aceleración'],location:'Cancha',surface:'Césped',inventory:['Conos'],minutes:40,symptoms:'Sin síntomas preocupantes',safeSpace:true};
 diary.sport1177=Sport.put(diary.sport1177,'profiles',prof,goals,prof.created);
 diary.sport1177=Sport.put(diary.sport1177,'sessions',{id:'sportsession-'+'c'.repeat(32),profileId:pid,planId:null,day:'2027-05-02',minutes:30,rpe:null,notes:'',completed:[]},goals,today);
 diary.sport1177=Sport.put(diary.sport1177,'metrics',{id:'sportmetric-'+'d'.repeat(32),profileId:pid,day:'2027-05-03',kind:'Sprint 10 m',unit:'s',value:2.1,protocol:'Cronómetro manual',surface:'Césped',side:'No aplica'},goals,today);
 const before=JSON.stringify(diary),events=features.milestones(diary,today),get=t=>events.find(x=>x.title===t);
 assert.equal(get('Primera carrera registrada').date,'2027-04-30');
 assert.equal(get('10 carreras registradas').date,'2027-05-09');
 assert.equal(get('10 km acumulados').date,'2027-05-01');assert.equal(get('50 km acumulados').date,'2027-05-09');
 assert.ok(!get('100 km acumulados'));assert.equal(get('Primera sesión deportiva registrada').date,'2027-05-02');
 assert.equal(get('Primera medición deportiva registrada').date,'2027-05-03');assert.equal(get('Primer pesaje').date,'2027-05-01');
 assert.ok(!events.some(e=>e.date>today));assert.equal(JSON.stringify(diary),before);
 assert.equal(features.milestones({...diary,running1174:{version:2}},today).some(x=>x.title==='Primera carrera registrada'),false);
 assert.equal(features.milestones({settings:{goals101:goals},body:{},work:{},diet:{}},today).length,0);
}
const activityCtx={module:{exports:{}}};
for(const file of ['running1174.js','sport1177.js'])runInNewContext(readFileSync(new URL('../src/'+file,import.meta.url),'utf8'),activityCtx);
runInNewContext(readFileSync(new URL('features896.js',dir),'utf8'),activityCtx);
testActivityMilestonesV12(activityCtx.module.exports,activityCtx.asiaRunning1174,activityCtx.asiaSport1177,assert,activityCtx);
console.log('MET-019 existing timeline: real activity milestones, future exclusion, native validation, no mutation PASS');
