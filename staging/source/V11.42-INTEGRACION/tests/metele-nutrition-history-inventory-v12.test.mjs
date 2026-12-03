import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {empty84,validate84,totals84} from '../../../../model84.mjs';
import {importFoods84} from '../../../../integration84.mjs';
import {inventoryNutritionHistoryV12,classifyNutritionDiaryRecordV12} from '../src/metele-nutrition-history-inventory-v12.mjs';
const require=createRequire(import.meta.url),nativeRules=require('../../../../nutrition817.js');
const food={name:'Avena',basis:'50 g',kcal:190,protein:6,carbs:30,fat:4,source:'label',meal830:'Desayuno',fiber830:5,barcode830:'12345678',origin830:'Etiqueta revisada'};
const diary={diet:{
 '2026-11-25':{foods52:[food,{...food}],intakeKcal:700,proteinG:25,intakeComplete:true,water52:1500,waterHistory880:[{ml:500}],nutritionGoal880:{calories:2000,protein:120},ad:'no'},
 '2026-11-26':{intakeKcal:900,proteinG:40,intakeComplete:false},
 '2026-11-27':{foods52:[{...food,carbs:null}],intakeKcal:190,proteinG:6,intakeComplete:true},
 'invalid-day':{foods52:[food]}
},settings:{favorites52:[food],recipes52:[{name:'Avena',servings:2,ingredients:[food]}]},importedDietV12:{test:true}};
let prefs=importFoods84(empty84(),'2026-11-25',diary.diet['2026-11-25'].foods52);
prefs.trash.push({area:'foods',item:prefs.foods.pop(),at:1000});
prefs.foods.push({id:'pro-only',day:'2026-11-28',meal:'Cena',name:'Arroz',source:'Manual',kcal:200,protein:4,carbs:null,fat:1,fiber:null});
const args={diary,preferencesRead:{revision:3,payload:prefs},validate84,nativeRules,totals84};
const before=JSON.stringify(args),result=inventoryNutritionHistoryV12(args);
assert.deepEqual(result.sourceCounts,{legacyDays:4,proFoods:2,trashedFoods:1});
assert.deepEqual(result.legacy.map(x=>x.record),Object.values(diary.diet));
assert.equal(result.legacy[0].official.intakeKcal,700);
assert.equal(result.legacy[0].detail.intakeKcal,380);
assert.equal(result.legacy[0].official.intakeComplete,true);
assert.equal(result.legacy[1].detail.kcal,null);
assert.equal(result.legacy[2].detail.carbs,null);
assert.equal(result.legacy[3].day,null);
assert.deepEqual(result.legacy[0].record.foods52,[food,food]);
assert.deepEqual(result.settings,diary.settings);
assert.deepEqual(result.importedDiet,diary.importedDietV12);
assert.deepEqual(result.preferencesPayload,prefs);
assert.equal(result.chronology[0].copyCount,2);
assert.equal(result.chronology[0].needsReconciliation,true);
assert.equal(result.chronology[0].combinedIntake,null);
assert.equal(result.chronology.at(-1).proDetail.kcal,200);
assert.equal(result.chronology.at(-1).proDetail.carbs,null);
assert.equal(result.chronology.at(-1).needsReconciliation,false);
assert.equal(JSON.stringify(args),before);
result.legacy[0].record.foods52[0].kcal=999;
assert.equal(food.kcal,190);
const empty=inventoryNutritionHistoryV12({...args,diary:{},preferencesRead:{revision:0,payload:{}}});
assert.deepEqual(empty.sourceCounts,{legacyDays:0,proFoods:0,trashedFoods:0});
assert.equal(empty.chronology.length,0);
assert.throws(()=>inventoryNutritionHistoryV12({...args,preferencesRead:{revision:0,payload:prefs}}),/inicial/);
assert.throws(()=>inventoryNutritionHistoryV12({...args,preferencesRead:null}),/no verificables/);
console.log('Nutrition inventory: preserved details, official totals, macros, categories, copy markers, trash, preferences and unknowns PASS');

const waterOnly={water52:500,waterHistory880:{base:250,entries:[{at:1000,delta:250}]}};
const badWater={...waterOnly,water52:600};
const classifications=[
 [waterOnly,'hydration-only'],[{water52:0},'hydration-only'],[{water52:null},'hydration-only'],
 [badWater,'unverified'],[{waterHistory880:{base:0,entries:[]}},'unverified'],
 [{water52:-1},'unverified'],[{water52:1.5},'unverified'],
 [{water52:500,extension:{keep:true}},'unverified'],
 [{water52:500,foods52:[]},'legacy-intake'],[{intakeComplete:false},'legacy-intake'],
 [{intakeKcal:null},'legacy-intake'],[{ad:'vac'},'legacy-intake'],[{nutritionGoal880:null},'legacy-intake'],
 [{},'empty-record'],[null,'unverified'],
 [{water52:500,waterHistory880:{base:250,entries:[{at:1000,delta:250,extra:true}]}},'unverified'],
 [{water52:500,waterHistory880:{base:0,entries:[{at:1000,delta:-1},{at:2000,delta:501}]}},'unverified']
];
for(const [record,kind] of classifications){
 const snapshot=JSON.stringify(record);
 assert.equal(classifyNutritionDiaryRecordV12(record),kind);
 assert.equal(JSON.stringify(record),snapshot);
}
const hydrationInventory=inventoryNutritionHistoryV12({...args,diary:{diet:{'2026-11-28':waterOnly}}});
assert.equal(hydrationInventory.legacy[0].sourceKind,'hydration-only');
assert.deepEqual(hydrationInventory.legacy[0].record,waterOnly);
assert.equal(hydrationInventory.chronology.find(d=>d.day==='2026-11-28').needsReconciliation,true);
console.log('Nutrition source classification: verified hydration, historical intake and unknown fields preserved; no gates relaxed PASS');
