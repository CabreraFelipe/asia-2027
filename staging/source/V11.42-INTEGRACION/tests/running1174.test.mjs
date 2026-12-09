import {fileURLToPath as meteleLocalFileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {reconcileDiary1164 as merge} from '../dist/assets/v11.42/staging/source/V11.42-INTEGRACION/src/recovery-apply1162.mjs';
import {inspectLegacy88,makePortable88,readPortable88} from '../dist/assets/v11.42/migration88.mjs';
import {encrypt84,decrypt84} from '../dist/assets/v11.42/model84.mjs';
const dir=meteleLocalFileURLToPath(new URL('../dist/assets/v11.42/diary/',import.meta.url)),ctx=createContext({module:{exports:{}}});
for(const n of ['core105.js','extras830.js','gym826.js','schedule829.js'])runInContext(readFileSync(dir+n,'utf8'),ctx);
assert.equal(readFileSync(dir+'extras830.js','utf8'),readFileSync(dir+'../extras830.js','utf8'));
assert.equal(readFileSync(dir+'extras830.js','utf8'),readFileSync(new URL('../dist/server/extras830.js',import.meta.url),'utf8'));
assert.ok(globalThis.asiaRunning1174&&globalThis.asiaExtras830.goalKinds101.includes('Running'),'Se cargó un validador ajeno al candidato');
const R=ctx.asiaRunning1174,S=ctx.asiaSchedule829,E=ctx.asiaExtras830,plain=x=>JSON.parse(JSON.stringify(x)),id='goal-'+'a'.repeat(32),today='2026-11-26';
const goals={version:2,primary:id,items:[{id,title:'10K enero',kind:'Running',target:'10 km',motivation:'',start:today,deadline:'2027-01-07',status:'Activa',closedOn:'',result:''}]},settings={goals101:goals,personalCalendar1173:today};
const b=plain(R.addTarget(undefined,{goalId:id,distanceM:10000,raceDate:'2027-01-07',targetSeconds:3000},E.goals101(goals)));assert.equal(R.pace(10000,3000),300);
const row={id:'run-'+'b'.repeat(32),day:today,time:'08:00',distanceM:5000,seconds:1800,mode:'Exterior',type:'Rodaje suave',rpe:null,heartRate:null,elevationM:null,notes:''};
const l=plain(R.addSession(b,row,goals,today));assert.equal(R.pace(row.distanceM,row.seconds),360);assert.throws(()=>R.addSession(l,{...row,id:'run-'+'c'.repeat(32)},goals,today));assert.throws(()=>R.addSession(b,{...row,seconds:0},goals,today));assert.throws(()=>R.addSession(b,{...row,day:'2027-01-07'},goals,today));
const c=plain(R.addSession(b,{...row,id:'run-'+'d'.repeat(32),time:'09:00',mode:'Cinta'},goals,today));
assert.equal(R.metrics(l,today).distanceM,5000);assert.equal(R.metrics(l,today).byMode.Cinta.sessions,0);
const input={goalId:id,start:today,end:'2027-01-06',days:[3,6],weeklyMinutes:90,longestMinutes:40};
// El tramo cruza de año y la carrera marca un límite exclusivo.
const decemberStart='2026-12-24';
const newYearPlan={...input,start:decemberStart,end:'2027-01-06'};
const decemberSettings={...settings,personalCalendar1173:decemberStart};
const draftAcrossNewYear=end=>R.draft({...newYearPlan,end},l,goals,decemberSettings,decemberStart,S);
const decemberDraft=draftAcrossNewYear(newYearPlan.end);
assert.ok(decemberDraft.rows.some(row=>row.day.startsWith('2026-12-')));
assert.ok(decemberDraft.rows.some(row=>row.day.startsWith('2027-01-')));
for(const end of ['2027-01-07','2027-01-08']){
 assert.throws(()=>draftAcrossNewYear(end),/anterior a la carrera/);
}
assert.throws(()=>R.draft({...input,weeklyMinutes:NaN},l,goals,settings,today,S));
assert.throws(()=>R.draft({...input,days:[1,4]},l,goals,{goals101:{version:1}},today,S));assert.doesNotThrow(()=>R.draft({...input,days:[1,4]},l,goals,{},today,S));
const p=plain(R.draft(input,l,goals,settings,today,S));assert.ok(p.rows.length>0&&p.rows.every(r=>r.minutes<=40));assert.throws(()=>R.activate(l,{...p,rows:[]},'runplan-'+'e'.repeat(32),goals,settings,today,S));
const next=plain(R.activate(l,p,'runplan-'+'e'.repeat(32),goals,settings,today,S));assert.ok(R.planned(next,p.rows[0].day));assert.deepEqual(next.sessions,l.sessions);
const novice=R.draft({...input,weeklyMinutes:0,longestMinutes:0},b,goals,settings,today,S);assert.ok(novice.rows.every(r=>r.type==='Caminar/correr'));
const diary={body:{},diet:{},work:{},settings};const original={...diary,running1174:b},local={...diary,running1174:l},cloud={...diary,running1174:c},merged=merge(JSON.stringify(original),JSON.stringify(local),JSON.stringify(cloud));assert.deepEqual(merged.conflicts,[]);assert.equal(Object.keys(JSON.parse(merged.value).running1174.sessions).length,2);
const conflict=merge(JSON.stringify(original),JSON.stringify(local),JSON.stringify({...diary,running1174:{...l,sessions:{[row.id]:{...row,seconds:1900}}}}));assert.equal(conflict.value,undefined);
assert.equal(merge(JSON.stringify(local),JSON.stringify(original),JSON.stringify(original)).value,undefined);
const fixture={...diary,running1174:next};inspectLegacy88(fixture);const encrypted=await encrypt84(fixture,'frase sintetica running');assert.deepEqual(await decrypt84(encrypted,'frase sintetica running'),fixture);
const pair={preferences:{revision:0,payload:{}},gym:{revision:0,payload:{}}};
const portable=await makePortable88(fixture,pair,'frase sintetica running');assert.deepEqual((await readPortable88(portable,'frase sintetica running')).legacy,fixture);
assert.throws(()=>inspectLegacy88({...diary,running1174:{...b,version:2}}));assert.doesNotThrow(()=>inspectLegacy88(diary));
console.log('Running: goal, manual run, pace, mode, conservative draft, strength conflict, explicit activation, stable-ID recovery and encrypted roundtrip PASS');

const profile={level:'Habitual',surface:'Cinta',availableMinutes:40,progress:true,symptoms:'Sin síntomas preocupantes'};
const advanced=plain(R.draft({...input,profile},l,goals,settings,today,S));
assert.ok(advanced.rows.every(r=>r.minutes<=40));assert.equal(advanced.profile.surface,'Cinta');
assert.throws(()=>R.draft({...input,profile:{...profile,symptoms:'Sí / no estoy seguro'}},l,goals,settings,today,S));
const aid='runplan-'+'f'.repeat(32),bid='runplan-'+'1'.repeat(32);
const active=plain(R.activate(l,advanced,aid,goals,settings,today,S));
const revised=plain(R.draft({...input,start:'2026-12-03',profile:{...profile,progress:false},replaces:aid},active,goals,settings,today,S));
const replaced=plain(R.activate(active,revised,bid,goals,settings,today,S));
assert.deepEqual(replaced.plans[aid],active.plans[aid]);assert.deepEqual(replaced.sessions,l.sessions);
assert.ok(R.effectiveRows(replaced).every(r=>r.planId!==aid||r.day<revised.start));
assert.throws(()=>R.draft({...input,start:'2026-12-04',profile,replaces:aid},replaced,goals,settings,today,S));
const conflictDay=R.effectiveRows(replaced)[0].day,stub={planned:(d,s)=>s?.busy===d?0:null};
assert.throws(()=>R.assertStrengthChange(replaced,{}, {busy:conflictDay},today,stub));
assert.doesNotThrow(()=>R.assertStrengthChange(replaced,{busy:conflictDay},{busy:conflictDay},today,stub));
assert.throws(()=>R.validateHybrid(replaced,{busy:conflictDay},stub));
assert.throws(()=>R.validate(replaced,{...goals,items:goals.items.map(g=>({...g,kind:'Fuerza'}))}));
const restoredAdvanced=await readPortable88(await makePortable88({...diary,running1174:replaced},pair,'frase sintetica running'),'frase sintetica running');
assert.deepEqual(restoredAdvanced.legacy.running1174,replaced);
const divergent=plain(R.activate(active,revised,'runplan-'+'2'.repeat(32),goals,settings,today,S));
assert.equal(merge(JSON.stringify({...diary,running1174:active}),JSON.stringify({...diary,running1174:replaced}),JSON.stringify({...diary,running1174:divergent})).value,undefined);
assert.doesNotThrow(()=>R.addTarget(undefined,{goalId:id,distanceM:0,raceDate:'',targetSeconds:1800},goals));
console.log('Running enhanced profile, future-only append-only replan, hybrid collision, time target and portable roundtrip PASS');

// V11.96 quality is explicit, conservative and backward-compatible.
const qInput={...input,start:'2026-11-30',end:'2027-01-06',days:[1,3,6],weeklyMinutes:120,longestMinutes:45,profile:{...profile,availableMinutes:45,progress:false,quality:'Intervalos'}};
const quality=plain(R.draft(qInput,l,goals,settings,today,S)),qualityRows=quality.rows.filter(R.isQuality);
assert.ok(qualityRows.length>0);assert.ok(qualityRows.every(r=>r.type==='Intervalos'&&r.day>='2026-12-14'&&r.day<'2026-12-31'));
for(const r of qualityRows){const q=R.qualityDetails(r);assert.equal(q.warmup+q.work+q.recovery+q.cooldown,r.minutes);assert.ok(!quality.rows.some(x=>Math.abs(Date.parse(x.day)-Date.parse(r.day))===86400000));}
assert.throws(()=>R.draft({...qInput,profile:{...qInput.profile,level:'Inicial'}},l,goals,settings,today,S));
assert.throws(()=>R.draft({...qInput,profile:{...qInput.profile,progress:true}},l,goals,settings,today,S));
assert.throws(()=>R.draft({...qInput,weeklyMinutes:60},l,goals,settings,today,S));
const qbook=plain(R.activate(l,quality,'runplan-'+'3'.repeat(32),goals,settings,today,S));assert.deepEqual(qbook.sessions,l.sessions);
assert.throws(()=>R.validateHybrid(qbook,{busy:new Date(Date.parse(qualityRows[0].day)-86400000).toISOString().slice(0,10)},stub));
assert.doesNotThrow(()=>R.validate(next,goals));
const tempo=R.draft({...qInput,profile:{...qInput.profile,quality:'Tempo'}},l,goals,settings,today,S);assert.ok(tempo.rows.some(r=>r.type==='Tempo'));
console.log('Running quality: explicit opt-in, recovery, spacing, taper and legacy compatibility PASS');

// V11.97: coverage is not an inference of missed work, and recovery cannot add dates or dose.
const qid='runplan-'+'3'.repeat(32),recoveryId='runplan-'+'4'.repeat(32),recoveryInput={planId:qid,start:'2026-12-12',reduceMinutes:true};
const recovery=plain(R.draftRecovery(recoveryInput,qbook,goals,settings,today,S)),recovered=plain(R.activateRecovery(qbook,recovery,recoveryId,goals,settings,today,S));
assert.deepEqual(recovered.plans[qid],qbook.plans[qid]);assert.deepEqual(recovered.sessions,qbook.sessions);
assert.deepEqual(recovery.plan.rows.map(r=>r.day),recovery.before.map(r=>r.day));assert.ok(recovery.plan.rows.every((r,i)=>!R.isQuality(r)&&r.minutes<=recovery.before[i].minutes));
assert.deepEqual(plain(R.effectiveRows(recovered).filter(r=>r.day<recoveryInput.start)),plain(R.effectiveRows(qbook).filter(r=>r.day<recoveryInput.start)));
assert.throws(()=>R.activateRecovery(qbook,{...recovery,plan:{...recovery.plan,rows:[]}},recoveryId,goals,settings,today,S));
assert.throws(()=>R.draftRecovery({...recoveryInput,start:today},qbook,goals,settings,today,S));
assert.throws(()=>R.draftRecovery(recoveryInput,recovered,goals,settings,today,S));
assert.throws(()=>R.draftRecovery(recoveryInput,qbook,goals,settings,today,S,{[recovery.before[0].day+'_4']:{}}));
assert.throws(()=>R.draftRecovery({planId:recoveryId,start:'2026-12-15',reduceMinutes:false},recovered,goals,settings,today,S));
const coverage=plain(R.coverage(qbook,goals,'2026-12-17'));assert.ok(coverage.length&&coverage.every(r=>r.day<'2026-12-17'&&r.records===0));
const actualRun={...row,id:'run-'+'e'.repeat(32),day:coverage[0].day},withRun=R.addSession(qbook,actualRun,goals,'2026-12-17');
assert.equal(R.coverage(withRun,goals,'2026-12-17')[0].records,1);
assert.deepEqual((await readPortable88(await makePortable88({...diary,running1174:recovered},pair,'frase sintetica running'),'frase sintetica running')).legacy.running1174,recovered);
console.log('Running recovery: no inferred misses, monotone future reduction, exact review, historical and portable preservation PASS');

function testRunningInputs(source,R){
 const helperStart=source.indexOf('const optional='),helperEnd=source.indexOf('const fmtPace=',helperStart);
 const saveStart=source.indexOf("button(log,'runSave1174'"),saveEnd=source.indexOf('// MET-015: comparison',saveStart);
 const goalStart=source.indexOf("button(targetBox,'runSaveGoal1174'"),goalEnd=source.indexOf('const targetList=',goalStart);
 assert.ok(helperStart>=0&&helperEnd>helperStart&&saveStart>=0&&saveEnd>saveStart&&goalStart>=0&&goalEnd>goalStart);
 const input=(value='')=>({value,validity:{badInput:false},focus(){this.focused=true},numericFeedback(v){this.error=v}});
 const fields={logDay:input('2026-12-07'),time:input('08:00'),dist:input('10'),duration:input('50'),mode:input('Exterior'),type:input('Carrera'),effort:input(''),hr:input(''),elev:input('0'),notes:input(''),distance:input('10'),targetTime:input('50'),targetGoal:input('goal-'+'a'.repeat(32)),race:input('2027-01-07')};
 const goals={items:[{id:fields.targetGoal.value,kind:'Running'}]},data={},callbacks={},msg={},button=(parent,id,label,fn)=>{callbacks[id]=fn},saved=[];
 const f=new Function(...Object.keys(fields),'R','data','book','date','uuid','button','log','targetBox','msg','save','renderHistory','running','confirm',source.slice(helperStart,helperEnd)+'let historyPage=0;'+source.slice(saveStart,saveEnd)+source.slice(goalStart,goalEnd));
 f(...Object.values(fields),R,data,()=>goals,()=> '2026-12-07',()=> 'run-'+'b'.repeat(32),button,{},{},msg,x=>saved.push(JSON.parse(JSON.stringify(x))),()=>{},()=>{},()=>true);
 const run=callbacks.runSave1174,goal=callbacks.runSaveGoal1174;
 const reject=(field,value,badInput=false)=>{const prior=field.value;field.value=value;field.validity.badInput=badInput;assert.throws(run);assert.equal(saved.length,0);assert.ok(field.focused);assert.match(field.error,/Revisá/);field.value=prior;field.validity.badInput=false};
 reject(fields.dist,'200.0001');reject(fields.dist,'0.0009');reject(fields.duration,'10080.001');reject(fields.duration,'0.099');reject(fields.duration,'',true);reject(fields.hr,'',true);reject(fields.effort,'1.5');reject(fields.elev,'-0.1');
 fields.distance.value='-0.0001';assert.throws(goal);fields.distance.value='10';
 fields.targetTime.value='';fields.targetTime.validity.badInput=true;assert.throws(goal);fields.targetTime.validity.badInput=false;
 goal();assert.equal(saved.length,1);assert.equal(saved[0].targets[fields.targetGoal.value].targetSeconds,null);
 fields.targetTime.value='50';goal();assert.equal(saved[1].targets[fields.targetGoal.value].targetSeconds,3000);
 run();assert.equal(saved.length,3);const row=Object.values(saved[2].sessions)[0];assert.equal(row.distanceM,10000);assert.equal(row.seconds,3000);assert.equal(R.pace(row.distanceM,row.seconds),300);assert.equal(row.heartRate,null);assert.equal(row.elevationM,0);assert.equal(fields.effort.error,'');assert.equal(fields.hr.error,'');assert.equal(fields.elev.error,'');
}

testRunningInputs(readFileSync(new URL('../src/running1174-ui.js',import.meta.url),'utf8'),R);
console.log('Running input: raw limits before conversion, malformed optional values, valid zero and 10K pace PASS');

function testRunningMobileFields(source,assert){
 const start=source.indexOf('const field='),end=source.indexOf('const uuid=',start);
 assert.ok(start>=0&&end>start);
 const n=(tag,text)=>({tag,text,attrs:{},events:{},add(o){(this.options??=[]).push(o)},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},addEventListener(k,v){this.events[k]=v}});
 const field=new Function('n','Option',source.slice(start,end)+'return field;')(n,function(label,value){this.label=label;this.value=value});
 const parent={children:[],append(...x){this.children.push(...x)}};
 const distance=field(parent,'distance','Distancia','number',{min:.001,max:200,step:.001});
 assert.equal(distance.inputMode,'decimal');assert.equal(distance.step,.001);assert.equal(distance.min,.001);
 const minutes=field(parent,'minutes','Minutos','number',{step:1});
 assert.equal(minutes.inputMode,'numeric');assert.equal(minutes.step,1);
 assert.equal(field(parent,'target','Objetivo','number',{step:'0.0001'}).inputMode,'decimal');
 assert.equal(field(parent,'arbitrary','Cantidad','number',{step:'any'}).inputMode,'decimal');
 assert.equal(field(parent,'integer','Entero','number').inputMode,'numeric');
 assert.equal(field(parent,'custom','Personalizado','number',{step:1,inputMode:'decimal'}).inputMode,'decimal');
 assert.equal(field(parent,'date','Fecha','date').inputMode,undefined);
 assert.equal(field(parent,'mode','Modalidad','select',{values:['Exterior','Pista']}).options.length,2);
 assert.equal(parent.children[0].htmlFor,distance.id);const manual=field(parent,'runRpe1174','Esfuerzo','number',{step:1});const error=parent.children.at(-1);assert.equal(manual.attrs['aria-describedby'],error.id);manual.numericFeedback('Revisá el esfuerzo');assert.equal(error.hidden,false);assert.equal(manual.attrs['aria-invalid'],'true');manual.events.input();assert.equal(error.hidden,true);assert.equal(manual.attrs['aria-invalid'],undefined);
}

