import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {empty84,validate84,totals84} from '../../../../model84.mjs';
import {importFoods84} from '../../../../integration84.mjs';
import {inventoryNutritionHistoryV12,classifyNutritionDiaryRecordV12,readHydrationDayV12,inspectHydrationRecordV12} from '../src/metele-nutrition-history-inventory-v12.mjs';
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


// Home, Nutrition and Gym must receive the same date-scoped read model.
// No UI or real persistence is exercised by these fixtures.
const accountId='acct_'+'a'.repeat(32),other='acct_'+'b'.repeat(32),today='2026-12-03',yesterday='2026-12-02';
const cardDiary={diet:{[today]:{...waterOnly,intakeKcal:2000,proteinG:150,intakeComplete:true},[yesterday]:{water52:0}},
 body:{[today]:{water:56}},settings:{unrelatedWater:5000}};
const cardArgs={accountId,date:today,diaryRead:{accountId,revision:7,payload:cardDiary},goalRead:{accountId,date:today,verified:true,ml:2000}};
const cardBefore=JSON.stringify(cardArgs),card=readHydrationDayV12(cardArgs);
assert.deepEqual(card,{accountId,date:today,diaryRevision:7,status:'recorded',historyStatus:'verified-ledger',registeredMl:500,goalMl:2000,progress:.25,remainingMl:1500,goalReached:false,readOnly:true,canCommit:false,writePerformed:false});
for(const surface of ['home','nutrition','gym'])assert.deepEqual(readHydrationDayV12({...cardArgs,surface}),card);
const previous=readHydrationDayV12({...cardArgs,date:yesterday});
assert.equal(previous.registeredMl,0);
assert.equal(previous.status,'recorded');
assert.equal(previous.historyStatus,'total-only');
assert.equal(previous.goalMl,null);
assert.equal(previous.progress,null);
const missing=readHydrationDayV12({...cardArgs,date:'2026-12-01'});
assert.equal(missing.registeredMl,null);
assert.equal(missing.status,'unrecorded');
const withRecord=r=>({...cardArgs,diaryRead:{...cardArgs.diaryRead,payload:{...cardDiary,diet:{[today]:r}}}});
assert.equal(readHydrationDayV12(withRecord({water52:null})).status,'unrecorded');
assert.equal(readHydrationDayV12(withRecord({intakeComplete:true})).status,'unrecorded');
assert.equal(readHydrationDayV12(withRecord({water52:0})).progress,0);
const over=readHydrationDayV12(withRecord({water52:2500}));
assert.equal(over.progress,1);
assert.equal(over.remainingMl,0);
assert.equal(over.goalReached,true);
assert.equal(over.registeredMl,2500);
for(const r of [badWater,{water52:'500'},{water52:-1},{water52:500,waterHistory880:null},null]){
 const reviewed=readHydrationDayV12(withRecord(r));
 assert.equal(reviewed.status,'review-required');
 assert.equal(reviewed.progress,null);
 assert.equal(reviewed.goalReached,null);
}
assert.equal(readHydrationDayV12(withRecord(badWater)).registeredMl,600);
for(const goalRead of [undefined,{...cardArgs.goalRead,accountId:other},{...cardArgs.goalRead,date:yesterday},{...cardArgs.goalRead,verified:false},{...cardArgs.goalRead,ml:0}]){
 const noGoal=readHydrationDayV12({...cardArgs,goalRead});
 assert.equal(noGoal.goalMl,null);
 assert.equal(noGoal.progress,null);
}
assert.throws(()=>readHydrationDayV12({...cardArgs,accountId:other}),/Cuenta/);
assert.throws(()=>readHydrationDayV12({...cardArgs,date:'2026-02-30'}),/fecha/);
assert.equal(JSON.stringify(cardArgs),cardBefore);
console.log('Hydration card read contract: same diary, dates, optional goals, zero vs missing, inconsistent ledger and no writes PASS');

