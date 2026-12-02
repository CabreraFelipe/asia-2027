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
