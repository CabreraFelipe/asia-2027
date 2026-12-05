import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {seedGym,applyGym,validateGym,cardioChoice84V12,sessionMetrics} from '../dist/assets/v11.42/gym84.mjs';
import {patchProCoreV12,patchProLabV12,patchHistoricalGymEstimateV12} from './patch-pro-cardio-v12.mjs';
import {reconcileGym1165} from '../dist/assets/v11.42/staging/source/V11.42-INTEGRACION/src/recovery-apply1162.mjs';
const date='2027-04-05',now=Date.parse(date+'T12:00:00Z'),seed=seedGym(),copy=structuredClone;
const r={...copy(seed.routines[0]),id:'test-routine-cardio',name:'Fuerza y cardio',cardioPlanV12:'before'};
let state=applyGym(seed,{type:'routine',routine:r},now);
const other=applyGym(state,{type:'routine',routine:{...r,id:'test-no-cardio',cardioPlanV12:'none'}},now);
assert.deepEqual(cardioChoice84V12(other,r.id,date),{eligible:false,order:'none'});
const start=(x,order)=>applyGym(x,{type:'start',id:'test-session',date,routineId:r.id,...(order===undefined?{}:{cardioOrderV12:order})},now);
assert.throws(()=>start(other,'before'));assert.ok(!Object.hasOwn(start(other).active,'cardioV12'));
const original=applyGym(seed,{type:'start',id:'original-test',date,routineId:seed.routines[0].id},now);
assert.ok(!Object.hasOwn(original.active,'cardioV12'));
state=applyGym(state,{type:'plan',id:'test-plan',date,routineId:r.id},now);
assert.deepEqual(cardioChoice84V12(state,r.id,date),{eligible:true,order:'before'});
assert.deepEqual(cardioChoice84V12(state,r.id,'2027-04-06'),{eligible:false,order:'none'});
const plannedNone=applyGym(other,{type:'plan',id:'none-plan',date,routineId:'test-no-cardio'},now);
assert.deepEqual(cardioChoice84V12(plannedNone,'test-no-cardio',date),{eligible:false,order:'none'});
assert.throws(()=>applyGym(plannedNone,{type:'start',id:'invalid-choice',date,routineId:'test-no-cardio',cardioOrderV12:'after'},now));
const baseline=JSON.stringify(state);
const set=(x)=>applyGym(x,{type:'set',entryId:x.active.entries[0].id,index:0,values:{kg:25,reps:8,done:true}},now+2000);
const finish=x=>applyGym(x,{type:'finish'},now+10000);
const record=(x,minutes)=>applyGym(x,{type:'cardioRecordV12',minutes},now+1000);
let before=start(state);assert.deepEqual(before.active.cardioV12,{order:'before',phase:'cardio',minutes:null});assert.throws(()=>set(before));assert.throws(()=>finish(before));assert.throws(()=>applyGym(before,{type:'rest',seconds:60},now));assert.throws(()=>record(before,0));assert.throws(()=>record(before,361));assert.throws(()=>record(before,undefined));
before=record(before,12);assert.equal(before.active.cardioV12.phase,'strength');assert.throws(()=>record(before,13));before=finish(set(before));assert.equal(before.sessions[0].cardioV12.minutes,12);assert.equal(before.sessions[0].cardioV12.order,'before');assert.equal(sessionMetrics(before.sessions[0]).sets,1);
let after=start(state,'after');assert.equal(after.active.cardioV12.phase,'strength');assert.throws(()=>record(after,10));assert.throws(()=>applyGym(after,{type:'cardioBeginV12'},now));after=set(after);assert.throws(()=>finish(after));assert.ok(after.rest.end>0);after=applyGym(after,{type:'cardioBeginV12'},now+3000);assert.deepEqual(after.rest,{end:0,paused:0});assert.throws(()=>set(after));assert.throws(()=>finish(after));after=record(after,18);assert.equal(after.active.cardioV12.phase,'close');after=finish(after);assert.equal(after.sessions[0].cardioV12.minutes,18);
let none=start(state,'none');assert.deepEqual(none.active.cardioV12,{order:'none',phase:'strength',minutes:null});none=finish(set(none));assert.equal(none.sessions[0].cardioV12.minutes,null);
let skipped=record(start(state),null);skipped=finish(set(skipped));assert.equal(skipped.sessions[0].cardioV12.minutes,null);assert.equal(skipped.sessions[0].cardioV12.order,'before');
const discarded=applyGym(start(state),{type:'discard'},now);assert.deepEqual(discarded,state);
assert.equal(JSON.stringify(state),baseline);assert.equal(state.routines.at(-1).cardioPlanV12,'before');assert.equal(start(state).active.cardioV12.order,'before');
const ambiguous=applyGym(state,{type:'plan',id:'another-plan',date,routineId:r.id},now);assert.throws(()=>start(ambiguous));
for(const bad of [null,'sometimes',true])assert.throws(()=>applyGym(state,{type:'routine',routine:{...r,cardioPlanV12:bad}},now));
for(const change of [{minutes:0},{minutes:361},{phase:'cardio'},{order:'none'},{extra:1}]){
 const invalid=copy(before);Object.assign(invalid.sessions[0].cardioV12,change);assert.throws(()=>validateGym(invalid));
}
assert.deepEqual(validateGym(copy(seed)),seed);assert.deepEqual(validateGym(copy(before)),before);
const merged=reconcileGym1165(state,before,state);assert.deepEqual(merged.conflicts,[]);assert.equal(merged.value.sessions[0].cardioV12.minutes,12);assert.equal(merged.value.routines.at(-1).cardioPlanV12,'before');
const root=readFileSync('gym84.mjs','utf8'),lab=readFileSync('gym84_lab.mjs','utf8');
for(const prefix of ['../dist/assets/v11.42/','../dist/assets/v11.42/diary/','../dist/server/']){
 assert.equal(readFileSync(new URL(prefix+'gym84.mjs',import.meta.url),'utf8'),patchProCoreV12(root));const expectedLab=patchProLabV12(lab);assert.equal(readFileSync(new URL(prefix+'gym84_lab.mjs',import.meta.url),'utf8'),prefix.endsWith('/diary/')?patchHistoricalGymEstimateV12(expectedLab):expectedLab);
}
console.log('Gym84 cardio: routine defaults, planned day only, per-session override, order gates, actual minutes, no fictional logs, legacy/recovery and packaged parity PASS');