testRunningMobileFields(readFileSync(new URL('../src/running1174-ui.js',import.meta.url),'utf8'),assert);
console.log('Mobile Running numeric input modes PASS');

function testRunningHistoryFilters(source,R,assert){
 const start=source.indexOf("const history=n('div')"),end=source.indexOf("const planBox=",start);
 assert.ok(start>=0&&end>start);
 const doc={activeElement:null};const n=(tag,text='')=>({tag,textContent:text,children:[],value:'',validity:{badInput:false},append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]},focus(){doc.activeElement=this}});
 const root=n('div'),nodes={},field=(parent,id,label,type,opts={})=>{const x=n(type);x.id=id;x.options=opts.values??[];nodes[id]=x;parent.append(x);return x},button=(parent,id,label,fn)=>{const x=n('button',label);x.id=id;x.onclick=fn;nodes[id]=x;parent.append(x);return x};
 const state=R.empty();for(let i=0;i<41;i++){const id='run-'+i.toString(16).padStart(32,'0'),day=new Date(Date.parse('2026-11-01')+i*86400000).toISOString().slice(0,10);state.sessions[id]={id,day,time:'08:00',distanceM:i%2?5000:10000,seconds:i%2?1500:3000,mode:i%2?'Cinta':'Exterior',type:i%2?'Rodaje suave':'Carrera',rpe:null,heartRate:null,elevationM:null,notes:'Sesión '+i};}
 const before=JSON.stringify(state);
 const h=new Function('document','n','root','button','field','R','running','km','fmtPace',source.slice(start,end)+'return {renderHistory,historyList,historyCount,historyNav,releaseRunHistory,cache:()=>({index:historyIndex,match:historyMatch})};')(doc,n,root,button,field,R,()=>state,m=>m/1000+' km',p=>p+' s/km');
 const get=k=>nodes['runHistory'+k+'1174'],set=(k,v)=>{get(k).value=v;get(k).onchange()};
 h.renderHistory(state);assert.equal(h.historyList.children.length,20);assert.equal(h.historyCount.textContent,'Carreras 1–20 de 41');
 const firstIndex=h.cache().index,firstMatch=h.cache().match,firstCards=h.historyList.children;
 firstCards[0].open=true;h.renderHistory(JSON.parse(JSON.stringify(state)));assert.equal(h.historyList.children,firstCards);assert.equal(firstCards[0].open,true);assert.equal(h.cache().index,firstIndex);
 get('Next').onclick();assert.equal(h.historyCount.textContent,'Carreras 21–40 de 41');assert.equal(h.cache().index,firstIndex);assert.equal(h.cache().match,firstMatch);
 get('Next').focus();get('Next').onclick();assert.equal(h.historyList.children.length,1);assert.equal(get('Next').disabled,true);assert.equal(doc.activeElement,get('Prev'));assert.equal(get('Next')['aria-controls'],h.historyList.id);
 set('Mode','Exterior');assert.equal(doc.activeElement,get('Next'));assert.equal(h.historyCount.textContent,'Carreras 1–20 de 21 coincidencias · 41 registros totales');assert.equal(get('Prev').disabled,true);assert.equal(h.cache().index,firstIndex);assert.ok(h.cache().match!==firstMatch);
 set('From','2026-11-15');set('To','2026-11-21');assert.equal(h.historyList.children.length,4);assert.equal(doc.activeElement,h.historyCount);get('From').focus();set('MinKm','0');assert.equal(doc.activeElement,get('From'));
 assert.ok(h.historyList.children.every(x=>x.children[0].textContent.includes('Exterior')));
 set('MinKm','10');set('MaxKm','10');assert.equal(h.historyList.children.length,4);
 set('Type','Rodaje suave');assert.match(h.historyCount.textContent,/No hay carreras.*Limpiar filtros/);assert.equal(h.historyNav.hidden,true);
 set('Type','Carrera');assert.equal(h.historyList.children.length,4);
 set('MaxKm','9');assert.match(h.historyCount.textContent,/distancia máxima no puede ser menor/);assert.equal(h.historyList.children.length,0);assert.equal(get('MaxKm')['aria-invalid'],'true');assert.equal(get('MinKm')['aria-invalid'],undefined);assert.equal(get('MaxKm')['aria-describedby'],h.historyCount.id);
 get('Clear').focus();get('Clear').onclick();assert.equal(doc.activeElement,get('From'));assert.equal(get('MaxKm')['aria-invalid'],undefined);assert.equal(h.historyCount.textContent,'Carreras 1–20 de 41');
 set('From','2026-02-30');assert.match(h.historyCount.textContent,/fecha de inicio válida/);assert.equal(get('From')['aria-invalid'],'true');get('Clear').onclick();
 set('From','2026-11-21');set('To','2026-11-15');assert.match(h.historyCount.textContent,/fecha de fin no puede ser anterior/);assert.equal(get('To')['aria-invalid'],'true');set('To','2026-11-21');assert.equal(get('To')['aria-invalid'],undefined);get('Clear').onclick();
 set('MinKm','0.0001');assert.match(h.historyCount.textContent,/distancia mínima de 0 a 200 km/);assert.equal(get('MinKm')['aria-invalid'],'true');get('Clear').onclick();
 get('MaxKm').validity.badInput=true;get('MaxKm').onchange();assert.match(h.historyCount.textContent,/distancia máxima de 0 a 200 km/);assert.equal(get('MaxKm')['aria-invalid'],'true');get('MaxKm').validity.badInput=false;get('Clear').onclick();assert.equal(get('MaxKm')['aria-invalid'],undefined);
 assert.equal(JSON.stringify(state),before);h.renderHistory(R.empty());assert.match(h.historyCount.textContent,/Todavía no registraste carreras.*registrala en Running/);
 // Exact maximum: compare every displayed record with independent reference ordering.
 state.sessions={};for(let i=0;i<10000;i++){const id='run-'+i.toString(16).padStart(32,'0'),d=new Date(Date.UTC(2025,0,1,0,i)).toISOString();state.sessions[id]={id,day:d.slice(0,10),time:d.slice(11,16),distanceM:i%2?5000:10000,seconds:i%2?1500:3000,mode:i%2?'Cinta':'Exterior',type:i%2?'Rodaje suave':'Carrera',rpe:null,heartRate:null,elevationM:null,notes:id};}
 const snapshot=JSON.stringify(state),reference=Object.values(state.sessions).sort((a,b)=>(b.day+b.time).localeCompare(a.day+a.time));
 h.renderHistory(state);const largeIndex=h.cache().index,largeMatch=h.cache().match;
 const visible=()=>h.historyList.children.map(x=>x.children.at(-1).textContent);
 for(let page=0;page<500;page++){
  assert.equal(JSON.stringify(visible()),JSON.stringify(reference.slice(page*20,page*20+20).map(r=>r.id)));
  assert.equal(h.cache().index,largeIndex);assert.equal(h.cache().match,largeMatch);
  if(page<499)get('Next').onclick();
 }
 assert.equal(get('Next').disabled,true);get('Next').onclick();assert.equal(JSON.stringify(visible()),JSON.stringify(reference.slice(-20).map(r=>r.id)));
 set('Mode','Exterior');const expected=reference.filter(r=>r.mode==='Exterior'),filteredMatch=h.cache().match;
 for(let page=0;page<250;page++){
  assert.equal(JSON.stringify(visible()),JSON.stringify(expected.slice(page*20,page*20+20).map(r=>r.id)));
  assert.equal(h.cache().index,largeIndex);assert.equal(h.cache().match,filteredMatch);
  if(page<249)get('Next').onclick();
 }
 assert.equal(get('Next').disabled,true);assert.equal(JSON.stringify(state),snapshot);
 // Same object edited in place, deletion on last page, valid/invalid filter recovery and cache release.
 get('Clear').onclick();const newest=reference[0];state.sessions[newest.id].notes='Nota corregida';h.renderHistory(state);assert.ok(h.cache().index!==largeIndex);assert.equal(visible()[0],'Nota corregida');
 const rebuilt=h.cache().index;set('MinKm','10');set('MaxKm','9');assert.equal(h.historyList.children.length,0);set('MaxKm','10');assert.equal(h.cache().index,rebuilt);assert.equal(h.historyList.children.length,20);
 get('Clear').onclick();for(let page=1;page<500;page++)get('Next').onclick();
 for(const r of reference.slice(-20))delete state.sessions[r.id];
 h.renderHistory(state);assert.equal(h.historyCount.textContent,'Carreras 9961–9980 de 9980');assert.equal(get('Next').disabled,true);
 h.releaseRunHistory();assert.equal(h.cache().index,null);assert.equal(h.cache().match,null);h.renderHistory(state);assert.equal(h.historyCount.textContent,'Carreras 9961–9980 de 9980');
}

