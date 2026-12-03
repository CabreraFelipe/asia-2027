import assert from 'node:assert/strict';
import {validateExtractedPlan} from '../src/document-plan-import.mjs';
import {validateDietPlanBook,reviewDietPlan,applyDietPlan,dietDay,recordDietMeal,dietAdherence,dietScheduleCoverage,reviewDietMealEntry} from '../src/document-diet-plan.mjs';
const date='2026-11-30',next='2026-12-01',id='dietplan-'+'a'.repeat(32);
const document={version:1,kind:'diet',name:'Mi dieta',notes:'Tomar agua',uncertainties:[],days:[{label:'Día tipo',weekday:null,sections:[{label:'Desayuno',alternatives:[{label:'Opción A',items:[{name:'Avena',quantity:'50 g',source:'50 g de avena'}]},{label:'Opción B',items:[{name:'Pan',quantity:'2 rebanadas',source:'2 rebanadas de pan'}]}]},{label:'Almuerzo',items:[{name:'Arroz',quantity:null,source:'Arroz'}]}]}]};
assert.deepEqual(validateExtractedPlan(document),document);
const config={id,start:date,end:'2026-12-06',dayMap:[null,0,0,null,null,null,null]};
const book=validateDietPlanBook(undefined),review=reviewDietPlan(book,document,config,date);
assert.throws(()=>applyDietPlan(book,review,date));
assert.throws(()=>applyDietPlan(book,review,next,{confirmed:true}));
const saved=applyDietPlan(book,review,date,{confirmed:true});
assert.deepEqual(book,{version:1,plans:[],logs:[]});
assert.throws(()=>applyDietPlan(saved,review,date,{confirmed:true}));
assert.throws(()=>reviewDietPlan(saved,document,{...config,id:'dietplan-'+'b'.repeat(32)},date));
assert.throws(()=>reviewDietPlan(book,{...document,uncertainties:['Porción ilegible']},config,date));
assert.throws(()=>reviewDietPlan(book,{...document,days:[{...document.days[0],weekday:1}]},config,date));
const d=dietDay(saved,date);assert.equal(d.meals[0].alternatives.length,2);assert.equal(d.meals[1].alternatives[0].items[0].quantity,null);assert.equal(d.meals[0].log,null);
assert.equal(dietDay(saved,'2026-12-02'),null);
const entry={planId:id,day:date,meal:0,choice:1,status:'followed'};
assert.throws(()=>recordDietMeal(saved,entry,date));assert.throws(()=>recordDietMeal(saved,{...entry,day:next},date,{confirmed:true}));
assert.throws(()=>recordDietMeal(saved,{...entry,choice:8},date,{confirmed:true}));
let tracked=recordDietMeal(saved,entry,date,{confirmed:true});
tracked=recordDietMeal(tracked,{...entry,meal:1,choice:null,status:'skipped'},date,{confirmed:true});
tracked=recordDietMeal(tracked,{...entry,day:next,status:'partial'},next,{confirmed:true});
assert.equal(dietDay(tracked,date).meals[0].log.choice,1);
assert.deepEqual(dietAdherence(tracked,date,next,next),{scheduled:4,followed:1,partial:1,skipped:1,unrecorded:1,recorded:3,completionRate:.75,followedRate:1/3});
tracked=recordDietMeal(tracked,{...entry,status:'partial'},next,{confirmed:true});
assert.equal(tracked.logs.length,3);assert.equal(dietAdherence(tracked,date,next,next).followed,0);
assert.equal(saved.logs.length,0);
assert.throws(()=>validateDietPlanBook({...tracked,logs:[...tracked.logs,tracked.logs[0]]}));
console.log('Imported diet: alternatives, explicit schedule, missing quantities, consent, adherence and no automatic intake PASS');

assert.deepEqual(dietScheduleCoverage(date,next,config.dayMap),{occurrences:[0,1,1,0,0,0,0],scheduledDays:2,missingWeekdays:[]});
assert.deepEqual(dietScheduleCoverage(date,date,config.dayMap).missingWeekdays,[2]);
assert.throws(()=>reviewDietPlan(book,document,{...config,end:date},date),/todos los días/);
assert.throws(()=>dietScheduleCoverage('2026-02-30',next,config.dayMap));
assert.equal(dietScheduleCoverage(date,'2026-12-06',Array(7).fill(0)).scheduledDays,7);
assert.equal(dietScheduleCoverage(date,'2026-12-06',Array(7).fill(null)).scheduledDays,0);
const meal=d.meals[0];assert.throws(()=>reviewDietMealEntry(meal,id,date,null,'followed'));assert.throws(()=>reviewDietMealEntry(meal,id,date,0,''));assert.throws(()=>reviewDietMealEntry(meal,id,date,2,'partial'));
assert.deepEqual(reviewDietMealEntry(meal,id,date,1,'followed'),entry);
assert.deepEqual(reviewDietMealEntry(meal,id,date,null,'skipped'),{...entry,choice:null,status:'skipped'});
assert.deepEqual(reviewDietMealEntry(d.meals[1],id,date,0,'partial'),{...entry,meal:1,choice:0,status:'partial'});
const common=structuredClone(document);for(const a of common.days[0].sections[0].alternatives)a.items.unshift({name:'Yogur',quantity:'1 pote',source:'1 pote de yogur'});
const commonBook=applyDietPlan(book,reviewDietPlan(book,common,config,date),date,{confirmed:true});assert.deepEqual(dietDay(commonBook,date).meals[0].alternatives.map(a=>a.items.map(i=>i.name)),[['Yogur','Avena'],['Yogur','Pan']]);
assert.equal(dietAdherence(commonBook,date,date,date).unrecorded,2);assert.equal(commonBook.logs.length,0);
console.log('Imported diet: calendar coverage, explicit selection and complete exclusive alternatives PASS');