// Exercise the actual candidate session renderer's selection branch with
// synthetic element objects. This is not a browser or persistence test.
const patchedLab=patchProLabV12(lab);
const startAt=patchedLab.indexOf('function session(){'),endAt=patchedLab.indexOf('const s=state.active,p=card(',startAt);
assert.ok(startAt>=0&&endAt>startAt);
const selectionSource=patchedLab.slice(startAt,endAt)+'}';
function selectionFixture(gym,initialDate,initialRoutine=r.id){
 const actions=[];let renders=0;
 const sel=(name,opts,value)=>({name,value:opts.some(([v])=>v===value)?value:''});
 const input=(name,value)=>({name,value});
 const elem=(tag,text)=>({tag,text});
 const field=(label,control)=>({label,control});
 const button=(label,click)=>({label,click,disabled:false});
 const card=(title,...parts)=>({title,parts});
 const factory=new Function('state','selected','when','sel','input','elem','field','button','card','cardioChoice84V12','render','commit','uid',selectionSource+';return session();');
 const panel=factory(gym,initialRoutine,initialDate,sel,input,elem,field,button,card,cardioChoice84V12,()=>renders++,c=>actions.push(c),()=> 'synthetic-ui-id');
 const start=panel.parts.find(p=>p.label==='Iniciar sesión');
 return {panel,start,actions,renders:()=>renders,field:label=>panel.parts.find(p=>p.label===label)?.control};
}
const emptyDate=selectionFixture(state,'');
assert.equal(emptyDate.start.disabled,true);
assert.equal(emptyDate.field('Cardio previsto · cambiar solo hoy'),undefined);
assert.throws(()=>emptyDate.start.click(),/válidas/);
emptyDate.field('Fecha').value=date;emptyDate.field('Fecha').onchange();
assert.equal(emptyDate.renders(),1);assert.deepEqual(emptyDate.actions,[]);
const duplicate=selectionFixture(ambiguous,date);
assert.equal(duplicate.start.disabled,true);
assert.ok(duplicate.panel.parts.some(p=>p.text?.includes('varias planificaciones')));
assert.throws(()=>duplicate.start.click(),/varias planificaciones/);
const missingRoutine=selectionFixture(state,date,'missing-routine');
assert.equal(missingRoutine.start.disabled,true);
const normal=selectionFixture(state,date);
assert.equal(normal.start.disabled,false);
assert.equal(normal.field('Cardio previsto · cambiar solo hoy').value,'before');
normal.field('Cardio previsto · cambiar solo hoy').value='after';normal.start.click();
assert.deepEqual(normal.actions,[{type:'start',id:'synthetic-ui-id',routineId:r.id,date,cardioOrderV12:'after'}]);
const unplanned=selectionFixture(state,'2027-04-06');
assert.equal(unplanned.start.disabled,false);
assert.equal(unplanned.field('Cardio previsto · cambiar solo hoy'),undefined);
unplanned.start.click();assert.equal(Object.hasOwn(unplanned.actions[0],'cardioOrderV12'),false);
console.log('Gym PRO selection renderer: empty date, missing routine, duplicate plan, explicit override and unplanned date PASS');

 // Comparison is read-only; exercise the actual patched renderer without DOM.
