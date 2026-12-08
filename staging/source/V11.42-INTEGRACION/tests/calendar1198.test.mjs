import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
const ctx=createContext({});for(const n of ['running1174.js','sport1177.js','calendar1198.js'])runInContext(readFileSync(new URL('../src/'+n,import.meta.url),'utf8'),ctx);
const {asiaRunning1174:R,asiaSport1177:Sport,asiaCalendar1198:C}=ctx,plain=x=>JSON.parse(JSON.stringify(x));
const today='2026-11-26',id='goal-'+'a'.repeat(32),sid='goal-'+'b'.repeat(32),pid='sportprofile-'+'c'.repeat(32),goals={items:[{id,kind:'Running',status:'Activa'},{id:sid,kind:'Rendimiento deportivo',status:'Activa'}]},S={planned:(d,s)=>d==='2026-12-14'?4:null};
let running=R.addTarget(undefined,{goalId:id,distanceM:10000,raceDate:'2027-01-07',targetSeconds:null},goals);
const profile={level:'Habitual',surface:'Cinta',availableMinutes:45,progress:false,symptoms:'Sin síntomas preocupantes',quality:'Intervalos'};
const input={goalId:id,start:'2026-11-30',end:'2027-01-06',days:[1,3,6],weeklyMinutes:120,longestMinutes:45,profile};
const draft=R.draft(input,running,goals,{},today,{planned:()=>null});running=R.activate(running,draft,'runplan-'+'d'.repeat(32),goals,{},today,{planned:()=>null});
running=R.addSession(running,{id:'run-'+'e'.repeat(32),day:today,time:'08:00',distanceM:5000,seconds:1800,mode:'Cinta',type:'Rodaje suave',rpe:null,heartRate:null,elevationM:null,notes:''},goals,today);
const sp={id:pid,goalId:sid,created:today,sport:'Fútbol',other:'',position:'Extremo',level:'Habitual',strength:'Habitual',plyometrics:'Habitual',context:'Recreativo',priorities:['Aceleración','Cambios de dirección','Equilibrio'],location:'Cancha',surface:'Césped',inventory:['Conos'],minutes:40,symptoms:'Sin síntomas preocupantes',safeSpace:true};
let sport=Sport.put(undefined,'profiles',sp,goals,today);sport=Sport.put(sport,'events',{id:'sportevent-'+'f'.repeat(32),profileId:pid,day:'2026-12-15',type:'Partido',minutes:90,notes:''},goals,today);
const data={settings:{goals101:goals},running1174:running,sport1177:sport,work:{[today+'_4']:{}}},api={R,S,Sport,G:x=>x},original=JSON.stringify(data);
const gym={revision:1,payload:{active:null,planned:[{date:'2026-12-14'}],sessions:[{date:today}]}};
const m=plain(C.project(data,gym,'2026-12-14',today,api));assert.equal(m.rows.length,14);assert.equal(m.proKnown,true);assert.equal(m.rows[0].planned.length,3);assert.equal(m.rows[0].warnings.length,2);assert.equal(m.rows[1].events[0].label,'Partido');
const past=C.project(data,gym,today,today,api);assert.equal(past.rows[0].actual.length,3);
const unknown=C.project(data,null,today,today,api);assert.equal(unknown.proKnown,false);assert.ok(unknown.rows.every(r=>r.warnings.includes('Agenda PRO no verificada')));
assert.equal(C.project(data,{revision:1,payload:{planned:[{date:'bad'}],sessions:[],active:null}},today,today,api).proKnown,false);
assert.equal(C.project(data,{revision:0,payload:{}},today,today,api).proKnown,true);
assert.throws(()=>C.project(data,gym,'bad',today,api));assert.throws(()=>C.project(data,gym,today,today,api,43));assert.equal(JSON.stringify(data),original);
console.log('Integrated read-only calendar: sources, historical records, collisions, adjacent recovery, unknown PRO and immutability PASS');


// UX-028: contextual read-only calendar copy; domain flags remain authoritative.
function testCalendarCopyV12(source,C,data,gym,today,api,assert){
 const a=source.indexOf('function render(model)'),z=source.indexOf('async function update()',a);assert.ok(a>=0&&z>a);
 const n=(tag,text='')=>({tag,textContent:text,children:[],append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x}});
 const body=n('div'),status=n('p'),render=new Function('n','body','status',source.slice(a,z)+'return render;')(n,body,status);
 const before=JSON.stringify(data),model=C.project(data,gym,'2026-12-14',today,api),snapshot=JSON.stringify(model);
 render(model);assert.equal(body.children.length,14);assert.match(status.textContent,/Agenda local de Gym PRO consultada/);
 const rowText=box=>box.children.map(x=>x.textContent).join(' | ');
 assert.match(rowText(body.children[0]),/Previsto · Gym clásico/);assert.match(rowText(body.children[0]),/Tenés actividades que coinciden/);
 assert.match(rowText(body.children[1]),/Evento declarado · Partido/);
 const emptyIndex=model.rows.findIndex(x=>x.empty);assert.ok(emptyIndex>=0);assert.match(rowText(body.children[emptyIndex]),/Todavía no hay actividades previstas ni registros/);assert.match(rowText(body.children[emptyIndex]),/No significa que tengas el día libre/);
 assert.equal(JSON.stringify(model),snapshot);
 const blank=d=>({day:d,planned:[],events:[],actual:[],warnings:[],empty:true});
 render({...model,rows:[blank('2026-11-25'),blank(today),blank('2026-11-27')]});
 assert.match(rowText(body.children[0]),/para ese día.*hayas descansado/);assert.match(rowText(body.children[1]),/para hoy.*estés descansando/);assert.match(rowText(body.children[2]),/Todavía.*día libre/);
 render({...model,proActive:true});assert.match(status.textContent,/Tenés una sesión PRO activa/);
 const unknown=C.project(data,null,'2026-12-14',today,api);render(unknown);assert.match(status.textContent,/No pudimos verificar Gym PRO/);
 const u=unknown.rows.findIndex(x=>x.empty);assert.ok(u>=0);assert.match(rowText(body.children[u]),/Falta verificar Gym PRO/);assert.ok(!rowText(body.children[u]).includes('descansado'));
 render(C.project(data,gym,today,today,api));assert.match(rowText(body.children[0]),/Registros · Running · 1/);
 assert.equal(JSON.stringify(data),before);
}
testCalendarCopyV12(readFileSync(new URL('../src/calendar1198-ui.js',import.meta.url),'utf8'),C,data,gym,today,api,assert);