const later=reviewDietPlan(tracked,document,{
 id:'dietplan-'+'b'.repeat(32),start:'2026-12-14',end:'2026-12-15',dayMap:config.dayMap
},date);
const twoPlans=applyDietPlan(tracked,later,date,{confirmed:true});
assert.deepEqual(dietAdherence(twoPlans,'2026-11-29','2026-12-14','2026-12-15'),{
 scheduled:6,followed:0,partial:2,skipped:1,unrecorded:3,recorded:3,completionRate:.5,followedRate:0
});
assert.equal(dietAdherence(twoPlans,'2026-12-07','2026-12-13','2026-12-15').scheduled,0);
assert.equal(dietDay(twoPlans,'2026-12-14').notes,document.notes);
assert.deepEqual(dietDay(twoPlans,'2026-12-14').meals[0].alternatives,document.days[0].sections[0].alternatives);

 
// Exercise the real weekly-report source with the real imported-diet domain.
// Only unrelated legacy report dependencies are stubbed; no writes to the diary.
const {readFileSync}=await import('node:fs');
const {runInNewContext}=await import('node:vm');
const weeklySource=readFileSync(new URL('../src/metele-weekly-report-v12.js',import.meta.url),'utf8');
function renderImportedWeek(raw,start='2026-11-30',end='2026-12-06',control='2026-12-07',evaluation={}){
 const metric={value:null,count:0},view={innerHTML:'',textContent:''},input={value:control},diary={settings:{},body:{},diet:{},...(raw===undefined?{}:{importedDietV12:raw})};
 const before=JSON.stringify(diary),calls=[];
 const context={data:diary,$:key=>key==='weeklyDate'?input:view,date:()=>control,validDate:()=>true,mon:x=>x,entries:Object.entries,valid:Number.isFinite,fmt:(x,n)=>Number(x).toFixed(n),esc:x=>String(x),labelDate:x=>x,chart:()=>'',fields:[],fixed:String,window:{
   asiaProgress818:{weekly887:()=>({current:{start,end,report:{days:7,weight:metric,steps:metric,kcal:metric,protein:metric,sleep:metric},adherence:{yes:0,partial:0,no:0},evaluated:0,legacyCount:0,outside:7,sessions:[],planned:0,matched:0,optional:0,cardio:metric,recovery:metric,...evaluation},weightChange:null})},
   asiaSchedule829:{planned:()=>null},asiaExtras830:{goals101:()=>({items:[],primary:''})},
   asiaImportedDiet:{dietAdherence:(book,from,to,today)=>{calls.push([from,to,today]);return dietAdherence(book,from,to,today)}}
 }};
 const html=runInNewContext(weeklySource+'\nweekReport();',context);
 assert.equal(html,view.innerHTML);
 assert.equal(JSON.stringify(diary),before,'Weekly preview must not write to diary');
 assert.deepEqual(calls,raw===undefined?[]:[[start,end,control]]);
 return html;
}
const followedWeek=renderImportedWeek(tracked);
assert.match(followedWeek,/id="weeklyImportedDietV12"/);
assert.match(followedWeek,/<th scope="row">Cobertura de registros<\/th><td>3\/4 comidas previstas<\/td>/);
assert.match(followedWeek,/<th scope="row">Parciales<\/th><td>2<\/td>/);
assert.match(followedWeek,/<th scope="row">No realizadas<\/th><td>1<\/td>/);
assert.match(followedWeek,/<th scope="row">Sin registrar<\/th><td>1<\/td>/);
assert.match(followedWeek,/0\/3 \(0 %\)/);
assert.match(followedWeek,/Las comidas sin registrar no se consideran incumplidas/);
const untrackedWeek=renderImportedWeek(saved);
assert.match(untrackedWeek,/0\/4 comidas previstas/);
assert.match(untrackedWeek,/No evaluable sin registros/);
assert.doesNotMatch(renderImportedWeek(undefined),/id="weeklyImportedDietV12"/);
assert.doesNotMatch(renderImportedWeek(twoPlans,'2026-12-07','2026-12-13','2026-12-14'),/id="weeklyImportedDietV12"/);
console.log('Weekly imported diet: real domain totals, no-plan/empty tracking, correct closed week and read-only report PASS');

