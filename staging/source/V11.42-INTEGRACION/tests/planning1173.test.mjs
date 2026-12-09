import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
const dir=fileURLToPath(new URL('../dist/assets/v11.42/diary/',import.meta.url));
assert.equal(readFileSync(dir+'schedule829.js','utf8'),readFileSync(dir+'../schedule829.js','utf8'));
assert.equal(readFileSync(dir+'schedule829.js','utf8'),readFileSync(new URL('../dist/server/schedule829.js',import.meta.url),'utf8'));
const ctx=createContext({module:{exports:{}}});
// The original planner's CommonJS branch imports its already loaded schedule.
// Permit only this exact dependency; never execute an unpatched root module.
ctx.require=specifier=>{assert.equal(specifier,'./schedule829.js');return ctx.asiaSchedule829};
for(const n of ['core105.js','gym826.js','schedule829.js','training102.js','progress818.js','planner820.js']){ctx.module.exports={};runInContext(readFileSync(dir+n,'utf8'),ctx,{filename:n});if(n==='progress818.js')ctx.weightTrend=ctx.module.exports;}
const s=ctx.asiaSchedule829,t=ctx.asiaTraining102,p=ctx.module.exports;
const today='2026-11-26',prior='2026-11-23',future='2026-11-30',legacy={goals101:{version:1}};
const cfg={name:'Plan personal',objective:'Fuerza',equipment:'Mancuernas y banco',minutes:45,start:today,end:'2027-01-20',days:[1,4]};
assert.equal(s.planned(prior,legacy),0);assert.equal(s.planned(future,legacy),0);
assert.throws(()=>t.generate(cfg,legacy));
const personal=JSON.parse(JSON.stringify({goals101:{version:2,primary:'',items:[]},personalCalendar1173:today}));
assert.equal(s.planned(prior,personal),null);assert.equal(s.planned(future,{}),null);assert.equal(s.planned(future,{goals101:{version:2,items:[],primary:''}}),null);assert.equal(s.referenceAt(future,legacy),true);assert.equal(s.referenceAt(future,{}),false);const neutral=p.agenda({settings:{},work:{},diet:{},body:{}},'2026-12-28',today);assert.equal(neutral.planned,0);assert.ok(neutral.days.every(d=>d.phase==='outside'&&!d.control));assert.equal(s.planned(future,personal),null);
assert.throws(()=>s.programmes({personalCalendar1173:today}));
assert.throws(()=>s.programmes({...personal,personalCalendar1173:'2026-02-30'}));
const draft=t.generate(cfg,personal);const next=t.activate(personal,draft,today,'prog-'+'a'.repeat(32));
assert.equal(s.planned(prior,next),null);assert.equal(s.planned(today,next),5);assert.equal(s.planned(future,next),4);
assert.equal(s.programmeAt(today,next).name,'Plan personal');assert.equal(s.planned('2026-12-26',next),null);
assert.equal(s.planned('2026-12-28',next),4);assert.equal(s.planned('2027-01-25',next),null);
assert.throws(()=>s.move({settings:next,work:{}},today,'2026-11-27',today));
assert.equal(personal.routines826,undefined);assert.equal(next.routines826.length,2);
const agenda=p.agenda({settings:next,work:{},diet:{},body:{}},future,today);assert.equal(agenda.planned,2);assert.equal(agenda.days[0].control,false);
console.log('Personal planning: legacy preserved, opt-in dates, early programme, independent holiday calendar, stable slots and weekly agenda PASS');

const weights=Object.fromEntries(Array.from({length:20},(_,i)=>['2027-04-'+String(i+11).padStart(2,'0'),{weight:80-i/10}]));weights['2027-05-01']={weight:100};const wt=ctx.weightTrend.trajectoryPersonalV12(weights,'2027-05-01');assert.equal(wt.pts.length,20);assert.ok(Math.abs(wt.slope+0.1)<1e-9);assert.equal(wt.count7,7);assert.equal(Object.hasOwn(wt,'gap'),false);assert.equal(Object.hasOwn(wt,'projected'),false);assert.equal(ctx.weightTrend.trajectoryPersonalV12({},'2027-05-01').slope,undefined);console.log('Neutral weight trend: closed-day measurements only, no inherited deadline or target PASS');

// A personal weekly review is optional, including before a training plan exists.
const later='2027-05-10',empty={goals101:{version:2,primary:'',items:[]}};
for(const prefs of [{enabled:{weekly:true}},{cloudEnabled:{weekly:true}}]){const a=p.agenda({settings:{...empty,reminders821:prefs},body:{},diet:{},work:{}},later,later);assert.equal(a.planned,0);assert.equal(a.days[0].control,true);assert.ok(a.days.slice(1).every(d=>!d.control));assert.ok(a.days.every(d=>d.phase==='outside'));}
const optedOut=p.agenda({settings:{...empty,reminders821:{enabled:{weekly:false},cloudEnabled:{weekly:false}}},body:{},diet:{},work:{}},later,later);assert.ok(optedOut.days.every(d=>!d.control));
const oldFuture=p.agenda({settings:legacy,body:{},diet:{},work:{}},later,later);assert.ok(oldFuture.days.every(d=>!d.control));
console.log('Personal weekly calendar: only explicit local or cloud opt-in, no inherited control, legacy range preserved PASS');
