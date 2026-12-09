import {fileURLToPath as meteleLocalFileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {inspectLegacy88,makePortable88,readPortable88} from '../dist/assets/v11.42/migration88.mjs';
import {reconcileDiary1164 as merge} from '../dist/assets/v11.42/staging/source/V11.42-INTEGRACION/src/recovery-apply1162.mjs';
const dir=meteleLocalFileURLToPath(new URL('../dist/assets/v11.42/diary/',import.meta.url)),ctx=createContext({module:{exports:{}}});
for(const n of ['core105.js','extras830.js','gym826.js','schedule829.js'])runInContext(readFileSync(dir+n,'utf8'),ctx);
const A=ctx.asiaSport1177,R=ctx.asiaRunning1174,S=ctx.asiaSchedule829,plain=x=>JSON.parse(JSON.stringify(x)),today='2026-11-26',goal='goal-'+'a'.repeat(32),pid='sportprofile-'+'b'.repeat(32),plan='sportplan-'+'c'.repeat(32),eid='sportevent-'+'d'.repeat(32),sid='sportsession-'+'e'.repeat(32),mid='sportmetric-'+'f'.repeat(32);
const g={version:2,primary:goal,items:[{id:goal,title:'Fútbol',kind:'Rendimiento deportivo',target:'Mejorar',motivation:'',start:today,deadline:'',status:'Activa',closedOn:'',result:''}]},settings={goals101:g,personalCalendar1173:today};
const prof={id:pid,goalId:goal,created:today,sport:'Fútbol',other:'',position:'Extremo',level:'Habitual',strength:'Habitual',plyometrics:'Habitual',context:'Recreativo',priorities:['Aceleración','Cambios de dirección','Equilibrio','Potencia'],location:'Cancha',surface:'Césped',inventory:['Conos','Tapas o discos','Mancuernas'],minutes:40,symptoms:'Sin síntomas preocupantes',safeSpace:true};
const base=plain(A.put(undefined,'profiles',prof,g,today));
assert.equal(base.profiles[pid].sport,'Fútbol');assert.equal(A.catalog.length,24);
const event={id:eid,profileId:pid,day:'2026-12-06',type:'Partido',minutes:90,notes:''};
const withEvent=plain(A.put(base,'events',event,g,today));
const input={profileId:pid,start:'2026-12-01',end:'2026-12-13',days:[2,4],replaces:null};
const p=plain(A.draft(input,withEvent,g,settings,undefined,today,S,R));assert.ok(p.rows.length>0);assert.ok(p.rows.flatMap(r=>r.drills).every(d=>A.find(d.exerciseId).equipment.every(e=>prof.inventory.includes(e))));
const active=plain(A.activate(withEvent,p,plan,g,settings,undefined,today,S,R));assert.deepEqual(active.profiles,base.profiles);assert.deepEqual(active.events,withEvent.events);
assert.throws(()=>A.activate(active,p,plan,g,settings,undefined,today,S,R));
assert.throws(()=>A.draft({...input,days:[0]},withEvent,g,settings,undefined,today,S,R));
assert.throws(()=>A.draft(input,withEvent,g,settings,undefined,today,{planned:()=>1},R));
assert.throws(()=>A.draft(input,withEvent,g,settings,undefined,today,S,{planned:()=>({})}));
assert.throws(()=>A.assertCalendar(active,settings,undefined,{planned:()=>1},R));
const unknown=plain(A.put(undefined,'profiles',{...prof,inventory:null},g,today));assert.ok(A.draft(input,unknown,g,settings,undefined,today,S,R).rows.flatMap(r=>r.drills).every(d=>A.find(d.exerciseId).equipment.length===0&&A.find(d.exerciseId).impact==='baja'));
const blocked=plain(A.put(undefined,'profiles',{...prof,symptoms:'Sí / no estoy seguro'},g,today));assert.throws(()=>A.draft(input,blocked,g,settings,undefined,today,S,R));
const row=p.rows[0],done=plain(A.put(active,'sessions',{id:sid,profileId:pid,planId:plan,day:row.day,minutes:35,rpe:5,notes:'Técnica',completed:[row.drills[0].exerciseId]},g,row.day));
const m={id:mid,profileId:pid,day:today,kind:'Sprint 10 m',unit:'s',value:2.1,protocol:'Cronómetro manual, misma salida',surface:'Césped',side:'No aplica'};
const measured=plain(A.put(active,'metrics',m,g,today));assert.throws(()=>A.put(active,'metrics',{...m,unit:'cm'},g,today));
// V11.93: local PRO guard, conservative adjacency, malformed or active PRO fails closed.
const proDay=p.rows[0].day,proRow=p.rows[0],proEmpty={revision:1,payload:{active:null,planned:[],sessions:[]}};
assert.equal(A.proCalendarGuard(proEmpty,[proRow]),JSON.stringify([1,[]]));
assert.notEqual(A.proCalendarGuard({...proEmpty,revision:2},[proRow]),A.proCalendarGuard(proEmpty,[proRow]));
for(const key of ['planned','sessions'])assert.throws(()=>A.proCalendarGuard({revision:1,payload:{...proEmpty.payload,[key]:[{date:proDay}]}},[proRow]));
assert.throws(()=>A.proCalendarGuard({revision:1,payload:{...proEmpty.payload,active:{}}},[proRow]));
assert.throws(()=>A.proCalendarGuard({revision:1,payload:{...proEmpty.payload,planned:[{date:'invalid'}]}},[proRow]));
assert.throws(()=>A.proCalendarGuard(null,[proRow]));
const impact=A.catalog.find(e=>e.impact==='moderada'),low=A.catalog.find(e=>e.impact==='baja'),near={revision:1,payload:{...proEmpty.payload,planned:[{date:A.add(proDay,1)}]}};
assert.throws(()=>A.proCalendarGuard(near,[{day:proDay,drills:[{exerciseId:impact.id}]}]));
assert.doesNotThrow(()=>A.proCalendarGuard(near,[{day:proDay,drills:[{exerciseId:low.id}]}]));
// V11.92: only future reductions, no new dates/drills/doses, exact re-review.
const cut='2026-12-02',reduceId='sportplan-'+'9'.repeat(32),reduceInput={planId:plan,start:cut,days:[2],lowOnly:false};
const beforeReduction=JSON.stringify(active),reduction=plain(A.draftReduction(reduceInput,active,g,settings,undefined,today,S,R));
assert.ok(reduction.plan.rows.length<reduction.before.length);
assert.equal(JSON.stringify(active),beforeReduction);
const reduced=plain(A.activateReduction(active,reduction,reduceId,g,settings,undefined,today,S,R));
assert.deepEqual(reduced.plans[plan],active.plans[plan]);
assert.deepEqual(plain(A.effective(reduced).filter(x=>x.day<cut)),plain(A.effective(active).filter(x=>x.day<cut)));
for(const r of reduction.plan.rows)assert.deepEqual(r,reduction.before.find(x=>x.day===r.day));
assert.throws(()=>A.activateReduction(reduced,reduction,reduceId,g,settings,undefined,today,S,R));
assert.throws(()=>A.activateReduction(active,{...reduction,plan:{...reduction.plan,rows:[]}},reduceId,g,settings,undefined,today,S,R));
assert.throws(()=>A.draftReduction({...reduceInput,start:today},active,g,settings,undefined,today,S,R));
assert.throws(()=>A.draftReduction({...reduceInput,days:[0]},active,g,settings,undefined,today,S,R));
assert.throws(()=>A.draftReduction({...reduceInput,days:[2,4]},active,g,settings,undefined,today,S,R));
assert.throws(()=>A.draftReduction(reduceInput,active,g,settings,undefined,today,S,R,{[reduction.before[0].day+'-record']:true}));
const moderateReduction=plain(A.draftReduction({...reduceInput,lowOnly:true},active,g,settings,undefined,today,S,R));
assert.ok(moderateReduction.plan.rows.flatMap(x=>x.drills).every(d=>A.find(d.exerciseId).impact==='baja'));
assert.ok(moderateReduction.plan.rows.every(r=>r.drills.every(d=>moderateReduction.before.find(x=>x.day===r.day).drills.some(o=>JSON.stringify(o)===JSON.stringify(d)))));
// V11.91: comparisons are derived, profile-isolated, and preserve stored records.
const metricId=i=>'sportmetric-'+i.toString(16).padStart(32,'0');
const otherPid='sportprofile-'+'1'.repeat(32);
let series=plain(A.put(measured,'profiles',{...prof,id:otherPid},g,today));
const addMetric=(i,changes)=>{series=plain(A.put(series,'metrics',{...m,id:metricId(i),...changes},g,today));};
addMetric(1,{day:'2026-11-24',value:2.5});
addMetric(2,{day:today,value:2.2});
addMetric(3,{day:today,value:1.9});
addMetric(4,{day:today,value:1.1,protocol:'Fotocélula'});
addMetric(5,{day:today,value:1.2,surface:'Sintético'});
addMetric(6,{day:today,value:1.3,profileId:otherPid});
addMetric(7,{kind:'Cambio de dirección 505',side:'Izquierda',value:3,day:'2026-11-24'});
addMetric(8,{kind:'Cambio de dirección 505',side:'Izquierda',value:3.2});
addMetric(9,{kind:'Cambio de dirección 505',side:'Derecha',value:2.8});
addMetric(10,{kind:'Equilibrio unilateral',side:'Izquierda',value:20,day:'2026-11-24'});
addMetric(11,{kind:'Equilibrio unilateral',side:'Izquierda',value:25});
const beforeSeries=JSON.stringify(series);
const summaries=plain(A.metricComparisons(series,g,pid,today));
assert.equal(summaries.length,6);
const sprint=summaries.find(x=>x.kind==='Sprint 10 m'&&x.protocol===m.protocol&&x.surface===m.surface);
assert.equal(sprint.count,4);assert.equal(sprint.days,2);assert.equal(sprint.first,2.5);assert.equal(sprint.latest,1.9);assert.equal(sprint.best,1.9);assert.equal(sprint.bestDay,today);assert.equal(sprint.bestDays,1);assert.ok(Math.abs(sprint.improvement-.6)<1e-9);
assert.equal(summaries.find(x=>x.kind==='Cambio de dirección 505'&&x.side==='Derecha').improvement,null);
assert.ok(summaries.find(x=>x.kind==='Cambio de dirección 505'&&x.side==='Izquierda').improvement<0);
assert.equal(summaries.find(x=>x.kind==='Equilibrio unilateral').improvement,5);
assert.equal(plain(A.metricComparisons(series,g,otherPid,today))[0].best,1.3);
assert.equal(plain(A.metricComparisons(series,g,pid,'2026-11-24')).find(x=>x.kind==='Sprint 10 m').improvement,null);
assert.equal(JSON.stringify(series),beforeSeries);
const dailyGroups=plain(A.metricComparisons(series,g,pid,today,{includeDaily:true})),dailySprint=dailyGroups.find(x=>x.kind==='Sprint 10 m'&&x.protocol===m.protocol&&x.surface===m.surface);
assert.deepEqual(dailySprint.daily,[{day:'2026-11-24',best:2.5,attempts:1},{day:today,best:1.9,attempts:3}]);assert.deepEqual(dailyGroups.map(({daily,...summary})=>summary),summaries);assert.equal(JSON.stringify(series),beforeSeries);
assert.deepEqual(plain(A.metricComparisons(undefined,g,pid,today)),[]);
assert.throws(()=>A.metricComparisons(series,g,pid,'invalid'));
const diary={body:{},diet:{},work:{},settings},f={...diary,sport1177:active};inspectLegacy88(f);
const result=merge(JSON.stringify(f),JSON.stringify({...diary,sport1177:done}),JSON.stringify({...diary,sport1177:measured}));assert.deepEqual(result.conflicts,[]);assert.equal(Object.keys(JSON.parse(result.value).sport1177.sessions).length,1);assert.equal(Object.keys(JSON.parse(result.value).sport1177.metrics).length,1);
const pair={preferences:{revision:0,payload:{}},gym:{revision:0,payload:{}}},phrase='frase sintetica rendimiento';
const restored=(await readPortable88(await makePortable88(f,pair,phrase),phrase)).legacy;assert.deepEqual(restored,f);assert.doesNotThrow(()=>inspectLegacy88(diary));assert.throws(()=>inspectLegacy88({...f,sport1177:{...active,version:2}}));
console.log('Sports: profile, equipment-safe catalog, review/activation, schedule conflicts, symptoms, metrics, stable-ID recovery and portable roundtrip PASS');

assert.throws(()=>A.validate({...active,profiles:{[pid]:{...prof,symptoms:'Sí / no estoy seguro'}}},g));

function testSportMeasurementUI(source,A,book,profileState,pid){
 const start=source.indexOf('let selectedMetricKind='),end=source.indexOf("btn(metrics,'sportSaveMetric1177'",start);
 const kind={value:'Sprint 10 m'},unit={textContent:'Unidad: s'},val={value:'3.2',validity:{badInput:false}},side={value:'Izquierda'},protocol={value:'Cronómetro sprint'};let accept=false,prompts=0,lastPrompt='';
 new Function('kind','unit','val','side','protocol','A','confirm',source.slice(start,end))(kind,unit,val,side,protocol,A,message=>{prompts++;lastPrompt=message;return accept});
 assert.equal(protocol.placeholder,'Ej.: método de cronometraje, tipo de salida');kind.value='Salto vertical';kind.onchange();assert.equal(kind.value,'Sprint 10 m');assert.equal(protocol.placeholder,'Ej.: método de cronometraje, tipo de salida');assert.equal(unit.textContent,'Unidad: s');assert.equal(val.value,'3.2');assert.equal(side.value,'Izquierda');assert.equal(protocol.value,'Cronómetro sprint');assert.equal(prompts,1);assert.match(lastPrompt,/Vas a perder.*protocolo/);
 accept=true;kind.value='Salto vertical';kind.onchange();assert.equal(unit.textContent,'Unidad: cm');assert.equal(protocol.placeholder,'Ej.: método de medición, posición inicial');assert.equal(val.value,'');assert.equal(side.value,'');assert.equal(protocol.value,'');assert.equal(prompts,2);
 kind.onchange();assert.equal(prompts,2);val.validity.badInput=true;accept=false;kind.value='Sprint 10 m';kind.onchange();assert.equal(kind.value,'Salto vertical');assert.equal(prompts,3);assert.equal(protocol.placeholder,'Ej.: método de medición, posición inicial');val.validity.badInput=false;val.value='';protocol.value='Solo protocolo';kind.value='Sprint 10 m';kind.onchange();assert.equal(kind.value,'Salto vertical');assert.equal(protocol.value,'Solo protocolo');assert.equal(prompts,4);accept=true;kind.value='Equilibrio unilateral';kind.onchange();assert.equal(protocol.placeholder,'Ej.: ojos abiertos, apoyo en un pie');kind.value='Resistencia intermitente';kind.onchange();assert.equal(protocol.placeholder,'Ej.: nombre del test y condiciones');kind.value='';kind.onchange();assert.equal(protocol.placeholder,'Elegí una prueba para ver un ejemplo.');
 const from=source.indexOf('function renderComparisons(b,g)'),to=source.indexOf('const catalogBox=',from);
 assert.ok(from>=0&&to>from);
 const n=(tag,text='')=>({tag,text,children:[],append(...a){this.children.push(...a)},replaceChildren(...a){this.children=a},contains(x){return this===x||this.children.some(y=>y.contains(x))},setAttribute(k,v){this[k]=v},focus(){this.focused=true}});
 const box=n('div');box.contains=x=>box.children.includes(x);
 const controls={profile:{value:pid},kind:{value:'',onchange(){controls.val.value='';controls.protocol.value='';controls.side.value='';}},val:{value:'',focus(){this.focused=true}},protocol:{value:''},metricSurface:{value:''},side:{value:''},metricDay:{value:''},status:{textContent:''},panel:{open:true},metrics:{open:true}};
 let allowDiscard=true,comparisonCalls=0,asOf='2026-12-07';const api={...A,metricComparisons(...args){comparisonCalls++;return A.metricComparisons(...args);}};const btn=(parent,id,text,fn)=>{const x=n('button',text);x.id=id;x.onclick=fn;parent.append(x);return x};
 const show=new Function('A','comparisonBox','n','date','btn','record','book','confirm',...Object.keys(controls),'const hasMetricResult=()=>val.value!==\'\'||!!val.validity?.badInput||protocol.value!==\'\'||side.value!==\'\';const acceptMetricKind=()=>kind.onchange();'+source.slice(from,to)+';return renderComparisons;')(api,box,n,()=>asOf,btn,()=>state,()=>book,()=>allowDiscard,...Object.values(controls));
 let state=JSON.parse(JSON.stringify(profileState));
 const entries=[
 ['Sprint 10 m','s','Cronómetro','No aplica','2026-12-01',2.1234],['Sprint 10 m','s','Cronómetro','No aplica','2026-12-07',2.0234],
 ['Sprint 20 m','s','Cronómetro','No aplica','2026-12-01',3.12344],['Sprint 20 m','s','Cronómetro','No aplica','2026-12-07',3.12343],
 ['Salto vertical','cm','Cinta','No aplica','2026-12-01',30],['Salto vertical','cm','Cinta','No aplica','2026-12-07',32],
 ['Equilibrio unilateral','s','Ojos abiertos','Izquierda','2026-12-07',25],
 ['Cambio de dirección 505','s','Cronómetro','Derecha','2026-12-01',3],['Cambio de dirección 505','s','Cronómetro','Derecha','2026-12-07',3.2],
 ['Resistencia intermitente','m','Test fijo','No aplica','2026-12-01',500],['Resistencia intermitente','m','Test fijo','No aplica','2026-12-07',500]
 ];
 for(const [i,[kind,unit,protocol,side,day,value]] of entries.entries())state=A.put(state,'metrics',{id:'sportmetric-'+(100+i).toString(16).padStart(32,'0'),profileId:pid,day,kind,unit,protocol,side,surface:'Césped',value},book,'2026-12-07');
 const before=JSON.stringify(state);controls.metrics.open=false;show(state,book);assert.equal(comparisonCalls,0);assert.equal(box.children.length,0);controls.metrics.open=true;controls.metrics.ontoggle();assert.equal(comparisonCalls,1);
 const card=kind=>box.children.find(x=>x.tag==='div'&&x.children[0].text.startsWith(kind+' · ')).children.map(x=>x.text).join(' | ');
 assert.match(card('Sprint 10 m'),/2,0234 s/);assert.match(card('Sprint 10 m'),/Mejor marca: 2,0234 s · 2026-12-07/);assert.match(card('Resistencia intermitente'),/igualada en 2 fechas/);assert.ok(box.children.some(x=>x.tag==='p'&&x.text.includes('11 intentos registrados')));assert.ok(box.children.some(x=>x.tag==='p'&&x.text.includes('No son pruebas obligatorias')));assert.match(card('Sprint 10 m'),/Tiempo menor: 0,1 s/);
 assert.match(card('Sprint 20 m'),/diferencia inferior a 0,0001 s/);
 assert.match(card('Salto vertical'),/Marca mayor: 2 cm/);
 assert.match(card('Equilibrio unilateral'),/Sin comparación temporal.*registrá otra medición/);assert.match(card('Equilibrio unilateral'),/1 intento en 1 fecha/);
 assert.match(card('Cambio de dirección 505'),/Tiempo mayor: 0,2 s/);
 assert.match(card('Resistencia intermitente'),/Sin cambio/);
 assert.match(card('Sprint 10 m'),/no demuestra por sí sola una tendencia/);
 assert.equal(JSON.stringify(state),before);
 const sprintCard=box.children.find(x=>x.tag==='div'&&x.children[0].text.startsWith('Sprint 10 m · ')),repeat=sprintCard.children.find(x=>x.tag==='button');
 const evolution=sprintCard.children.find(x=>x.tag==='details'),timeline=evolution.children[1];assert.equal(timeline.children.length,0);evolution.open=true;evolution.ontoggle();assert.equal(timeline.children[1].tag,'table');assert.deepEqual(timeline.children[1].children[1].children.map(tr=>tr.children.map(td=>td.text)),[['2026-12-07','2,0234','1'],['2026-12-01','2,1234','1']]);evolution.open=false;evolution.ontoggle();assert.equal(timeline.children.length,0);
 assert.ok(repeat);repeat.onclick();assert.equal(controls.kind.value,'Sprint 10 m');assert.equal(controls.protocol.value,'Cronómetro');assert.equal(controls.metricSurface.value,'Césped');assert.equal(controls.side.value,'No aplica');assert.equal(controls.metricDay.value,'2026-12-07');assert.equal(controls.val.value,'');assert.ok(controls.val.focused);assert.match(controls.status.textContent,/No se guardó nada/);
 controls.val.value='2.5';allowDiscard=false;repeat.onclick();assert.equal(controls.val.value,'2.5');allowDiscard=true;repeat.onclick();assert.equal(controls.val.value,'');controls.val.validity={badInput:true};controls.protocol.value='Borrador';allowDiscard=false;repeat.onclick();assert.equal(controls.protocol.value,'Borrador');controls.val.validity.badInput=false;allowDiscard=true;
 controls.profile.value='another';controls.protocol.value='Manual';repeat.onclick();assert.equal(controls.protocol.value,'Manual');controls.profile.value=pid;
 controls.metrics.open=false;repeat.onclick();assert.equal(controls.protocol.value,'Manual');controls.metrics.open=true;
 comparisonCalls=0;const unchanged=box.children;controls.val.value='3.4';show(state,book);assert.equal(box.children,unchanged);assert.equal(comparisonCalls,0);assert.equal(controls.val.value,'3.4');controls.val.value='';
 // A different profile's metrics must not rebuild selected cards.
 const another='sportprofile-'+'c'.repeat(32),anotherGoal='goal-'+'d'.repeat(32),otherBook={...book,items:[...book.items,{...book.items[0],id:anotherGoal,title:'Otra meta'}]};
 const otherState=A.put(state,'profiles',{...state.profiles[pid],id:another,goalId:anotherGoal,created:asOf},otherBook,asOf);
 const unrelated=A.put(otherState,'metrics',{id:'sportmetric-'+'d'.repeat(32),profileId:another,day:asOf,kind:'Sprint 10 m',unit:'s',protocol:'Otro',surface:'Césped',side:'No aplica',value:2},otherBook,asOf);
 show(unrelated,otherBook);assert.equal(box.children,unchanged);assert.equal(comparisonCalls,0);
 controls.profile.value=another;show(unrelated,otherBook);assert.equal(comparisonCalls,1);assert.match(box.children.map(x=>x.text).join(' '),/1 intento registrado/);repeat.onclick();assert.equal(controls.protocol.value,'Manual');
 controls.profile.value=pid;show(state,book);assert.equal(comparisonCalls,2);repeat.onclick();assert.equal(controls.protocol.value,'Manual');
 asOf='2026-12-01';show(state,book);assert.equal(comparisonCalls,3);assert.match(card('Sprint 10 m'),/Sin comparación temporal/);
 asOf='2026-12-07';show(state,book);assert.equal(comparisonCalls,4);
 controls.metrics.open=false;controls.metrics.ontoggle();assert.equal(box.children.length,0);show(state,book);assert.equal(comparisonCalls,4);controls.metrics.open=true;controls.metrics.ontoggle();assert.equal(comparisonCalls,5);
 controls.panel.open=false;show(state,book);assert.equal(box.children.length,0);assert.equal(comparisonCalls,5);controls.panel.open=true;show(state,book);assert.equal(comparisonCalls,6);
 const current=box.children.find(x=>x.tag==='div'&&x.children[0].text.startsWith('Sprint 10 m · ')).children.find(x=>x.tag==='button');const oldState=state;state=JSON.parse(JSON.stringify(state));for(const [id,m] of Object.entries(state.metrics))if(m.kind==='Sprint 10 m')delete state.metrics[id];assert.throws(()=>current.onclick());assert.equal(controls.protocol.value,'Manual');state=oldState;
 assert.equal(JSON.stringify(state),before);
 const old=state;state=JSON.parse(JSON.stringify(profileState));for(let i=0;i<25;i++){const day=new Date(Date.parse(asOf)-i*86400000).toISOString().slice(0,10);state=A.put(state,'metrics',{id:'sportmetric-'+(200+i).toString(16).padStart(32,'0'),profileId:pid,day,kind:'Sprint 10 m',unit:'s',protocol:'Cronómetro',surface:'Césped',side:'No aplica',value:2+i/100},book,asOf);}
 show(state,book);const big=box.children.find(x=>x.tag==='div').children.find(x=>x.tag==='details'),t=big.children[1];big.open=true;big.ontoggle();assert.equal(t.children[1].children[1].children.length,20);const stale=t.children.at(-1).children[1];stale.onclick();assert.equal(t.children[1].children[1].children.length,5);assert.equal(t.children.at(-1).children[1].disabled,true);stale.onclick();assert.equal(t.children[1].children[1].children.length,5);big.open=false;big.ontoggle();assert.equal(t.children.length,0);state=old;show(profileState,book);assert.ok(box.children.some(x=>x.text.includes('Registrá una medición')));controls.profile.value='';show(profileState,book);assert.ok(box.children.some(x=>x.text.includes('Elegí un perfil deportivo')));
}

testSportMeasurementUI(readFileSync(new URL('../src/sport1177-ui.js',import.meta.url),'utf8'),A,g,base,pid);
console.log('Sports measurement UI: protocol reset, precision, descriptive comparisons, missing dates and immutable records PASS');

function testSportEntryGuards(source,assert){
 const a=source.indexOf("num=x=>"),z=source.indexOf(",book=",a),r=source.indexOf("function readSportQuantity("),s=source.indexOf("function busy()",r);
 const {num,optionalSportRpe,readSportQuantity}=new Function("const "+source.slice(a,z)+";"+source.slice(r,s)+";return {num,optionalSportRpe,readSportQuantity,metricSportValue}")();
 const x={value:'',validity:{badInput:false},focus(){this.focused=true},numericFeedback(v){this.error=v}};
 assert.equal(optionalSportRpe(x),null);assert.ok(Number.isNaN(num(x)));x.validity.badInput=true;assert.throws(()=>optionalSportRpe(x));assert.ok(x.focused);assert.ok(Number.isNaN(num(x)));
 x.validity.badInput=false;for(const value of ['0','11','2.5','NaN']){x.value=value;assert.throws(()=>optionalSportRpe(x));}
 assert.match(x.error,/1 a 10/);x.value='10';assert.equal(optionalSportRpe(x),10);assert.equal(x.error,'');x.value='1';assert.equal(optionalSportRpe(x),1);x.value='2.75';assert.equal(num(x),2.75);assert.equal(readSportQuantity(x,0,500,'Resultado inválido',{integer:false,positive:true}),2.75);x.value='0';assert.throws(()=>readSportQuantity(x,0,500,'Resultado inválido',{integer:false,positive:true}));assert.equal(x.error,'Resultado inválido');x.value='20';assert.equal(readSportQuantity(x,20,90,'Duración inválida'),20);x.value='20.5';assert.throws(()=>readSportQuantity(x,20,90,'Duración inválida'));
 const from=source.indexOf('let selectedSportProfile='),to=source.indexOf('function render()',from),on=source.indexOf('profile.onchange=()=>{',to),end=source.indexOf('panel.ontoggle=',on);
 const controls=Object.fromEntries(['eventMinutes','eventNotes','logMinutes','rpe','notes','val','protocol','metricSurface','side','logPlan'].map(k=>[k,{value:''}]));
 controls.profile={value:'p1'};controls.completed={querySelector:()=>null};let renders=0,allow=false,prompts=0;
 const api=new Function(...Object.keys(controls),'confirm','render',source.slice(from,to)+'let drillBasis=null;'+source.slice(on,end)+'return {hasSportEntryDraft,acceptSportProfile};')(...Object.values(controls),()=>{prompts++;return allow},()=>renders++);
 controls.val.value='2.7';controls.protocol.value='Cronómetro';controls.profile.value='p2';controls.profile.onchange();assert.equal(controls.profile.value,'p1');assert.equal(controls.val.value,'2.7');assert.equal(controls.protocol.value,'Cronómetro');assert.equal(renders,0);assert.equal(prompts,1);
 allow=true;controls.profile.value='p2';controls.profile.onchange();assert.equal(controls.profile.value,'p2');assert.equal(controls.val.value,'');assert.equal(controls.protocol.value,'');assert.equal(renders,1);
 controls.profile.onchange();assert.equal(renders,1);assert.equal(prompts,2);controls.rpe.validity={badInput:true};assert.ok(api.hasSportEntryDraft());controls.rpe.validity.badInput=false;assert.equal(api.hasSportEntryDraft(),false);
 for(const name of ['protocol','metricSurface','side','logPlan']){controls[name].value='Borrador';assert.ok(api.hasSportEntryDraft());controls[name].value='';}controls.protocol.value='Solo protocolo';allow=false;controls.profile.value='p1';controls.profile.onchange();assert.equal(controls.profile.value,'p2');assert.equal(controls.protocol.value,'Solo protocolo');assert.equal(prompts,3);controls.protocol.value='';controls.completed.querySelector=()=>({});assert.ok(api.hasSportEntryDraft());
}
testSportEntryGuards(readFileSync(new URL('../src/sport1177-ui.js',import.meta.url),'utf8'),assert);

function testSportMobileFields(source,assert){
 const start=source.indexOf('const field='),end=source.indexOf('let sportFlight=',start);
 assert.ok(start>=0&&end>start);
 const n=(tag,text)=>({tag,text,attrs:{},events:{},add(o){(this.options??=[]).push(o)},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},addEventListener(k,v){this.events[k]=v}});
 const field=new Function('n','Option',source.slice(start,end)+'return field;')(n,function(label,value){this.label=label;this.value=value});
 const parent={children:[],append(...x){this.children.push(...x)}};
 const metric=field(parent,'metricValue','Resultado','number');
 assert.equal(metric.inputMode,'decimal');assert.equal(metric.step,'any');assert.equal(metric.value,'');const error=parent.children[2];assert.equal(metric.attrs['aria-describedby'],error.id);assert.equal(error.hidden,true);metric.numericFeedback('Revisá el resultado');assert.equal(error.hidden,false);assert.equal(error.textContent,'Revisá el resultado');assert.equal(metric.attrs['aria-invalid'],'true');metric.events.input();assert.equal(error.hidden,true);assert.equal(metric.attrs['aria-invalid'],undefined);
 for(const id of ['minutes','eventMinutes','logMinutes','rpe']){const v=field(parent,id,'Cantidad','number');assert.equal(v.inputMode,'numeric');assert.equal(v.step,'1')}
 assert.equal(field(parent,'metricDay','Fecha','date','2026-12-07').inputMode,undefined);
 assert.equal(field(parent,'sport','Deporte','select','',['','Fútbol']).options.length,2);
 assert.equal(parent.children[0].htmlFor,metric.id);
}