testRunningHistoryFilters(readFileSync(new URL('../src/running1174-ui.js',import.meta.url),'utf8'),R,assert);
console.log('Running history filters: date/type/mode/distance, pagination, invalid/empty results, reset and immutability PASS');

function testRunningPaceCalculator(source,R,assert){
 const start=source.indexOf('function calculateRunPaceV12('),end=source.indexOf('// MET-020: explicitly',start);
 assert.ok(start>=0&&end>start);
 const n=(tag,text='')=>({tag,textContent:text,children:[],value:'',validity:{badInput:false},append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},setAttribute(k,v){this[k]=v}});
 const root=n('div'),nodes={},field=(parent,id,label,type,opts={})=>{const x=n(type);x.id=id;x.value=opts.values?.[0]??opts.value??'';nodes[id]=x;parent.append(x);return x},button=(parent,id,label,fn)=>{const x=n('button',label);x.onclick=fn;nodes[id]=x;parent.append(x);return x};
 const num=e=>e.validity?.badInput||e.value===''?NaN:Number(e.value),km=m=>m/1000+' km',fmtPace=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0')+' min/km';
 const c=new Function('n','root','field','button','R','num','km','fmtPace',source.slice(start,end)+'return {calculateRunPaceV12,calculator,calcResult,calcStatus,calcLabel};')(n,root,field,button,R,num,km,fmtPace);
 const calc=c.calculateRunPaceV12;
 let r=calc(10000,'time',3000);assert.equal(r.pace,300);assert.equal(r.splits.length,10);assert.equal(r.splits[9].cumulative,3000);
 r=calc(21097,'pace',300);assert.equal(r.totalSeconds,6329);assert.equal(r.splits.length,22);assert.equal(r.splits.at(-1).segmentM,97);assert.equal(r.splits.at(-1).seconds,29);
 r=calc(2500,'time',1001);assert.equal(r.splits.length,3);assert.equal(r.splits.reduce((a,b)=>a+b.seconds,0),1001);assert.equal(r.splits.at(-1).cumulative,1001);
 r=calc(200000,'pace',300);assert.equal(r.splits.length,200);assert.equal(r.totalSeconds,60000);
 for(const args of [[0,'time',300],[1000,'time',0],[200001,'time',1000],[1000.5,'time',1000],[1000,'time',2.5],[1000,'invalid',60],[200000,'pace',604800],[1,'pace',1],[10000,'time',1]])assert.throws(()=>calc(...args));
 const get=id=>nodes['runCalc'+id+'V12'],set=(id,v)=>{get(id).value=v;get(id).oninput()};
 assert.equal(c.calcLabel.textContent,'Tiempo total de carrera');for(const id of ['Hours','Minutes','Seconds'])assert.equal(get(id)['aria-describedby'],c.calcLabel.id);
 set('Km','10');set('Minutes','50');get('Calculate').onclick();assert.match(c.calcResult.children[1].textContent,/0:50:00.*5:00 min\/km/);
 assert.equal(c.calcResult.children[2].children.length,11);
 set('Mode','Tiempo a partir del ritmo');assert.equal(c.calcResult.children.length,0);assert.match(c.calcLabel.textContent,/por kilómetro/);assert.equal(get('Minutes').value,'50');
 set('Minutes','5');get('Calculate').onclick();assert.match(c.calcResult.children[1].textContent,/0:50:00/);
 set('Seconds','60');get('Calculate').onclick();assert.equal(c.calcResult.children.length,0);assert.match(c.calcStatus.textContent,/Revisá/);
 set('Seconds','0');set('Km','10.0001');get('Calculate').onclick();assert.match(c.calcStatus.textContent,/tres decimales/);
 set('Km','10');get('Minutes').validity.badInput=true;get('Calculate').onclick();assert.equal(c.calcResult.children.length,0);
 get('Minutes').validity.badInput=false;get('Calculate').onclick();assert.match(c.calcStatus.textContent,/No se modificaron/);
 c.calculator.open=false;c.calculator.ontoggle();assert.equal(c.calcResult.children.length,0);
}

