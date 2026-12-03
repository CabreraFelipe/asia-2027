import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {seedGym,applyGym,validateGym} from '../../../../gym84.mjs';
import {empty84,validate84,totals84} from '../../../../model84.mjs';
import {importFoods84} from '../../../../integration84.mjs';
import {inspectGymReconciliationV12,inspectNutritionReconciliationV12} from '../src/metele-history-reconciliation-v12.mjs';
const require=createRequire(import.meta.url);
require('../../../../gym826.js');
const legacyRules=globalThis.asiaGym826,nativeRules=require('../../../../nutrition817.js');
let gym=seedGym();
gym=applyGym(gym,{type:'start',id:'session-a',routineId:'original-0',date:'2026-11-25'},1000);
gym=applyGym(gym,{type:'set',entryId:gym.active.entries[0].id,index:0,values:{kg:60,reps:10,rir:2,done:true}},1100);
gym=applyGym(gym,{type:'finish'},1200);
gym=applyGym(gym,{type:'watchLink',id:'session-a',watchId:'watch-a'},1300);
const work=legacyRules.exportSelected(gym.sessions,{work:{}},['session-a']).work;
const key='2026-11-25_0',args={diary:{work},gymRead:{revision:3,payload:gym},validateGym,legacyRules};
const before=JSON.stringify(args),g=inspectGymReconciliationV12(args);
assert.equal(g.evidence[0].status,'exact-export-representation');
assert.equal(g.projection.days[0].records.length,2);
assert.equal(g.automaticDeduplication,false);
assert.equal(g.evidence[0].requiresReview,true);
assert.equal(JSON.stringify(args),before);
const edited=structuredClone(work);
edited[key].durationSec=999;
assert.equal(inspectGymReconciliationV12({...args,diary:{work:edited}}).evidence[0].status,'diverged-representation');
const duplicate={...work,'2026-11-26_0':structuredClone(work[key])};
assert.ok(inspectGymReconciliationV12({...args,diary:{work:duplicate}}).evidence.every(e=>e.status==='unresolved-provenance'));
const competing={...work,'2026-11-26_0':{watchId43:'watch-a',ex:{}}};
assert.equal(inspectGymReconciliationV12({...args,diary:{work:competing}}).evidence[0].status,'competing-watch-claim');
const noMarker=structuredClone(work);
delete noMarker[key].pro826;
assert.equal(inspectGymReconciliationV12({...args,diary:{work:noMarker}}).evidence.length,0);
const date='2026-11-25',food={name:'Avena',basis:'50 g',source:'label',kcal:190,protein:6,carbs:30,fat:4,meal830:'Desayuno',fiber830:5};
const diet={[date]:{foods52:[food,{...food}],intakeKcal:700,proteinG:25,intakeComplete:true}};
const prefs=importFoods84(empty84(),date,diet[date].foods52);
const nArgs={diary:{diet},preferencesRead:{revision:3,payload:prefs},validate84,nativeRules,totals84,empty84,importFoods84};
const nBefore=JSON.stringify(nArgs),n=inspectNutritionReconciliationV12(nArgs);
assert.equal(n.evidence[0].status,'copy-compatible-unverified');
assert.equal(n.evidence[0].requiresReview,true);
assert.equal(n.automaticDeduplication,false);
assert.equal(n.projection.days[0].historicalOfficial.intakeKcal,700);
assert.equal(n.projection.days[0].legacyRows.length,2);
assert.equal(n.projection.days[0].proRows.length,2);
assert.equal(JSON.stringify(nArgs),nBefore);
const altered=structuredClone(prefs);
altered.foods[0].kcal=200;
assert.equal(inspectNutritionReconciliationV12({...nArgs,preferencesRead:{revision:4,payload:altered}}).evidence[0].status,'copy-diverged-or-extended');
const trash=structuredClone(prefs);
trash.trash.push({area:'foods',item:trash.foods.pop(),at:1000});
assert.equal(inspectNutritionReconciliationV12({...nArgs,preferencesRead:{revision:4,payload:trash}}).evidence[0].status,'copy-with-trash');
assert.equal(inspectNutritionReconciliationV12({...nArgs,diary:{diet:{[date]:{foods52:[food]}}}}).evidence[0].status,'copy-count-mismatch');
assert.equal(inspectNutritionReconciliationV12({...nArgs,diary:{},preferencesRead:{revision:0,payload:{}}}).evidence.length,0);
console.log('Reconciliation evidence: exact Gym export, edits, competing claims, nutrition copy compatibility and trash; no deduplication PASS');


