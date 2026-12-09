// No persistence, provider calls or automatic intake. Rebuild if the library or strategy changes.
(()=>{'use strict';
const M=window.asiaNutritionMenu,N=window.asiaNutrition103,anchor=document.getElementById('nutrition103');if(!M||!N||!anchor)return;
const n=(tag,t)=>{const x=document.createElement(tag);if(t!==undefined)x.textContent=t;return x},panel=n('details');panel.id='nutritionMenu';panel.className='mini573';anchor.append(panel);
panel.append(n('summary','Planificar comidas con mi biblioteca'),n('p','Compará menús con una estrategia que ya guardaste. Elegí solo alimentos, recetas y cantidades que hayas revisado y sean apropiados para vos. No se comprueban alergias, necesidades médicas ni suficiencia nutricional. Las cantidades no cambian automáticamente y no se registra ninguna ingesta.'));
// MET-013: optional contextual help, no reads or writes.
{
 const help=n('details');help.id="nutritionHelpV12";
 help.append(n('summary',"Ayuda · energía, macros y porciones"),n('p',"Energía (kcal): aporte energético de la cantidad indicada. Proteínas, carbohidratos y grasas se expresan en gramos."),n('p',"Cantidad de la base: 1 usa la porción escrita en la ficha, 0,5 usa la mitad y 2 usa el doble. No siempre equivale a gramos."),n('p',"Sin datos de un macronutriente no significa cero. Las porciones con energía similar pueden tener distinta composición nutricional."));panel.append(help);
}
const strategy=n('select');strategy.id='nutritionMenuStrategy';const sl=n('label','Estrategia de referencia');sl.htmlFor=strategy.id;const input=n('div'),output=n('div'),status=n('p');status.id='nutritionMenuStatus';status.setAttribute('role','status');output.id='nutritionMenuOutput';
let options=[[],[],[],[]],basis='',lib=[],drafts=[],mealBoxes=[];const substitute=n('details');substitute.id='nutritionSubstitutionsV12';
const hasQuantity=qty=>qty.value!==''||qty.validity.badInput;
const hasDraft=()=>drafts.some(fields=>fields.some(({sel,qty})=>sel.value||hasQuantity(qty)));
const stamp=()=>JSON.stringify([data.settings?.nutrition103??null,data.settings?.favorites52??null,data.settings?.recipes52??null,date()]);
function current(){if(blocked600||localStorage.getItem(key)!==disk600||basis!==stamp())throw Error('Cambió la biblioteca o estrategia. Actualizá antes de comparar.')}
function showError(e){status.textContent=e.message||'No se completó la comparación'}
function button(parent,id,label,fn){const b=n('button',label);b.type='button';b.id=id;b.style.minHeight='44px';b.style.minWidth='44px';b.style.maxWidth='100%';b.style.whiteSpace='normal';b.style.overflowWrap='anywhere';b.onclick=()=>{try{fn()}catch(e){showError(e)}};parent.append(b);return b}
// Local feedback mirrors the native factor and batch limits; domain remains authoritative.
function numericMenuField(parent,x){const error=n('p','');error.id=x.id+'-numericError';error.hidden=true;x.setAttribute('aria-describedby',error.id);x.numericFeedback=message=>{error.textContent=message;error.hidden=!message;if(message)x.setAttribute('aria-invalid','true');else x.removeAttribute('aria-invalid');};parent.append(error);}
function readMenuQuantity(x,integer=false){const min=integer?1:.01,max=integer?50:20,v=x.value===''||x.validity?.badInput?NaN:Number(x.value);if(!Number.isFinite(v)||v<min||v>max||(integer?!Number.isInteger(v):Math.abs(v*100-Math.round(v*100))>=1e-6)){const message=integer?'Elegí un número entero entre 1 y 50 porciones.':'Ingresá una cantidad entre 0,01 y 20, con hasta dos decimales.';x.numericFeedback?.(message);x.focus();throw Error(message);}x.numericFeedback?.('');return v;}
// Contextual quantity labels use the exact saved basis; no gram conversion or inferred portions.
function syncBasisLabel(label,selected){const text=selected?'Cantidad de la base · '+selected.basis:'Cantidad de la base (1 = una base completa)';if(label.textContent!==text)label.textContent=text;}
function format(t){return t.kcal+' kcal · '+t.protein+' g proteína · '+(t.carbs===null?'carbohidratos incompletos':t.carbs+' g carb.')+' · '+(t.fat===null?'grasas incompletas':t.fat+' g grasas')}
function menuGuidance(){if(!lib.length)return 'Primero guardá alimentos favoritos o recetas en la biblioteca.';if(!strategy.value)return 'Elegí una estrategia nutricional guardada como referencia. Si todavía no tenés una, creala en Nutrición.';if(hasDraft())return 'Agregá o limpiá las alternativas pendientes antes de comparar.';const missing=M.meals.filter((_,i)=>!options[i].length);return missing.length?'Agregá al menos una alternativa para: '+missing.join(', ')+'.':'Ya podés comparar menús diarios. No se guardó ninguna comida.';}
function invalidate(){output.replaceChildren();status.textContent=menuGuidance()}
function rebuildSubstitutions(){
 substitute.replaceChildren(n('summary','Comparar sustituciones por energía'),n('p','Elegí una ficha y cantidad de su base original. Las alternativas son cálculos aproximados de energía similar, no equivalencias nutricionales ni recomendaciones. No se comprueban alergias ni necesidades médicas. No se cambia la dieta.'));
 const ref=n('select'),qty=n('input'),rl=n('label','Alimento o receta de referencia'),ql=n('label','Cantidad de la base indicada'),result=n('div'),feedback=n('p');
 ref.id='nutritionSubReferenceV12';qty.id='nutritionSubFactorV12';result.id='nutritionSubResultV12';feedback.id='nutritionSubStatusV12';feedback.setAttribute('role','status');
 rl.htmlFor=ref.id;ql.htmlFor=qty.id;ref.add(new Option('Elegí una ficha',''));for(const f of lib)ref.add(new Option(f.name+' · '+f.basis,f.id));
 qty.type='number';qty.inputMode='decimal';qty.min='.01';qty.max='20';qty.step='.01';qty.value='1';
 const active=()=>panel.open&&substitute.isConnected&&substitute.contains(ref)&&substitute.contains(result);
 const clear=()=>{if(active()){result.replaceChildren();feedback.textContent=''}};
 const syncReference=()=>syncBasisLabel(ql,lib.find(f=>f.id===ref.value));syncReference();
 ref.onchange=()=>{if(!active())return;syncReference();clear()};qty.addEventListener('input',()=>{qty.numericFeedback('');clear()});
 substitute.append(rl,ref,ql,qty);numericMenuField(substitute,qty);
 button(substitute,'nutritionSubCompareV12','Comparar porciones',()=>{
  if(!active()||!substitute.open)return;clear();
  try{
   current();const factor=readMenuQuantity(qty);
   const report=M.substitutionsV12(data.settings,{id:ref.value,factor});
   const portion=x=>x.factor+' × ('+x.basis+') · '+x.name;
   const delta=(v,u)=>v===null?'Sin datos comparables':(v>0?'+':'')+v+' '+u;
   result.append(n('h4','Porción de referencia'),n('p',portion(report.original)),n('p',format(report.original)),n('h4','Alternativas de tu biblioteca'));
   for(const {row,delta:d} of report.alternatives){
    const item=n('div');item.append(n('strong',portion(row)),n('p',format(row)),n('p','Diferencias: energía '+delta(d.kcal,'kcal')+' · proteína '+delta(d.protein,'g')+' · carbohidratos '+delta(d.carbs,'g')+' · grasas '+delta(d.fat,'g')));result.append(item);
   }
   if(!report.alternatives.length)result.append(n('p','No hay alternativas con una porción representable dentro de los límites de la biblioteca.'));
   feedback.textContent='Comparación de consulta. No se guardó ninguna ingesta.';
  }catch(e){result.replaceChildren();feedback.textContent=e.message;}
 });
 substitute.append(result,feedback);
 substitute.ontoggle=()=>{if(!substitute.open)clear()};
}
// MET-016: recipe discovery; no pantry inventory or intake writes.
const pantry=n('details');pantry.id='nutritionPantryV12';
function rebuildPantry(){
 pantry.replaceChildren(n('summary','¿Qué puedo cocinar con lo que tengo?'),n('p','Elegí ingredientes de tus recetas guardadas. Se comparan los nombres exactos, no cantidades disponibles, equivalencias, alergias ni seguridad alimentaria.'));
 const picker=n('select'),chosenBox=n('div'),result=n('div'),feedback=n('p'),label=n('label','Ingrediente disponible');picker.id='nutritionPantryIngredientV12';label.htmlFor=picker.id;result.id='nutritionPantryResultV12';chosenBox.id='nutritionPantrySelectedV12';feedback.id='nutritionPantryStatusV12';feedback.setAttribute('role','status');
 const names=M.recipeIngredientsV12(data.settings),selected=new Set();picker.add(new Option('Elegí un ingrediente',''));for(const name of names)picker.add(new Option(name,name));
 const active=()=>panel.open&&pantry.open&&pantry.isConnected&&pantry.contains(picker)&&pantry.contains(result);
 const clear=()=>{result.replaceChildren();feedback.textContent='';};
 const redraw=()=>{chosenBox.replaceChildren(n('p',selected.size?selected.size+' ingredientes seleccionados':'Ningún ingrediente seleccionado'));for(const name of selected){const item=n('div');item.append(n('span',name));button(item,'nutritionPantryRemoveV12-'+names.indexOf(name),'Quitar '+name,()=>{if(!active()||!chosenBox.contains(item))return;current();selected.delete(name);clear();redraw();picker.focus()});chosenBox.append(item)}};
 pantry.append(label,picker);
 button(pantry,'nutritionPantryAddV12','Agregar ingrediente',()=>{if(!active())return;current();if(!names.includes(picker.value))throw Error('Elegí un ingrediente de tus recetas.');selected.add(picker.value);picker.value='';clear();redraw()});
 pantry.append(chosenBox);
 button(pantry,'nutritionPantryClearV12','Limpiar selección',()=>{if(!active())return;selected.clear();picker.value='';clear();redraw();picker.focus()});
 button(pantry,'nutritionPantryFindV12','Buscar recetas',()=>{if(!active())return;clear();current();if(!selected.size){feedback.textContent='Elegí al menos un ingrediente.';return}const rows=M.recipesByIngredientsV12(data.settings,[...selected]);
  if(!rows.length){feedback.textContent='No hay coincidencias en tus recetas guardadas.';return}
  for(const row of rows){const item=n('details');item.append(n('summary',row.name+' · '+row.matched+'/'+row.total+' ingredientes'),n('p',row.missing.length?'Faltan: '+row.missing.join(', '):'Coinciden todos los nombres; verificá cantidades antes de cocinar.'),n('p','Receta original: '+row.servings+' porciones'),...row.ingredients.map(i=>n('p',i.name+' · '+i.basis+' · '+(i.available?'Seleccionado':'No seleccionado'))));result.append(item)}
  feedback.textContent=rows.length+' recetas con coincidencias. No se guardó ninguna ingesta.';
 });
 picker.setAttribute('aria-describedby',feedback.id);picker.setAttribute('aria-controls',chosenBox.id);pantry.append(result,feedback);redraw();
 if(!names.length)feedback.textContent='Primero guardá una receta con ingredientes en tu biblioteca.';
 pantry.ontoggle=()=>{if(!pantry.open&&pantry.contains(picker)){selected.clear();picker.value='';clear();redraw()}};
}
// MET-022: preparation quantities, using saved recipe bases without modifying the library.
const batch=n('details');batch.id='nutritionBatchV12';
function rebuildBatch(){
 batch.replaceChildren(n('summary','Meal Prep · preparar porciones'),n('p','Elegí una receta guardada y la cantidad de porciones que querés preparar. Se conservan las unidades originales. No se estima conservación, alergias ni cantidades ausentes; no se registran comidas.'));
 const recipe=n('select'),qty=n('input'),rl=n('label','Receta guardada'),ql=n('label','Porciones a preparar (1–50)'),result=n('div'),feedback=n('p');
 recipe.id='nutritionBatchRecipeV12';qty.id='nutritionBatchServingsV12';result.id='nutritionBatchResultV12';feedback.id='nutritionBatchStatusV12';feedback.setAttribute('role','status');rl.htmlFor=recipe.id;ql.htmlFor=qty.id;
 const recipeServings=new Map();recipe.add(new Option('Elegí una receta',''));for(const f of lib.filter(x=>x.id.startsWith('recipe-'))){const servings=data.settings.recipes52[Number(f.id.slice(7))].servings;recipeServings.set(f.id,servings);recipe.add(new Option(f.name+' · '+servings+' porciones originales',f.id));}
 qty.type='number';qty.inputMode='numeric';qty.min='1';qty.max='50';qty.step='1';qty.value='';
 const active=()=>panel.open&&batch.open&&batch.isConnected&&batch.contains(recipe)&&batch.contains(result);
 const clear=()=>{if(batch.contains(result)){result.replaceChildren();feedback.textContent='';}};
 const syncRecipe=()=>{const original=recipeServings.get(recipe.value);const text=original===undefined?'Porciones a preparar (1–50)':'Porciones a preparar (original: '+original+'; elegí 1–50)';if(ql.textContent!==text)ql.textContent=text;};syncRecipe();
 recipe.onchange=()=>{if(!active())return;syncRecipe();clear()};qty.addEventListener('input',()=>{qty.numericFeedback('');clear()});
 const formatFraction=f=>f.denominator===1?String(f.numerator):f.numerator+'/'+f.denominator;
 const amount=q=>{const v=q.numerator/q.denominator,rounded=Math.round(v*1000)/1000;const exact=Math.abs(v-rounded)<1e-10;return (exact?'':'≈ ')+rounded.toLocaleString('es-UY',{maximumFractionDigits:3})+' '+(q.unit==='unidad'&&v!==1?'unidades':q.unit)+(exact?'':' ('+formatFraction(q)+' '+q.unit+' exactos)');};
 batch.append(rl,recipe,ql,qty);numericMenuField(batch,qty);
 button(batch,'nutritionBatchCalculateV12','Calcular ingredientes',()=>{
  if(!active())return;clear();
  try{
   current();const count=readMenuQuantity(qty,true),r=M.recipeBatchV12(data.settings,recipe.value,count);
   result.append(n('h4',r.name+' · '+r.servings+' porciones'),n('p','Receta original: '+r.originalServings+' porciones · multiplicador exacto '+formatFraction(r.factor)));
   for(const i of r.ingredients){
    const row=n('div');row.append(n('strong',i.name),n('p',i.quantity?amount(i.quantity):'Revisá manualmente: '+formatFraction(r.factor)+' × ('+i.basis+')'),n('p','Base original: '+i.basis));result.append(row);
   }
   feedback.textContent='Cantidades para revisar antes de preparar. No se modificó la receta ni la dieta.';
  }catch(e){result.replaceChildren();feedback.textContent=e.message;}
 });
 batch.append(result,feedback);
 if(!lib.some(f=>f.id.startsWith('recipe-')))feedback.textContent='Primero guardá una receta en tu biblioteca.';
 batch.ontoggle=()=>{if(!batch.open)clear();};
}
// UX-007: build optional tools only on first opening after an explicit library refresh.
const optionalTools=[[substitute,'Comparar sustituciones por energía',rebuildSubstitutions],[pantry,'¿Qué puedo cocinar con lo que tengo?',rebuildPantry],[batch,'Meal Prep · preparar porciones',rebuildBatch]];
function prepareOptionalTool(tool,title,build,stale=false){
 tool.replaceChildren(n('summary',title));
 if(stale)tool.append(n('p','Actualizá la biblioteca para continuar.'));
 tool.ontoggle=()=>{
  if(!panel.open||!tool.open)return;
  if(stale)return;
  try{current();build();}catch(e){showError(e);}
 };
 if(!stale&&panel.open&&tool.open)tool.ontoggle();
}
function resetOptionalTools(stale=false){for(const [tool,title,build] of optionalTools)prepareOptionalTool(tool,title,build,stale);}
function rebuild(){const nextLibrary=M.library(data.settings),nextStrategies=N.validate(data.settings?.nutrition103),openMeals=mealBoxes.map(box=>box.open===true);basis=stamp();lib=nextLibrary;options=[[],[],[],[]];drafts=[];mealBoxes=[];const st=nextStrategies;strategy.replaceChildren(new Option('Elegí una estrategia guardada',''),...st.plans.map(x=>new Option(x.name+' · '+x.calories+' kcal · '+x.protein+' g proteína',x.id)));input.replaceChildren();output.replaceChildren();resetOptionalTools();status.textContent=menuGuidance();M.meals.forEach((meal,i)=>{
 const box=n('details');box.id='nutritionMenuMeal-'+i;box.append(n('summary',meal));input.append(box);mealBoxes[i]=box;box.open=openMeals[i]===true;
 const activeBox=()=>box.isConnected&&input.contains(box);
 const activeMeal=()=>panel.open&&box.open&&activeBox();
 function buildMeal(){if(drafts[i]||!panel.open||!box.open||!activeBox())return;current();const rows=n('div'),list=n('div');box.append(rows);
 const fields=Array.from({length:M.maxItems},(_,j)=>{const sel=n('select'),qty=n('input'),label=n('label','Alimento '+(j+1)),ql=n('label','Cantidad de la base');sel.id='nutritionMenuFood-'+i+'-'+j;qty.id='nutritionMenuFactor-'+i+'-'+j;label.htmlFor=sel.id;ql.htmlFor=qty.id;sel.add(new Option('Sin alimento',''));for(const f of lib)sel.add(new Option(f.name+' · '+f.basis+' · '+f.kcal+' kcal ('+({manual:'Registro manual',meal:'Comida',label:'Etiqueta',recipe:'Receta'}[f.source])+')',f.id));qty.type='number';qty.inputMode='decimal';qty.min='.01';qty.max='20';qty.step='.01';qty.value='';const syncLabel=()=>syncBasisLabel(ql,lib.find(f=>f.id===sel.value));syncLabel();const changed=()=>{if(activeBox()&&rows.contains(sel)&&rows.contains(qty))invalidate()};sel.addEventListener('change',()=>{if(activeBox()&&rows.contains(sel)&&rows.contains(qty)){syncLabel();changed()}});qty.addEventListener('input',()=>{qty.numericFeedback('');changed()});rows.append(label,sel,ql,qty);numericMenuField(rows,qty);return {sel,qty,syncLabel}});drafts[i]=fields;
 function clearFields(){for(const {sel,qty,syncLabel} of fields){sel.value='';qty.value='';qty.numericFeedback('');syncLabel()}}
 function redraw(){list.replaceChildren(n('p',options[i].length+(options[i].length===1?' alternativa':' alternativas')));options[i].forEach((a,j)=>{const v=M.evaluate(a,lib);const b=n('div');b.append(n('p',v.rows.map(x=>x.factor+' × '+x.name+' ('+x.basis+')').join(' + ')),n('p',format(v.totals)));button(b,'nutritionMenuRemove-'+i+'-'+j,'Quitar alternativa',()=>{if(!activeMeal()||!list.contains(b)||options[i][j]!==a)return;current();options[i].splice(j,1);invalidate();redraw()});list.append(b)})}
 button(box,'nutritionMenuAdd-'+i,'Agregar alternativa de '+meal,()=>{if(!activeMeal())return;current();if(options[i].length>=M.maxAlternatives)throw Error('Máximo seis alternativas por comida');if(fields.some(({sel,qty})=>!sel.value&&hasQuantity(qty)))throw Error('Elegí un alimento para cada cantidad ingresada');const a=fields.flatMap(({sel,qty})=>sel.value?[{id:sel.value,factor:readMenuQuantity(qty)}]:[]);M.evaluate(a,lib);if(options[i].some(x=>JSON.stringify([...x].sort((a,b)=>a.id.localeCompare(b.id)))===JSON.stringify([...a].sort((a,b)=>a.id.localeCompare(b.id)))))throw Error('Alternativa repetida');options[i].push(a);clearFields();invalidate();redraw()});
 button(box,'nutritionMenuClearDraft-'+i,'Limpiar campos de esta comida',()=>{if(!panel.open||!box.open||!activeBox())return;current();const first=fields.find(({sel,qty})=>sel.value||hasQuantity(qty));if(!first)return;clearFields();invalidate();first.sel.focus();});box.append(list);redraw();}
 box.ontoggle=()=>{try{buildMeal()}catch(e){showError(e)}};
 if(box.open)box.ontoggle();
 });}
 panel.append(substitute,pantry,batch,sl,strategy);button(panel,'nutritionMenuRefresh','Actualizar biblioteca y estrategias',()=>{const count=options.reduce((total,a)=>total+a.length,0),draft=hasDraft();if(count||draft){const losses=[count?count===1?'1 alternativa armada':count+' alternativas armadas':'',draft?'los campos que todavía estás completando':''].filter(Boolean).join(' y ');if(!confirm('¿Actualizar la biblioteca y las estrategias? Vas a perder '+losses+'. Tus alimentos, recetas y estrategias guardadas se conservan.'))return;}rebuild()});panel.append(input);
 button(panel,'nutritionMenuCompare','Comparar menús diarios',()=>{output.replaceChildren();current();if(hasDraft())throw Error('Agregá o limpiá las alternativas pendientes antes de comparar');const r=M.compare(data.settings,strategy.value,options,N);output.replaceChildren(n('h3','Comparación · '+r.strategy.name),n('p',r.combinations+(r.combinations===1?' combinación revisada.':' combinaciones revisadas.')+' Se ordenan por cercanía a tus referencias de energía y proteína; no por calidad dietética.'),n('p','Referencia: '+r.strategy.calories+' kcal · '+r.strategy.protein+' g proteína · '+r.strategy.fat+' g grasas · '+r.strategy.carbs+' g carbohidratos orientativos'));
 const shoppingBasis=M.shoppingBasisV12(data.settings);
 function shoppingPanel(parent,menu,j){
  const list=n('div');list.id='nutritionShoppingList-'+j;list.hidden=true;
  let review=null;
  const close=token=>{if(review!==token||!list.isConnected||!output.contains(parent))return;review=null;list.replaceChildren();list.hidden=true;show.setAttribute('aria-expanded','false');status.textContent='Lista de compras cerrada. No se guardó ninguna compra.';show.focus();};
  const show=button(parent,'nutritionShoppingGenerate-'+j,'Preparar lista de compras',()=>{
   current();if(!parent.isConnected||!output.contains(parent))throw Error('Volvé a comparar el menú.');
   if(!list.hidden)return; // A repeated open must not discard the current draft or checklist.
   const token={};review=token;
   const active=()=>review===token&&list.isConnected&&!list.hidden&&output.contains(parent);
   list.hidden=false;show.setAttribute('aria-expanded','true');
   list.replaceChildren(n('h4','¿Para qué período?'));
   const period=n('select');period.id='nutritionShoppingPeriod-'+j;
   period.append(new Option('Hoy','today'),new Option('Esta semana (lunes a domingo)','week'),new Option('Próximos 7 días','next7'),new Option('Fechas personalizadas','custom'));
   const pl=n('label','Período de compras');pl.htmlFor=period.id;
   const custom=n('div'),start=n('input'),end=n('input');
   start.type=end.type='date';start.value=end.value=date();start.id='nutritionShoppingStart-'+j;end.id='nutritionShoppingEnd-'+j;
   const sl=n('label','Desde'),el=n('label','Hasta');sl.htmlFor=start.id;el.htmlFor=end.id;custom.append(sl,start,el,end);custom.hidden=true;
   const daysBox=n('div'),result=n('div');result.id='nutritionShoppingResult-'+j;
   let days=[],fields=[];
   const clear=()=>{if(!active())return;result.replaceChildren();status.textContent='Elegí o revisá los menús y generá la lista de compras.';};
   function rebuildDays(){
    if(!active())return;
    clear();custom.hidden=period.value!=='custom';
    const previous=new Map(days.map((day,i)=>[day,fields[i]?.value??'']));
    const selected=M.shoppingPeriodV12(date(),period.value,start.value,end.value);
    if(JSON.stringify(selected)===JSON.stringify(days))return;
    daysBox.replaceChildren();days=selected;fields=[];
    daysBox.append(n('p','Elegí qué menú corresponde a cada día. No se repite automáticamente.'));
    for(const d of days){
     const sel=n('select');sel.id='nutritionShoppingDay-'+j+'-'+d;
     sel.append(new Option('Elegí menú',''),...r.menus.map((_,i)=>new Option('Opción '+(i+1),String(i))),new Option('Sin menú / omitir día','skip'));
     if(previous.has(d))sel.value=previous.get(d);
     else if(d===date())sel.value=String(j);
     const label=n('label',d);label.htmlFor=sel.id;sel.onchange=()=>{if(active()&&fields.includes(sel)&&daysBox.contains(sel))clear()};daysBox.append(label,sel);fields.push(sel);
    }
   }
   const redraw=()=>{try{rebuildDays()}catch(e){showError(e)}};
   period.onchange=redraw;start.onchange=redraw;end.onchange=redraw;
   list.append(pl,period,custom,daysBox);
   button(list,'nutritionShoppingRepeat-'+j,'Usar esta opción todos los días',()=>{if(!active())return;current();const selected=M.shoppingPeriodV12(date(),period.value,start.value,end.value);if(JSON.stringify(selected)!==JSON.stringify(days)||fields.length!==days.length)throw Error('Revisá las fechas de compra.');for(const sel of fields)sel.value=String(j);clear();});
   button(list,'nutritionShoppingBuild-'+j,'Generar lista',()=>{
    if(!active())return;current();
    clear();const selected=M.shoppingPeriodV12(date(),period.value,start.value,end.value);
    if(JSON.stringify(selected)!==JSON.stringify(days)||fields.length!==days.length||fields.some(f=>f.value===''))throw Error('Elegí menú o indicá sin menú para cada día.');
    const draft=M.createShoppingPeriodV12(data.settings,days[0],days.at(-1),days.map((day,i)=>({day,menu:fields[i].value==='skip'?null:r.menus[Number(fields[i].value)]})),shoppingBasis,M);
    result.append(n('h4','Lista de compras · borrador'),n('p',draft.start+' a '+draft.end+' · '+draft.coveredDays+'/'+draft.days+' días con menú.'));
    if(draft.omittedDays.length)result.append(n('p','Días sin menú, no incluidos: '+draft.omittedDays.join(', ')));
    result.append(n('p','Revisá las cantidades y bases originales. Los ingredientes de recetas distintas se conservan separados. No se guarda ninguna compra ni ingesta.'));
    const quantity=f=>f.denominator===1?String(f.numerator):f.numerator+'/'+f.denominator;
    const shareLines=['Metele · Lista de compras',draft.start+' a '+draft.end+' · '+draft.coveredDays+'/'+draft.days+' días con menú.'];
    if(draft.omittedDays.length)shareLines.push('Días sin menú: '+draft.omittedDays.join(', '));
    shareLines.push('Revisar cantidades y bases originales. No se agrupan ingredientes de recetas distintas.');
    const section=(title,rows,describe)=>{
     shareLines.push('',title,...(rows.length?rows.map(item=>'- '+describe(item)):['Sin elementos']));
     result.append(n('h5',title));if(!rows.length){result.append(n('p','Sin elementos'));return}
     for(const item of rows){const label=n('label'),check=n('input'),description=n('span',describe(item));check.type='checkbox';check.style.width='auto';check.style.minWidth='20px';check.style.minHeight='20px';check.style.flexShrink='0';label.style.display='flex';label.style.alignItems='center';label.style.gap='8px';label.style.minHeight='44px';description.style.minWidth='0';description.style.overflowWrap='anywhere';label.append(check,description);const line=n('p');line.append(label);result.append(line);}
    };
    section('Ingredientes de recetas',draft.ingredients,x=>x.name+' · '+quantity(x.factor)+' × ('+x.basis+') · '+x.recipe);
    section('Alimentos o platos a revisar',draft.favoritesToReview,x=>x.day+' · '+x.name+' · '+quantity(x.factor)+' × ('+x.basis+')');
    const shareBox=n('div'),shareButton=button(result,'nutritionShoppingShare-'+j,'Preparar texto para compartir',()=>{
     if(!shareCurrent())return;
     current();if(!shareSelection())throw Error('Cambió la selección. Generá la lista nuevamente.');
     shareBox.replaceChildren(n('p','Copiá esta lista para pegarla en WhatsApp, Notas u otra aplicación. Se incluyen todos los productos, independientemente de las marcas de compra.'));
     const area=n('textarea');area.id='nutritionShoppingText-'+j;area.readOnly=true;area.rows=8;area.value=shareLines.join('\n');area.setAttribute('aria-label','Texto de lista de compras');shareBox.append(area);
     const copy=button(shareBox,'nutritionShoppingCopy-'+j,'Copiar lista',()=>{
      if(!shareCurrent()||!shareBox.contains(copy))return;
      current();if(!shareSelection())throw Error('Cambió la selección. Generá la lista nuevamente.');
      if(copy.disabled)return;
      const clipboard=typeof navigator==='undefined'?null:navigator.clipboard;
      if(!clipboard||typeof clipboard.writeText!=='function'){status.textContent='Seleccioná el texto y copialo manualmente.';area.focus();area.select();return;}
      copy.disabled=true;
      const stillCurrent=()=>shareCurrent()&&shareBox.contains(copy)&&shareSelection()&&sessionAtBuild===(typeof asiaCandidateSession==='undefined'?null:asiaCandidateSession);
      const finish=message=>{if(stillCurrent()){try{current();status.textContent=message;}catch{}finally{copy.disabled=false;}}};
      try{Promise.resolve(clipboard.writeText(shareLines.join('\n'))).then(()=>finish('Lista copiada. Pegala donde quieras.'),()=>finish('No se pudo copiar. Seleccioná el texto y copialo manualmente.'));}
      catch{finish('No se pudo copiar. Seleccioná el texto y copialo manualmente.');}
     });
     area.focus();
    });
    const sessionAtBuild=typeof asiaCandidateSession==='undefined'?null:asiaCandidateSession;
    const selectionAtBuild=JSON.stringify([period.value,start.value,end.value,days,fields.map(f=>f.value)]);
    const shareSelection=()=>selectionAtBuild===JSON.stringify([period.value,start.value,end.value,days,fields.map(f=>f.value)]);
    const shareCurrent=()=>active()&&result.contains(shareButton)&&sessionAtBuild===(typeof asiaCandidateSession==='undefined'?null:asiaCandidateSession);
    result.append(shareBox);
    status.textContent='Lista de revisión generada para el período elegido.';
   });
   list.append(result);button(list,'nutritionShoppingClose-'+j,'Cerrar lista de compras',()=>close(token));rebuildDays();
  });
  show.setAttribute('aria-expanded','false');show.setAttribute('aria-controls',list.id);parent.append(list);
 }
 r.menus.forEach((menu,j)=>{const box=n('details');box.open=j===0;box.append(n('summary','Opción '+(j+1)+' · '+format(menu.totals)),n('p','Diferencia: '+menu.delta.kcal+' kcal · '+menu.delta.protein+' g proteína'));menu.selections.forEach((m,i)=>box.append(n('h4',M.meals[i]),...m.rows.map(x=>n('p',x.factor+' × '+x.name+' · '+x.basis+' · '+x.kcal+' kcal · '+x.protein+' g proteína')),n('p',format(m.totals))));shoppingPanel(box,menu,j);output.append(box)});status.textContent='Borradores de menú. No se guardaron comidas ni se cambiaron metas.'});
 panel.append(output,status);strategy.onchange=invalidate;panel.addEventListener('toggle',()=>{if(panel.open){try{if(!basis)rebuild();else if(basis!==stamp()){output.replaceChildren();resetOptionalTools(true);status.textContent='Cambió la biblioteca o estrategia. Elegí Actualizar biblioteca y estrategias para continuar.'}else{for(const [tool] of optionalTools)if(tool.open&&tool.children.length===1)tool.ontoggle();for(const box of mealBoxes)if(box.open)box.ontoggle();}}catch(e){showError(e)}}});
 const prior=refresh;refresh=function(){const r=prior.apply(this,arguments);if(basis&&(basis!==stamp()||blocked600||localStorage.getItem(key)!==disk600)){output.replaceChildren();resetOptionalTools(true);status.textContent='Cambió la biblioteca, estrategia o diario. Elegí Actualizar biblioteca y estrategias para continuar.'}return r};
})();