testSportMobileFields(readFileSync(new URL('../src/sport1177-ui.js',import.meta.url),'utf8'),assert);
console.log('Mobile sports decimal and integer input modes PASS');

function testSportHistoryFilters(source,A,book,profileState,pid,assert){
 const start=source.indexOf("const history=n('div')"),end=source.indexOf('function options(',start);
 assert.ok(start>=0&&end>start);
 const n=(tag,text='')=>({tag,textContent:text,children:[],parent:null,dataset:{},value:'',validity:{badInput:false},append(...x){for(const e of x){e.parent=this;this.children.push(e)}},replaceChildren(...x){this.children=[];this.append(...x)},get lastElementChild(){return this.children.at(-1)},remove(){this.parent.children=this.parent.children.filter(x=>x!==this)},contains(x){return !!x&&(this===x||this.children.some(y=>y.contains(x)))},setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]}});
 const panel=n('div'),status=n('p'),nodes={},field=(parent,id,label,type,value='')=>{const x=n(type);x.value=value;x.focus=()=>{doc.activeElement=x;};nodes[id]=x;parent.append(x);return x},btn=(parent,id,label,fn)=>{const x=n('button',label);x.onclick=fn;x.focus=()=>{doc.activeElement=x;};nodes[id]=x;parent.append(x);return x};
 const today='2026-12-07',state=JSON.parse(JSON.stringify(profileState)),other='sportprofile-'+'c'.repeat(32);
 state.profiles[other]={...state.profiles[pid],id:other,sport:'Tenis'};
 const id=(prefix,i)=>prefix+'-'+i.toString(16).padStart(32,'0');
 state.events[id('sportevent',1)]={day:'2026-12-09',profileId:pid,type:'Partido',minutes:90,notes:'Encuentro'};
 state.events[id('sportevent',2)]={day:'2026-12-04',profileId:other,type:'Competición',minutes:60,notes:'Cancha'};
 state.sessions[id('sportsession',1)]={day:'2026-12-05',profileId:pid,minutes:30,rpe:5,completed:[],notes:'Técnica de aceleración'};
 state.metrics[id('sportmetric',1)]={day:'2026-12-06',profileId:pid,kind:'Sprint 10 m',value:2.3,unit:'s',protocol:'Cronómetro',surface:'Césped',side:'No aplica'};
 state.metrics[id('sportmetric',2)]={day:'2026-12-03',profileId:other,kind:'Salto vertical',value:32,unit:'cm',protocol:'Cinta',surface:'Piso firme',side:'No aplica'};
 let builds=0;const before=JSON.stringify(state),api={...A,effective:()=>{builds++;return [{day:'2026-12-08',profileId:pid,minutes:30,drills:[]}]}};
 panel.open=true;let frameId=0;const frames=new Map(),raf=fn=>{frames.set(++frameId,fn);return frameId},caf=id=>frames.delete(id),flush=()=>{const list=[...frames.values()];frames.clear();for(const fn of list)fn();};
 const doc={activeElement:null,getElementById:id=>h.history.contains(nodes[id])?nodes[id]:null};
 const h=new Function('n','panel','status','field','btn','A','record','book','date','Option','requestAnimationFrame','cancelAnimationFrame','document',source.slice(start,end)+'return {history,historyCount,renderSportHistory,releaseSportHistory};')(n,panel,status,field,btn,api,()=>state,()=>book,()=>today,function(label,value){return {...n('option',label),value}},raf,caf,doc);
 h.historyCount.focus=()=>{doc.activeElement=h.historyCount;};
 const rows=()=>h.history.children.filter(x=>x.dataset.sportKind),set=(k,v)=>{nodes[k].value=v;nodes[k].onchange()};
 h.renderSportHistory(state,book,today);
 assert.equal(rows().length,6);assert.equal(h.historyCount.textContent,'6 registros deportivos');const initialOptions=nodes.historyProfile.children;
 const firstRow=rows()[0];h.renderSportHistory(JSON.parse(JSON.stringify(state)),book,today);assert.equal(rows()[0],firstRow);assert.equal(nodes.historyFrom['aria-describedby'],h.historyCount.id);
 assert.equal(rows()[0].dataset.sportDay,'2026-12-08');assert.equal(rows()[2].dataset.sportDay,'2026-12-06');
 set('historyKind','Medición');assert.equal(nodes.historyProfile.children,initialOptions);assert.equal(rows().length,2);assert.ok(rows().every(x=>x.dataset.sportKind==='measurement'));
 set('historyProfile',pid);assert.equal(rows().length,1);
 set('historyFrom','2026-12-07');assert.equal(rows().length,0);assert.match(h.historyCount.textContent,/0 de 6.*Limpiar filtros/);
 nodes.sportHistoryClearV12.onclick();assert.equal(rows().length,6);assert.equal(doc.activeElement,nodes.historySearch);
 const search=nodes.historySearch;search.value='cronometro';search.oninput();flush();assert.equal(rows().length,1);assert.equal(rows()[0].dataset.sportDay,'2026-12-06');assert.equal(nodes.historySearch,search);
 search.value='ACELERACION';search.oninput();flush();assert.equal(rows().length,1);assert.equal(rows()[0].dataset.sportKind,'recorded');
 nodes.sportHistoryClearV12.onclick();set('historyFrom','2026-12-09');set('historyTo','2026-12-01');assert.match(h.historyCount.textContent,/fecha de fin no puede ser anterior/);assert.equal(nodes.historyTo['aria-invalid'],'true');assert.equal(nodes.historyFrom['aria-invalid'],undefined);assert.equal(rows().length,0);
 nodes.sportHistoryClearV12.onclick();assert.equal(nodes.historyTo['aria-invalid'],undefined);set('historyFrom','2026-02-30');assert.match(h.historyCount.textContent,/fecha de inicio válida/);assert.equal(nodes.historyFrom['aria-invalid'],'true');
 nodes.sportHistoryClearV12.onclick();assert.equal(nodes.historyFrom['aria-invalid'],undefined);assert.equal(rows().length,6);assert.equal(JSON.stringify(state),before);
 // Full bounded rendering with 2,000 distinct measurement records and 45 future events.
 const many=JSON.parse(JSON.stringify(state));many.metrics={};many.events={};many.sessions={};
 for(let i=0;i<2000;i++){const k=id('sportmetric',i+10);many.metrics[k]={...state.metrics[id('sportmetric',1)],id:k,day:new Date(Date.parse(today)-i*86400000).toISOString().slice(0,10),protocol:'Protocolo '+i};}
 for(let i=0;i<45;i++){const k=id('sportevent',i+10);many.events[k]={...state.events[id('sportevent',1)],id:k,day:new Date(Date.parse(today)+(i+2)*86400000).toISOString().slice(0,10)};}
 const manyBefore=JSON.stringify(many);Object.assign(state,many);
 h.renderSportHistory(state,book,today);
 const futureRows=()=>rows().filter(x=>x.dataset.sportDay>today),pastRows=()=>rows().filter(x=>x.dataset.sportDay<=today);
 assert.equal(futureRows().length,20);assert.equal(pastRows().length,20);assert.equal(h.historyCount.textContent,'2046 registros deportivos');
 assert.equal(nodes['sportHistory-future-prev'].disabled,true);assert.equal(nodes['sportHistory-past-prev'].disabled,true);
 const staleNext=nodes['sportHistory-past-next'],firstPast=pastRows()[0].dataset.sportDay;
 staleNext.onclick();assert.equal(pastRows().length,20);assert.ok(pastRows()[0].dataset.sportDay<firstPast);assert.equal(futureRows()[0].dataset.sportDay,'2026-12-08');
 const secondPast=pastRows()[0].dataset.sportDay;staleNext.onclick();assert.equal(pastRows()[0].dataset.sportDay,secondPast);
 nodes['sportHistory-future-next'].onclick();assert.equal(pastRows()[0].dataset.sportDay,secondPast);nodes['sportHistory-future-next'].onclick();assert.equal(futureRows().length,6);assert.equal(nodes['sportHistory-future-next'].disabled,true);
 nodes['sportHistory-past-prev'].onclick();assert.equal(pastRows()[0].dataset.sportDay,firstPast);
 search.value='Protocolo 1999';search.oninput();flush();assert.equal(rows().length,1);assert.equal(rows()[0].dataset.sportKind,'measurement');assert.match(h.historyCount.textContent,/1 de 2046/);
 nodes.sportHistoryClearV12.onclick();assert.equal(pastRows()[0].dataset.sportDay,firstPast);assert.equal(futureRows()[0].dataset.sportDay,'2026-12-08');
 set('historyKind','Medición');assert.equal(futureRows().length,0);assert.equal(pastRows().length,20);assert.match(h.historyCount.textContent,/2000 de 2046/);
 const seen=new Set();for(let i=0;i<100;i++){for(const x of pastRows())seen.add(x.dataset.sportDay);if(i<99)nodes['sportHistory-past-next'].onclick();}
 assert.equal(seen.size,2000);assert.equal(nodes['sportHistory-past-next'].disabled,true);
 assert.equal(JSON.stringify(state),manyBefore);
 // The large fixture should build exactly once after its insertion, even through 100 pages.
 assert.equal(builds,2);
 nodes.sportHistoryClearV12.onclick();
 search.value='Protocolo 1';search.oninput();nodes['sportHistory-past-next'].onclick();assert.equal(frames.size,1);flush();assert.match(nodes['sportHistory-past-prev'].disabled.toString(),/true/);assert.match(h.historyCount.textContent,/1111 de 2046/);search.value='Protocolo 19';search.oninput();search.value='Protocolo 1999';search.oninput();assert.equal(frames.size,1);flush();assert.equal(rows().length,1);assert.equal(builds,2);
 search.value='Protocolo 1988';search.oninput();nodes.sportHistoryClearV12.onclick();assert.equal(frames.size,0);flush();assert.equal(rows().length,40);
 // In-place edits, title edits and date rollover must be visible; no stale cache.
 const k=id('sportmetric',10);state.metrics[k].protocol='Nuevo protocolo';search.value='nuevo protocolo';search.oninput();flush();assert.equal(rows().length,1);assert.equal(builds,3);
 const originalTitle=book.items[0].title;book.items[0].title='Meta renombrada';search.value='meta renombrada';search.oninput();flush();assert.equal(builds,4);assert.match(h.historyCount.textContent,/2046 de 2046/);
 book.items[0].title=originalTitle;nodes.sportHistoryClearV12.onclick();assert.equal(builds,5);
 const focused=nodes['sportHistory-past-next'];focused.focus();focused.onclick();assert.equal(doc.activeElement,nodes['sportHistory-past-next']);assert.ok(doc.activeElement!==focused);
 nodes['sportHistory-past-prev'].focus();nodes['sportHistory-past-prev'].onclick();assert.equal(doc.activeElement,nodes['sportHistory-past-next']);
 h.renderSportHistory(state,book,'2026-12-08');assert.equal(builds,5);assert.equal(rows().filter(x=>x.dataset.sportDay>'2026-12-08').length,20);
 const pendingPage=nodes['sportHistory-past-next'],beforeClose=rows()[0],beforeCount=h.historyCount.textContent;
 panel.open=false;pendingPage.onclick();assert.equal(rows()[0],beforeClose);assert.equal(h.historyCount.textContent,beforeCount);
 search.oninput();assert.equal(frames.size,0);nodes.historyKind.onchange();assert.equal(rows()[0],beforeClose);assert.equal(builds,5);
 panel.open=true;search.value='nuevo';search.oninput();panel.open=false;h.releaseSportHistory();assert.equal(frames.size,0);assert.equal(rows().length,0);assert.equal(h.historyCount.textContent,'');assert.equal(search.value,'nuevo');
 flush();pendingPage.onclick();nodes.historyKind.onchange();search.oninput();h.renderSportHistory(state,book,today);assert.equal(frames.size,0);assert.equal(rows().length,0);assert.equal(builds,5);
 panel.open=true;h.renderSportHistory(state,book,today);assert.equal(builds,6);assert.equal(rows().length,1);assert.equal(search.value,'nuevo');
 api.effective=()=>[];state.events={};state.sessions={};state.metrics={};nodes.sportHistoryClearV12.onclick();assert.equal(rows().length,0);assert.match(h.historyCount.textContent,/Todavía no registraste/);assert.ok(h.history.children.some(x=>x.textContent==='No hay actividades futuras previstas.'));
}