const comparisonStart=patchedLab.indexOf("const all=[...hist.sessions.map("),comparisonEnd=patchedLab.indexOf("p.append(elem('p',`${hist.pro.length}",comparisonStart);
assert.ok(comparisonStart>=0&&comparisonEnd>comparisonStart);
const comparisonSource=patchedLab.slice(comparisonStart,comparisonEnd);
function comparisonFixture(hist){
 const parts=[],p={append:(...x)=>parts.push(...x)},sel=(name,opts,value)=>({name,opts,value}),elem=(tag,text)=>({tag,textContent:text||'',setAttribute(k,v){this[k]=v}}),field=(label,control)=>({label,control}),button=(label,click)=>({label,click});
 let called=0;
 const compare=(a,b,id)=>{called++;return {a:{sets:a.entries.length},b:{sets:b.entries.length},sets:1,reps:2,externalVolume:30}};
 new Function('hist','p','sel','elem','field','button','compare','selectedEx','selectedCompareA','selectedCompareB',comparisonSource)(hist,p,sel,elem,field,button,compare,'exercise','','');
 return {a:parts[0].control,b:parts[1].control,click:parts[2].click,out:parts[3],calls:()=>called};
}
const compareSession=(id,date,routineId='routine')=>({id,date,routineId,name:id,entries:[{}]});
const cmp=comparisonFixture({sessions:[compareSession('same-id','2026-11-01')],pro:[compareSession('same-id','2026-11-01'),compareSession('later','2026-11-02')]});
assert.equal(cmp.a.opts.length,3);
assert.equal(new Set(cmp.a.opts.map(o=>o[0])).size,3);
assert.equal(cmp.out.role,'status');
cmp.click();assert.match(cmp.out.textContent,/Cambio:/);assert.equal(cmp.calls(),1);
cmp.b.value=cmp.a.value;cmp.b.onchange();assert.equal(cmp.out.textContent,'');cmp.click();assert.match(cmp.out.textContent,/dos sesiones diferentes/);assert.equal(cmp.calls(),1);
cmp.a.value='PRO:later';cmp.b.value='V6:same-id';cmp.a.onchange();assert.equal(cmp.out.textContent,'');cmp.click();assert.match(cmp.out.textContent,/fecha anterior/);assert.equal(cmp.calls(),1);
cmp.a.value='V6:same-id';cmp.b.value='PRO:same-id';cmp.click();assert.match(cmp.out.textContent,/Posible coincidencia/);assert.equal(cmp.calls(),1);
cmp.b.value='missing';cmp.click();assert.match(cmp.out.textContent,/dos sesiones diferentes/);assert.equal(cmp.calls(),1);
const sameDayCmp=comparisonFixture({sessions:[],pro:[compareSession('a','2026-11-01'),compareSession('b','2026-11-01')]});
sameDayCmp.click();assert.match(sameDayCmp.out.textContent,/mismo día/);assert.equal(sameDayCmp.calls(),1);
console.log('Gym history compare: source-qualified IDs, same session, reverse dates, stale result, potential overlap and same-day wording PASS');
