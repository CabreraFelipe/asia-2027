import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import '../src/running1174.js';
const source=readFileSync(new URL('../src/metele-weekly-report-v12.js',import.meta.url),'utf8');
const native=globalThis.asiaRunning1174;
const metric={value:null,count:0},end='2026-12-06',start='2026-11-30',today='2026-12-07';
const mk=(id,distanceM,seconds,mode,day)=>({id,day,time:'10:00',distanceM,seconds,mode,type:'Rodaje suave',rpe:null,heartRate:null,elevationM:null,notes:''});
const ids=[1,2,3,4].map(n=>'run-'+String(n).repeat(32));
const running=native.empty();
for(const row of [mk(ids[0],5000,1500,'Exterior',start),mk(ids[1],3000,1080,'Cinta',end),mk(ids[2],2000,720,'Exterior','2026-12-07'),mk(ids[3],1000,600,'Pista','2026-11-29')])running.sessions[row.id]=row;
function render(raw,fatigue={value:3,count:2},proSummary=null,fixture={}){
 const diary={settings:{},diet:{},body:fixture.body??{},running1174:raw},before=JSON.stringify(diary),view={innerHTML:'',textContent:''},input={value:today};
 const c={start,end,report:{days:7,weight:fixture.weight??metric,steps:metric,kcal:metric,protein:metric,sleep:{value:7.5,count:4}},adherence:{yes:0,partial:0,no:0},evaluated:0,legacyCount:0,outside:7,sessions:fixture.sessions??[],planned:0,matched:0,optional:0,cardio:metric,recovery:{value:4,count:3},fatigue};
 const context={proSummary,data:diary,$:id=>id==='weeklyDate'?input:view,date:()=>today,validDate:()=>true,mon:d=>d,entries:Object.entries,valid:Number.isFinite,fmt:(n,k)=>n.toFixed(k),esc:String,labelDate:String,chart:()=>'',fields:[],fixed:String,routines:[],window:{asiaRunning1174:native,asiaProgress818:{weekly887:()=>({current:c,weightChange:null})},asiaSchedule829:{planned:()=>null},asiaExtras830:{goals101:()=>({items:[],primary:''})}}};
 const html=runInNewContext(source+'\nweekReport(proSummary);',context);
 assert.equal(view.innerHTML,html);assert.equal(JSON.stringify(diary),before);
 return html;
}
const html=render(running);
assert.ok(html.includes('<th scope="row">Distancia registrada</th><td>8.00 km</td>'));
assert.ok(html.includes('43 min 00 s'));
assert.ok(html.includes('Exterior</th><td>1 sesión · 5.00 km · 5:00 min/km'));
assert.ok(html.includes('Cinta</th><td>1 sesión · 3.00 km · 6:00 min/km'));
assert.ok(!html.includes('Pista</th>'));
assert.ok(html.includes('Fatiga percibida promedio</th><td>3.0 /5 · 2/7 días'));
assert.ok(html.includes('7.5 h · 4/7 días'));
assert.ok(html.includes('4.0 /5 · 3/7 días'));
assert.ok(html.includes('No se suman sus tiempos.'));
assert.ok(render(undefined,{value:null,count:0}).includes('Distancia registrada</th><td>Sin registros'));
assert.ok(render(undefined,{value:null,count:0}).includes('Fatiga percibida promedio</th><td>Sin datos'));
assert.ok(render({version:99}).includes('Registros no verificables'));
assert.ok(html.includes('No registraste sesiones con series'));
assert.ok(html.includes('Necesitás al menos 3 pesajes en cada semana'));
assert.ok(html.includes('No hace falta completar datos que no mediste'));
assert.ok(!html.includes('No registraste carreras durante esta semana'));
const emptyHtml=render(undefined);assert.ok(emptyHtml.includes('Si corriste, podés registrarlas en Running'));
const one=render(running,undefined,null,{body:{[start]:{weight:75}},weight:{value:75,count:1},sessions:[{day:start,routine:0,sets:1,matching:false}]});
assert.ok(one.includes('Registraste 1 sesión con series'));assert.ok(one.includes('Tenés 1 pesaje registrado'));assert.ok(one.includes('1 serie válida'));assert.ok(one.includes('No alcanza para estimar una tendencia'));assert.ok(!one.includes('No hace falta completar datos que no mediste'));
console.log('Weekly performance: closed dates, native validated Running, surface separation, recovery coverage, missing/invalid data and no writes PASS');

