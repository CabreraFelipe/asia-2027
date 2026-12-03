// MET-005: local review-only draft from a selected native menu.
// No storage, network, account access, unit guesses or automatic intake.
const check=(ok,message)=>{if(!ok)throw Error(message)};
const snapshot=settings=>JSON.stringify([settings?.favorites52??[],settings?.recipes52??[],settings?.nutrition103??null]);
export function shoppingBasisV12(settings){return snapshot(settings)}
const gcd=(a,b)=>b?gcd(b,a%b):a;
function fraction(n,d){const g=gcd(n,d);return {numerator:n/g,denominator:d/g}}
function sum(a,b){return fraction(a.numerator*b.denominator+b.numerator*a.denominator,a.denominator*b.denominator)}
export function createShoppingDraftV12(settings,menu,expectedBasis,M){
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
