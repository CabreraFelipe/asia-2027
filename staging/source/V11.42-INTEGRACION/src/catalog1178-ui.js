// One discovery library for original, sports and new exercises. Explicit imports only.
(()=>{'use strict';const C=window.asiaCatalog1178,api=window.asiaGym826,el=id=>document.getElementById(id),anchor=el('exerciseLibrary104');if(!anchor)return;
const n=(tag,t)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;return e},btn=(p,t,fn)=>{const b=n('button',t);b.type='button';b.className='secondary';b.onclick=async()=>{try{await fn()}catch(e){status.textContent=e.message}};p.append(b);return b};
const panel=n('details');panel.id='catalog1178';panel.className='gymMini571';panel.append(n('summary','Catálogo unificado de ejercicios'),n('p','Fuerza, movilidad, resistencia y rendimiento deportivo. Las guías nuevas son textos técnicos iniciales, no una revisión profesional. Las fichas de descubrimiento no se incorporan automáticamente a programas. Las referencias históricas se conservan.'));anchor.before(panel);
function field(label,id,options){const x=n(options?'select':'input'),l=n('label',label);l.htmlFor=x.id=id;if(options)for(const v of options)x.add(new Option(v||'Todos',v));panel.append(l,x);return x;}
const q=field('Buscar nombre, músculo o alias','catalogSearch1178');q.type='search';const category=field('Actividad','catalogCategory1178',['',...C.categories]),equipment=field('Equipo declarado en la ficha','catalogEquipment1178',['',...C.equipment]);const only=field('Solo fichas nuevas con guía técnica y alta disponible','catalogReady1178');only.type='checkbox';
const reset=btn(panel,'Limpiar filtros',()=>{q.value='';category.value='';equipment.value='';only.checked=false;cancelCatalogFrame();page=0;render();q.focus();});reset.id='catalogReset1178';
const count=n('p');count.id='catalogCount1178';count.setAttribute('role','status');const list=n('div');list.id='catalogRows1178';const status=n('p');status.id='catalogStatus1178';status.setAttribute('role','status');const navigation=n('div');navigation.id='catalogNavigation1178';const previous=btn(navigation,'Anterior',()=>{if(catalogFrame===null&&page>0){page--;render()}}),next=btn(navigation,'Siguiente',()=>{if(catalogFrame===null&&!next.disabled){page++;render()}});previous.id='catalogPrevious1178';next.id='catalogNext1178';panel.append(count,list,navigation,status);
// MET-017: consult the existing classic alternative and catalog without writing a workout.
const occupied=n('details');occupied.id='catalogOccupiedV12';
occupied.append(n('summary','Gimnasio ocupado · consultar opciones'),n('p','Elegí el ejercicio que no podés hacer y el equipamiento que tenés disponible. Las fichas relacionadas no son sustituciones equivalentes: comprobá movimiento, técnica, tolerancia y carga independiente.'));
const occupiedExercise=n('select'),occupiedLabel=n('label','Ejercicio de referencia'),occupiedEquipment=n('select'),occupiedEquipmentLabel=n('label','Equipamiento disponible (según ficha)'),occupiedResult=n('div'),occupiedStatus=n('p');
occupiedExercise.id='catalogOccupiedExerciseV12';occupiedLabel.htmlFor=occupiedExercise.id;occupiedEquipment.id='catalogOccupiedEquipmentV12';occupiedEquipmentLabel.htmlFor=occupiedEquipment.id;occupiedResult.id='catalogOccupiedResultV12';occupiedStatus.id='catalogOccupiedStatusV12';occupiedStatus.setAttribute('role','status');
occupiedExercise.add(new Option('Elegí ejercicio',''));for(const e of C.strengthEntries)occupiedExercise.add(new Option(e.name,e.id));
occupiedEquipment.add(new Option('Elegí equipo confirmado',''));for(const e of C.reviewedEquipment)occupiedEquipment.add(new Option(e,e));
const clearOccupied=()=>{occupiedResult.replaceChildren();occupiedStatus.textContent='';};
occupiedExercise.addEventListener('change',clearOccupied);occupiedEquipment.addEventListener('change',clearOccupied);
occupied.append(occupiedLabel,occupiedExercise,occupiedEquipmentLabel,occupiedEquipment);
const occupiedSearch=btn(occupied,'Consultar opciones',()=>{
 clearOccupied();if(!occupied.open)return;
 try{
  const source=C.strengthEntries.find(e=>e.id===occupiedExercise.value);
  if(!source)throw Error('Elegí un ejercicio de fuerza.');
  const original=typeof alternatives53==='object'&&alternatives53!==null&&Object.hasOwn(alternatives53,source.name)?alternatives53[source.name]:null;
  if(Array.isArray(original)&&typeof original[0]==='string')occupiedResult.append(n('h4','Alternativa de la rutina original'),n('p',original[0]+' · '+original[2]),n('p','Verificá que el equipamiento específico esté disponible. Para aplicarla usá la opción existente de la sesión; no reutilices la carga.'));
  if(!occupiedEquipment.value){occupiedStatus.textContent='Elegí equipamiento para consultar otras fichas.';return;}
  const rows=C.availableRelatedV12(source.id,[occupiedEquipment.value]);
  occupiedResult.append(n('h4','Fichas relacionadas · no equivalencias'));
  for(const e of rows){const item=n('details');item.append(n('summary',e.name),n('p',e.review.groups.join(' · ')+' · '+e.required),n('p',e.technique));occupiedResult.append(item);}
  occupiedStatus.textContent=rows.length?rows.length+' fichas para revisar. No se modificó la rutina.':'No hay fichas revisadas que coincidan con los grupos y el equipo elegido.';
 }catch(e){occupiedStatus.textContent=e.message;}
});occupiedSearch.id='catalogOccupiedSearchV12';
occupied.append(occupiedResult,occupiedStatus);occupied.addEventListener('toggle',()=>{if(!occupied.open){occupiedExercise.value=occupiedEquipment.value='';clearOccupied();}});
panel.append(occupied);
let page=0,locked=false,catalogFrame=null,catalogMatch=null,catalogView=null;
function cancelCatalogFrame(){if(catalogFrame!==null){cancelAnimationFrame(catalogFrame);catalogFrame=null;}}
function busy(){return locked||blocked600||localStorage.getItem(key)!==disk600||window.asiaGym84Ready!==true||window.asiaGym84Active===true||window.asiaGymHasSession532?.()||window.asiaClassicRunning532?.()||el('routine').disabled}
function classic(e){if(busy())throw Error('Finalizá la sesión activa o recargá');const row=C.classicRow(e.id,data.settings,api);if(!confirm('¿Añadir '+e.name+' a tu biblioteca clásica? Equipo real: '+e.required+'. No modifica rutinas ni cargas.'))return;const old=data.settings,next=api.add104(old,row);api.templates(next);data.settings=next;if(!persist()){data.settings=old;throw Error('No se guardó la ficha');}syncRoutineCatalog826();window.dispatchEvent(new Event('asia-library104'));refresh();status.textContent='Ficha añadida a la biblioteca clásica.';}
async function pro(e){if(busy())throw Error('Finalizá la sesión activa o recargá');if(!confirm('¿Añadir '+e.name+' a Gym PRO? No modifica rutinas ni sesiones. Equipo: '+e.required+'.'))return;locked=true;let store;try{const [{openStore},{seedGym,applyGym}]=await Promise.all([import('./store84.mjs'),import('./gym84.mjs')]);store=await openStore();const r=await store.read('gym'),state=r.revision?r.payload:seedGym();if(window.asiaGym84Active===true||window.asiaGymHasSession532?.()||window.asiaClassicRunning532?.())throw Error('Hay una sesión activa');const next=applyGym(state,{type:'exercise',exercise:C.proRow(e.id,state)});const out=await store.write('gym',r.revision,next);if(out.revision!==r.revision+1)throw Error('Guardado no confirmado');status.textContent='Ficha añadida a Gym PRO.';}finally{store?.close();locked=false;}}
function render(){
 cancelCatalogFrame();
 const criteria={q:q.value,category:category.value,equipment:equipment.value,ready:only.checked},signature=JSON.stringify(criteria);
 if(catalogMatch?.signature!==signature)catalogMatch={signature,rows:C.search(criteria)};
 const rows=catalogMatch.rows,pages=Math.max(1,Math.ceil(rows.length/20));page=Math.max(0,Math.min(page,pages-1));count.textContent=rows.length?rows.length+(rows.length===1?' ejercicio':' ejercicios')+' · página '+(page+1)+' de '+pages:'0 ejercicios';reset.disabled=!q.value&&!category.value&&!equipment.value&&!only.checked;previous.disabled=page===0;next.disabled=page+1>=pages;navigation.hidden=pages===1;if(catalogView?.match===catalogMatch&&catalogView.page===page)return;list.replaceChildren();if(!rows.length)list.append(n('p','No encontramos ejercicios con esos filtros. Probá otra búsqueda o limpiá los filtros.'));for(const e of rows.slice(page*20,page*20+20)){const d=n('details');d.dataset.catalogId=e.id;d.append(n('summary',e.name),n('p',e.category+' · '+e.primary.join(', ')+' · '+(Array.isArray(e.required)?e.required.join(', ')||'Sin material':e.required||e.equipment)),n('p',e.level+' · '+e.source),n('p',e.technique||'Técnica pendiente de revisión. No utilizar como prescripción.'),n('p',e.mediaStatus));if(e.classic)btn(d,'Añadir a biblioteca clásica',()=>classic(e));if(e.pro)btn(d,'Añadir a Gym PRO',()=>pro(e));list.append(d);}catalogView={match:catalogMatch,page};}
q.addEventListener('input',()=>{page=0;if(catalogFrame===null)catalogFrame=requestAnimationFrame(()=>{catalogFrame=null;if(panel.open)render();});});
for(const x of [category,equipment,only])x.addEventListener('change',()=>{cancelCatalogFrame();page=0;render()});
panel.addEventListener('toggle',()=>{if(panel.open)render();else cancelCatalogFrame();});render();
})();
