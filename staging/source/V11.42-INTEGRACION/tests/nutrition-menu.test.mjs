import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import '../src/nutrition-menu.js';
const M=globalThis.asiaNutritionMenu;
const f=(name,kcal,protein,carbs=null,fat=null)=>({name,basis:'1 porción',source:'manual',kcal,protein,carbs,fat});
const settings={favorites52:[f('Desayuno A',500,25,60,15),f('Desayuno B',350,15),f('Almuerzo',650,40,70,20),f('Merienda',250,20,30,5),f('Cena',600,35,70,20)],recipes52:[{name:'Receta',servings:2,ingredients:[f('Ingrediente',800,60,80,20)]}]};
const p={id:'nut-fixture',name:'Referencia propia',calories:2000,protein:120,fat:60,shares:[25,32,13,30]},N={validate:()=>({plans:[p]}),preview:x=>({carbs:245,meals:x.shares.map(s=>({calories:x.calories*s/100,protein:x.protein*s/100}))})};
const pick=(i,factor=1)=>[{id:'favorite-'+i,factor}],choices=[[pick(0),pick(1)],[pick(2)],[pick(3)],[pick(4)]],before=JSON.stringify(settings);
assert.equal(M.library(settings).length,6);assert.equal(M.library(settings)[5].kcal,400);assert.equal(M.library(settings)[5].protein,30);
const r=M.compare(settings,p.id,choices,N);assert.equal(r.combinations,2);assert.equal(r.menus[0].totals.kcal,2000);assert.equal(r.menus[0].totals.protein,120);assert.equal(r.menus[0].delta.kcal,0);assert.equal(r.menus[1].totals.carbs,null);assert.equal(r.menus[1].totals.fat,null);assert.equal(JSON.stringify(settings),before);
assert.throws(()=>M.compare(settings,'missing',choices,N));assert.throws(()=>M.compare(settings,p.id,[[],...choices.slice(1)],N));assert.throws(()=>M.compare(settings,p.id,[[pick(0),pick(0)],...choices.slice(1)],N));
assert.throws(()=>M.evaluate(pick(0,NaN),M.library(settings)));assert.throws(()=>M.evaluate([{id:'missing',factor:1}],M.library(settings)));assert.throws(()=>M.evaluate([...pick(0),...pick(0)],M.library(settings)));
assert.equal(M.evaluate(pick(0,.5),M.library(settings)).totals.kcal,250);
assert.throws(()=>M.library({...settings,recipes52:[{name:'R',servings:0,ingredients:[f('A',500,10)]}]}));
console.log('Local menu comparison: native library, recipes, exact portions, missing macros, no mutation, strategy reference and rejection PASS');

// UX-008: maximum native comparison, deterministic ties and representability boundaries.
// No timing threshold in CI: this is a correctness contract, not a device benchmark.
function testMaximumMenuComparison(M,assert){
 const round=x=>Math.round(x*10)/10,keys=['kcal','protein','carbs','fat'],caps=[15000,1000,2000,1000];
 const fixture={favorites52:Array.from({length:100},(_,i)=>f('Ficha '+i,50+i%37,4+i%13,i%11===0?null:12+i%17,i%13===0?null:3+i%9)),recipes52:Array.from({length:40},(_,i)=>({name:'Receta '+i,servings:4,ingredients:Array.from({length:30},(_,j)=>f('Ingrediente '+j,45+j%10,3+j%4,8,2))}))};
 const alternatives=Array.from({length:4},(_,i)=>Array.from({length:6},(_,j)=>Array.from({length:4},(_,k)=>({id:'favorite-'+(i*24+j*4+k),factor:1+j*.25}))));
 const reference=(s,choices)=>{
  const lib=M.library(s),opts=choices.map(meal=>meal.map(a=>M.evaluate(a,lib))),target=N.preview(p),relative=(a,b)=>Math.abs(a-b)/Math.max(1,b),all=[];
  for(let i=0;i<opts[0].length;i++)for(let j=0;j<opts[1].length;j++)for(let k=0;k<opts[2].length;k++)for(let l=0;l<opts[3].length;l++){
   const selections=[opts[0][i],opts[1][j],opts[2][k],opts[3][l]],totals={};
   for(const key of keys){const values=selections.map(x=>x.totals[key]);totals[key]=values.includes(null)?null:round(values.reduce((a,b)=>a+b,0));}
   if(keys.some((key,i)=>totals[key]!==null&&totals[key]>caps[i]))continue;
   const perMeal=selections.reduce((n,m,i)=>n+(relative(m.totals.kcal,target.meals[i].calories)+relative(m.totals.protein,target.meals[i].protein))/8,0);
   const score=relative(totals.kcal,p.calories)+relative(totals.protein,p.protein)+perMeal;
   all.push({selections,totals,score,delta:{kcal:round(totals.kcal-p.calories),protein:round(totals.protein-p.protein)},ordinal:all.length});
  }
  all.sort((a,b)=>a.score-b.score||a.ordinal-b.ordinal);
  return {count:all.length,menus:all.slice(0,3).map(({ordinal,...menu})=>menu)};
 };
 const check=(s,c)=>{
  const before=JSON.stringify([s,c]),expected=reference(s,c),actual=M.compare(s,p.id,c,N);
  assert.equal(actual.combinations,expected.count);assert.deepEqual(actual.menus,expected.menus);assert.equal(JSON.stringify([s,c]),before);
  return actual;
 };
 assert.equal(M.library(fixture).length,140);
 assert.equal(check(fixture,alternatives).combinations,1296);
 const ties={favorites52:Array.from({length:6},(_,i)=>f('Empate '+i,500,30,null,null))};
 const tiedChoices=Array.from({length:4},()=>Array.from({length:6},(_,i)=>pick(i)));
 const tied=check(ties,tiedChoices);assert.equal(tied.combinations,1296);
 assert.deepEqual(tied.menus.map(m=>m.selections.map(x=>x.rows[0].id)),[0,1,2].map(i=>['favorite-0','favorite-0','favorite-0','favorite-'+i]));
 assert.ok(tied.menus.every(m=>m.totals.carbs===null&&m.totals.fat===null));
 const mixed={favorites52:[f('Normal',500,30,60,15),f('Energía límite',15000,30,60,15),f('Proteína límite',500,1000,60,15),f('Carbohidrato límite',500,30,2000,15),f('Grasa límite',500,30,60,1000)]};
 const mixedChoices=Array.from({length:4},()=>Array.from({length:5},(_,i)=>pick(i)));
 assert.equal(check(mixed,mixedChoices).combinations,1);
 assert.throws(()=>M.compare(mixed,p.id,Array.from({length:4},()=>[pick(1)]),N));
 // Exercise stable ties, late winners, missing macros and uneven alternative counts.
 for(let seed=0;seed<24;seed++){
  const varied={favorites52:Array.from({length:24},(_,i)=>f('Ficha '+i,100+(i*37+seed*53)%850,10+(i*13+seed*7)%65,i%5===0?null:20+i, i%7===0?null:5+i%9))};
  const variedChoices=Array.from({length:4},(_,i)=>Array.from({length:1+(i+seed)%6},(_,j)=>pick(i*6+j,1+(seed+j)%4*.25)));
  check(varied,variedChoices);
 }

}
testMaximumMenuComparison(M,assert);



