import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {seedGym,applyGym,validateGym,cardioChoice84V12,sessionMetrics,plates,availableWarmupsV12} from '../dist/assets/v11.42/gym84.mjs';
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

import {plates as originalPlates} from '../../../../gym84.mjs';

function testPlateInventoryV12(plates,old,patchedLab,assert,availableWarmupsV12){
 for(const [target,bar,discs] of [[60,20,[25,20,15,10,5,2.5,1.25]],[72.25,20,[10,5,1.25]],[20,20,[]],[97,15,[5,2.5,1.25]]])assert.deepEqual(plates(target,bar,discs),old(target,bar,discs));
 const before=[20,10,5],counts=[2,2,4],snapshot=JSON.stringify([before,counts]);
 assert.deepEqual(plates(100,20,before,counts),{perSide:[20,10,5,5],actual:100,exact:true,short:0});
 assert.deepEqual(plates(100,20,[20,10,5],[1,2,2]),{perSide:[10,5],actual:50,exact:false,short:50});
 assert.deepEqual(plates(50,20,[15,10,5],[0,2,2]),{perSide:[10,5],actual:50,exact:true,short:0});
 assert.deepEqual(plates(21.25,20,[.25],[8]),{perSide:[.25,.25],actual:21,exact:false,short:.25});
 assert.deepEqual(plates(60,20,[],[]),{perSide:[],actual:20,exact:false,short:40});
 assert.equal(JSON.stringify([before,counts]),snapshot);
 for(const args of [[40,20,[10],[1.5]],[40,20,[10],[-1]],[40,20,[10],[]],[40,20,[10,10],[2,2]],[40,20,[10],[4001]],[10,20,[10],[2]],[40,20,[.1],[2]],[40,20,[10],null]])assert.throws(()=>plates(...args));
 for(let a=0;a<=3;a++)for(let b=0;b<=3;b++)for(let c=0;c<=3;c++)for(let target=20;target<=45;target+=2.5){
  let best=20,min=0;for(let x=0;x<=Math.floor(a/2);x++)for(let y=0;y<=Math.floor(b/2);y++)for(let z=0;z<=Math.floor(c/2);z++){const total=20+2*(5*x+2.5*y+1.25*z),n=x+y+z;if(total<=target&&(total>best||total===best&&n<min)){best=total;min=n}}
  const r=plates(target,20,[5,2.5,1.25],[a,b,c]);assert.equal(r.actual,best);assert.equal(r.perSide.length,min);
 }
 const start=patchedLab.indexOf('function toolPanel(){'),end=patchedLab.indexOf('\nfunction ',start+1);
 assert.ok(start>=0&&end>start);
 const nodes={},input=(name,value)=>nodes[name]={value:String(value),validity:{badInput:false}},sel=(name,options,value)=>nodes[name]={value},elem=(tag,text='')=>({tag,textContent:text,children:[],append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},setAttribute(k,v){this[k]=v}}),field=(label,control)=>({label,control}),button=(label,click)=>({label,click}),card=(title,...parts)=>({title,parts}),grid=(...parts)=>({parts});
 const panel=new Function('input','sel','elem','field','button','card','grid','plates','availableWarmupsV12',patchedLab.slice(start,end)+'\nreturn toolPanel();')(input,sel,elem,field,button,card,grid,plates,availableWarmupsV12);
 const mode=nodes.Disponibilidad,stock=nodes['Cantidad de discos por peso'],unlimited=nodes['Discos disponibles'],out=panel.parts.at(-2),go=panel.parts.find(x=>x.label==='Calcular');
 go.click();assert.match(out.textContent,/total 60 kg/);assert.equal(panel.parts[3].hidden,true);assert.match(panel.parts.at(-1).textContent,/Ingresá los pesos de los discos que tenés/);
 mode.value='limited';mode.onchange();assert.equal(out.textContent,'');assert.equal(panel.parts[2].hidden,true);assert.equal(panel.parts[3].hidden,false);assert.match(panel.parts.at(-1).textContent,/contando ambos lados/);
 stock.value='20:1,10:2';go.click();assert.match(out.textContent,/total 40 kg.*faltan 20 kg/);stock.value='20:1';go.click();assert.match(out.textContent,/^Solo la barra, sin discos · total 20 kg/);assert.ok(!out.textContent.includes('Sin discos kg'));
 stock.value='20:2.5';stock.oninput();assert.equal(out.textContent,'');assert.throws(()=>go.click());
 nodes['Carga total'].value='';assert.throws(()=>go.click());
 nodes['Carga total'].value='60';mode.value='unlimited';mode.onchange();unlimited.value='20,10';go.click();assert.match(out.textContent,/total 60 kg/);assert.match(panel.parts.at(-1).textContent,/pares ilimitados/);assert.equal(stock.value,'20:2.5');
}

testPlateInventoryV12(plates,originalPlates,patchedLab,assert,availableWarmupsV12);
console.log('MET-014: finite physical disc inventory, unlimited compatibility, exhaustive oracle, UI invalidation PASS');