testSportHistoryFilters(readFileSync(new URL('../src/sport1177-ui.js',import.meta.url),'utf8'),A,g,base,pid,assert);
console.log('Sports history: profile, kind, date, accent-insensitive search, reset and no mutation PASS');

function testSportStableOptionsV12(source,assert){
 const start=source.indexOf('function options('),end=source.indexOf('let selectedSportProfile=',start);assert.ok(start>=0&&end>start);
 const option=(label,value)=>({label,value}),select={value:'',options:[],writes:0,replaceChildren(...options){this.options=options;this.value=options[0]?.value??'';this.writes++;}};
 const update=new Function('Option',source.slice(start,end)+'return options;')(function(label,value){return option(label,value)});
 update(select,[['a','A'],['b','B']],'Elegí');assert.equal(select.writes,1);select.value='b';
 update(select,[['a','A'],['b','B']],'Elegí');assert.equal(select.writes,1);assert.equal(select.value,'b');
 update(select,[['a','A'],['b','B nuevo']],'Elegí');assert.equal(select.writes,2);assert.equal(select.value,'b');assert.equal(select.options[2].label,'B nuevo');
 update(select,[['a','A']],'Elegí');assert.equal(select.value,'');assert.equal(select.writes,3);
 update(select,[['a','A']],'Otra etiqueta');assert.equal(select.options[0].label,'Otra etiqueta');assert.equal(select.writes,4);
}
testSportStableOptionsV12(readFileSync(new URL('../src/sport1177-ui.js',import.meta.url),'utf8'),assert);


