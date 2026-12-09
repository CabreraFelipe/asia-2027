import {fileURLToPath as meteleLocalFileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {seedGym,applyGym} from '../dist/assets/v11.42/gym84.mjs';
import {inspectLegacy88,makePortable88,readPortable88} from '../dist/assets/v11.42/migration88.mjs';
const dir=meteleLocalFileURLToPath(new URL('../dist/assets/v11.42/diary/',import.meta.url)),ctx=createContext({});
for(const n of ['gym826.js','catalog1178.js'])runInContext(readFileSync(dir+n,'utf8'),ctx);
const C=ctx.asiaCatalog1178,G=ctx.asiaGym826,plain=x=>JSON.parse(JSON.stringify(x));
assert.equal(C.entries.length,391);assert.equal(C.entries.filter(e=>e.source==='V10.6').length,44);assert.equal(C.entries.filter(e=>e.source==='Asia').length,24);assert.equal(C.entries.filter(e=>e.source==='Free Exercise DB · metadatos').length,323);
assert.equal(readFileSync(dir+'catalog1178.js','utf8'),readFileSync(dir+'../catalog1178.js','utf8'));assert.equal(readFileSync(dir+'catalog1178.js','utf8'),readFileSync(new URL('../dist/server/catalog1178.js',import.meta.url),'utf8'));
assert.ok(C.search({q:'dead bug'}).some(e=>e.name==='Dead bug alterno'));assert.ok(C.search({category:'Rendimiento deportivo'}).length===24);assert.equal(C.search({category:'Pliometría'}).length,16);assert.ok(C.search({category:'Pliometría'}).every(e=>!e.classic&&!e.pro));assert.ok(C.search({ready:true}).every(e=>e.technique&&e.review));
const unilateral=C.search({q:'Remo unilateral con mancuerna'}).find(e=>e.name==='Remo unilateral con mancuerna');assert.ok(unilateral&&!unilateral.classic&&unilateral.pro);assert.throws(()=>C.classicRow(unilateral.id,{},G),/Ficha pendiente/);
const row=C.search({q:'Remo inclinado con dos mancuernas'}).find(e=>e.name==='Remo inclinado con dos mancuernas');assert.ok(row?.classic&&row.pro);
const original={};const next=plain(G.add104(original,C.classicRow(row.id,original,G)));assert.deepEqual(original,{});assert.ok(G.names104(next).includes(row.name));assert.throws(()=>C.classicRow(row.id,next,G));
const pending=C.entries.find(e=>e.sourceId&&!e.technique);assert.throws(()=>C.classicRow(pending.id,{},G));assert.throws(()=>C.proRow(pending.id,seedGym()));
const prior=seedGym(),pro=applyGym(prior,{type:'exercise',exercise:plain(C.proRow(row.id,prior))});assert.equal(prior.library.length,44);assert.equal(pro.library.length,45);assert.deepEqual(pro.library.slice(0,44),prior.library);assert.throws(()=>C.proRow(row.id,pro));
// Every eligible entry must survive actual native validation, not only one example.
let allClassic={},allPro=seedGym();for(const e of C.entries.filter(x=>x.classic))allClassic=plain(G.add104(allClassic,C.classicRow(e.id,allClassic,G)));for(const e of C.entries.filter(x=>x.pro))allPro=applyGym(allPro,{type:'exercise',exercise:plain(C.proRow(e.id,allPro))});assert.equal(G.library104(allClassic).length,34);assert.equal(allPro.library.length,93);assert.deepEqual(allPro.library.slice(0,44),prior.library);
const diary={body:{},diet:{},work:{},settings:next};inspectLegacy88(diary);const pair={preferences:{revision:0,payload:{}},gym:{revision:1,payload:pro}},phrase='frase sintetica catalogo';
const result=await readPortable88(await makePortable88(diary,pair,phrase),phrase);assert.deepEqual(result.legacy,diary);assert.deepEqual(result.gym,pro);
console.log('Shared catalog: 391 stable IDs, Spanish aliases, filters, explicit classic/PRO additions, immutable originals and encrypted restore PASS');


// MET-017: static catalog, explicit equipment, original alternative and no workout writes.
const chest=C.entries.find(e=>e.name==='Press banca con barra');
const reviewed=C.availableRelatedV12(chest.id,['Mancuernas y banco']);
assert.ok(reviewed.length>0);assert.ok(reviewed.every(e=>e.review&&e.required==='Mancuernas y banco'&&e.review.groups.includes('Pecho')&&e.id!==chest.id));
assert.deepEqual(plain(C.availableRelatedV12(chest.id,[])),[]);assert.throws(()=>C.availableRelatedV12(chest.id,['Equipo inventado']));
assert.throws(()=>C.availableRelatedV12(chest.id,['Peso corporal','Peso corporal']));
assert.throws(()=>C.availableRelatedV12('missing',['Peso corporal']));
assert.ok(!C.availableRelatedV12(chest.id,['Peso corporal']).some(e=>e.required!=='Peso corporal'));

// UX-005: compare indexed search against the original semantics, including combined filters.
function testCatalogSearchParity(C,assert){
 const norm=x=>String(x??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
 const reference=({q='',category='',equipment='',ready=false})=>C.entries.filter(e=>(!category||e.category===category)&&(!equipment||e.equipment===equipment)&&(!ready||e.classic||e.pro)&&(!norm(q)||norm([e.name,...e.aliases,...e.primary,...e.secondary,e.equipment,e.category].join(' ')).includes(norm(q))));
 const terms=new Set(['','  ','ZZZ sin coincidencia','Pecho','pliometria','mancuerna','DEAD BUG',' remo ','CÉSPED',...C.entries.flatMap(e=>[e.name,...e.aliases,...e.primary,...e.secondary])]);
 for(const q of terms)assert.deepEqual(C.search({q}).map(e=>e.id),reference({q}).map(e=>e.id));
 for(const category of ['',...C.categories])for(const equipment of ['',...C.equipment])for(const ready of [false,true])for(const q of ['', 'remo','a']){
  const criteria={category,equipment,ready,q};assert.deepEqual(C.search(criteria).map(e=>e.id),reference(criteria).map(e=>e.id));
 }
 assert.equal(C.entries.length,391);assert.ok(Object.isFrozen(C.entries));
}
testCatalogSearchParity(C,assert);

// Catalog browsing: exact packaged UI, native catalog domain and a minimal DOM.
// No exercise additions, persistence, backup or migration changes.
{
 class Element {
  constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.attributes={};this.value='';this.checked=false;this.listeners={};this.disabled=false;this.hidden=false;this.textContent='';this.style={};}
  append(...xs){this.children.push(...xs)}
  before(x){this.inserted=x}
  add(x){this.children.push(x)}
  setAttribute(k,v){this.attributes[k]=v}
  replaceChildren(...xs){this.children=[...xs]}
  addEventListener(k,fn){this.listeners[k]=fn}
  focus(){this.focused=true;root.activeElement=this}
 }
 const anchor=new Element('div'),root={activeElement:null,createElement:tag=>new Element(tag),getElementById:id=>id==='exerciseLibrary104'?anchor:null};
 let searches=0,frameId=0;const frames=new Map(),flush=()=>{const pending=[...frames.values()];frames.clear();for(const fn of pending)fn()};const indexed={...C,search(criteria){searches++;return C.search(criteria)}};
 const uiCtx=createContext({requestAnimationFrame:fn=>{frames.set(++frameId,fn);return frameId},cancelAnimationFrame:id=>frames.delete(id),window:{asiaCatalog1178:indexed,asiaGym826:G},document:root,alternatives53:{'Press banca con barra':['Press banca con mancuernas','Pecho','Banco plano, bajá con control.']},Option:class{constructor(text,value){this.text=text;this.value=value;}}});
 runInContext(readFileSync(dir+'catalog1178-ui.js','utf8'),uiCtx);
 const panel=anchor.inserted,find=(node,id)=>node.id===id?node:(node.children??[]).map(x=>find(x,id)).find(Boolean),get=id=>find(panel,id),query=get('catalogSearch1178'),category=get('catalogCategory1178'),reset=get('catalogReset1178'),count=get('catalogCount1178'),rows=get('catalogRows1178'),nav=get('catalogNavigation1178'),prev=get('catalogPrevious1178'),next=get('catalogNext1178');

 panel.open=true;panel.listeners.toggle();assert.equal(searches,1);const firstCards=rows.children;firstCards[0].open=true;panel.listeners.toggle();assert.equal(rows.children,firstCards);assert.equal(firstCards[0].open,true);
 const occupied=get('catalogOccupiedV12'),ex=get('catalogOccupiedExerciseV12'),eq=get('catalogOccupiedEquipmentV12'),go=get('catalogOccupiedSearchV12'),out=get('catalogOccupiedResultV12'),feedback=get('catalogOccupiedStatusV12');
 occupied.open=true;ex.value=chest.id;eq.value='Mancuernas y banco';await go.onclick();assert.ok(out.children.some(x=>x.textContent==='Alternativa de la rutina original'));assert.ok(out.children.some(x=>x.textContent.includes('Press banca con mancuernas')));assert.match(feedback.textContent,/No se modificó la rutina/);
 assert.ok(out.children.some(x=>x.tagName==='details'));eq.listeners.change();assert.equal(out.children.length,0);
 eq.value='Peso corporal';await go.onclick();assert.ok(out.children.filter(x=>x.tagName==='details').every(x=>x.children[1].textContent.includes('Peso corporal')));
 occupied.open=false;occupied.listeners.toggle();assert.equal(ex.value,'');assert.equal(eq.value,'');assert.equal(out.children.length,0);
 assert.equal(count.textContent,'391 ejercicios · página 1 de 20');assert.equal(rows.children.length,20);assert.equal(count.attributes.role,'status');assert.ok(prev.disabled&&!next.disabled&&!nav.hidden&&reset.disabled);
 assert.equal(next.style.minHeight,'44px');assert.equal(next.style.minWidth,'44px');assert.equal(next.attributes['aria-controls'],rows.id);assert.equal(query.attributes['aria-controls'],rows.id);assert.equal(query.attributes['aria-describedby'],count.id);assert.equal(reset.attributes['aria-controls'],rows.id);await next.onclick();assert.equal(searches,1);assert.equal(count.textContent,'391 ejercicios · página 2 de 20');assert.ok(!prev.disabled);assert.equal(get('catalogNext1178'),next);
 query.value='remo';query.listeners.input();query.value='sin coincidencia sintética zzzz';query.listeners.input();assert.equal(frames.size,1);await next.onclick();assert.equal(searches,1);flush();assert.equal(searches,2);assert.equal(count.textContent,'0 ejercicios');assert.match(rows.children[0].textContent,/otro nombre, músculo o alias/);assert.ok(nav.hidden&&prev.disabled&&next.disabled&&!reset.disabled);
 await reset.onclick();assert.equal(query.value,'');assert.ok(query.focused&&reset.disabled);assert.equal(count.textContent,'391 ejercicios · página 1 de 20');
 category.value='Rendimiento deportivo';category.listeners.change();assert.equal(count.textContent,'24 ejercicios · página 1 de 2');next.focus();await next.onclick();assert.equal(root.activeElement,prev);
 const noMaterial=C.entries.find(e=>e.category==='Rendimiento deportivo'&&Array.isArray(e.required)&&!e.required.length);assert.ok(noMaterial);query.focus();query.value=noMaterial.name;query.listeners.input();flush();assert.equal(root.activeElement,query);assert.equal(count.textContent,'1 ejercicio · página 1 de 1');assert.ok(nav.hidden);assert.match(rows.children[0].children[1].textContent,/Sin material/);
 query.value='remo';query.listeners.input();await reset.onclick();assert.equal(frames.size,0);flush();assert.equal(count.textContent,'391 ejercicios · página 1 de 20');
 query.value='remo';query.listeners.input();flush();const normalizedCards=rows.children,searchCount=searches;normalizedCards[0].open=true;query.value='  RÉMO  ';query.listeners.input();flush();assert.equal(searches,searchCount);assert.equal(rows.children,normalizedCards);assert.equal(normalizedCards[0].open,true);query.value='salto';query.listeners.input();panel.open=false;panel.listeners.toggle();assert.equal(frames.size,0);const beforeOpen=searches;flush();assert.equal(searches,beforeOpen);panel.open=true;panel.listeners.toggle();assert.equal(searches,beforeOpen+1);assert.ok(count.textContent.includes('ejercicio'));
}

// UX-028: exact UI with native template and synthetic catalog, no writes.
async function testCatalogGuidanceV12(source,template,assert){
 const fixture={entries:[{id:'new-1',name:'Remo sintético',aliases:['remo'],primary:['Espalda'],secondary:[],equipment:'Mancuernas',category:'Fuerza',level:'Base',sourceId:'s1'},{id:'new-2',name:'Remo pendiente',aliases:[],primary:['Espalda'],secondary:[],equipment:'Barra',category:'Fuerza',level:'Base',sourceId:'s2'}],source:{revision:'synthetic'}},review=[{id:'new-1',required:'Mancuernas',groups:['Espalda'],technique:'Guía sintética',classic:true,pro:false}],legacy=[{id:'old-1',name:'Remo original',muscles:['Espalda'],technique:'Original'},{id:'old-2',name:'Press original',muscles:['Pecho'],technique:'Original'}];
 const glob={};new Function('globalThis',template.replace('__DATA1178__',JSON.stringify(fixture)).replace('__REVIEW1178__',JSON.stringify(review)).replace('__LEGACY1178__',JSON.stringify(legacy)).replace('__SPORT1178__','[]'))(glob);const C=glob.asiaCatalog1178;
 class E{constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.style={};this.value='';this.checked=false;this.listeners={};this.textContent='';}append(...x){this.children.push(...x)}before(x){this.inserted=x}add(x){this.children.push(x)}setAttribute(){}replaceChildren(...x){this.children=x}addEventListener(k,f){this.listeners[k]=f}focus(){doc.activeElement=this}}
 const anchor=new E('div'),doc={activeElement:null,getElementById:id=>id==='exerciseLibrary104'?anchor:null,createElement:t=>new E(t)},frames=new Map();let seq=0,searches=0;
 new Function('window','document','Option','requestAnimationFrame','cancelAnimationFrame','alternatives53',source)({asiaCatalog1178:{...C,search(c){searches++;return C.search(c)}},asiaGym826:{}},doc,function(t,v){this.text=t;this.value=v},f=>{frames.set(++seq,f);return seq},id=>frames.delete(id),{});
 const panel=anchor.inserted,walk=(x,id)=>x.id===id?x:(x.children??[]).map(c=>walk(c,id)).find(Boolean),get=id=>walk(panel,id),flush=()=>{const f=[...frames.values()];frames.clear();f.forEach(x=>x())};
 panel.open=true;panel.listeners.toggle();assert.equal(searches,1);const q=get('catalogSearch1178'),eq=get('catalogEquipment1178'),only=get('catalogReady1178'),rows=get('catalogRows1178'),reset=get('catalogReset1178');
 q.value='inexistente';q.listeners.input();flush();assert.match(rows.children[0].textContent,/otro nombre, músculo o alias/);
 eq.value='Barra';eq.listeners.change();assert.match(rows.children[0].textContent,/otra actividad o equipo/);
 only.checked=true;only.listeners.change();assert.match(rows.children[0].textContent,/desmarcá/);await reset.onclick();assert.equal(rows.children.length,4);assert.equal(reset.disabled,true);
 const box=get('catalogOccupiedV12'),ex=get('catalogOccupiedExerciseV12'),equipment=get('catalogOccupiedEquipmentV12'),status=get('catalogOccupiedStatusV12'),go=get('catalogOccupiedSearchV12'),out=get('catalogOccupiedResultV12');
 box.open=true;box.listeners.toggle();assert.match(status.textContent,/Elegí el ejercicio/);ex.value='old-1';ex.listeners.change();assert.match(status.textContent,/equipo que tenés/);equipment.value='Mancuernas';equipment.listeners.change();assert.match(status.textContent,/Ya podés consultar/);await go.onclick();assert.match(status.textContent,/1 ficha para revisar/);assert.match(status.textContent,/No se modificó/);
 ex.value='old-2';ex.listeners.change();assert.equal(out.children.length,0);await go.onclick();assert.match(status.textContent,/probá seleccionarlo/);assert.match(status.textContent,/No se modificó/);
 box.open=false;box.listeners.toggle();assert.equal(ex.value,'');assert.equal(status.textContent,'');assert.equal(C.entries.length,4);
}
await testCatalogGuidanceV12(readFileSync(new URL('../src/catalog1178-ui.js',import.meta.url),'utf8'),readFileSync(new URL('../src/catalog1178.template.js',import.meta.url),'utf8'),assert);
