// Meal comparison, entirely local. Uses confirmed quantities and existing library, never logs intake.
(function(root){'use strict';
const check=(v,m)=>{if(!v)throw Error(m)},obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),exact=(x,k)=>obj(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y)),num=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b,txt=x=>typeof x==='string'&&x.trim()&&x.length<=100,round=x=>Math.round(x*10)/10;
const meals=Object.freeze(['Desayuno','Almuerzo','Merienda','Cena']),macros=['kcal','protein','carbs','fat'],caps=[15000,1000,2000,1000],maxItems=4,maxAlternatives=6;
function values(x){check(obj(x)&&txt(x.name)&&txt(x.basis)&&['manual','meal','label','recipe'].includes(x.source)&&macros.every((k,i)=>i>=2&&x[k]===null||num(x[k],0,caps[i])),'Ficha nutricional incompleta o inválida');return Object.fromEntries(macros.map(k=>[k,x[k]]))}
function sum(rows){return Object.fromEntries(macros.map(k=>[k,rows.some(x=>x[k]===null)?null:round(rows.reduce((n,x)=>n+x[k],0))]))}
function library(settings){
 const f=settings?.favorites52??[],r=settings?.recipes52??[];check(Array.isArray(f)&&f.length<=100&&Array.isArray(r)&&r.length<=40,'Biblioteca inválida');
 const list=f.map((x,i)=>({id:'favorite-'+i,name:x.name,basis:x.basis,source:x.source,...values(x)}));
 for(const [i,x] of r.entries()){check(obj(x)&&txt(x.name)&&Number.isInteger(x.servings)&&num(x.servings,1,50)&&Array.isArray(x.ingredients)&&num(x.ingredients.length,1,30),'Receta inválida');const v=sum(x.ingredients.map(values));for(const k of macros)if(v[k]!==null)v[k]=round(v[k]/x.servings);check(macros.every((k,j)=>v[k]===null&&j>=2||num(v[k],0,caps[j])),'Porción inválida');list.push({id:'recipe-'+i,name:x.name,basis:'1 porción de receta',source:'recipe',...v});}
 return list;
}
function evaluate(items,lib){
 check(Array.isArray(items)&&num(items.length,1,maxItems)&&new Set(items.map(x=>x?.id)).size===items.length,'Elegí de uno a cuatro alimentos diferentes por alternativa');
 const rows=items.map(x=>{check(exact(x,['id','factor'])&&num(x.factor,.01,20)&&Math.abs(x.factor*100-Math.round(x.factor*100))<1e-6,'Revisá las cantidades confirmadas');const f=lib.find(y=>y.id===x.id);check(f,'Cambió la biblioteca');const v=Object.fromEntries(macros.map(k=>[k,f[k]===null?null:round(f[k]*x.factor)]));check(macros.every((k,i)=>v[k]===null&&i>=2||num(v[k],0,caps[i])),'Porción fuera de rango');return {id:f.id,name:f.name,basis:f.basis,source:f.source,factor:x.factor,...v}});
 return {rows,totals:sum(rows)};
}
// MET-016: find saved recipes by explicitly selected ingredient names.
function recipeIngredientsV12(settings){
 library(settings);const names=new Set();
 for(const r of settings?.recipes52??[])for(const i of r.ingredients)names.add(i.name.trim());
 return [...names].sort((a,b)=>a.localeCompare(b,'es-UY'));
}
function recipesByIngredientsV12(settings,available){
 const names=recipeIngredientsV12(settings),allowed=new Set(names);
 check(Array.isArray(available)&&available.length<=names.length&&new Set(available).size===available.length&&available.every(x=>allowed.has(x)),'Revisá los ingredientes seleccionados');
 const chosen=new Set(available);if(!chosen.size)return [];
 return (settings?.recipes52??[]).map((r,index)=>{
  const ingredients=r.ingredients.map(i=>({name:i.name,basis:i.basis,available:chosen.has(i.name.trim())}));
  const missing=[...new Set(ingredients.filter(i=>!i.available).map(i=>i.name.trim()))];
  const required=new Set(ingredients.map(i=>i.name.trim()));
  return {id:'recipe-'+index,name:r.name,servings:r.servings,ingredients,missing,matched:required.size-missing.length,total:required.size};
 }).filter(r=>r.matched>0).sort((a,b)=>a.missing.length-b.missing.length||b.matched-a.matched||a.name.localeCompare(b.name,'es-UY')||a.id.localeCompare(b.id));
}
// MET-009: comparison only, based on the native library and evaluated portion.
function substitutionsV12(settings,reference){
 const lib=library(settings),original=evaluate([reference],lib).rows[0];
 check(original.kcal>0,'Elegí una porción con energía positiva para comparar');
 const alternatives=[];
 for(const f of lib){
  if(f.id===original.id||f.kcal<=0)continue;
  const exactFactor=original.kcal/f.kcal;
  if(!num(exactFactor,.01,20))continue;
  const factor=Math.round(exactFactor*100)/100;
  // Keep native portion bounds and precision; never clamp an unsuitable portion.
  if(!macros.every((k,i)=>f[k]===null||num(round(f[k]*factor),0,caps[i])))continue;
  const row=evaluate([{id:f.id,factor}],lib).rows[0];
  if(row.kcal<=0)continue;
  const delta=Object.fromEntries(macros.map(k=>[k,row[k]===null||original[k]===null?null:round(row[k]-original[k])]));
  alternatives.push({row,delta});
 }
 alternatives.sort((a,b)=>Math.abs(a.delta.kcal)-Math.abs(b.delta.kcal)||a.row.id.localeCompare(b.row.id));
 return {original,alternatives,comparisonOnly:true};
}
function compare(settings,strategy,choices,N){
 check(N&&typeof N.validate==='function'&&typeof N.preview==='function','Estrategias no disponibles');const st=N.validate(settings?.nutrition103),p=st.plans.find(x=>x.id===strategy);check(p,'Elegí una estrategia guardada y revisada');const target=N.preview(p),lib=library(settings);
 check(Array.isArray(choices)&&choices.length===4,'Completá las cuatro comidas');const options=choices.map(a=>{check(Array.isArray(a)&&num(a.length,1,maxAlternatives),'Elegí entre una y seis alternativas por comida');const seen=new Set();return a.map(x=>{const y=evaluate(x,lib),sig=JSON.stringify(y.rows.map(r=>[r.id,r.factor]).sort());check(!seen.has(sig),'Alternativa repetida');seen.add(sig);return y})});
 const relative=(actual,ref)=>Math.abs(actual-ref)/Math.max(1,ref),rank=[];let combinations=0;
 for(const a of options[0])for(const b of options[1])for(const c of options[2])for(const d of options[3]){
  const selections=[a,b,c,d],totals=sum(selections.map(x=>x.totals));
  if(totals.kcal>caps[0]||totals.protein>caps[1]||(totals.carbs!==null&&totals.carbs>caps[2])||(totals.fat!==null&&totals.fat>caps[3]))continue;
  // Rank by comparison to user-chosen daily and per-meal references; no food quantity is changed.
  const score=relative(totals.kcal,p.calories)+relative(totals.protein,p.protein)+selections.reduce((n,m,i)=>n+(relative(m.totals.kcal,target.meals[i].calories)+relative(m.totals.protein,target.meals[i].protein))/8,0);
  combinations++;
  // Keep only the three best scores; strict comparison preserves original enumeration order on ties.
  const position=rank.findIndex(x=>score<x.score),index=position<0?rank.length:position;
  if(index<3){if(rank.length===3)rank.pop();rank.splice(index,0,{selections,totals,score,delta:{kcal:round(totals.kcal-p.calories),protein:round(totals.protein-p.protein)}});}
 }
 check(combinations>0,'No hay combinaciones representables');
 return JSON.parse(JSON.stringify({strategy:{id:p.id,name:p.name,calories:p.calories,protein:p.protein,fat:p.fat,carbs:target.carbs,shares:p.shares},combinations,menus:rank}));
}
const shoppingV12=(()=>{
// MET-005: local review-only draft from a selected native menu.
// No storage, network, account access, unit guesses or automatic intake.
const check=(ok,message)=>{if(!ok)throw Error(message)};
const snapshot=settings=>JSON.stringify([settings?.favorites52??[],settings?.recipes52??[],settings?.nutrition103??null]);
function shoppingBasisV12(settings){return snapshot(settings)}
const gcd=(a,b)=>b?gcd(b,a%b):a;
function fraction(n,d){const g=gcd(n,d);return {numerator:n/g,denominator:d/g}}
function sum(a,b){return fraction(a.numerator*b.denominator+b.numerator*a.denominator,a.denominator*b.denominator)}
// MET-022: reuse exact fractions from the shopping engine; never convert units or invent a base.
function recipeBatchV12(settings,id,servings){
 const lib=library(settings);
 check(typeof id==='string'&&lib.some(x=>x.id===id&&x.source==='recipe')&&/^recipe-\d+$/.test(id),'Elegí una receta guardada');
 check(Number.isInteger(servings)&&servings>=1&&servings<=50,'Elegí entre 1 y 50 porciones');
 const recipe=settings.recipes52[Number(id.slice(7))],factor=fraction(servings,recipe.servings);
 const ingredients=recipe.ingredients.map(i=>{
  // Only complete, explicitly numeric bases can be scaled into a quantity. Preserve all other wording.
  const match=i.basis.trim().match(/^(\d{1,6})(?:[.,](\d{1,3}))?\s*(g|kg|ml|l|unidad|unidades)$/i);
  let quantity=null;
  if(match){
   const decimals=match[2]??'',den=10**decimals.length,n=Number(match[1])*den+Number(decimals||0);
   if(n>0)quantity={...fraction(n*factor.numerator,den*factor.denominator),unit:match[3].toLowerCase().startsWith('unidad')?'unidad':match[3].toLowerCase()};
  }
  return {name:i.name,basis:i.basis,quantity,needsReview:quantity===null};
 });
 return {id,name:recipe.name,originalServings:recipe.servings,servings,factor,ingredients,reviewOnly:true};
}
function createShoppingDraftV12(settings,menu,expectedBasis,M){
 check(typeof expectedBasis==='string'&&expectedBasis===snapshot(settings),'Cambió la biblioteca o estrategia; volvé a comparar.');
 check(M&&typeof M.library==='function'&&typeof M.evaluate==='function','Biblioteca no disponible');
 check(Array.isArray(menu?.selections)&&menu.selections.length===4,'Elegí un menú completo');
 const lib=M.library(settings),groups=new Map(),review=[];
 for(const [mealIndex,meal] of menu.selections.entries()){
  check(Array.isArray(meal?.rows),'Comida inválida');
  const actual=M.evaluate(meal.rows.map(({id,factor})=>({id,factor})),lib);
  check(JSON.stringify(actual)===JSON.stringify(meal),'Cambió la selección; volvé a comparar');
  for(const row of actual.rows){
   const units=Math.round(row.factor*100);
   if(row.id.startsWith('recipe-')){
    const recipe=settings.recipes52[Number(row.id.slice(7))];
    check(recipe&&Number.isInteger(recipe.servings)&&recipe.servings>0,'Receta inválida');
    for(const [ingredientIndex,ingredient] of recipe.ingredients.entries()){
     // Group only repeated occurrences of the same saved ingredient in the same recipe.
     // Equal labels in other recipes/favorites do not establish identity.
     const key=row.id+':'+ingredientIndex,amount=fraction(units,100*recipe.servings);
     const prior=groups.get(key);
     if(prior)prior.factor=sum(prior.factor,amount);
     else groups.set(key,{key,name:ingredient.name,basis:ingredient.basis,factor:amount,recipe:recipe.name,needsReview:true});
    }
   }else{
    check(row.id.startsWith('favorite-'),'Ficha no reconocida');
    // A favorite may be a whole meal, not an ingredient. Preserve its base verbatim.
    review.push({mealIndex,name:row.name,basis:row.basis,factor:fraction(units,100),source:row.source,needsReview:true});
   }
  }
 }
 check(expectedBasis===snapshot(settings),'Cambió la biblioteca o estrategia; volvé a comparar.');
 return {ingredients:[...groups.values()],favoritesToReview:review,reviewOnly:true};
}


const dayV12=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>='1900-01-01'&&d<='2199-12-31'&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const shiftV12=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10);
function shoppingDatesV12(start,end){
 check(dayV12(start)&&dayV12(end)&&start<=end,'Revisá las fechas de compra');
 const days=(Date.parse(end)-Date.parse(start))/86400000+1;
 check(days<=31,'Elegí un período de hasta 31 días');
 return Array.from({length:days},(_,i)=>shiftV12(start,i));
}
function shoppingPeriodV12(today,kind,start=today,end=today){
 check(dayV12(today),'Fecha actual inválida');
 if(kind==='today')return shoppingDatesV12(today,today);
 if(kind==='week'){const offset=(new Date(today).getUTCDay()+6)%7;return shoppingDatesV12(shiftV12(today,-offset),shiftV12(today,6-offset))}
 if(kind==='next7')return shoppingDatesV12(today,shiftV12(today,6));
 check(kind==='custom','Período inválido');
 return shoppingDatesV12(start,end);
}
function createShoppingPeriodV12(settings,start,end,days,expectedBasis,M){
 const dates=shoppingDatesV12(start,end);
 check(Array.isArray(days)&&days.length===dates.length&&days.every((x,i)=>x&&x.day===dates[i]&&Object.hasOwn(x,'menu')),'Confirmá un menú o indicá que no hay menú para cada día');
 const ingredients=new Map(),favoritesToReview=[],omittedDays=[];
 for(const {day,menu} of days){
  if(menu===null){omittedDays.push(day);continue}
  const d=createShoppingDraftV12(settings,menu,expectedBasis,M);
  for(const item of d.ingredients){
   const old=ingredients.get(item.key);
   if(old)old.factor=sum(old.factor,item.factor);
   else ingredients.set(item.key,{...item});
  }
  favoritesToReview.push(...d.favoritesToReview.map(x=>({...x,day})));
 }
 check(omittedDays.length<dates.length,'Elegí al menos un menú para el período');
 check(expectedBasis===snapshot(settings),'Cambió la biblioteca o estrategia; volvé a comparar.');
 return {start,end,days:dates.length,coveredDays:dates.length-omittedDays.length,omittedDays,ingredients:[...ingredients.values()],favoritesToReview,reviewOnly:true};
}
return Object.freeze({shoppingBasisV12,createShoppingDraftV12,shoppingPeriodV12,createShoppingPeriodV12,recipeBatchV12});
})();
root.asiaNutritionMenu=Object.freeze({meals,library,evaluate,compare,substitutionsV12,recipeIngredientsV12,recipesByIngredientsV12,maxItems,maxAlternatives,...shoppingV12});
})(globalThis);