// NPAR-01/02/03/04/06: acceptance evidence for the *reading contract*.
// The old manual copy is deliberately not considered a lossless migration.
const parityDate='2026-11-30';
const parityRows=[
 {...food,name:'Bebida prueba',basis:'1.5 × 100 ml',meal830:'Snack',fiber830:null,barcode830:'00123456789012',origin830:'Etiqueta revisada'},
 {...food,name:'Bebida prueba',basis:'1.5 × 100 ml',meal830:'Otro',fiber830:0,barcode830:'00123456789012',origin830:'Etiqueta revisada'},
 {...food,name:'Bebida prueba',basis:'Porción textual',meal830:'',fiber830:0}
];
const paritySettings={favorites52:[parityRows[0],{...parityRows[0],basis:'100 ml'}],
 recipes52:[{name:'Receta prueba',servings:4,ingredients:[parityRows[0]]}]};
const parityDiet={[parityDate]:{foods52:parityRows,intakeKcal:700,proteinG:25,intakeComplete:true}};
const parityPrefs=importFoods84(empty84(),parityDate,parityRows);
const parityArgs={...nArgs,diary:{diet:parityDiet,settings:paritySettings},preferencesRead:{revision:4,payload:parityPrefs}};
const parityBefore=JSON.stringify(parityArgs),parity=inspectNutritionReconciliationV12(parityArgs);
const pd=parity.projection.days[0];
assert.equal(parity.evidence[0].status,'copy-compatible-unverified');
assert.equal(parity.automaticDeduplication,false);
assert.equal(pd.legacyRows.length,3);
assert.equal(pd.proRows.length,3);
assert.equal(new Set(pd.proRows.map(x=>x.record.id)).size,3);
assert.deepEqual(pd.legacyRows.map(x=>x.record),parityRows);
assert.deepEqual(pd.legacyRows.map(x=>x.record.meal830),['Snack','Otro','']);
assert.deepEqual(pd.legacyRows.map(x=>x.record.fiber830),[null,0,0]);
assert.equal(pd.legacyRows[0].record.barcode830,'00123456789012');
assert.equal(pd.legacyRows[0].record.origin830,'Etiqueta revisada');
assert.deepEqual(pd.legacyRows.map(x=>x.record.basis),['1.5 × 100 ml','1.5 × 100 ml','Porción textual']);
assert.ok(pd.proRows.every(x=>x.record.meal==='Otro'&&x.record.fiber===null&&!Object.hasOwn(x.record,'barcode830')));
assert.equal(pd.historicalOfficial.intakeKcal,700);
assert.equal(pd.officialForDay,null);
assert.equal(pd.combinedIntake,null);
assert.deepEqual(parity.projection.settings,paritySettings);
assert.equal(parity.projection.settings.favorites52.length,2);
// Updating the recipe fixture alone is not a new intake or a historical edit.
const newSettings=structuredClone(paritySettings);
newSettings.recipes52[0].servings=6;
const updatedRecipe=inspectNutritionReconciliationV12({...parityArgs,diary:{...parityArgs.diary,settings:newSettings}});
assert.equal(updatedRecipe.projection.settings.recipes52[0].servings,6);
assert.deepEqual(updatedRecipe.projection.days[0].legacyRows,pd.legacyRows);
assert.deepEqual(updatedRecipe.projection.days[0].proRows,pd.proRows);
assert.deepEqual(updatedRecipe.projection.days[0].historicalOfficial,pd.historicalOfficial);
pd.legacyRows[0].record.basis='Local mutation';
parity.projection.settings.favorites52[0].name='Local mutation';
assert.equal(JSON.stringify(parityArgs),parityBefore);
console.log('Nutrition parity reading fixtures: category, portion, nullable fiber, barcode, distinct equal foods, recipe isolation and no deduplication PASS');