const evaluatedWeek=renderImportedWeek(tracked,'2026-11-30','2026-12-06','2026-12-07',{evaluated:3,legacyCount:1,outside:3,adherence:{yes:1,partial:1,no:1}});
assert.match(evaluatedWeek,/<h3>Evaluación nutricional<\/h3>/);
for(const [label,value] of [['Días evaluados',3],['Cumplidos',1],['Parciales',1],['No cumplidos',1],['Registros sin evaluación verificable',1],['Días sin evaluación registrada',3]])assert.ok(evaluatedWeek.includes('<th scope="row">'+label+'</th><td>'+value+'</td>'));
assert.match(evaluatedWeek,/Los demás registros se conservan y no cuentan como incumplidos/);
assert.match(evaluatedWeek,/3\/4 comidas previstas/);
assert.doesNotMatch(renderImportedWeek(undefined),/<h3>Evaluación nutricional<\/h3>/);
const onlyUnverified=renderImportedWeek(undefined,'2026-11-30','2026-12-06','2026-12-07',{evaluated:0,legacyCount:2,outside:5});
assert.match(onlyUnverified,/<th scope="row">Días evaluados<\/th><td>0<\/td>/);
assert.match(onlyUnverified,/<th scope="row">No cumplidos<\/th><td>0<\/td>/);
assert.match(onlyUnverified,/<th scope="row">Registros sin evaluación verificable<\/th><td>2<\/td>/);
console.log('Weekly report: saved nutrition evaluations, incomplete evidence, empty week and separate meal adherence PASS');

const {reviewDietShoppingV12,buildDietShoppingV12}=await import('../src/document-diet-plan.mjs');
const shoppingBefore=JSON.stringify(tracked),shoppingReview=reviewDietShoppingV12(tracked,date,'2026-12-02');
assert.deepEqual(shoppingReview.days.map(x=>x.meals.length),[2,2,0]);
const selection=[{day:date,meal:0,choice:0},{day:date,meal:1,choice:0},{day:next,meal:0,choice:1},{day:next,meal:1,choice:null}];
const shoppingDraft=buildDietShoppingV12(tracked,shoppingReview,selection);
assert.deepEqual(shoppingDraft.rows.map(x=>[x.name,x.quantity]),[['Avena','50 g'],['Arroz',null],['Pan','2 rebanadas']]);
assert.deepEqual(shoppingDraft.noPlanDays,['2026-12-02']);
assert.equal(shoppingDraft.omittedMeals.length,1);
assert.equal(shoppingDraft.reviewOnly,true);
assert.throws(()=>buildDietShoppingV12(tracked,shoppingReview,selection.slice(1)),/todas/);
assert.throws(()=>buildDietShoppingV12(tracked,shoppingReview,selection.map(x=>({...x,choice:99}))),/alternativa/);
assert.throws(()=>buildDietShoppingV12(saved,shoppingReview,selection),/Cambió/);
assert.throws(()=>buildDietShoppingV12(tracked,shoppingReview,selection.map(x=>({...x,choice:null}))),/No hay/);
assert.throws(()=>reviewDietShoppingV12(tracked,date,'2027-01-01'),/31/);
assert.equal(JSON.stringify(tracked),shoppingBefore);
console.log('Imported diet shopping: dates, exclusive alternatives, unknown quantities, no-plan days, stale review and no writes PASS');

const groupingDoc=structuredClone(document);
groupingDoc.days[0].sections=[{label:'Comida',items:[
 {name:'Arroz',quantity:'100 g',source:'100 g arroz'},
 {name:'Arroz',quantity:'0,25 kg',source:'0,25 kg arroz'},
 {name:'Arroz cocido',quantity:'100 g',source:'100 g arroz cocido'},
 {name:'Leche',quantity:'0.5 l',source:'0.5 l leche'},
 {name:'Leche',quantity:'200 ml',source:'200 ml leche'},
 {name:'Huevos',quantity:'2 unidades',source:'2 huevos'},
 {name:'Huevos',quantity:'0,5 unidad',source:'medio huevo'},
 {name:'Arroz',quantity:'1 taza',source:'1 taza arroz'},
 {name:'Aceite',quantity:null,source:'Aceite'}
]}];
const groupingBook=applyDietPlan(book,reviewDietPlan(book,groupingDoc,config,date),date,{confirmed:true});
const groupingReview=reviewDietShoppingV12(groupingBook,date,next);
const groupedShopping=buildDietShoppingV12(groupingBook,groupingReview,[{day:date,meal:0,choice:0},{day:next,meal:0,choice:0}]);
assert.deepEqual(groupedShopping.grouped.map(x=>[x.name,x.amount,x.unit]),[['Arroz',700,'g'],['Arroz cocido',200,'g'],['Leche',1400,'ml'],['Huevos',4,'unidades']]);
assert.equal(groupedShopping.grouped[0].sources.length,4);
assert.equal(groupedShopping.unresolved.length,6);
assert.equal(groupedShopping.grouped.reduce((n,x)=>n+x.sources.length,0)+groupedShopping.unresolved.length,groupedShopping.rows.length);
console.log('MET-005 grouping: metric conversion, exact labels, fractional counts, unresolved quantities and source conservation PASS');
