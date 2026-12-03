// No persistence, provider calls or automatic intake. Rebuild if the library or strategy changes.
(()=>{'use strict';
const M=window.asiaNutritionMenu,N=window.asiaNutrition103,anchor=document.getElementById('nutrition103');if(!M||!N||!anchor)return;
const n=(tag,t)=>{const x=document.createElement(tag);if(t!==undefined)x.textContent=t;return x},panel=n('details');panel.id='nutritionMenu';panel.className='mini573';anchor.append(panel);
panel.append(n('summary','Planificar comidas con mi biblioteca'),n('p','Compará menús con una estrategia que ya guardaste. Elegí solo alimentos, recetas y cantidades que hayas revisado y sean apropiados para vos. No se comprueban alergias, necesidades médicas ni suficiencia nutricional. Las cantidades no cambian automáticamente y no se registra ninguna ingesta.'));
const strategy=n('select');strategy.id='nutritionMenuStrategy';const sl=n('label','Estrategia de referencia');sl.htmlFor=strategy.id;const input=n('div'),output=n('div'),status=n('p');status.id='nutritionMenuStatus';status.setAttribute('role','status');output.id='nutritionMenuOutput';
let options=[[],[],[],[]],basis='',lib=[],drafts=[];
const hasQuantity=qty=>qty.value!==''||qty.validity.badInput;
const hasDraft=()=>drafts.some(fields=>fields.some(({sel,qty})=>sel.value||hasQuantity(qty)));
const stamp=()=>JSON.stringify([data.settings?.nutrition103??null,data.settings?.favorites52??null,data.settings?.recipes52??null,date()]);
function current(){if(blocked600||localStorage.getItem(key)!==disk600||basis!==stamp())throw Error('Cambió la biblioteca o estrategia. Actualizá antes de comparar.')}
function showError(e){status.textContent=e.message||'No se completó la comparación'}
function button(parent,id,label,fn){const b=n('button',label);b.type='button';b.id=id;b.onclick=()=>{try{fn()}catch(e){showError(e)}};parent.append(b);return b}
function format(t){return t.kcal+' kcal · '+t.protein+' g proteína · '+(t.carbs===null?'carbohidratos incompletos':t.carbs+' g carb.')+' · '+(t.fat===null?'grasas incompletas':t.fat+' g grasas')}
function invalidate(){output.replaceChildren();status.textContent='Volvé a comparar después de cambiar la selección.'}
function rebuild(){const nextLibrary=M.library(data.settings),nextStrategies=N.validate(data.settings?.nutrition103);basis=stamp();lib=nextLibrary;options=[[],[],[],[]];drafts=[];const st=nextStrategies;strategy.replaceChildren(new Option('Elegí una estrategia guardada',''),...st.plans.map(x=>new Option(x.name+' · '+x.calories+' kcal · '+x.protein+' g proteína',x.id)));input.replaceChildren();output.replaceChildren();status.textContent=lib.length?'Elegí alimentos o recetas. Una cantidad de 1 corresponde exactamente a la base indicada.':'Primero guardá alimentos favoritos o recetas en la biblioteca.';M.meals.forEach((meal,i)=>{
 const box=n('details');box.append(n('summary',meal));const rows=n('div'),list=n('div');box.append(rows);input.append(box);
 const fields=Array.from({length:M.maxItems},(_,j)=>{const sel=n('select'),qty=n('input'),label=n('label','Alimento '+(j+1)),ql=n('label','Cantidad de la base');sel.id='nutritionMenuFood-'+i+'-'+j;qty.id='nutritionMenuFactor-'+i+'-'+j;label.htmlFor=sel.id;ql.htmlFor=qty.id;sel.add(new Option('Sin alimento',''));for(const f of lib)sel.add(new Option(f.name+' · '+f.basis+' · '+f.kcal+' kcal ('+f.source+')',f.id));qty.type='number';qty.min='.01';qty.max='20';qty.step='.01';qty.value='';sel.addEventListener('change',invalidate);qty.addEventListener('input',invalidate);rows.append(label,sel,ql,qty);return {sel,qty}});drafts.push(fields);
 function redraw(){list.replaceChildren(n('p',options[i].length+' alternativas'));options[i].forEach((a,j)=>{const v=M.evaluate(a,lib);const b=n('div');b.append(n('p',v.rows.map(x=>x.factor+' × '+x.name+' ('+x.basis+')').join(' + ')),n('p',format(v.totals)));button(b,'nutritionMenuRemove-'+i+'-'+j,'Quitar alternativa',()=>{options[i].splice(j,1);invalidate();redraw()});list.append(b)})}
 button(box,'nutritionMenuAdd-'+i,'Añadir alternativa de '+meal,()=>{current();if(options[i].length>=M.maxAlternatives)throw Error('Máximo seis alternativas por comida');if(fields.some(({sel,qty})=>!sel.value&&hasQuantity(qty)))throw Error('Elegí un alimento para cada cantidad ingresada');const a=fields.flatMap(({sel,qty})=>sel.value?[{id:sel.value,factor:qty.value===''||qty.validity.badInput?NaN:Number(qty.value)}]:[]);M.evaluate(a,lib);if(options[i].some(x=>JSON.stringify([...x].sort((a,b)=>a.id.localeCompare(b.id)))===JSON.stringify([...a].sort((a,b)=>a.id.localeCompare(b.id)))))throw Error('Alternativa repetida');options[i].push(a);for(const {sel,qty} of fields){sel.value='';qty.value=''}invalidate();redraw()});box.append(list);redraw()
 });}
 panel.append(sl,strategy);button(panel,'nutritionMenuRefresh','Actualizar biblioteca y estrategias',()=>{if((options.some(a=>a.length)||hasDraft())&&!confirm('¿Descartar alternativas sin guardar?'))return;rebuild()});panel.append(input);
 button(panel,'nutritionMenuCompare','Comparar menús diarios',()=>{output.replaceChildren();current();if(hasDraft())throw Error('Añadí o limpiá las alternativas pendientes antes de comparar');const r=M.compare(data.settings,strategy.value,options,N);output.replaceChildren(n('h3','Comparación · '+r.strategy.name),n('p',r.combinations+' combinaciones revisadas. Se ordenan por cercanía a tus referencias de energía y proteína; no por calidad dietética.'),n('p','Referencia: '+r.strategy.calories+' kcal · '+r.strategy.protein+' g proteína · '+r.strategy.fat+' g grasas · '+r.strategy.carbs+' g carbohidratos orientativos'));
 const shoppingBasis=M.shoppingBasisV12(data.settings);
 function shoppingPanel(parent,menu,j){
  const list=n('div');list.id='nutritionShoppingList-'+j;list.hidden=true;
  const show=button(parent,'nutritionShoppingGenerate-'+j,'Preparar lista de compras',()=>{
   current();if(!parent.isConnected||!output.contains(parent))throw Error('Volvé a comparar el menú.');
   const draft=M.createShoppingDraftV12(data.settings,menu,shoppingBasis,M);
   list.hidden=false;show.setAttribute('aria-expanded','true');
   list.replaceChildren(n('h4','Lista de compras · borrador'),n('p','Revisá las cantidades y las bases originales. Los ingredientes de recetas distintas se conservan separados. No se guarda ninguna compra ni ingesta.'));
   const quantity=f=>f.denominator===1?String(f.numerator):f.numerator+'/'+f.denominator;
   const section=(title,rows,describe)=>{
    list.append(n('h5',title));
    if(!rows.length){list.append(n('p','Sin elementos'));return}
    for(const item of rows){
     const label=n('label'),check=n('input');check.type='checkbox';check.style.width='auto';
     label.append(check,document.createTextNode(' '+describe(item)));
     const line=n('p');line.append(label);list.append(line);
    }
   };
   section('Ingredientes de recetas',draft.ingredients,x=>x.name+' · '+quantity(x.factor)+' × ('+x.basis+') · '+x.recipe);
   section('Alimentos o platos a revisar',draft.favoritesToReview,x=>x.name+' · '+quantity(x.factor)+' × ('+x.basis+')');
   button(list,'nutritionShoppingClose-'+j,'Cerrar lista de compras',()=>{list.replaceChildren();list.hidden=true;show.setAttribute('aria-expanded','false');show.focus();});
   status.textContent='Lista de revisión generada para la opción '+(j+1)+'.';
  });
  show.setAttribute('aria-expanded','false');show.setAttribute('aria-controls',list.id);
  parent.append(list);
 }
 r.menus.forEach((menu,j)=>{const box=n('details');box.open=j===0;box.append(n('summary','Opción '+(j+1)+' · '+format(menu.totals)),n('p','Diferencia: '+menu.delta.kcal+' kcal · '+menu.delta.protein+' g proteína'));menu.selections.forEach((m,i)=>box.append(n('h4',M.meals[i]),...m.rows.map(x=>n('p',x.factor+' × '+x.name+' · '+x.basis+' · '+x.kcal+' kcal · '+x.protein+' g proteína')),n('p',format(m.totals))));shoppingPanel(box,menu,j);output.append(box)});status.textContent='Borradores de menú. No se han guardado comidas ni cambiado metas.'});
 panel.append(output,status);strategy.onchange=invalidate;panel.addEventListener('toggle',()=>{if(panel.open){try{if(!basis)rebuild();else if(basis!==stamp()){output.replaceChildren();status.textContent='Cambió la biblioteca. Actualizá para continuar.'}}catch(e){showError(e)}}});
 const prior=refresh;refresh=function(){const r=prior.apply(this,arguments);if(basis&&basis!==stamp()){output.replaceChildren();status.textContent='Cambió la biblioteca o estrategia. Actualizá para continuar.'}return r};
})();
