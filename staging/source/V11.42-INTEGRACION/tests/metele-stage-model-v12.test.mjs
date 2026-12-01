import assert from 'node:assert/strict';
import {inspectLegacy88} from '../dist/assets/v11.42/migration88.mjs';
import '../dist/assets/v11.42/goals11993.js';
import {previewStageModelV12 as preview,verifyStageModelV12 as verify,resolveStageDayV12 as resolve} from '../src/metele-stage-model-v12.mjs';
const E=globalThis.asiaExtras830,apis={inspectDiary:inspectLegacy88,goals:globalThis.asiaGoals101,profile:E.profile100,schedule:globalThis.asiaSchedule829,reference:globalThis.asiaCore105.asia};
const id='asia-2027',other='goal-'+'a'.repeat(32),today='2026-12-01',cut='2027-01-08';
const g={id,title:'Asia 2027',kind:'Peso corporal',target:'74 kg',motivation:'',start:'2026-11-16',deadline:'2027-04-01',status:'Activa',closedOn:'',result:''};
const book={version:1,primary:other,items:[g,{...g,id:other,title:'Correr 10K',kind:'Running',target:'10 km',start:'2026-12-01',deadline:'',motivation:'Disfrutar el proceso'}]};
const diary={body:{[today]:{weight:80}},diet:{[today]:{}},work:{[today+'_0']:{ex:{Prueba:[{kg:20,reps:8,done:true}]}}},settings:{goals101:book,profile100:{version:1,displayName:'Prueba',personalContext:'',motivation:'Motivación original'},schedule829:[{from:'2026-12-14',to:'2026-12-16'}]}};
const args={diary,today,cut,apis},before=JSON.stringify(diary),model=preview(args);
let n=0;const check=x=>{assert.ok(x,'stage model '+(n+1));n++},reject=f=>{assert.throws(f);n++};
check(model.projectedBook.version===3&&model.historical.book.version===1);
check(JSON.stringify(model.projectedBook.items)===JSON.stringify(book.items)&&model.projectedBook.primary===other);
check(model.historical.book.items[0].target==='74 kg'&&model.historical.book.items[0].deadline==='2027-04-01'&&model.historical.calendar.deadline==='2027-03-08');
check(model.historical.motivation==='Motivación original'&&!model.canApply&&!model.changesOriginal);
check(JSON.stringify(verify(model,args))===JSON.stringify(model));check(JSON.stringify(diary)===before);
reject(()=>E.goals101(model.projectedBook)); // current storage must fail closed
const at=date=>resolve({date,model,diary,today,apis});
check(at('2026-11-15').referencePhase==='outside');check(at('2026-11-16').referencePhase==='preparation');
check(at('2026-12-14').referenceSlot===null);check(at('2026-12-16').referenceSlot===0);
check(at('2026-12-26').referencePhase==='vacation'&&at('2027-01-07').referencePhase==='vacation');
check(at('2027-01-08').stage==='personal'&&at('2027-01-08').referenceSlot===null&&!at('2027-01-08').usesReferenceDefaults);
check(at('2027-03-08').stage==='personal');
const mid=preview({...args,cut:'2027-01-01'});check(resolve({date:'2027-01-01',model:mid,diary,today,apis}).stage==='personal');
const late=preview({...args,cut:'2027-04-02'});check(resolve({date:'2027-03-08',model:late,diary,today,apis}).referencePhase==='outside');
reject(()=>preview({...args,cut:'2026-11-30'}));reject(()=>preview({...args,cut:'2027-02-30'}));
for(const settings of [{},{goals101:{version:2,primary:'',items:[]}},{...diary.settings,personalCalendar1173:cut}])reject(()=>preview({...args,diary:{...diary,settings}}));
for(const edit of [x=>x.cut='2027-01-09',x=>x.historical.calendar.deadline='2027-04-01',x=>x.projectedBook.items[0].id=other,x=>x.canApply=true,x=>x.historical.motivation='Cambio']){
 const copy=structuredClone(model);edit(copy);reject(()=>verify(copy,args));
}
const changed=structuredClone(diary);changed.settings.goals101.items[0].target='75 kg';reject(()=>verify(model,{...args,diary:changed}));reject(()=>verify(model,{...args,today:'2026-12-02'}));
const copy=verify(model,args);copy.historical.book.items[0].target='90 kg';check(diary.settings.goals101.items[0].target==='74 kg'&&model.historical.book.items[0].target==='74 kg');
check(JSON.stringify(diary)===before);
console.log('Stage model: '+n+' checks passed; proposed book, stable IDs, distinct calendar and goal dates, historical cut and no writes.');