function testAvailableWarmupsV12(availableWarmupsV12,plates,patchedLab,assert){
 const weights=[20,10,5,2.5],counts=[2,2,4,4],before=JSON.stringify([weights,counts]);
 let r=availableWarmupsV12(80,20,weights,counts);
 assert.equal(r.working.actual,80);assert.equal(r.reason,'');assert.deepEqual(r.rows.map(x=>x.kg),[30,45,60]);assert.deepEqual(r.rows.map(x=>x.reps),[8,5,3]);
 for(const row of r.rows){assert.ok(row.kg<=row.requested&&row.kg<80);assert.equal(20+2*row.perSide.reduce((a,b)=>a+b,0),row.kg);}
 assert.equal(JSON.stringify([weights,counts]),before);
 r=availableWarmupsV12(60,20,[20],[2]);assert.equal(r.working.exact,true);assert.deepEqual(r.rows.map(x=>x.kg),[20]);assert.equal(r.rows[0].reps,8);
 r=availableWarmupsV12(80,20,[20],[1]);assert.equal(r.reason,'unreachable');assert.equal(r.working.actual,20);assert.deepEqual(r.rows,[]);
 r=availableWarmupsV12(20,20,[],[]);assert.equal(r.reason,'bar-only');assert.deepEqual(r.rows,[]);
 r=availableWarmupsV12(22.5,20,[1.25],[2]);assert.deepEqual(r.rows.map(x=>x.kg),[20]);
 assert.equal(availableWarmupsV12(80,20,[10,5]).working.exact,true);
 for(const args of [[10,20,[5],[2]],[60,20,[20],[-1]],[60,20,[20,20],[2,2]],[60.1,20,[20],[2]]])assert.throws(()=>availableWarmupsV12(...args));
 for(let a=0;a<=4;a++)for(let b=0;b<=4;b++)for(let target=20;target<=80;target+=5){
  const rows=availableWarmupsV12(target,20,[10,2.5],[a,b]);assert.equal(rows.working.actual,plates(target,20,[10,2.5],[a,b]).actual);
  if(!rows.working.exact)assert.equal(rows.rows.length,0);
  else {assert.ok(rows.rows.every((x,i)=>x.kg<target&&x.kg<=x.requested&&(i===0||x.kg>rows.rows[i-1].kg)));for(const row of rows.rows)assert.equal(row.kg,plates(row.requested,20,[10,2.5],[a,b]).actual);}
 }
 const start=patchedLab.indexOf('function toolPanel(){'),end=patchedLab.indexOf('\nfunction ',start+1),nodes={};
 const input=(name,value)=>nodes[name]={value:String(value),validity:{badInput:false}},sel=(name,options,value)=>nodes[name]={value},elem=(tag,text='')=>({tag,textContent:text,children:[],append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},setAttribute(k,v){this[k]=v}}),field=(label,control)=>({label,control}),button=(label,click)=>({label,click}),card=(title,...parts)=>({title,parts}),grid=(...parts)=>({parts});
 let plateCalls=0,warmupCalls=0;
 const panel=new Function('input','sel','elem','field','button','card','grid','plates','availableWarmupsV12',patchedLab.slice(start,end)+'\nreturn toolPanel();')(input,sel,elem,field,button,card,grid,(...args)=>{plateCalls++;return plates(...args)},(...args)=>{warmupCalls++;return availableWarmupsV12(...args)});
 const query=panel.parts.find(x=>x.label==='Consultar aproximaciones'),result=panel.parts.at(-3);
 nodes['Carga total'].value='80';nodes.Disponibilidad.value='limited';nodes.Disponibilidad.onchange();nodes['Cantidad de discos por peso'].value='20:2,10:2,5:4,2.5:4';
 query.click();assert.equal(plateCalls,0);assert.equal(warmupCalls,1);assert.match(panel.parts.at(-2).textContent,/total 80 kg/);assert.ok(result.children.some(x=>x.textContent.includes('45 kg × 5')&&x.textContent.includes('kg por lado')));assert.ok(result.children.some(x=>x.textContent.includes('no agrega series')));
 nodes['Cantidad de discos por peso'].value='20:1';nodes['Cantidad de discos por peso'].oninput();assert.equal(result.children.length,0);query.click();assert.equal(plateCalls,0);assert.equal(warmupCalls,2);assert.match(panel.parts.at(-2).textContent,/total 20 kg.*faltan 60 kg/);assert.ok(result.children.some(x=>x.textContent.includes('no es alcanzable')));
 panel.parts.find(x=>x.label==='Calcular').click();assert.equal(plateCalls,1);assert.equal(warmupCalls,2);assert.equal(result.children.length,0);
}
testAvailableWarmupsV12(availableWarmupsV12,plates,patchedLab,assert);
console.log('MET-023: native warmups with attainable symmetric loads, no duplicate steps, no automatic write PASS');
