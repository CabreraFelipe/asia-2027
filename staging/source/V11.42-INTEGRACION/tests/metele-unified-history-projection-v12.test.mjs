import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {seedGym,applyGym,validateGym} from '../../../../gym84.mjs';
import {empty84,validate84,totals84} from '../../../../model84.mjs';
import {importFoods84} from '../../../../integration84.mjs';
import {projectGymHistoryV12,projectNutritionHistoryV12} from '../src/metele-unified-history-projection-v12.mjs';
const require=createRequire(import.meta.url),nativeRules=require('../../../../nutrition817.js');
let gym=seedGym(),routineId=gym.routines[0].id;
gym=applyGym(gym,{type:'start',id:'session-a',routineId,date:'2026-11-25'},1000);
gym=applyGym(gym,{type:'set',entryId:gym.active.entries[0].id,index:0,values:{kg:60,reps:10,rir:2,done:true}},1100);
gym=applyGym(gym,{type:'finish'},1200);
gym=applyGym(gym,{type:'watchLink',id:'session-a',watchId:'watch-a'},1300);
const work={'2026-11-25_0':{pro826:structuredClone(gym.sessions[0]),watchId43:'watch-a',durationSec:400},
 '2026-11-25_4':{ex:{Personalizado:[{done:false,kg:null}]}},
 '2026-11-26_15':{watchId43:'watch-a',extra:{keep:true}},
 '2026-11-27_0':{ex:{}},'bad':{ex:{}}};
const gargs={diary:{work},gymRead:{revision:2,payload:gym},validateGym};
const before=JSON.stringify(gargs),g=projectGymHistoryV12(gargs);
assert.equal(g.days.length,3);
assert.equal(g.days[0].records.length,3);
assert.equal(g.days[0].records[0].record.durationSec,400);
assert.equal(g.days[0].records[2].record.entries[0].series[0].rir,2);
assert.ok(g.days[0].reviewReasons.includes('linked-representations'));
assert.ok(g.days[1].reviewReasons.includes('watch-identity-conflict'));
assert.equal(g.days[2].needsReview,false);
assert.equal(g.watchConflicts[0].refs.length,3);
assert.equal(g.undated.length,1);
assert.equal(g.combinedSessionCount,null);
assert.equal(JSON.stringify(gargs),before);
g.days[0].records[0].record.durationSec=0;
assert.equal(work['2026-11-25_0'].durationSec,400);
const food={name:'Avena',basis:'50 g',kcal:190,protein:6,carbs:30,fat:4,meal830:'Desayuno',fiber830:5};
const diet={'2026-11-25':{foods52:[food,{...food}],intakeKcal:700,proteinG:25,intakeComplete:true},
 '2026-11-26':{foods52:[food],intakeKcal:900,proteinG:40,intakeComplete:true},
 '2026-11-27':{intakeKcal:100,proteinG:null,intakeComplete:true},
 '2026-11-29':null,'invalid':{foods52:[food]}};
const prefs=importFoods84(empty84(),'2026-11-25',diet['2026-11-25'].foods52);
prefs.foods.push({id:'pro-only',day:'2026-11-28',meal:'Cena',name:'Arroz',source:'Manual',kcal:200,protein:4,carbs:null,fat:1,fiber:null});
prefs.foods.push({...prefs.foods.at(-1),id:'pro-invalid-legacy',day:'2026-11-29'});
const nargs={diary:{diet},preferencesRead:{revision:3,payload:prefs},validate84,nativeRules,totals84};
const nBefore=JSON.stringify(nargs),n=projectNutritionHistoryV12(nargs);
assert.equal(n.days.length,5);
assert.equal(n.days[0].legacyRows.length,2);
assert.notDeepEqual(n.days[0].legacyRows[0].ref,n.days[0].legacyRows[1].ref);
assert.equal(n.days[0].proRows.length,2);
assert.equal(n.days[0].historicalOfficial.intakeKcal,700);
assert.equal(n.days[0].legacyDetail.intakeKcal,380);
assert.equal(n.days[0].officialForDay,null);
assert.equal(n.days[1].officialForDay.intakeKcal,900);
assert.equal(n.days[1].officialForDay.intakeComplete,true);
assert.equal(n.days[2].officialForDay,null);
assert.ok(n.days[2].reviewReasons.includes('closure-incomplete'));
assert.equal(n.days[3].proDetail.kcal,200);
assert.equal(n.days[3].proDetail.carbs,null);
assert.equal(n.days[3].officialForDay,null);
assert.equal(n.days[4].legacy.record,null);
assert.equal(n.days[4].needsReview,true);
assert.equal(n.undated.length,1);
assert.ok(n.days.every(d=>d.combinedIntake===null));
assert.equal(JSON.stringify(nargs),nBefore);
assert.deepEqual(projectGymHistoryV12({...gargs,diary:{},gymRead:{revision:0,payload:{}}}).days,[]);
assert.deepEqual(projectNutritionHistoryV12({...nargs,diary:{},preferencesRead:{revision:0,payload:{}}}).days,[]);
console.log('Unified read projection: chronological sources, watch conflicts, historical totals, unknowns and no destructive reconciliation PASS');