testRunningPaceCalculator(readFileSync(new URL('../src/running1174-ui.js',import.meta.url),'utf8'),R,assert);
console.log('Running pace calculator: exact units, splits and partial km, boundaries, mobile inputs, no writes PASS');

function testContextHelpV12(source,assert){
 const start=source.indexOf('// MET-013: optional contextual help, no reads or writes.'),end=source.indexOf("// MET-012: mathematical calculator",start);
 assert.ok(start>=0&&end>start);
 const n=(tag,text='')=>({tag,textContent:text,children:[],open:false,append(...x){this.children.push(...x)}}),host=n('div');
 new Function('n',"root",source.slice(start,end))(n,host);
 assert.equal(host.children.length,1);const help=host.children[0];assert.equal(help.tag,'details');assert.equal(help.open,false);assert.equal(help.id,"runHelpV12");assert.equal(help.children[0].tag,'summary');assert.equal(help.children[0].textContent,"Ayuda · ritmo y esfuerzo");assert.equal(help.children.length,4);
 assert.equal(help.children[1].textContent,"Ritmo: minutos y segundos por kilómetro. 5:00 min/km significa recorrer un kilómetro en cinco minutos.");
 assert.equal(help.children[2].textContent,"Esfuerzo percibido (1–10): tu valoración subjetiva del esfuerzo de la sesión; 1 es muy bajo y 10 es máximo. No equivale a frecuencia cardíaca.");
 assert.equal(help.children[3].textContent,"Parcial: tiempo de un tramo. Acumulado: tiempo transcurrido desde la salida. La calculadora supone ritmo constante.");
 assert.ok(help.children.slice(1).every(x=>x.tag==='p'));
}
testContextHelpV12(readFileSync(new URL('../src/running1174-ui.js',import.meta.url),'utf8'),assert);
console.log('MET-013 contextual help: optional native disclosure, correct content, no data dependencies PASS');