function testContextHelpV12(source,assert){
 const start=source.indexOf('// MET-013: optional contextual help, no reads or writes.'),end=source.indexOf("const metricDay=field(metrics,",start);
 assert.ok(start>=0&&end>start);
 const n=(tag,text='')=>({tag,textContent:text,children:[],open:false,append(...x){this.children.push(...x)}}),host=n('div');
 new Function('n',"metrics",source.slice(start,end))(n,host);
 assert.equal(host.children.length,1);const help=host.children[0];assert.equal(help.tag,'details');assert.equal(help.open,false);assert.equal(help.id,"sportHelpV12");assert.equal(help.children[0].tag,'summary');assert.equal(help.children[0].textContent,"Ayuda · mediciones comparables");assert.equal(help.children.length,4);
 assert.equal(help.children[1].textContent,"Protocolo: describí cómo mediste, por ejemplo distancia, método de cronometraje y condiciones, para repetir la prueba de manera comparable.");
 assert.equal(help.children[2].textContent,"En un sprint, menos segundos representa un tiempo menor. En un salto vertical, más centímetros representa una altura mayor.");
 assert.equal(help.children[3].textContent,"Mejor intento y última marca pueden ser distintos. Una diferencia entre dos fechas no demuestra por sí sola una tendencia.");
 assert.ok(help.children.slice(1).every(x=>x.tag==='p'));
}
testContextHelpV12(readFileSync(new URL('../src/sport1177-ui.js',import.meta.url),'utf8'),assert);
console.log('MET-013 contextual help: optional native disclosure, correct content, no data dependencies PASS');