const substitutionReport=M.substitutionsV12(settings,{id:'favorite-0',factor:1});
assert.equal(substitutionReport.comparisonOnly,true);
assert.equal(substitutionReport.original.kcal,500);
assert.equal(substitutionReport.alternatives.length,5);
const subRecipe=substitutionReport.alternatives.find(x=>x.row.id==='recipe-0');
assert.equal(subRecipe.row.factor,1.25);assert.equal(subRecipe.row.kcal,500);assert.equal(subRecipe.delta.kcal,0);assert.equal(subRecipe.delta.protein,12.5);
const subMissing=substitutionReport.alternatives.find(x=>x.row.id==='favorite-1');assert.equal(subMissing.row.factor,1.43);assert.equal(subMissing.delta.carbs,null);assert.equal(subMissing.delta.fat,null);
assert.ok(substitutionReport.alternatives.every(x=>x.row.id!=='favorite-0'));
assert.equal(JSON.stringify(settings),before);
assert.throws(()=>M.substitutionsV12(settings,{id:'missing',factor:1}));
assert.throws(()=>M.substitutionsV12(settings,{id:'favorite-0',factor:.001}));
assert.throws(()=>M.substitutionsV12(settings,{id:'favorite-0',factor:NaN}));
const zeros={favorites52:[f('Referencia',500,20,10,5),f('Sin energía',0,0,0,0),f('Muy pequeña',1,0,0,0),f('Muy grande',15000,0,0,0)]};
assert.equal(M.substitutionsV12(zeros,{id:'favorite-0',factor:.01}).alternatives.length,1);
assert.throws(()=>M.substitutionsV12(zeros,{id:'favorite-1',factor:1}));
assert.equal(M.substitutionsV12({favorites52:[f('Única',500,20)]},{id:'favorite-0',factor:1}).alternatives.length,0);


// MET-016: exact ingredient names, missing items, no writes.
const pantrySettings={recipes52:[{name:'Completa',servings:2,ingredients:[f('Arroz',100,2),f('Huevo',90,7)]},{name:'Parcial',servings:1,ingredients:[f('Arroz',100,2),f('Tomate',30,1)]},{name:'Otra',servings:1,ingredients:[f('Papa',80,2)]}]};
const pantryBefore=JSON.stringify(pantrySettings);
assert.deepEqual(M.recipeIngredientsV12(pantrySettings),['Arroz','Huevo','Papa','Tomate']);
assert.deepEqual(M.recipesByIngredientsV12(pantrySettings,[]),[]);
assert.throws(()=>M.recipesByIngredientsV12(pantrySettings,['arroz']));
assert.throws(()=>M.recipesByIngredientsV12(pantrySettings,['Arroz','Arroz']));
const pantryRows=M.recipesByIngredientsV12(pantrySettings,['Arroz','Huevo']);
assert.equal(pantryRows.length,2);assert.equal(pantryRows[0].name,'Completa');assert.deepEqual(pantryRows[0].missing,[]);assert.equal(pantryRows[1].name,'Parcial');assert.deepEqual(pantryRows[1].missing,['Tomate']);assert.equal(pantryRows[0].ingredients[0].basis,'1 porción');assert.equal(JSON.stringify(pantrySettings),pantryBefore);