function testRunComparisonV12(source,R,assert){
 const start=source.indexOf('// MET-015: comparison'),end=source.indexOf("const history=n('div');",start);assert.ok(start>=0&&end>start);
 const doc={activeElement:null};const n=(tag,text='')=>({tag,textContent:text,children:[],value:'',open:false,append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},setAttribute(k,v){this[k]=v},focus(){doc.activeElement=this}});
 const root=n('div'),nodes={},field=(parent,id)=>{const x=n('select');x.id=id;nodes[id]=x;parent.append(x);return x},button=(parent,id,label,fn)=>{const x=n('button',label);nodes[id]=x;x.onclick=fn;parent.append(x);return x},Option=function(text,value){return {text,value}};
 root.open=true;
 const b=R.empty(),a='run-'+'a'.repeat(32),z='run-'+'b'.repeat(32);
 const row={day:'2026-12-01',time:'08:00',mode:'Exterior',type:'Rodaje suave',distanceM:5000,seconds:1800,heartRate:140,rpe:4,elevationM:0,notes:''};
 b.sessions[a]={...row,id:a};b.sessions[z]={...row,id:z,day:'2026-12-02',seconds:1500,heartRate:null,rpe:5};
 const before=JSON.stringify(b),x=new Function('document','n','root','field','button','Option','R','running','km','fmtPace',source.slice(start,end)+'return {compareRunRowsV12,syncRunComparison,runComparison,compareResult,compareStatus,comparePickers,releaseRunComparison:typeof releaseRunComparison==="function"?releaseRunComparison:null};')(doc,n,root,field,button,Option,R,()=>b,m=>m/1000+' km',v=>v+' s/km');
 const result=x.compareRunRowsV12(b,a,z);assert.equal(result.delta.seconds,-300);assert.equal(result.delta.pace,-60);assert.equal(result.delta.heartRate,null);assert.equal(result.delta.rpe,1);assert.equal(result.delta.elevationM,0);assert.equal(result.sameKind,true);
 assert.throws(()=>x.compareRunRowsV12(b,a,a));assert.throws(()=>x.compareRunRowsV12(b,a,'missing'));
 x.syncRunComparison(b);assert.equal(nodes.runCompareFirstV12.children.length,0);assert.equal(nodes.runCompareSecondV12.children.length,0);
 x.runComparison.open=true;x.syncRunComparison(b);assert.equal(nodes.runCompareFirstV12.children.length,3);assert.equal(nodes.runCompareGoV12.disabled,true);assert.match(x.compareStatus.textContent,/Elegí las dos carreras/);nodes.runCompareFirstV12.value=a;nodes.runCompareFirstV12.onchange();assert.match(x.compareStatus.textContent,/Elegí la segunda carrera/);nodes.runCompareSecondV12.value=a;nodes.runCompareSecondV12.onchange();assert.equal(nodes.runCompareGoV12.disabled,true);assert.match(x.compareStatus.textContent,/misma carrera/);nodes.runCompareSecondV12.value=z;nodes.runCompareSecondV12.onchange();assert.equal(nodes.runCompareGoV12.disabled,false);nodes.runCompareGoV12.onclick();assert.ok(x.compareResult.children.length>0);assert.equal(JSON.stringify(b),before);
 nodes.runCompareFirstV12.onchange();assert.equal(x.compareResult.children.length,0);
 b.sessions[z].mode='Cinta';const different=x.compareRunRowsV12(b,a,z);assert.equal(different.delta.pace,null);assert.equal(different.delta.seconds,null);assert.equal(different.delta.rpe,null);assert.equal(different.sameKind,false);
 b.sessions[z].mode='Exterior';b.sessions[z].distanceM=6000;assert.equal(x.compareRunRowsV12(b,a,z).delta.seconds,null);
 x.syncRunComparison(b);assert.equal(x.compareResult.children.length,0);
 delete b.sessions[z];x.syncRunComparison(b);assert.equal(nodes.runCompareSecondV12.value,'');assert.match(x.compareStatus.textContent,/Ya registraste una carrera.*al menos dos/);assert.equal(nodes.runCompareGoV12.disabled,true);delete b.sessions[a];x.syncRunComparison(b);assert.match(x.compareStatus.textContent,/Todavía no registraste carreras/);assert.equal(nodes.runCompareGoV12.disabled,true);b.sessions[a]={...row,id:a};
 x.runComparison.open=false;x.runComparison.ontoggle();assert.equal(nodes.runCompareFirstV12.value,'');assert.equal(x.compareResult.children.length,0);assert.equal(nodes.runCompareFirstV12.children.length,0);assert.equal(nodes.runCompareSecondV12.children.length,0);
 b.sessions[z]={...row,id:z,day:'2026-12-03'};x.syncRunComparison(b);assert.equal(nodes.runCompareFirstV12.children.length,0);
 x.runComparison.open=true;x.runComparison.ontoggle();assert.equal(nodes.runCompareFirstV12.children.length,3);assert.equal(nodes.runCompareSecondV12.children.length,3);assert.equal(nodes.runCompareFirstV12.value,'');
 // A nested details may stay open after its parent closes.
 nodes.runCompareFirstV12.value=a;nodes.runCompareFirstV12.onchange();nodes.runCompareSecondV12.value=z;nodes.runCompareSecondV12.onchange();nodes.runCompareGoV12.onclick();assert.ok(x.compareResult.children.length>0);
 root.open=false;
 const savedResult=x.compareResult.children,savedOptions=nodes.runCompareFirstV12.children,savedPage=x.comparePickers[0].page;
 nodes.runCompareSearchFirstV12.value='no existe';nodes.runCompareSearchFirstV12.oninput();nodes.runCompareNextFirstV12.disabled=false;nodes.runCompareNextFirstV12.onclick();nodes.runComparePrevFirstV12.onclick();nodes.runCompareFirstV12.onchange();nodes.runCompareGoV12.onclick();
 assert.equal(x.compareResult.children,savedResult);assert.equal(nodes.runCompareFirstV12.children,savedOptions);assert.equal(x.comparePickers[0].page,savedPage);
 assert.ok(typeof x.releaseRunComparison==='function');assert.ok(source.includes('else{releaseRunHistory();releaseRunComparison();'));x.releaseRunComparison();
 assert.equal(nodes.runCompareFirstV12.children.length,0);assert.equal(nodes.runCompareSecondV12.children.length,0);assert.equal(x.compareResult.children.length,0);assert.equal(x.comparePickers[0].match,null);assert.equal(nodes.runCompareGoV12.disabled,true);
 x.syncRunComparison(b);assert.equal(nodes.runCompareFirstV12.children.length,0);x.runComparison.ontoggle();assert.equal(nodes.runCompareFirstV12.children.length,0);
 root.open=true;x.syncRunComparison(b);assert.equal(nodes.runCompareFirstV12.children.length,3);assert.equal(nodes.runCompareFirstV12.value,'');assert.equal(nodes.runCompareSearchFirstV12.value,'');assert.equal(nodes.runCompareGoV12.disabled,true);
 // Maximum domain history: independent pages, pinned selection, accent-insensitive search and no omissions.
 for(let i=0;i<9998;i++){const id='run-'+(i+16).toString(16).padStart(32,'0'),d=new Date(Date.UTC(2026,0,1,0,i)).toISOString();b.sessions[id]={...row,id,day:d.slice(0,10),time:d.slice(11,16),type:i===9997?'Recuperación':'Rodaje suave'};}
 const snapshot=JSON.stringify(b);x.syncRunComparison(b);
 const first=nodes.runCompareFirstV12,second=nodes.runCompareSecondV12,search=nodes.runCompareSearchFirstV12,next=nodes.runCompareNextFirstV12,prev=nodes.runComparePrevFirstV12;
 assert.equal(first.children.length,49);assert.equal(second.children.length,49);assert.equal(prev.disabled,true);
 const firstPicker=x.comparePickers[0],secondPicker=x.comparePickers[1];assert.ok(firstPicker.match);assert.ok(secondPicker.match);assert.equal(search['aria-controls'],first.id);assert.equal(next['aria-controls'],first.id);assert.equal(first['aria-describedby'],firstPicker.count.id);
 search.value='rodaje suave';search.oninput();const filteredMatch=firstPicker.match,otherMatch=secondPicker.match;assert.equal(filteredMatch.matches.length,9999);next.onclick();assert.equal(firstPicker.match,filteredMatch);assert.equal(secondPicker.match,otherMatch);prev.onclick();assert.equal(firstPicker.match,filteredMatch);search.value='';search.oninput();assert.ok(firstPicker.match!==filteredMatch);
 first.value=a;first.onchange();assert.equal(first.value,a);
 const seen=new Set(),unfilteredMatch=firstPicker.match;let pages=0;next.focus();
 while(true){
  assert.ok(first.children.length<=50);assert.equal(first.value,a);assert.equal(firstPicker.match,unfilteredMatch);
  for(const option of first.children)if(option.value&&!option.text.startsWith('Seleccionada · '))seen.add(option.value);
  pages++;if(next.disabled)break;assert.ok(pages<210);next.onclick();
 }
 assert.equal(doc.activeElement,prev);assert.equal(seen.size,10000);assert.equal(pages,209);assert.equal(second.children.length,49);assert.equal(second.value,'');
 search.focus();search.value='recuperacion';search.oninput();assert.equal(doc.activeElement,search);assert.equal(first.children.length,3);assert.equal(first.value,a);assert.equal(next.disabled,true);
 const match=first.children.find(o=>o.value&&o.value!==a);assert.ok(match);first.value=match.value;first.onchange();
 assert.equal(first.value,match.value);assert.equal(first.children.length,2);
 search.value='sin coincidencias';search.oninput();assert.match(x.runComparison.children.find(c=>c.id==='runCompareCountFirstV12').textContent,/Probá otra búsqueda/);assert.equal(first.children.length,2);assert.equal(first.value,match.value);
 second.value=z;second.onchange();nodes.runCompareGoV12.onclick();assert.ok(x.compareResult.children.length>0);
 assert.equal(JSON.stringify(b),snapshot);
 const matchBeforeDeletion=firstPicker.match;delete b.sessions[match.value];x.syncRunComparison(b);assert.ok(firstPicker.match!==matchBeforeDeletion);assert.equal(firstPicker.match.matches.length,0);assert.equal(first.value,'');assert.equal(second.value,z);assert.equal(x.compareResult.children.length,0);
 x.runComparison.open=false;x.runComparison.ontoggle();assert.equal(first.children.length,0);assert.equal(search.value,'');assert.equal(second.children.length,0);assert.equal(firstPicker.match,null);assert.equal(secondPicker.match,null);

}
testRunComparisonV12(readFileSync(new URL('../src/running1174-ui.js',import.meta.url),'utf8'),R,assert);
console.log('MET-015 Running comparison: native pace, missing metrics, comparison guards, invalidation, no writes PASS');


