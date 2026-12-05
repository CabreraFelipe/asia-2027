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

function runMenuFixture(source){
 class Element{
  constructor(tag,text=''){this.tag=tag;this.textContent=text;this.children=[];this.parent=null;this._value='';this.validity={badInput:false};this.events={};this.id='';}
  get isConnected(){return this===anchor||!!this.parent?.isConnected}
  get value(){return this._value}
  set value(v){this._value=String(v)}
  append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);if(this.tag==='select'&&this.children.length===1)this.value=n.value}}
  add(n){this.append(n)}
  replaceChildren(...nodes){for(const n of this.children)n.parent=null;this.children=[];this.append(...nodes)}
  contains(n){return this===n||this.children.some(c=>c.contains(n))}
  addEventListener(k,f){this.events[k]=f}
  setAttribute(k,v){this[k]=v}
 }
 const anchor=new Element('section'),get=id=>{const walk=x=>x.id===id?x:x.children.map(walk).find(Boolean);return walk(anchor)};
 const fixtureData={settings:JSON.parse(JSON.stringify(settings))},storage={getItem:()=> 'disk'},doc={getElementById:()=>anchor,createElement:t=>new Element(t)},Opt=function(t,v){const x=new Element('option',t);x.value=v;return x};
 new Function('window','document','data','localStorage','key','disk600','blocked600','date','Option','confirm','refresh',source)({asiaNutritionMenu:M,asiaNutrition103:N},doc,fixtureData,storage,'key','disk',false,()=> '2026-12-05',Opt,()=>true,()=>{});
 const panel=get('nutritionMenu');panel.open=true;panel.events.toggle();
 const add=(i,j,factor=1)=>{get('nutritionMenuFood-'+i+'-0').value='favorite-'+j;get('nutritionMenuFactor-'+i+'-0').value=factor;get('nutritionMenuAdd-'+i).onclick()};
 const alternativeCount=i=>{let b=get('nutritionMenuAdd-'+i).parent;return Number(b.children.at(-1).children[0].textContent.split(' ')[0])};
 add(0,0);add(0,1);assert.equal(alternativeCount(0),2);
 const staleRemove=get('nutritionMenuRemove-0-0');staleRemove.onclick();assert.equal(alternativeCount(0),1);staleRemove.onclick();assert.equal(alternativeCount(0),1);
 const staleAdd=get('nutritionMenuAdd-0'),staleFood=get('nutritionMenuFood-0-0'),staleQty=get('nutritionMenuFactor-0-0'),oldRemove=get('nutritionMenuRemove-0-0');
 get('nutritionMenuRefresh').onclick();assert.equal(alternativeCount(0),0);
 add(0,1);staleFood.value='favorite-0';staleQty.value='1';staleAdd.onclick();oldRemove.onclick();assert.equal(alternativeCount(0),1);
 add(1,2);add(2,3);add(3,4);get('nutritionMenuStrategy').value=p.id;get('nutritionMenuCompare').onclick();assert.ok(get('nutritionMenuOutput').children.length>0);
 staleQty.events.input();staleFood.events.change();assert.ok(get('nutritionMenuOutput').children.length>0);
 const currentRemove=get('nutritionMenuRemove-0-0');fixtureData.settings.favorites52[0].name='Ficha modificada';currentRemove.onclick();assert.equal(alternativeCount(0),1);assert.match(get('nutritionMenuStatus').textContent,/Cambió la biblioteca/);
 return true;
}
assert.ok(runMenuFixture(readFileSync(new URL('../src/nutrition-menu-ui.js',import.meta.url),'utf8')));
console.log('Menu UI: stale add/remove/input controls and changed-library guard PASS');