// MET-022: native recipe batch, explicit units, exact fractions, and unscaled bases.
const batchSettings={recipes52:[{name:'Tanda',servings:3,ingredients:[{...f('Arroz',100,2),basis:'150 g'},{...f('Aceite',90,0),basis:'2,5 ml'},{...f('Huevos',90,7),basis:'2 unidades'},{...f('Condimento',0,0),basis:'Al gusto'},{...f('Verduras',50,2),basis:'100 g cocidos'},{...f('Salsa',40,0),basis:'0 g'}]}]};
const batchBefore=JSON.stringify(batchSettings),batch=M.recipeBatchV12(batchSettings,'recipe-0',4);
assert.deepEqual(batch.factor,{numerator:4,denominator:3});assert.equal(batch.originalServings,3);assert.equal(batch.servings,4);
assert.deepEqual(batch.ingredients[0].quantity,{numerator:200,denominator:1,unit:'g'});
assert.deepEqual(batch.ingredients[1].quantity,{numerator:10,denominator:3,unit:'ml'});
assert.deepEqual(batch.ingredients[2].quantity,{numerator:8,denominator:3,unit:'unidad'});
assert.ok(batch.ingredients.slice(3).every(i=>i.quantity===null&&i.needsReview));
assert.equal(batch.ingredients[4].basis,'100 g cocidos');assert.equal(batch.reviewOnly,true);
assert.equal(JSON.stringify(batchSettings),batchBefore);
assert.deepEqual(M.recipeBatchV12(batchSettings,'recipe-0',3).factor,{numerator:1,denominator:1});
for(const servings of [0,51,1.5,NaN,'4'])assert.throws(()=>M.recipeBatchV12(batchSettings,'recipe-0',servings));
for(const id of ['favorite-0','recipe-1','recipe-00','__proto__'])assert.throws(()=>M.recipeBatchV12(batchSettings,id,4));