// Exercise the real packaged summary prefix and original ledger reader with
// synthetic DOM controls. This checks presentation, not a persistence route.
const packagedWater=readFileSync(new URL('../dist/assets/v11.42/diary/nutrition52.js',import.meta.url),'utf8');
const ledgerStart=packagedWater.indexOf('function waterLedger880(r){'),renderStart=packagedWater.indexOf('function renderWater880(){',ledgerStart),summaryEnd=packagedWater.indexOf("for(const id of ['water100880'",renderStart);
assert.ok(ledgerStart>=0&&renderStart>ledgerStart&&summaryEnd>renderStart);
const renderSummary=new Function('data','waterDay880','date','dayOK','num','fmt','el',packagedWater.slice(ledgerStart,summaryEnd)+'}renderWater880();');
function summaryFor(record,selected=today){
 const diet=record===undefined?{}:{[today]:record},data={diet},before=JSON.stringify(data),summary={},nodes={water52:{querySelector:()=>summary},waterDate52:{},waterTotal52:{}};
 renderSummary(data,selected,()=>today,d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d, (v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max,String,id=>nodes[id]);
 assert.equal(JSON.stringify(data),before);
 return [summary.textContent,nodes.waterTotal52.textContent];
}
assert.deepEqual(summaryFor(undefined),['Hidratación · Hoy · Sin registro','—']);
assert.deepEqual(summaryFor({water52:0}),['Hidratación · Hoy · 0 ml','0 ml']);
assert.deepEqual(summaryFor(waterOnly),['Hidratación · Hoy · 500 ml','500 ml']);
assert.deepEqual(summaryFor(badWater),['Hidratación · Hoy · 600 ml · Revisar historial','600 ml']);
assert.deepEqual(summaryFor({water52:500,waterHistory880:null}),['Hidratación · Hoy · 500 ml · Revisar historial','500 ml']);
for(const record of [null,[],{water52:'500'},{water52:-1},{waterHistory880:{base:0,entries:[]}}])assert.deepEqual(summaryFor(record),['Hidratación · Hoy · Revisar registro','—']);
assert.deepEqual(summaryFor({water52:null}),['Hidratación · Hoy · Sin registro','—']);
assert.deepEqual(summaryFor(waterOnly,'2199-12-31'),['Hidratación · Fecha inválida','—']);
for(const record of [undefined,{},waterOnly,badWater,{water52:0},{water52:null},{water52:500,waterHistory880:{base:250,entries:[{at:1000,delta:250,extra:true}]}},{water52:500,waterHistory880:{base:250,entries:[{at:1000,delta:250}],extra:true}},{water52:500,waterHistory880:{base:0,entries:[{at:1000,delta:-1},{at:2000,delta:501}]}},{water52:500,foods52:[]},null,[],{water52:'500'},{waterHistory880:{base:0,entries:[]}}]){
 const inspected=inspectHydrationRecordV12(record,record!==undefined),read=readHydrationDayV12(record===undefined?{...cardArgs,date:'2026-12-01'}:withRecord(record));
 assert.deepEqual(inspected,{status:read.status,historyStatus:read.historyStatus,registeredMl:read.registeredMl});
 const amount=read.registeredMl===null?'—':read.registeredMl+' ml',suffix=read.status==='review-required'?(amount==='—'?'Revisar registro':amount+' · Revisar historial'):read.status==='unrecorded'?'Sin registro':amount;
 assert.deepEqual(summaryFor(record),['Hidratación · Hoy · '+suffix,amount]);
}
console.log('Native hydration summary: missing vs zero, inconsistent totals, invalid record/date and no mutations PASS');

 // Rendering an inconsistent history must not offer destructive edits or
 // silently normalize entries. Date navigation remains available.
 const renderEnd=packagedWater.indexOf('function waterMessage880(',renderStart);
 assert.ok(renderEnd>renderStart);
 const renderFull=new Function('data','waterDay880','date','dayOK','num','fmt','el','node','btn','waterMessage880',packagedWater.slice(ledgerStart,renderEnd)+'renderWater880();');
 const controlIds=['water100880','water25052','water50052','waterAdd880','waterSub880','waterSave52','waterClear52','waterValue52','waterMinus100880','waterMinus250880','waterMinus500880'];
 function controlState(record,selected=today){
  const data={diet:{[today]:record}},before=JSON.stringify(data),summary={},history={children:[],replaceChildren(){this.children=[]},append(...children){this.children.push(...children)}};
  const nodes={water52:{querySelector:()=>summary},waterDate52:{},waterTotal52:{},waterHistory880:history,waterStatus880:{textContent:''},...Object.fromEntries(controlIds.map(id=>[id,{disabled:false}]))};
  const makeNode=(tag,content)=>({tag,content,children:[],append(...children){this.children.push(...children)},setAttribute(){}});
  renderFull(data,selected,()=>today,d=>d===today||(d==='2026-12-02'),(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max,String,id=>nodes[id],makeNode,(label,callback)=>({label,callback}),message=>{nodes.waterStatus880.textContent=message});
  assert.equal(JSON.stringify(data),before);
  return {disabled:controlIds.map(id=>nodes[id].disabled),history,status:nodes.waterStatus880.textContent};
 }
 for(const record of [badWater,{water52:500,waterHistory880:{base:250,entries:[{at:1000,delta:250,extra:true}]}},{water52:500,waterHistory880:null},null]){
  const state=controlState(record);
  assert.ok(state.disabled.every(Boolean));assert.equal(state.history.children.length,1);
  assert.equal(state.status,'Historial pendiente de revisión.');
  assert.ok(state.history.children[0].content.includes('se conservan sin cambios'));
 }
 assert.ok(controlState(waterOnly).disabled.every(v=>!v));
 assert.ok(controlState(waterOnly,'2199-12-31').disabled.every(Boolean));
 const disabledFor=record=>Object.fromEntries(controlIds.map((id,i)=>[id,controlState(record).disabled[i]]));
 for(const record of [{},{water52:null},{foods52:[]}]){
  const controls=disabledFor(record);
  assert.equal(controls.waterClear52,true);
  assert.ok(['water100880','water25052','water50052','waterValue52','waterSave52'].every(id=>!controls[id]));
 }
 const zeroControls=disabledFor({water52:0});
 assert.equal(zeroControls.waterClear52,false);
 assert.ok(['water100880','water25052','water50052'].every(id=>!zeroControls[id]));
 const nearLimit=disabledFor({water52:9750});
 assert.equal(nearLimit.water100880,false);assert.equal(nearLimit.water25052,false);assert.equal(nearLimit.water50052,true);
 const fullControls=disabledFor({water52:10000});
 assert.ok(['water100880','water25052','water50052'].every(id=>fullControls[id]));
 assert.ok(['waterMinus100880','waterMinus250880','waterMinus500880','waterClear52','waterSave52'].every(id=>!fullControls[id]));

 console.log('Native hydration controls: inconsistent records read-only, valid records retain original controls PASS');

 // The actual packaged quantity preview must gate the add/edit action on
 // the same domain entry validation already used on save.
 const quantityStart=packagedWater.indexOf('function entry880('),previewStart=packagedWater.indexOf('function preview880(){',quantityStart),previewEnd=packagedWater.indexOf('const budget=budget889()',previewStart);
 assert.ok(quantityStart>=0&&previewStart>quantityStart&&previewEnd>previewStart);
 const entryEnd=packagedWater.indexOf('\n',quantityStart);
 const previewQuantity=new Function('el','lookup889','fillMissing901','edit880','qtyUnit889','num','rules817','meal880','fields52','limits','rnd','cleanItem','fmt','macroText901',packagedWater.slice(quantityStart,entryEnd)+'\n'+packagedWater.slice(previewStart,previewEnd)+'}preview880();');
 function quantityState(value,{kind='g',selected=true,badInput=false,editing=false}={}){
  const nodes={food880:{value:selected?'fixture':''},qty880:{value,validity:{badInput}},cancelFood886:{},qtyLabel880:{},addFood880:{},foodPreview880:{}};
  const food={id:'fixture',name:'Alimento sintético',unit:kind,baseQty:kind==='base'?1:100,kcal:100,protein:10,carbs:20,fat:3,...(kind==='base'?{custom:{name:'Alimento sintético',basis:'1 unidad',kcal:100,protein:10,carbs:20,fat:3}}:{})};
  const before=JSON.stringify(food);
  previewQuantity(id=>nodes[id],id=>id==='fixture'?food:undefined,{},editing?{}:null,f=>f?.unit||'g',(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max,{quantityText:String},'Almuerzo',['kcal','protein','carbs','fat'],[10000,1000,1000,1000],v=>Math.round(v*100)/100,x=>x,String,()=>'');
  assert.equal(JSON.stringify(food),before);
  return {disabled:nodes.addFood880.disabled,preview:nodes.foodPreview880.textContent};
 }
 for(const value of ['','0','-1','2001'])assert.equal(quantityState(value).disabled,true);
 assert.equal(quantityState('100',{selected:false}).disabled,true);
 assert.equal(quantityState('',{badInput:true}).disabled,true);
 assert.equal(quantityState('100').disabled,false);
 assert.equal(quantityState('100',{editing:true}).disabled,false);
 assert.equal(quantityState('0.5',{kind:'base'}).disabled,false);
 assert.equal(quantityState('0.001',{kind:'base'}).disabled,true);
 assert.equal(quantityState('51',{kind:'base'}).disabled,true);
 console.log('Native meal preview: invalid quantities disabled, valid add/edit and fractional base retained PASS');

 // Exercise the real packaged repeat-meal review, without storing food.
 const reviewStartV12=packagedWater.indexOf('function discardHistory903()'),reviewEndV12=packagedWater.indexOf('function renderHistory903()',reviewStartV12);
 assert.ok(reviewStartV12>=0&&reviewEndV12>reviewStartV12);
 const reviewFactoryV12=new Function('review903','history903','node','btn','selected','meal880','confirm','num','rules817','fields52','limits','rnd','cleanItem','fmt','macroText901','coverageMacro901','raw817','saveRows880','el','structuredClone','let historyDraft903=null;'+packagedWater.slice(reviewStartV12,reviewEndV12)+'return {open:historyReview903,current:()=>historyDraft903};');
 function reviewFixtureV12(){
  const node=(tag,text='')=>({tag,textContent:text,children:[],validity:{badInput:false},append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},setAttribute(){}});
  const root=node('div'),history=node('details'),writes=[],source=[{name:'Alimento A',basis:'100 g',kcal:100,protein:10,carbs:null,fat:2,meal830:'Cena'}];
  const total=rows=>({kcal:rows.reduce((n,r)=>n+r.kcal,0),protein:rows.reduce((n,r)=>n+r.protein,0)});
  const review=reviewFactoryV12(root,history,node,(text,fn)=>({...node('button',text),onclick:fn}),()=>today,'Almuerzo',()=>true,(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max,{quantityText:String,total},['kcal','protein','carbs','fat'],[10000,1000,1000,1000],v=>Math.round(v*100)/100,x=>x,String,()=>'',()=>'',()=>[],rows=>{writes.push(rows);return true},()=>({textContent:''}),structuredClone);
  const open=()=>{review.open('2026-11-01',source);const row=root.children[2];return {check:row.children[0].children[0],amount:row.children[3],save:root.children[4],discard:root.children[5]};};
  return {open,review,writes,source};
 }
 const repeatV12=reviewFixtureV12(),oldReviewV12=repeatV12.open();
 assert.equal(oldReviewV12.save.disabled,false);
 oldReviewV12.check.checked=false;oldReviewV12.check.onchange();assert.equal(oldReviewV12.save.disabled,true);
 oldReviewV12.check.checked=true;oldReviewV12.amount.value='';oldReviewV12.amount.oninput();assert.equal(oldReviewV12.save.disabled,true);
 oldReviewV12.amount.value='11';oldReviewV12.amount.oninput();assert.equal(oldReviewV12.save.disabled,true);
 oldReviewV12.amount.value='0.5';oldReviewV12.amount.oninput();assert.equal(oldReviewV12.save.disabled,false);
 oldReviewV12.amount.validity.badInput=true;oldReviewV12.amount.oninput();assert.equal(oldReviewV12.save.disabled,true);
 const currentReviewV12=repeatV12.open();const currentDraftV12=repeatV12.review.current();
 oldReviewV12.save.onclick();oldReviewV12.discard.onclick();assert.equal(repeatV12.review.current(),currentDraftV12);assert.equal(repeatV12.writes.length,0);
 currentReviewV12.amount.value='0.5';currentReviewV12.amount.oninput();currentReviewV12.save.onclick();
 assert.equal(repeatV12.writes.length,1);assert.equal(repeatV12.writes[0][0].kcal,50);assert.equal(repeatV12.writes[0][0].carbs,null);assert.equal(repeatV12.source[0].kcal,100);assert.equal(repeatV12.review.current(),null);
 console.log('Repeat meal review: valid selections, fractions, stale actions and original rows preserved PASS');

 // Detached composition controls may not edit or remove a different row
 // when an earlier render has already shifted the row indexes.
 const composeStartV12=packagedWater.indexOf('function composeRender92(){'),composeEndV12=packagedWater.indexOf('function composeRows92(){',composeStartV12);
 assert.ok(composeStartV12>=0&&composeEndV12>composeStartV12);
 const composeFixtureV12=new Function('el','node','btn','selected','meal880','lookup889','fmt','composeMatch92','composeTotals92','composeSearch92','let composeDraft92=null;'+packagedWater.slice(composeStartV12,composeEndV12)+'return {set:d=>{composeDraft92=d;composeRender92()},current:()=>composeDraft92};');
 function compositionV12(){
  const node=(tag,text='')=>({tag,textContent:text,children:[],append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},contains(x){return this===x||this.children.some(c=>c.contains(x))}});
  const ids=['composeRows92','composeTarget92','composeTotal92','composeSave92','composeSuggest92'],nodes=Object.fromEntries(ids.map(id=>[id,node('div')]));
  const ui=composeFixtureV12(id=>nodes[id],node,(text,fn)=>Object.assign(node('button',text),{onclick:fn}),()=>today,'Almuerzo',()=>({}),String,()=>true,()=>{},()=>{});
  const row=id=>({id,name:id,typical:{days:0},unit:'g',step:5,q:100,cap:200});
  const draft=(...ids)=>({day:today,meal:'Almuerzo',rows:ids.map(row)});
  const rendered=()=>nodes.composeRows92.children.map(div=>({q:div.children[2].children[0].children[1],remove:div.children[3]}));
  return {ui,draft,rendered};
 }
 const compV12=compositionV12(),firstCompV12=compV12.draft('A','B','C');compV12.ui.set(firstCompV12);
 const oldCompV12=compV12.rendered();oldCompV12[0].remove.onclick();
 assert.equal(firstCompV12.rows.map(r=>r.id).join(','),'B,C');
 oldCompV12[1].remove.onclick();assert.equal(firstCompV12.rows.map(r=>r.id).join(','),'B,C');
 oldCompV12[1].q.value='999';oldCompV12[1].q.oninput();assert.equal(firstCompV12.rows[0].q,100);
 const currentCompV12=compV12.rendered();currentCompV12[0].q.value='125';currentCompV12[0].q.oninput();assert.equal(firstCompV12.rows[0].q,'125');
 const nextCompV12=compV12.draft('D');compV12.ui.set(nextCompV12);currentCompV12[0].remove.onclick();assert.equal(compV12.ui.current(),nextCompV12);assert.equal(nextCompV12.rows.length,1);
 compV12.rendered()[0].remove.onclick();assert.equal(compV12.ui.current(),null);
 console.log('Meal composition: stale controls ignored, current edit/remove and last-row clear preserved PASS');