function testRunningStrategyV12(source,R,assert){
 const start=source.indexOf('function calculateRunPaceV12('),end=source.indexOf("const targetBox=",start);assert.ok(start>=0&&end>start);
 const n=(tag,text='')=>({tag,textContent:text,children:[],value:'',validity:{badInput:false},open:false,append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},setAttribute(k,v){this[k]=v}});
 const root=n('div'),nodes={},field=(p,id,label,type,opts={})=>{const x=n(type);x.id=id;x.value=opts.values?.[0]??opts.value??'';nodes[id]=x;p.append(x);return x},button=(p,id,label,fn)=>{const x=n('button',label);x.onclick=fn;nodes[id]=x;p.append(x);return x};
 const num=e=>e.validity?.badInput||e.value===''?NaN:Number(e.value),km=m=>m/1000+' km',fmtPace=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0')+' min/km';
 const c=new Function('n','root','field','button','R','num','km','fmtPace',source.slice(start,end)+'return {calculateRunStrategyV12,calculator,strategy,strategyResult,strategyStatus,segmentRows};')(n,root,field,button,R,num,km,fmtPace);
 const calc=c.calculateRunStrategyV12,rows=[{distanceM:5000,kind:'pace',seconds:310},{distanceM:5000,kind:'pace',seconds:290}];const snapshot=JSON.stringify(rows);
 let r=calc(10000,3000,rows);assert.equal(r.totalSeconds,3000);assert.equal(r.pace,300);assert.equal(r.distanceDelta,0);assert.equal(r.timeDelta,0);assert.equal(r.rows[0].seconds,1550);assert.equal(r.rows[1].cumulative,3000);assert.equal(JSON.stringify(rows),snapshot);
 r=calc(10000,3000,[rows[0],{distanceM:5000,kind:'time',seconds:1460}]);assert.equal(r.timeDelta,10);assert.equal(r.rows[1].pace,292);
 r=calc(11000,3000,rows);assert.equal(r.timeDelta,null);assert.equal(r.distanceDelta,-1000);
 r=calc(9000,3000,rows);assert.equal(r.distanceDelta,1000);assert.equal(r.timeDelta,null);
 r=calc(1001,301,[{distanceM:1,kind:'time',seconds:1},{distanceM:1000,kind:'pace',seconds:300}]);assert.equal(r.totalSeconds,301);assert.equal(r.rows[0].endM,1);
 for(const args of [[0,3000,rows],[10000,0,rows],[10000,3000,[]],[10000,3000,[rows[0]]],[10000,3000,Array(13).fill(rows[0])],[10000,3000,[rows[0],{distanceM:5000,kind:'bad',seconds:290}]],[10000,3000,[rows[0],{distanceM:200000,kind:'pace',seconds:300}]],[10000,3000,[{distanceM:1000,kind:'time',seconds:604800},rows[1]]],[10000,3000,[rows[0],{distanceM:5000,kind:'pace',seconds:2.5}]]])assert.throws(()=>calc(...args));
 const get=id=>nodes['runStrategy'+id],set=(id,v)=>{const e=get(id);e.value=v;e.oninput()};
 c.calculator.open=c.strategy.open=true;
 assert.equal(c.segmentRows[0].context.textContent,'Ritmo por kilómetro');assert.equal(get('MinV12-1')['aria-describedby'],c.segmentRows[0].context.id);assert.equal(get('SecV12-1')['aria-describedby'],c.segmentRows[0].context.id);
 set('MinV12-1','5');set('KindV12-1','Tiempo del tramo');assert.equal(c.segmentRows[0].context.textContent,'Tiempo total de este tramo');assert.equal(get('MinV12-1').value,'5');assert.equal(c.segmentRows[1].context.textContent,'Ritmo por kilómetro');set('KindV12-1','Ritmo por km');assert.equal(c.segmentRows[0].context.textContent,'Ritmo por kilómetro');
 set('GoalKmV12','10');set('GoalMinV12','50');set('KmV12-1','5');set('MinV12-1','5');set('SecV12-1','10');set('KmV12-2','5');set('MinV12-2','4');set('SecV12-2','50');
 get('CalculateV12').onclick();assert.match(c.strategyResult.children[1].textContent,/0:50:00.*5:00 min\/km/);assert.match(c.strategyResult.children.at(-1).textContent,/Coincide exactamente/);
 assert.equal(get('RemoveV12').disabled,true);get('AddV12').onclick();assert.equal(c.segmentRows.length,3);assert.equal(c.strategyResult.children.length,0);assert.equal(get('KmV12-1').value,'5');get('RemoveV12').onclick();assert.equal(c.segmentRows.length,2);
 set('KmV12-2','4');get('CalculateV12').onclick();assert.match(c.strategyResult.children.at(-1).textContent,/No se compara/);
 set('KmV12-2','5.0001');get('CalculateV12').onclick();assert.match(c.strategyStatus.textContent,/tres decimales/);assert.equal(c.strategyResult.children.length,0);
 set('KmV12-2','5');get('MinV12-2').validity.badInput=true;get('CalculateV12').onclick();assert.equal(c.strategyResult.children.length,0);get('MinV12-2').validity.badInput=false;
 get('CalculateV12').onclick();assert.ok(c.strategyResult.children.length>0);
 c.calculator.open=false;c.calculator.ontoggle();assert.equal(c.strategyResult.children.length,0);get('AddV12').onclick();assert.equal(c.segmentRows.length,2);
 c.calculator.open=true;for(let i=0;i<15;i++)get('AddV12').onclick();assert.equal(c.segmentRows.length,12);assert.equal(get('AddV12').disabled,true);
}
testRunningStrategyV12(readFileSync(new URL('../src/running1174-ui.js',import.meta.url),'utf8'),R,assert);
console.log('MET-020: variable pace/time strategy, matched distance, exact cumulative totals, input guards and UI lifecycle PASS');