async function runMenuFixture(source){
 class Element{
  constructor(tag,text=''){this.tag=tag;this.textContent=text;this.children=[];this.parent=null;this._value='';this.validity={badInput:false};this.events={};this.id='';this.style={};}
  get isConnected(){return this===anchor||!!this.parent?.isConnected}
  get value(){return this._value}
  set value(v){this._value=String(v)}
  append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);if(this.tag==='select'&&this.children.length===1)this.value=n.value}}
  add(n){this.append(n)}
  replaceChildren(...nodes){for(const n of this.children)n.parent=null;this.children=[];this.append(...nodes)}
  contains(n){return this===n||this.children.some(c=>c.contains(n))}
  addEventListener(k,f){this.events[k]=f}
  setAttribute(k,v){this[k]=v}
  removeAttribute(k){delete this[k]}
  focus(){this.focused=true}
  select(){this.selectedText=true;}
 }
 const anchor=new Element('section'),get=id=>{const walk=x=>x.id===id?x:x.children.map(walk).find(Boolean);return walk(anchor)};
 const fixtureData={settings:JSON.parse(JSON.stringify(settings))},storage={getItem:()=> 'disk'},doc={getElementById:()=>anchor,createElement:t=>new Element(t),createTextNode:t=>new Element('#text',t)},Opt=function(t,v){const x=new Element('option',t);x.value=v;return x};
 let allowRefresh=true,lastConfirm='';const copied=[],nav={clipboard:{writeText:t=>{copied.push(t);return Promise.resolve()}}};
 new Function('window','document','data','localStorage','key','disk600','blocked600','date','Option','confirm','refresh','navigator',source)({asiaNutritionMenu:M,asiaNutrition103:N},doc,fixtureData,storage,'key','disk',false,()=> '2026-12-05',Opt,message=>{lastConfirm=message;return allowRefresh},()=>{},nav);
 const panel=get('nutritionMenu');panel.open=true;panel.events.toggle();
 assert.match(get('nutritionMenuStatus').textContent,/Elegí una estrategia nutricional guardada/);const mainStrategy=get('nutritionMenuStrategy');mainStrategy.value=p.id;mainStrategy.onchange();assert.match(get('nutritionMenuStatus').textContent,/Agregá al menos una alternativa para:/);assert.ok(M.meals.every(meal=>get('nutritionMenuStatus').textContent.includes(meal)));mainStrategy.value='';mainStrategy.onchange();assert.equal(get('nutritionMenuCompare').style.minWidth,'44px');assert.equal(get('nutritionMenuCompare').style.overflowWrap,'anywhere');
 const openMeal=i=>{const box=get('nutritionMenuMeal-'+i);box.open=true;box.ontoggle();return box;};
 const add=(i,j,factor=1)=>{openMeal(i);get('nutritionMenuFood-'+i+'-0').value='favorite-'+j;get('nutritionMenuFactor-'+i+'-0').value=factor;get('nutritionMenuAdd-'+i).onclick()};
 const alternativeCount=i=>{let b=get('nutritionMenuAdd-'+i).parent;return Number(b.children.at(-1).children[0].textContent.split(' ')[0])};
 assert.equal(get('nutritionSubReferenceV12'),undefined);assert.equal(get('nutritionPantryIngredientV12'),undefined);assert.equal(get('nutritionBatchRecipeV12'),undefined);
 const substitutions=get('nutritionSubstitutionsV12');substitutions.open=true;substitutions.ontoggle();assert.equal(get('nutritionPantryIngredientV12'),undefined);assert.equal(get('nutritionBatchRecipeV12'),undefined);
 const ref=get('nutritionSubReferenceV12'),amount=get('nutritionSubFactorV12'),subCompare=get('nutritionSubCompareV12'),subResult=get('nutritionSubResultV12');
 const labelFor=x=>x.parent.children.find(l=>l.tag==='label'&&l.htmlFor===x.id);
 assert.match(labelFor(amount).textContent,/1 = una base completa/);amount.value='0.5';ref.value='favorite-0';ref.onchange();assert.equal(labelFor(amount).textContent,'Cantidad de la base · 1 porción');assert.equal(amount.value,'0.5');ref.value='recipe-0';ref.onchange();assert.equal(labelFor(amount).textContent,'Cantidad de la base · '+M.library(settings).find(x=>x.id==='recipe-0').basis);assert.equal(amount.value,'0.5');ref.value='';ref.onchange();assert.match(labelFor(amount).textContent,/1 = una base completa/);amount.value='1';
 const subBefore=JSON.stringify(fixtureData);ref.value='favorite-0';ref.onchange();subCompare.onclick();
 assert.ok(subResult.children.some(x=>x.tag==='div'&&x.children[0].textContent.includes('Receta')));
 assert.ok(subResult.children.some(x=>x.tag==='div'&&x.children[2].textContent.includes('Sin datos comparables')));
 assert.equal(get('nutritionSubStatusV12').textContent,'Comparación de consulta. No se guardó ninguna ingesta.');
 amount.value='';amount.events.input();assert.equal(subResult.children.length,0);subCompare.onclick();assert.equal(subResult.children.length,0);assert.equal(amount['aria-invalid'],'true');assert.ok(amount.focused);assert.match(get(amount['aria-describedby']).textContent,/0,01 y 20/);amount.value='1';amount.events.input();assert.equal(amount['aria-invalid'],undefined);assert.equal(get(amount['aria-describedby']).hidden,true);
 amount.value='1';subCompare.onclick();assert.ok(subResult.children.length>0);
 substitutions.open=false;substitutions.ontoggle();assert.equal(subResult.children.length,0);subCompare.onclick();assert.equal(subResult.children.length,0);
 assert.equal(JSON.stringify(fixtureData),subBefore);
 substitutions.open=true;get('nutritionMenuRefresh').onclick();subCompare.onclick();assert.equal(get('nutritionSubResultV12').children.length,0);

 const pantry=get('nutritionPantryV12');pantry.open=true;pantry.ontoggle();assert.equal(get('nutritionBatchRecipeV12'),undefined);const pantryPicker=get('nutritionPantryIngredientV12'),pantryAdd=get('nutritionPantryAddV12'),pantryFind=get('nutritionPantryFindV12'),pantryResult=get('nutritionPantryResultV12');
 pantryFind.onclick();assert.match(get('nutritionPantryStatusV12').textContent,/al menos un/);
 pantryPicker.value='Ingrediente';pantryAdd.onclick();pantryFind.onclick();assert.equal(pantryResult.children.length,1);assert.match(pantryResult.children[0].children[0].textContent,/Receta · 1\/1/);assert.match(pantryResult.children[0].children[1].textContent,/verificá cantidades/);
 get('nutritionPantryRemoveV12-0').onclick();assert.ok(pantryPicker.focused);assert.equal(pantryPicker['aria-describedby'],'nutritionPantryStatusV12');assert.equal(pantryPicker['aria-controls'],'nutritionPantrySelectedV12');assert.equal(pantryResult.children.length,0);pantryFind.onclick();assert.match(get('nutritionPantryStatusV12').textContent,/al menos un/);
 pantryPicker.focused=false;pantryPicker.value='Ingrediente';pantryAdd.onclick();pantryFind.onclick();get('nutritionPantryClearV12').onclick();assert.ok(pantryPicker.focused);assert.equal(pantryResult.children.length,0);assert.match(get('nutritionPantrySelectedV12').children[0].textContent,/Ningún/);pantryPicker.value='Ingrediente';pantryAdd.onclick();pantryFind.onclick();pantry.open=false;pantry.ontoggle();assert.equal(pantryResult.children.length,0);
 pantry.open=true;get('nutritionMenuRefresh').onclick();pantryPicker.value='Ingrediente';pantryAdd.onclick();assert.match(get('nutritionPantrySelectedV12').children[0].textContent,/Ningún/);assert.equal(JSON.stringify(fixtureData),subBefore);
 const batchPanel=get('nutritionBatchV12');batchPanel.open=true;batchPanel.ontoggle();
 const batchRecipe=get('nutritionBatchRecipeV12'),batchQty=get('nutritionBatchServingsV12'),batchCalc=get('nutritionBatchCalculateV12'),batchResult=get('nutritionBatchResultV12');
 assert.equal(batchQty.inputMode,'numeric');assert.equal(get('nutritionPantryIngredientV12').tag,'select');assert.equal(batchQty.step,'1');assert.equal(batchRecipe.children.length,2);
 assert.equal(labelFor(batchQty).textContent,'Porciones a preparar (1–50)');batchQty.value='4';batchRecipe.value='recipe-0';batchRecipe.onchange();assert.equal(labelFor(batchQty).textContent,'Porciones a preparar (original: 2; elegí 1–50)');assert.equal(batchQty.value,'4');batchRecipe.value='';batchRecipe.onchange();assert.equal(labelFor(batchQty).textContent,'Porciones a preparar (1–50)');batchRecipe.value='recipe-0';batchRecipe.onchange();batchCalc.onclick();assert.match(batchResult.children[0].textContent,/Receta · 4 porciones/);
 const stableBatch=batchRecipe,stablePantry=get('nutritionPantryIngredientV12');panel.open=false;panel.events.toggle();batchCalc.onclick();panel.open=true;panel.events.toggle();assert.equal(get('nutritionBatchRecipeV12'),stableBatch);assert.equal(get('nutritionPantryIngredientV12'),stablePantry);assert.equal(batchQty.value,'4');
 assert.match(batchResult.children[1].textContent,/multiplicador exacto 2/);assert.match(batchResult.children[2].children[1].textContent,/2 × \(1 porción\)/);
 assert.match(get('nutritionBatchStatusV12').textContent,/No se modificó/);assert.equal(JSON.stringify(fixtureData),subBefore);
 batchQty.value='1.5';batchQty.events.input();assert.equal(batchResult.children.length,0);batchCalc.onclick();assert.match(get('nutritionBatchStatusV12').textContent,/1 y 50/);assert.equal(batchQty['aria-invalid'],'true');assert.ok(batchQty.focused);
 batchQty.value='4';batchCalc.onclick();batchPanel.open=false;batchPanel.ontoggle();assert.equal(batchResult.children.length,0);batchCalc.onclick();assert.equal(batchResult.children.length,0);
 batchPanel.open=true;get('nutritionMenuRefresh').onclick();batchQty.value='4';batchCalc.onclick();assert.equal(get('nutritionBatchResultV12').children.length,0);
 const batchCurrent=get('nutritionBatchCalculateV12');get('nutritionBatchRecipeV12').value='recipe-0';get('nutritionBatchServingsV12').value='4';
 fixtureData.settings.recipes52[0].name='Cambio temporal';batchCurrent.onclick();assert.match(get('nutritionBatchStatusV12').textContent,/Cambió la biblioteca/);assert.equal(get('nutritionBatchResultV12').children.length,0);fixtureData.settings.recipes52[0].name='Receta';

 substitutions.open=false;substitutions.ontoggle();pantry.open=false;pantry.ontoggle();batchPanel.open=false;batchPanel.ontoggle();get('nutritionMenuRefresh').onclick();assert.equal(get('nutritionSubReferenceV12'),undefined);assert.equal(get('nutritionPantryIngredientV12'),undefined);assert.equal(get('nutritionBatchRecipeV12'),undefined);
 batchPanel.open=true;batchPanel.ontoggle();assert.ok(get('nutritionBatchRecipeV12'));assert.equal(get('nutritionSubReferenceV12'),undefined);assert.equal(get('nutritionPantryIngredientV12'),undefined);
 for(let i=0;i<4;i++)assert.equal(get('nutritionMenuFood-'+i+'-0'),undefined);
 const dinner=openMeal(3),dinnerFood=get('nutritionMenuFood-3-0'),dinnerQty=get('nutritionMenuFactor-3-0');dinnerFood.value='favorite-4';dinnerQty.value='1.5';dinner.open=false;dinner.ontoggle();
 openMeal(0);assert.equal(get('nutritionMenuFood-1-0'),undefined);assert.equal(get('nutritionMenuFood-2-0'),undefined);assert.equal(get('nutritionMenuFood-3-0'),dinnerFood);assert.equal(dinnerQty.value,'1.5');
 get('nutritionMenuCompare').onclick();assert.match(get('nutritionMenuStatus').textContent,/alternativas pendientes/);openMeal(3);assert.equal(get('nutritionMenuFood-3-0'),dinnerFood);assert.equal(dinnerFood.value,'favorite-4');dinnerFood.value='';dinnerQty.value='';dinner.open=false;dinner.ontoggle();
 const mealSel=get('nutritionMenuFood-0-0'),mealQty=get('nutritionMenuFactor-0-0'),mealLabel=labelFor(mealQty);assert.match(mealLabel.textContent,/1 = una base completa/);mealQty.value='0.5';mealSel.value='favorite-0';mealSel.events.change();assert.equal(mealLabel.textContent,'Cantidad de la base · 1 porción');assert.equal(mealQty.value,'0.5');mealSel.value='recipe-0';mealSel.events.change();assert.equal(mealLabel.textContent,'Cantidad de la base · '+M.library(settings).find(x=>x.id==='recipe-0').basis);assert.equal(mealQty.value,'0.5');get('nutritionMenuClearDraft-0').onclick();assert.match(mealLabel.textContent,/1 = una base completa/);assert.equal(mealQty.value,'');
 const mobileQty=get('nutritionMenuFactor-0-0');assert.equal(mobileQty.inputMode,'decimal');assert.equal(mobileQty.step,'.01');const mobileFood=get('nutritionMenuFood-0-0');mobileFood.value='favorite-0';mobileQty.value='1.001';get('nutritionMenuAdd-0').onclick();assert.equal(mobileQty['aria-invalid'],'true');assert.ok(mobileQty.focused);assert.equal(mobileFood.value,'favorite-0');mobileQty.value='';mobileQty.events.input();mobileFood.value='';assert.equal(mobileQty['aria-invalid'],undefined);
 add(0,0);add(0,1);assert.equal(alternativeCount(0),2);
 const clearDraft=get('nutritionMenuClearDraft-0'),draftFood=get('nutritionMenuFood-0-0'),draftQty=get('nutritionMenuFactor-0-0'),otherFood=get('nutritionMenuFood-3-0'),otherQty=get('nutritionMenuFactor-3-0');
 mainStrategy.value=p.id;mainStrategy.onchange();otherFood.value='favorite-4';otherQty.value='2';draftFood.value='favorite-0';draftQty.value='1.001';get('nutritionMenuAdd-0').onclick();assert.equal(draftQty['aria-invalid'],'true');
 clearDraft.onclick();assert.equal(draftFood.value,'');assert.equal(draftQty.value,'');assert.equal(draftQty['aria-invalid'],undefined);assert.ok(draftFood.focused);assert.equal(alternativeCount(0),2);assert.equal(otherFood.value,'favorite-4');assert.equal(otherQty.value,'2');assert.match(get('nutritionMenuStatus').textContent,/alternativas pendientes/);
 openMeal(3);get('nutritionMenuClearDraft-3').onclick();assert.equal(otherFood.value,'');assert.equal(otherQty.value,'');assert.match(get('nutritionMenuStatus').textContent,/Agregá al menos una alternativa/);get('nutritionMenuMeal-3').open=false;get('nutritionMenuMeal-3').ontoggle();mainStrategy.value='';mainStrategy.onchange();
 // A closed meal or parent panel must not accept a delayed add/remove action.
 const closedMeal=get('nutritionMenuMeal-0'),closedAdd=get('nutritionMenuAdd-0'),closedRemove=get('nutritionMenuRemove-0-0'),closedFood=get('nutritionMenuFood-0-0'),closedQty=get('nutritionMenuFactor-0-0');
 assert.match(closedFood.children.find(x=>x.value==='favorite-0').textContent,/\(Registro manual\)$/);assert.match(closedFood.children.find(x=>x.value==='recipe-0').textContent,/\(Receta\)$/);
 closedFood.value='favorite-2';closedQty.value='1';closedMeal.open=false;closedMeal.ontoggle();closedAdd.onclick();assert.equal(alternativeCount(0),2);closedRemove.onclick();assert.equal(alternativeCount(0),2);assert.equal(closedFood.value,'favorite-2');assert.equal(closedQty.value,'1');
 closedMeal.open=true;closedMeal.ontoggle();panel.open=false;panel.events.toggle();closedAdd.onclick();assert.equal(alternativeCount(0),2);closedRemove.onclick();assert.equal(alternativeCount(0),2);assert.equal(closedFood.value,'favorite-2');assert.equal(closedQty.value,'1');
 panel.open=true;panel.events.toggle();closedAdd.onclick();assert.equal(alternativeCount(0),3);get('nutritionMenuRemove-0-2').onclick();assert.equal(alternativeCount(0),2);assert.equal(closedFood.value,'');
 const staleRemove=get('nutritionMenuRemove-0-0');staleRemove.onclick();assert.equal(alternativeCount(0),1);staleRemove.onclick();assert.equal(alternativeCount(0),1);
 const staleAdd=get('nutritionMenuAdd-0'),staleFood=get('nutritionMenuFood-0-0'),staleQty=get('nutritionMenuFactor-0-0'),oldRemove=get('nutritionMenuRemove-0-0');
 const obsoleteMeal=get('nutritionMenuMeal-3');allowRefresh=false;get('nutritionMenuRefresh').onclick();assert.match(lastConfirm,/1 alternativa armada/);assert.match(lastConfirm,/guardadas se conservan/);assert.equal(alternativeCount(0),1);staleFood.value='favorite-0';staleQty.value='0.5';get('nutritionMenuRefresh').onclick();assert.match(lastConfirm,/1 alternativa armada y los campos/);assert.equal(staleQty.value,'0.5');allowRefresh=true;get('nutritionMenuRefresh').onclick();assert.equal(alternativeCount(0),0);assert.equal(get('nutritionMenuMeal-0').open,true);assert.equal(get('nutritionMenuFood-3-0'),undefined);obsoleteMeal.open=true;obsoleteMeal.ontoggle();assert.equal(get('nutritionMenuFood-3-0'),undefined);
 add(0,1);staleFood.value='favorite-0';staleQty.value='1';staleAdd.onclick();oldRemove.onclick();clearDraft.onclick();assert.equal(staleFood.value,'favorite-0');assert.equal(alternativeCount(0),1);
 add(1,2);add(2,3);add(3,4);const stableDinner=get('nutritionMenuFood-3-0');get('nutritionMenuMeal-3').open=false;get('nutritionMenuMeal-3').ontoggle();openMeal(3);assert.equal(get('nutritionMenuFood-3-0'),stableDinner);assert.equal(alternativeCount(3),1);assert.equal(get('nutritionMenuAdd-3').parent.children.at(-1).children[0].textContent,'1 alternativa');get('nutritionMenuStrategy').value=p.id;get('nutritionMenuCompare').onclick();assert.ok(get('nutritionMenuOutput').children.length>0);assert.match(get('nutritionMenuStatus').textContent,/No se guardaron comidas ni se cambiaron metas/);assert.ok(get('nutritionMenuOutput').children.some(x=>x.textContent?.includes('1 combinación revisada.')));
 staleQty.events.input();staleFood.events.change();assert.ok(get('nutritionMenuOutput').children.length>0);

 const generate=get('nutritionShoppingGenerate-0');generate.onclick();
 const firstClose=get('nutritionShoppingClose-0'),firstBuild=get('nutritionShoppingBuild-0'),firstRepeat=get('nutritionShoppingRepeat-0'),firstPeriod=get('nutritionShoppingPeriod-0');
 const firstDay=get('nutritionShoppingDay-0-2026-12-05');
 firstBuild.onclick();const firstResult=get('nutritionShoppingResult-0');
 const labels=firstResult.children.filter(x=>x.tag==='p').flatMap(x=>x.children.filter(c=>c.tag==='label'));
 assert.equal(labels.length,4);
 assert.equal(get('nutritionMenuStatus').textContent,'Lista de revisión generada para el período elegido.');
 assert.equal(generate.style.minHeight,'44px');assert.equal(firstBuild.style.minHeight,'44px');assert.equal(firstClose.style.minHeight,'44px');
 for(const label of labels){assert.equal(label.style.minHeight,'44px');assert.equal(label.style.display,'flex');assert.equal(label.children[0].type,'checkbox');assert.equal(label.children[0].style.flexShrink,'0');assert.equal(label.children[1].tag,'span');assert.equal(label.children[1].style.overflowWrap,'anywhere');assert.match(label.children[1].textContent,/2026-12-05/)}
 assert.ok(labels.some(l=>l.children[1].textContent.includes('Desayuno B')));
 const share=get('nutritionShoppingShare-0');assert.ok(share);assert.equal(get('nutritionShoppingText-0'),undefined);
 share.onclick();const area=get('nutritionShoppingText-0'),copy=get('nutritionShoppingCopy-0');assert.equal(area.readOnly,true);
 assert.match(area.value,/Metele · Lista de compras/);assert.match(area.value,/2026-12-05 a 2026-12-05/);assert.match(area.value,/1 × \(1 porción\)/);assert.match(area.value,/Desayuno B/);
 assert.ok(labels.every(l=>area.value.includes(l.children[1].textContent)));
 copy.onclick();await Promise.resolve();assert.equal(copied.length,1);assert.equal(copied[0],area.value);assert.match(get('nutritionMenuStatus').textContent,/Lista copiada/);
 nav.clipboard=null;copy.onclick();assert.equal(area.selectedText,true);assert.match(get('nutritionMenuStatus').textContent,/manualmente/);
 nav.clipboard={writeText:()=>Promise.reject(Error('denied'))};copy.onclick();await Promise.resolve();assert.match(get('nutritionMenuStatus').textContent,/No se pudo copiar/);
 nav.clipboard={writeText:t=>{copied.push(t);return Promise.resolve()}};
 firstDay.value='skip';copy.onclick();assert.equal(copied.length,1);assert.match(get('nutritionMenuStatus').textContent,/Cambió la selección/);firstDay.value='0';
 firstClose.onclick();assert.equal(get('nutritionShoppingList-0').hidden,true);copy.onclick();share.onclick();assert.equal(copied.length,1);
 generate.onclick();assert.equal(get('nutritionShoppingList-0').hidden,false);
 const secondBuild=get('nutritionShoppingBuild-0'),secondResult=get('nutritionShoppingResult-0');
 secondBuild.onclick();assert.equal(secondResult.children.filter(x=>x.tag==='p'&&x.children.some(c=>c.tag==='label')).length,4);
 const beforeShoppingStatus=get('nutritionMenuStatus').textContent;
 firstClose.onclick();assert.equal(get('nutritionShoppingList-0').hidden,false);
 firstBuild.onclick();firstRepeat.onclick();firstPeriod.onchange();firstDay.onchange();
 assert.equal(get('nutritionMenuStatus').textContent,beforeShoppingStatus);
 assert.ok(secondResult.children.length>0);
 const dayOld=get('nutritionShoppingDay-0-2026-12-05'),period=get('nutritionShoppingPeriod-0');
 dayOld.value='skip';dayOld.onchange();period.value='next7';period.onchange();assert.equal(get('nutritionShoppingDay-0-2026-12-05').value,'skip');const keep=get('nutritionShoppingDay-0-2026-12-06');keep.value='0';keep.onchange();period.value='week';period.onchange();assert.equal(get('nutritionShoppingDay-0-2026-12-05').value,'skip');assert.equal(get('nutritionShoppingDay-0-2026-12-06').value,'0');const same=get('nutritionShoppingDay-0-2026-12-06');period.onchange();assert.equal(get('nutritionShoppingDay-0-2026-12-06'),same);period.value='next7';period.onchange();get('nutritionShoppingRepeat-0').onclick();secondBuild.onclick();
 assert.equal(secondResult.children.filter(x=>x.tag==='p'&&x.children.some(c=>c.tag==='label')).length,28);assert.equal(get('nutritionMenuStatus').textContent,'Lista de revisión generada para el período elegido.');const periodStatus=get('nutritionMenuStatus').textContent;
 dayOld.onchange();assert.ok(secondResult.children.length>0);assert.equal(get('nutritionMenuStatus').textContent,periodStatus);
 get('nutritionShoppingClose-0').onclick();assert.equal(get('nutritionShoppingList-0').hidden,true);
 const currentRemove=get('nutritionMenuRemove-0-0');fixtureData.settings.favorites52[0].name='Ficha modificada';currentRemove.onclick();assert.equal(alternativeCount(0),1);assert.match(get('nutritionMenuStatus').textContent,/Cambió la biblioteca/);
 const oldBatch=get('nutritionBatchCalculateV12');panel.open=false;panel.events.toggle();panel.open=true;panel.events.toggle();assert.equal(get('nutritionBatchCalculateV12'),undefined);oldBatch.onclick();assert.equal(get('nutritionBatchResultV12'),undefined);batchPanel.open=false;batchPanel.ontoggle();batchPanel.open=true;batchPanel.ontoggle();assert.equal(get('nutritionBatchCalculateV12'),undefined);get('nutritionMenuRefresh').onclick();assert.ok(get('nutritionBatchCalculateV12'));assert.equal(get('nutritionSubReferenceV12'),undefined);assert.equal(get('nutritionPantryIngredientV12'),undefined);
 assert.equal(get('nutritionMenuMeal-3').open,true);assert.equal(get('nutritionMenuFood-3-0').value,'');
 return true;
}
assert.ok(await runMenuFixture(readFileSync(new URL('../src/nutrition-menu-ui.js',import.meta.url),'utf8')));
console.log('Menu UI: stale alternatives, shopping review lifecycle, obsolete day controls and changed-library guard PASS');

