// Static catalog only. No localStorage, network, or automatic addition.
(function(root){'use strict';
const raw=__DATA1178__,reviewed=__REVIEW1178__,legacy=__LEGACY1178__,sport=__SPORT1178__,check=(ok,msg)=>{if(!ok)throw Error(msg)},norm=x=>String(x??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const reviews=new Map(reviewed.map(x=>[x.id,x]));
const old=legacy.map(e=>({id:e.id,name:e.name,aliases:[],primary:e.muscles??[],secondary:[],equipment:'Según ejercicio',category:'Fuerza',level:'No clasificado',source:'V10.6',technique:e.technique||null,required:null,mediaStatus:e.photo||e.video?'Referencia histórica no reverificada':'Sin referencia',classic:false,pro:false}));
const sports=sport.map(e=>({id:e.id,name:e.name,aliases:[],primary:e.capacities,secondary:[],equipment:e.equipment.join(', ')||'Peso corporal',category:'Rendimiento deportivo',level:e.impact==='baja'?'Base técnica':'Progresión técnica',source:'Asia',technique:e.technique,required:e.equipment,mediaStatus:'Sin multimedia verificada',classic:false,pro:false,unit:e.unit}));
const entries=[...old,...sports,...raw.entries.map(e=>{const r=reviews.get(e.id);return {...e,source:'Free Exercise DB · metadatos',technique:r?.technique??null,required:r?.required??null,mediaStatus:'Sin multimedia verificada',classic:r?.classic===true,pro:r?.pro===true,review:r??null}})];
function freeze(o){if(o&&typeof o==='object'&&!Object.isFrozen(o)){for(const v of Object.values(o))freeze(v);Object.freeze(o)}return o}
check(new Set(entries.map(e=>e.id)).size===entries.length,'ID de catálogo duplicado');check(new Set(entries.map(e=>norm(e.name))).size===entries.length,'Nombre de catálogo duplicado');
const list=freeze(entries),find=id=>list.find(x=>x.id===id)||null;
// UX-005: lazy immutable search index; normalize each entry once on the first text search.
let searchIndex=null;
function search({q='',category='',equipment='',ready=false}={}){
 const term=norm(q);
 if(term&&searchIndex===null)searchIndex=list.map(e=>norm([e.name,...e.aliases,...e.primary,...e.secondary,e.equipment,e.category].join(' ')));
 return list.filter((e,i)=>(!category||e.category===category)&&(!equipment||e.equipment===equipment)&&(!ready||e.classic||e.pro)&&(!term||searchIndex[i].includes(term)));
}
// MET-017: exploration by declared muscle groups and reviewed equipment, not an equivalence engine.
const strengthEntries=freeze(list.filter(e=>e.category==='Fuerza'&&(e.source==='V10.6'||e.review)&&((e.review?.groups??e.primary).length>0)));
const reviewedEquipment=freeze([...new Set(strengthEntries.filter(e=>e.review&&typeof e.required==='string').map(e=>e.required))].sort((a,b)=>a.localeCompare(b,'es-UY')));
function availableRelatedV12(id,available){
 const source=strengthEntries.find(e=>e.id===id);
 check(source,'Elegí un ejercicio de fuerza');
 check(Array.isArray(available)&&new Set(available).size===available.length&&available.every(e=>reviewedEquipment.includes(e)),'Confirmá el equipamiento disponible');
 if(!available.length)return [];
 const groups=source.review?.groups??source.primary,allowed=new Set(available);
 return strengthEntries.filter(e=>e.id!==id&&e.review&&(e.classic||e.pro)&&e.technique&&allowed.has(e.required)&&groups.every(g=>e.review.groups.includes(g))).sort((a,b)=>a.name.localeCompare(b.name,'es-UY'));
}
function classicRow(id,settings,gym){const e=find(id);check(e?.classic&&e.review,'Ficha pendiente de revisión para fuerza clásica');check(!gym.allNames104(settings).some(n=>norm(n)===norm(e.name)),'Ya existe una ficha con ese nombre. Se conserva la ficha existente.');const r=e.review;const type=['Mancuernas','Mancuernas y banco','Mancuerna y banco','Mancuerna y asiento','Mancuerna','Peso corporal'].includes(r.required)?'Mancuernas y banco':'Gimnasio completo';return {name:e.name,equipment:type,part:r.part,groups:[...r.groups],technique:r.technique,unilateral:r.unilateral};}
function proRow(id,state){const e=find(id);check(e?.pro&&e.review&&e.id.length<=80,'Ficha pendiente de revisión PRO');check(!state.active&&!state.library.some(x=>x.id===e.id||norm(x.name)===norm(e.name)),'Finalizá la sesión activa o conservá la ficha existente');return {id:e.id,name:e.name,technique:e.technique,muscles:[...e.primary],catalog1178:{sourceId:e.sourceId,sourceRevision:raw.source.revision,required:e.required}};}
root.asiaCatalog1178=Object.freeze({entries:list,find,search,strengthEntries,reviewedEquipment,availableRelatedV12,classicRow,proRow,source:freeze(raw.source),categories:freeze([...new Set(list.map(e=>e.category))]),equipment:freeze([...new Set(list.map(e=>e.equipment))])});
})(globalThis);