function testCoverageComparisonV12(source,R,assert){
 const id='goal-'+'a'.repeat(32),goals={version:2,primary:id,items:[{id,kind:'Running',status:'Activa'}]},planId='runplan-'+'b'.repeat(32),replacementId='runplan-'+'c'.repeat(32);
 const start='2026-12-24',end='2027-01-06',today='2027-01-04',schedule={planned:()=>null};
 let state=R.addTarget(undefined,{goalId:id,distanceM:10000,raceDate:'',targetSeconds:3000},goals);
 const initial=R.draft({goalId:id,start,end,days:[2,4],weeklyMinutes:90,longestMinutes:40},state,goals,{},start,schedule);state=R.activate(state,initial,planId,goals,{},start,schedule);
 const revised=R.draft({...initial,start:'2026-12-31',weeklyMinutes:60,longestMinutes:30,replaces:planId},state,goals,{},'2026-12-25',schedule);state=R.activate(state,revised,replacementId,goals,{},'2026-12-25',schedule);
 const row={day:'2026-12-29',time:'08:00',distanceM:1000,seconds:650,mode:'Exterior',type:'Rodaje suave',rpe:null,heartRate:null,elevationM:null,notes:''};
 for(const [i,date,time,seconds] of [[1,'2026-12-29','08:00',650],[2,'2026-12-29','09:00',1021],[3,'2026-12-30','08:00',900],[4,'2027-01-04','08:00',1200],[5,'2026-12-20','08:00',600],[6,'2027-01-05','08:00',600]]){
  const s={...row,id:'run-'+i.toString(16).padStart(32,'0'),day:date,time,seconds};state=R.addSession(state,s,goals,'2027-01-06');
 }
 const snapshot=JSON.stringify(state),rows=R.coverageComparisonV12(state,goals,today);
 assert.deepEqual(structuredClone(rows.map(r=>r.day)),['2026-12-24','2026-12-29','2026-12-30','2026-12-31']);
 assert.equal(rows[0].minutes,40);assert.equal(rows[0].recordedSeconds,null);assert.equal(rows[0].records,0);
 assert.equal(rows[1].records,2);assert.equal(rows[1].recordedSeconds,1671);
 assert.equal(rows[2].minutes,null);assert.equal(rows[2].planId,null);assert.equal(rows[2].type,null);assert.equal(rows[2].recordedSeconds,900);
 assert.equal(rows[3].planId,replacementId);assert.equal(rows[3].minutes,30);assert.equal(rows[3].recordedSeconds,null);
 assert.deepEqual(structuredClone(R.coverage(state,goals,today)),structuredClone(rows.filter(r=>r.planId!==null).map(({day,planId,type,minutes,records})=>({day,planId,type,minutes,records}))));
 assert.equal(R.coverageComparisonV12(state,goals,today,4).length,1);
 assert.deepEqual(structuredClone(R.coverageComparisonV12(undefined,goals,today)),[]);
 for(const lookback of [0,91,1.5])assert.throws(()=>R.coverageComparisonV12(state,goals,today,lookback));
 assert.throws(()=>R.coverageComparisonV12(state,goals,'invalid'));assert.equal(JSON.stringify(state),snapshot);
 const a=source.indexOf('function renderCoverageV12('),z=source.indexOf('const recoveryPlan=',a);assert.ok(a>=0&&z>a);
 const n=(tag,text='')=>({tag,text,children:[],append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},setAttribute(k,v){this[k]=v}});
 const box=n('div'),render=new Function('R','n','coverageBox',source.slice(a,z)+'return renderCoverageV12;')(R,n,box);
 render(state,goals,today);assert.match(box.children[0].text,/14 días completos/);assert.match(box.children[1].text,/1 fechas previstas con actividad registrada · 2 fechas previstas sin registro · 1 fechas registradas sin sesión prevista/);assert.match(box.children[2].text,/Sin registro no significa incumplimiento/);
 const table=box.children.find(x=>x.tag==='table');assert.ok(table);assert.equal(table['aria-label'],'Running previsto y registrado por fecha');assert.equal(table.children[0].children[0].children[1].scope,'col');
 const lines=table.children[1].children;assert.equal(lines.length,4);assert.equal(lines[0].children[0].scope,'row');assert.equal(lines[0].children[2].text,'Sin registro');assert.match(lines[1].children[2].text,/27 min 51 s · 2 registro/);assert.equal(lines[2].children[1].text,'Sin sesión prevista');
 render(undefined,goals,today);assert.ok(!box.children.some(x=>x.tag==='table'));assert.match(box.children.at(-1).text,/No hay fechas/);assert.equal(JSON.stringify(state),snapshot);
}
testCoverageComparisonV12(readFileSync(new URL('../src/running1174-ui.js',import.meta.url),'utf8'),R,assert);
console.log('MET-024: effective plan and actual recorded seconds by date, no adherence inference, replan and year boundary PASS');