const withPro=render(running,undefined,{kind:'verified',start,end,sessions:2,days:1,effectiveSets:8});
assert.ok(withPro.includes('Sesiones PRO registradas</th><td>2'));
assert.ok(withPro.includes('Días con sesiones PRO</th><td>1/7'));
assert.ok(withPro.includes('Series efectivas PRO</th><td>8'));
assert.ok(withPro.includes('No se suman a las sesiones clásicas'));
assert.ok(render(running,undefined,{kind:'unavailable'}).includes('No se pudo verificar esta fuente'));
assert.ok(!render(running,undefined,{kind:'verified',start:'2026-11-23',end:'2026-11-29',sessions:2,days:1,effectiveSets:8}).includes('Series efectivas PRO'));
console.log('Weekly PRO display: separate source, unavailable and stale period rejection PASS');


// Async review must discard results if the session, date or revision changes.
async function verifyAsync(mode){
 const diary={settings:{},diet:{},body:{}},raw=JSON.stringify(diary),input={value:today},view={innerHTML:'',textContent:'',isConnected:true};
 const c={start,end,report:{days:7,weight:metric,steps:metric,kcal:metric,protein:metric,sleep:metric},adherence:{yes:0,partial:0,no:0},evaluated:0,legacyCount:0,outside:7,sessions:[],planned:0,matched:0,optional:0,cardio:metric,recovery:metric,fatigue:metric};
 let reads=0,validated=0;
 const payload={sessions:[{date:start,entries:[{series:[{kind:'effective',done:true},{kind:'warmup',done:true},{kind:'effective',done:false}]}]},{date:'2026-12-07',entries:[]}],active:{date:start}};
 const context={data:diary,disk600:raw,blocked600:mode==='blocked',key:'fixture',localStorage:{getItem:()=>raw},$:id=>id==='weeklyDate'?input:view,date:()=>today,validDate:()=>true,mon:d=>d,entries:Object.entries,valid:Number.isFinite,fmt:(n,k)=>n.toFixed(k),esc:String,labelDate:String,chart:()=>'',fields:[],fixed:String,routines:[],window:{asiaProgress818:{weekly887:()=>({current:c,weightChange:null})},asiaSchedule829:{planned:()=>null},asiaExtras830:{goals101:()=>({items:[],primary:''})}}};
 context.asiaCandidateSession={moduleStore:{read:async name=>{assert.equal(name,'gym');reads++;if(mode==='account'&&reads===1)context.asiaCandidateSession={};if(mode==='date'&&reads===1)input.value='2026-11-30';if(mode==='read-error')throw Error('fixture');return {revision:mode==='revision'&&reads===2?2:1,payload}}}};
 context.loadGym=async()=>({validateGym:x=>{validated++;assert.equal(x,payload);return x}});
 const outcome=await runInNewContext(source+'\nweeklyWithProV12(loadGym);',context);
 assert.equal(JSON.stringify(diary),raw);
 if(mode==='ok'){assert.equal(outcome,true);assert.equal(reads,2);assert.equal(validated,1);assert.ok(view.innerHTML.includes('Series efectivas PRO</th><td>1'));}
 else if(mode==='read-error'){assert.equal(outcome,true);assert.ok(view.innerHTML.includes('No se pudo verificar esta fuente'));}
 else{assert.equal(outcome,false);assert.ok(!view.innerHTML.includes('Series efectivas PRO'));if(mode==='blocked'){assert.equal(reads,0);assert.equal(view.innerHTML,'');}}
}
for(const mode of ['ok','blocked','account','date','revision','read-error'])await verifyAsync(mode);
console.log('Weekly PRO async review: session/date/revision fences, read failure and no writes PASS');