function testSportTouchTargets(source,assert){
 const a=source.indexOf("const btn="),z=source.indexOf("async function proCheck",a);assert.ok(a>=0&&z>a);
 const n=(tag,text)=>({tag,text,style:{}}),parent={append(){}};
 const make=new Function('n',source.slice(a,z)+';return btn;')(n),b=make(parent,'fixture','Botón',()=>{});
 for(const k of ['minHeight','minWidth'])assert.equal(b.style[k],'44px');assert.equal(b.style.maxWidth,'100%');assert.equal(b.style.whiteSpace,'normal');assert.equal(b.style.overflowWrap,'anywhere');
}
testSportTouchTargets(readFileSync(new URL('../src/sport1177-ui.js',import.meta.url),'utf8'),assert);

function testSportLogContextV12(source,A,assert){
 const a=source.indexOf('let drillBasis=null'),z=source.indexOf("btn(log,'sportSaveSession1177'",a);assert.ok(a>=0&&z>a);
 const logDay={value:'2026-12-01'},logPlan={value:'p1'},profile={value:'profile1'},logMinutes={value:'35'},rpe={value:'6'},notes={value:'Técnica'};
 const exerciseId=A.catalog[0].id,other=A.catalog[1].id,plan=(id,rows)=>({id,profileId:profile.value,rows});
 const state={plans:{p1:plan('p1',[{day:logDay.value,drills:[{exerciseId}]},{day:'2026-12-02',drills:[{exerciseId:other}]}]),p2:plan('p2',[{day:logDay.value,drills:[{exerciseId:other}]}])}};
 const n=(tag,text)=>({tag,text,children:[],checked:false,append(...x){this.children.push(...x)}});
 const completed=n('div');completed.replaceChildren=function(){this.children=[]};completed.querySelector=function(){return this.children.map(x=>x.children[0]).find(x=>x.checked)??null};
 let allow=false,prompts=0,last='';const confirm=msg=>{prompts++;last=msg;return allow};
 const api=new Function('logDay','logPlan','profile','record','completed','n','A','confirm',source.slice(a,z)+'return {logDrills};')(logDay,logPlan,profile,()=>state,completed,n,A,confirm);
 api.logDrills();const marked=completed.children[0].children[0];marked.checked=true;logDay.value='2026-12-02';logDay.onchange();assert.equal(logDay.value,'2026-12-01');assert.equal(completed.children[0].children[0],marked);assert.equal(marked.checked,true);assert.equal(prompts,1);assert.match(last,/Vas a perder la selección/);
 logPlan.value='p2';logPlan.onchange();assert.equal(logPlan.value,'p1');assert.equal(marked.checked,true);assert.equal(prompts,2);
 api.logDrills();assert.equal(completed.children[0].children[0],marked);assert.equal(prompts,2);
 allow=true;logDay.value='2026-12-02';logDay.onchange();assert.equal(logDay.value,'2026-12-02');assert.equal(completed.children[0].children[0].value,other);assert.equal(completed.children[0].children[0].checked,false);assert.equal(prompts,3);
 logPlan.value='';logPlan.onchange();assert.equal(completed.children.length,0);assert.equal(prompts,3);
 assert.equal(logMinutes.value,'35');assert.equal(rpe.value,'6');assert.equal(notes.value,'Técnica');
 logDay.value='2026-12-01';logPlan.value='p1';api.logDrills();completed.children[0].children[0].checked=true;logPlan.value='p2';api.logDrills();assert.equal(completed.children[0].children[0].value,other);assert.equal(completed.children[0].children[0].checked,false);assert.equal(prompts,3);
}
testSportLogContextV12(readFileSync(new URL('../src/sport1177-ui.js',import.meta.url),'utf8'),A,assert);


