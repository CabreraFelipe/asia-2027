import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {seedGym,applyGym,validateGym} from '../../../../gym84.mjs';
import {empty84,validate84,totals84} from '../../../../model84.mjs';
import {importFoods84} from '../../../../integration84.mjs';
import {readGymMetricsV12,readNutritionMetricsV12} from '../src/metele-history-metrics-v12.mjs';
const require=createRequire(import.meta.url),nativeRules=require('../../../../nutrition817.js');
const set=(kg,reps,done=true)=>({kg,reps,done});
const work={
 '2026-11-25_0':{ex:{A:[set(0,10),set(50,8),set(20,10,false)]},durationSec:600},
 '2026-11-25_4':{ex:{B:[set(40,10)]}},
 '2026-11-26_0':{ex:{A:[set('20',10),set(20,8)]},durationSec:400},
 '2026-11-27_0':{ex:{A:[set(10,8,false)]}},
 '2026-11-29_0':{ex:{A:[set(10,8)]}},
 'bad':{ex:{A:[set(10,8)]}}
};
let gym=seedGym();
for(const [date,id] of [['2026-11-28','pro-only'],['2026-11-29','overlap']]){
 gym=applyGym(gym,{type:'start',id,routineId:'original-0',date},1000);
 gym=applyGym(gym,{type:'set',entryId:gym.active.entries[0].id,index:0,values:{kg:60,reps:8,rir:2,done:true}},1100);
 // A warmup is not an effective series; validator permits the extra series.
 gym.active.entries[0].series.push({kind:'warmup',kg:20,reps:10,rir:null,done:true});
 gym=applyGym(gym,{type:'finish'},601000);
}
const args={diary:{work},gymRead:{revision:3,payload:gym},validateGym};
const before=JSON.stringify(args),g=readGymMetricsV12(args);
const [first,definition,empty,pro,overlap]=g.days;
assert.equal(first.combined.sessions,2);
assert.equal(first.combined.sets,3);
assert.equal(first.combined.reps,28);
assert.equal(first.combined.externalVolume,800);
assert.equal(first.combined.durationSec,null);
assert.equal(first.combined.knownDurationSec,600);
assert.equal(first.legacyGraph.durationSec,600);
assert.equal(definition.legacyGraph.sets,2);
assert.equal(definition.historicalReport.sets,1);
assert.equal(definition.combined.sets,null);
assert.ok(definition.reviewReasons.includes('legacy-metric-definition-difference'));
assert.equal(empty.combined.sessions,null);
assert.equal(pro.combined.sets,1);
assert.equal(pro.combined.externalVolume,480);
assert.equal(pro.combined.durationSec,600);
assert.equal(overlap.combined.sessions,null);
assert.equal(overlap.proMetrics.sessions,1);
assert.equal(overlap.historicalReport.sessions,1);
assert.equal(g.undated.length,1);
assert.equal(JSON.stringify(args),before);
const food={name:'Avena',basis:'50 g',kcal:190,protein:6,carbs:null,fat:4};
const diet={'2026-11-25':{foods52:[food],intakeKcal:1800,proteinG:120,intakeComplete:true,water52:1000,nutritionGoal880:{calories:2000},ad:'yes'},
 '2026-11-26':{foods52:[food],intakeKcal:900,proteinG:40,intakeComplete:false},
 '2026-11-27':{foods52:[food],intakeKcal:190,proteinG:6,intakeComplete:true}};