function testContextHelpV12(source,assert){
 const start=source.indexOf('// MET-013: optional contextual help, no reads or writes.'),end=source.indexOf("const strategy=n('select');",start);
 assert.ok(start>=0&&end>start);
 const n=(tag,text='')=>({tag,textContent:text,children:[],open:false,append(...x){this.children.push(...x)}}),host=n('div');
 new Function('n',"panel",source.slice(start,end))(n,host);
 assert.equal(host.children.length,1);const help=host.children[0];assert.equal(help.tag,'details');assert.equal(help.open,false);assert.equal(help.id,"nutritionHelpV12");assert.equal(help.children[0].tag,'summary');assert.equal(help.children[0].textContent,"Ayuda · energía, macros y porciones");assert.equal(help.children.length,4);
 assert.equal(help.children[1].textContent,"Energía (kcal): aporte energético de la cantidad indicada. Proteínas, carbohidratos y grasas se expresan en gramos.");
 assert.equal(help.children[2].textContent,"Cantidad de la base: 1 usa la porción escrita en la ficha, 0,5 usa la mitad y 2 usa el doble. No siempre equivale a gramos.");
 assert.equal(help.children[3].textContent,"Sin datos de un macronutriente no significa cero. Las porciones con energía similar pueden tener distinta composición nutricional.");
 assert.ok(help.children.slice(1).every(x=>x.tag==='p'));
}
testContextHelpV12(readFileSync(new URL('../src/nutrition-menu-ui.js',import.meta.url),'utf8'),assert);
console.log('MET-013 contextual help: optional native disclosure, correct content, no data dependencies PASS');