function testRunningTouchTargets(source,assert){
 const a=source.indexOf("const button="),z=source.indexOf("const field=",a);assert.ok(a>=0&&z>a);
 const n=(tag,text)=>({tag,text,style:{}}),parent={append(){}};
 const make=new Function('n',source.slice(a,z)+';return button;')(n),b=make(parent,'fixture','Botón',()=>{});
 for(const k of ['minHeight','minWidth'])assert.equal(b.style[k],'44px');assert.equal(b.style.maxWidth,'100%');assert.equal(b.style.whiteSpace,'normal');assert.equal(b.style.overflowWrap,'anywhere');
}
testRunningTouchTargets(readFileSync(new URL('../src/running1174-ui.js',import.meta.url),'utf8'),assert);


function testRunningMetricsStressV12(R,assert){
 const shift=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10);
 const plain=x=>JSON.parse(JSON.stringify(x));
 const make=(anchor,dense)=>({...R.empty(),sessions:Object.fromEntries(Array.from({length:10000},(_,i)=>{
  const id='run-'+i.toString(16).padStart(32,'0'),minute=i%1440;
  return [id,{id,day:shift(anchor,dense?-Math.floor(i/1440):-Math.floor(i/3)),time:String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0'),distanceM:1000+i%10000,seconds:600+i%5000,mode:R.modes[i%3],type:'Rodaje suave',rpe:null,heartRate:null,elevationM:null,notes:''}];
 }))});
 const reference=(raw,today)=>{
  const rows=Object.values(raw?.sessions??{}).filter(r=>r.day>=shift(today,-6)&&r.day<=today);
  const byMode=Object.fromEntries(R.modes.map(mode=>{
   const list=rows.filter(r=>r.mode===mode),distanceM=list.reduce((s,r)=>s+r.distanceM,0),seconds=list.reduce((s,r)=>s+r.seconds,0);
   return [mode,{sessions:list.length,distanceM,seconds,pace:distanceM?Math.round(seconds*1000/distanceM):null}];
  }));
  return {sessions:rows.length,distanceM:rows.reduce((s,r)=>s+r.distanceM,0),seconds:rows.reduce((s,r)=>s+r.seconds,0),longestM:Math.max(0,...rows.map(r=>r.distanceM)),byMode};
 };
 for(const anchor of ['2027-01-03','2028-03-03']){
  for(const dense of [true,false]){
   const raw=make(anchor,dense),before=JSON.stringify(raw);
   assert.equal(R.validate(raw,{items:[]}),raw);
   for(const date of [anchor,shift(anchor,-1),shift(anchor,-6),shift(anchor,1),shift(anchor,7)]){
    assert.deepEqual(plain(R.metrics(raw,date)),reference(raw,date));
   }
   assert.equal(JSON.stringify(raw),before);
   assert.equal(R.metrics(raw,anchor).sessions,dense?10000:21);
  }
 }
 for(const raw of [undefined,R.empty()])assert.deepEqual(plain(R.metrics(raw,'2028-02-29')),reference(raw,'2028-02-29'));
 for(const date of ['2027-02-29','2026-13-01',''])assert.throws(()=>R.metrics(R.empty(),date),/Fecha inválida/);
}
testRunningMetricsStressV12(R,assert);