let prefs=importFoods84(empty84(),'2026-11-27',diet['2026-11-27'].foods52);
prefs.foods.push({id:'pro-only',day:'2026-11-28',meal:'Cena',name:'Arroz',source:'Manual',kcal:200,protein:4,carbs:null,fat:1,fiber:null});
const nArgs={diary:{diet},preferencesRead:{revision:2,payload:prefs},validate84,nativeRules,totals84};
const nBefore=JSON.stringify(nArgs),n=readNutritionMetricsV12(nArgs);
assert.equal(n.days[0].completedKcal,1800);
assert.equal(n.days[0].legacyDetail.kcal,190);
assert.equal(n.days[0].legacyDetail.carbs,null);
assert.equal(n.days[0].legacyWater,1000);
assert.deepEqual(n.days[0].historicalGoal,{calories:2000});
assert.equal(n.days[0].historicalAdherence,'yes');
assert.equal(n.days[1].official,null);
assert.equal(n.days[1].provisional.intakeKcal,900);
assert.equal(n.days[1].completedKcal,null);
assert.equal(n.days[2].historicalOfficial.intakeKcal,190);
assert.equal(n.days[2].official,null);
assert.equal(n.days[3].official,null);
assert.equal(n.days[3].proDetail.kcal,200);
assert.ok(n.days.every(d=>d.combinedIntake===null));
assert.equal(JSON.stringify(nArgs),nBefore);
assert.deepEqual(readGymMetricsV12({...args,diary:{},gymRead:{revision:0,payload:{}}}).days,[]);
assert.deepEqual(readNutritionMetricsV12({...nArgs,diary:{},preferencesRead:{revision:0,payload:{}}}).days,[]);
console.log('History metrics: historical definitions, effective series, unknown durations, unresolved overlap, official nutrition and no writes PASS');


// The reporting contract must retain water independently from food origin.
// No legacy day is reclassified as a completed PRO intake just by matching totals.
const waterOnly={water52:750,waterHistory880:{base:500,entries:[{at:1000,delta:250}]}};
const separate=empty84();
separate.foods.push({id:'native-water-day',day:'2026-11-28',meal:'Cena',name:'Arroz',source:'Manual',kcal:200,protein:4,carbs:null,fat:1,fiber:null});
const waterArgs={...nArgs,diary:{diet:{'2026-11-28':waterOnly,'2026-11-29':{water52:0},'2026-11-30':{water52:500,unknown:true},'2026-12-01':{intakeKcal:0,proteinG:0,intakeComplete:true}}},preferencesRead:{revision:2,payload:separate}};
const waterBefore=JSON.stringify(waterArgs),wm=readNutritionMetricsV12(waterArgs);
assert.equal(wm.days[0].sourceKind,'hydration-only');
assert.equal(wm.days[0].intakeOrigin,'pro-detail-only');
assert.equal(wm.days[0].legacyWater,750);
assert.equal(wm.days[0].proDetail.kcal,200);
assert.equal(wm.days[0].official,null);
assert.equal(wm.days[0].completedKcal,null);
assert.equal(wm.days[0].complete,false);
assert.equal(wm.days[0].needsReview,true);
assert.equal(wm.days[1].legacyWater,0);
assert.equal(wm.days[1].intakeOrigin,'hydration-only');
assert.equal(wm.days[1].completedProtein,null);
assert.equal(wm.days[2].intakeOrigin,'unverified');
assert.equal(wm.days[2].legacyWater,500);
assert.equal(wm.days[2].official,null);
assert.equal(wm.days[3].sourceKind,'legacy-intake');
assert.equal(wm.days[3].completedKcal,0);
assert.equal(wm.days[3].complete,true);
assert.equal(wm.days[3].official.intakeKcal,0);
assert.equal(wm.days[3].provisional,null);
assert.equal(n.days[2].intakeOrigin,'review-required');
assert.equal(n.days[2].completedKcal,null);
assert.equal(n.days[3].intakeOrigin,'pro-detail-only');
assert.ok(wm.days.every(d=>d.combinedIntake===null));
assert.equal(JSON.stringify(waterArgs),waterBefore);
console.log('Nutrition metric provenance: water, zero vs unknown, PRO detail and unresolved overlap preserved PASS');

const markedOnly=readGymMetricsV12({...args,diary:{work:{'2020-01-02_0':{ex:{Press:[{done:true,kg:null,reps:null},{done:false,kg:20,reps:6}]}}}},gymRead:{revision:0,payload:{}}}).days[0];
assert.equal(markedOnly.markedClassicSets,1);
assert.equal(markedOnly.historicalReport.sets,null);
assert.equal(markedOnly.combined.sets,null);