function testSportMetricStressV12(A,g,prof,assert){
 const plain=x=>JSON.parse(JSON.stringify(x)),second='sportprofile-'+'2'.repeat(32),ids=[prof.id,second];
 const shift=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10);
 const kinds=Object.keys(A.metricKinds),anchor='2028-03-03';
 const make=(dense)=>{
  const b=A.empty();b.profiles={[prof.id]:prof,[second]:{...prof,id:second}};
  b.metrics=Object.fromEntries(Array.from({length:2000},(_,i)=>{
   const id='sportmetric-'+i.toString(16).padStart(32,'0'),kind=kinds[i%kinds.length],unit=A.metricKinds[kind];
   return [id,{id,profileId:ids[Math.floor(i/8)%2],day:shift(anchor,-(dense?Math.floor(i/240):Math.floor(i/3))),kind,unit,value:1+(Math.floor(i/16)%7),protocol:'Método '+Math.floor(i/32)%2,surface:i%3===0?'Sintético':'Césped',side:kind==='Cambio de dirección 505'||kind==='Equilibrio unilateral'?(Math.floor(i/16)%2?'Izquierda':'Derecha'):'No aplica'}];
  }).reverse());return b;
 };
 const reference=(b,id,asOf,includeDaily)=>{
  const groups=new Map();
  for(const m of Object.values(b.metrics)){if(m.profileId!==id||m.day>asOf)continue;const key=JSON.stringify([m.kind,m.unit,m.protocol,m.surface,m.side]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(m);}
  return [...groups.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([,rows])=>{
   const {kind,unit,protocol,surface,side}=rows[0],lower=['Sprint 10 m','Sprint 20 m','Sprint 30 m','Cambio de dirección 505'].includes(kind),bestOf=values=>lower?Math.min(...values):Math.max(...values),daily=new Map();
   for(const m of rows){if(!daily.has(m.day))daily.set(m.day,[]);daily.get(m.day).push(m.value);}
   const days=[...daily.keys()].sort(),firstDay=days[0],lastDay=days.at(-1),first=bestOf(daily.get(firstDay)),latest=bestOf(daily.get(lastDay)),best=bestOf(rows.map(m=>m.value)),bestDays=days.filter(d=>bestOf(daily.get(d))===best),improvement=days.length>1?(lower?first-latest:latest-first):null;
   return {kind,unit,protocol,surface,side,lower,count:rows.length,days:days.length,firstDay,lastDay,first,latest,best,bestDay:bestDays[0],bestDays:bestDays.length,improvement,...(includeDaily===true?{daily:days.map(day=>({day,best:bestOf(daily.get(day)),attempts:daily.get(day).length}))}:{})};
  });
 };
 for(const dense of [true,false]){
  const b=make(dense),before=JSON.stringify(b);assert.equal(A.validate(b,g),b);
  for(const id of ids)for(const date of [anchor,'2028-02-29','2027-12-31','2025-01-01'])for(const daily of [false,true]){
   assert.deepEqual(plain(A.metricComparisons(b,g,id,date,{includeDaily:daily})),reference(b,id,date,daily));
  }
  assert.deepEqual(plain(A.metricComparisons(b,g,'missing',anchor)),[]);
  assert.equal(JSON.stringify(b),before);
 }
 assert.throws(()=>A.metricComparisons(make(true),g,prof.id,'2027-02-29'),/Fecha de comparación inválida/);
}
testSportMetricStressV12(A,g,prof,assert);
