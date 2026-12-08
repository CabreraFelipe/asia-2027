import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dietScheduleCoverage} from '../src/document-diet-plan.mjs';
import {createRequire} from 'node:module';
import {validatePlanFile,validateExtractedPlan,extractDocumentPlan,reviewNativeRoutines,applyNativeRoutines} from '../src/document-plan-import.mjs';
const require=createRequire(import.meta.url);require('../../../../gym826.js');const Gym=globalThis.asiaGym826;
const pdf={mime:'application/pdf',bytes:new TextEncoder().encode('%PDF-1.7 fixture')};
assert.equal(validatePlanFile(pdf).mime,'application/pdf');
assert.throws(()=>validatePlanFile({...pdf,mime:'image/png'}));
assert.throws(()=>validatePlanFile({mime:'text/html',bytes:pdf.bytes}));
const diet={version:1,kind:'diet',name:'Plan semanal',notes:null,uncertainties:[],days:[{label:'Lunes',weekday:1,sections:[{label:'Desayuno',items:[{name:'Avena',quantity:'50 g',source:'50 g avena'},{name:'Leche',quantity:null,source:'Leche'}]}]}]};
assert.deepEqual(validateExtractedPlan(diet),diet);
assert.throws(()=>validateExtractedPlan({...diet,account:'other'}));
const identity={ok:true,syntheticOnly:false,accountId:'acct_'+'a'.repeat(32),csrf:'fixture-csrf-123456'};
const readSession=async()=>identity;let calls=0;
const extract=async file=>{calls++;assert.deepEqual(Object.keys(file),['mime','bytes']);return diet};
await assert.rejects(()=>extractDocumentPlan({enabled:true,file:pdf,readSession,extract}));
assert.equal(calls,0);
assert.deepEqual(await extractDocumentPlan({enabled:true,consent:true,file:pdf,readSession,extract}),diet);
assert.equal(calls,1);assert.equal(new TextDecoder().decode(pdf.bytes),'%PDF-1.7 fixture');
let s=identity;
await assert.rejects(()=>extractDocumentPlan({enabled:true,consent:true,file:pdf,readSession:async()=>s,extract:async()=>{s={...s,accountId:'acct_'+'b'.repeat(32)};return diet}}));
const routine={version:1,kind:'routine',name:'Mi rutina',notes:null,uncertainties:[],days:[{label:'Piernas',weekday:1,sections:[{label:'Fuerza',items:[{name:'Sentadilla con barra',sets:3,min:8,max:10,rest:120,source:'Sentadilla con barra 3x8-10 120 s'}]}]}]};
const data={settings:{},work:{}},review=reviewNativeRoutines(data,routine,Gym);
assert.equal(review.view[0].slot,4);
assert.throws(()=>applyNativeRoutines(data,review,Gym));
assert.throws(()=>applyNativeRoutines({...data,settings:{routines826:[]}},review,Gym,{confirmed:true}));
const next=applyNativeRoutines(data,review,Gym,{confirmed:true});
assert.deepEqual(Gym.templates(next.settings),[{name:'Piernas',entries:[{exercise:'Sentadilla con barra',sets:3,min:8,max:10,rest:120,documentSourceV12:routine.days[0].sections[0].items[0].source}]}]);
const notedRoutine=structuredClone(routine);notedRoutine.notes='Descenso controlado de 3 segundos';notedRoutine.days[0].sections[0].items[0].source='Sentadilla 3x8-10, tempo 3 segundos, 120 s';
const notedReview=reviewNativeRoutines(data,notedRoutine,Gym);assert.equal(notedReview.view[0].documentNotesV12,notedRoutine.notes);assert.equal(notedReview.view[0].entries[0].documentSourceV12,notedRoutine.days[0].sections[0].items[0].source);
assert.throws(()=>applyNativeRoutines(data,notedReview,Gym));
const notedSaved=applyNativeRoutines(data,notedReview,Gym,{confirmed:true});assert.equal(Gym.templates(notedSaved.settings)[0].documentNotesV12,notedRoutine.notes);assert.deepEqual(Gym.templates(notedSaved.settings)[0].entries,notedReview.view[0].entries);
for(const change of [r=>{r.view[0].documentNotesV12='Modificada'},r=>{r.view[0].entries[0].documentSourceV12='Modificado'}]){const bad=structuredClone(notedReview);change(bad);assert.throws(()=>applyNativeRoutines(data,bad,Gym,{confirmed:true}));}
const uncertainNotes=structuredClone(notedRoutine);uncertainNotes.uncertainties=['Revisar tempo'];assert.throws(()=>reviewNativeRoutines(data,uncertainNotes,Gym));
for(const notes of ['a'.repeat(1001),' ', 'texto\ninválido'])assert.throws(()=>reviewNativeRoutines(data,{...notedRoutine,notes},Gym));
assert.deepEqual(data,{settings:{},work:{}});
assert.deepEqual(data,{settings:{},work:{}});
const missing=structuredClone(routine);missing.days[0].sections[0].items[0].rest=null;
assert.throws(()=>reviewNativeRoutines(data,missing,Gym));
const unknown=structuredClone(routine);unknown.days[0].sections[0].items[0].name='Ejercicio desconocido';
assert.throws(()=>reviewNativeRoutines(data,unknown,Gym));
console.log('Document plan import: consent, file signatures, account switch, unknown values and native Gym templates PASS; extraction simulated');

const entry={name:'Ejercicio desconocido',equipment:'Gimnasio completo',part:'lower',groups:['Cuádriceps'],technique:'',unilateral:false};
const added=reviewNativeRoutines(data,unknown,Gym,{additions:[entry]});
const savedNew=applyNativeRoutines(data,added,Gym,{confirmed:true});
assert.deepEqual(Gym.library104(savedNew.settings),[entry]);
assert.equal(Gym.templates(savedNew.settings)[0].entries[0].exercise,entry.name);
assert.throws(()=>reviewNativeRoutines(data,routine,Gym,{additions:[entry]}));
assert.throws(()=>reviewNativeRoutines(data,unknown,Gym,{additions:[{...entry,groups:[]}]}));
assert.throws(()=>reviewNativeRoutines(data,unknown,Gym,{additions:[{...entry,unilateral:null}]}));
assert.throws(()=>reviewNativeRoutines(data,unknown,Gym,{additions:[entry,entry]}));
assert.throws(()=>reviewNativeRoutines(savedNew,unknown,Gym,{additions:[entry]}));
assert.throws(()=>applyNativeRoutines({...data,settings:savedNew.settings},added,Gym,{confirmed:true}));
assert.deepEqual(data,{settings:{},work:{}});
console.log('New imported exercises: explicit native library registration, validation, no overwrite and atomic routine creation PASS');

const observed={state:'planned',order:'before',activity:'Bicicleta',minutes:15,source:'15 min bicicleta antes de fuerza'};
const withCardio=structuredClone(routine);withCardio.days[0].cardio=observed;
assert.deepEqual(validateExtractedPlan(withCardio),withCardio);const cardioReview=reviewNativeRoutines(data,withCardio,Gym);assert.equal(cardioReview.view[0].cardioPlanV12,'before');assert.deepEqual(cardioReview.view[0].cardioPrescriptionV12,{activity:'Bicicleta',minutes:15,source:observed.source});assert.deepEqual(Gym.templates(applyNativeRoutines(data,cardioReview,Gym,{confirmed:true}).settings)[0].cardioPrescriptionV12,cardioReview.view[0].cardioPrescriptionV12);const altered=structuredClone(cardioReview);altered.view[0].cardioPrescriptionV12.minutes=99;assert.throws(()=>applyNativeRoutines(data,altered,Gym,{confirmed:true}));
const unknownDose=structuredClone(withCardio);Object.assign(unknownDose.days[0].cardio,{minutes:null,order:null,activity:null});assert.deepEqual(validateExtractedPlan(unknownDose),unknownDose);assert.throws(()=>reviewNativeRoutines(data,unknownDose,Gym),/cardio/);unknownDose.days[0].cardio.order='after';assert.equal(reviewNativeRoutines(data,unknownDose,Gym).view[0].cardioPrescriptionV12.minutes,null);
for(const c of [{state:'unspecified',order:null,activity:null,minutes:null,source:null},{state:'none',order:null,activity:null,minutes:null,source:'Sin cardio'}]){const r=structuredClone(routine);r.days[0].cardio=c;assert.deepEqual(validateExtractedPlan(r),r);assert.equal(reviewNativeRoutines(data,r,Gym).view.length,1)}
for(const change of [{state:'maybe'},{state:'unspecified'},{state:'none'},{source:null},{minutes:0},{minutes:361},{minutes:1.5},{order:'during'},{extra:'not allowed'}]){const r=structuredClone(withCardio);Object.assign(r.days[0].cardio,change);assert.throws(()=>validateExtractedPlan(r))}
const mixed=structuredClone(diet);mixed.days[0].cardio=observed;assert.throws(()=>validateExtractedPlan(mixed));assert.deepEqual(data,{settings:{},work:{}});
console.log('Document cardio: explicit evidence, absent versus none, unknown duration/order, diet isolation and native prescription mapping PASS');


// UX-015: source-level mount fixture. No provider, network, account or persistence.
async function testImportPreflight(source,assert){
 const a=source.indexOf('function mount(kind,host)'),z=source.indexOf(' function render(){',a);assert.ok(a>=0&&z>a);
 class Element{
  constructor(tag,text=''){this.tag=tag;this.textContent=text;this.children=[];this.events={};this.attrs={};this.files=[];this._value='';this.checked=false;this.open=false;}
  set value(v){this._value=v;if(this.type==='file'&&v==='')this.files=[];}get value(){return this._value;}
  append(...x){this.children.push(...x)}prepend(...x){this.children.unshift(...x)}replaceChildren(...x){this.children=x}
  addEventListener(k,f){this.events[k]=f}setAttribute(k,v){this.attrs[k]=v}
 }
 let calls=0,reads=0,discards=0,enabled=true,fail=false,result={kind:'diet'},pending=null,blockRead=false,buffer=null;
 const grant={analyze:async ({bytes},consent)=>{calls++;assert.equal(consent,true);buffer=bytes;if(fail)throw Error('private raw error');return result},discard(){discards++}};
 const host=new Element('host'),n=(tag,text)=>new Element(tag,text),button=(parent,text,fn)=>{const b=n('button',text);b.onclick=fn;parent.append(b);return b};
 const win={addEventListener(){}},check=(ok,m)=>{if(!ok)throw Error(m)};
 const api=new Function('n','button','allowed','grant','window','check','current','disk600','G','let busy=false;'+source.slice(a,z)+'function render(){editor.append(n("p","review fixture"));}return {panel,status,file,consent,analyze,editor};}return mount;')(n,button,()=>enabled,grant,win,check,()=>{},'fixture',{validateExtractedPlan:x=>x});
 const x=api('diet',host),open=()=>{x.panel.open=true;x.panel.events.toggle()},choose=(type,size)=>{x.file.files=[{type,size,arrayBuffer:async()=>{reads++;if(blockRead)return await new Promise(r=>pending=r);return new Uint8Array(16).fill(42).buffer}}];x.file.onchange();},authorize=()=>{x.consent.checked=true;x.consent.onchange()};
 open();assert.equal(x.analyze.textContent,'Analizar dieta');assert.equal(x.file.attrs['aria-label'],'Archivo de dieta (PDF, JPG o PNG)');assert.match(x.status.textContent,/archivo de tu dieta/);assert.ok(x.panel.children.some(e=>e.tag==='label'&&e.textContent.includes('mi dieta')));assert.equal(x.analyze.disabled,true);await x.analyze.onclick();assert.equal(reads,0);
 choose('text/plain',20);authorize();assert.equal(x.analyze.disabled,true);assert.match(x.status.textContent,/Formato no admitido/);await x.analyze.onclick();assert.equal(calls,0);
 choose('application/pdf',10*1024*1024+1);authorize();assert.match(x.status.textContent,/supera 10 MB/);assert.equal(x.analyze.disabled,true);
 choose('image/png',7);authorize();assert.match(x.status.textContent,/demasiado pequeño/);assert.equal(x.analyze.disabled,true);
 choose('application/pdf',16);assert.equal(x.consent.checked,false);assert.equal(x.analyze.disabled,true);await x.analyze.onclick();assert.equal(reads,0);
 authorize();assert.equal(x.analyze.disabled,false);assert.match(x.status.textContent,/Podés analizarlo/);
 fail=true;await x.analyze.onclick();assert.equal(calls,1);assert.equal(reads,1);assert.ok(buffer.every(v=>v===0));assert.equal(x.file.files.length,0);assert.equal(x.consent.checked,false);assert.equal(x.analyze.disabled,true);assert.match(x.status.textContent,/seleccioná el archivo y autorizá/);assert.ok(!x.status.textContent.includes('private raw error'));
 fail=false;choose('image/jpeg',16);authorize();result={kind:'routine'};await x.analyze.onclick();assert.match(x.status.textContent,/otra sección/);assert.match(x.status.textContent,/Importar mi rutina/);assert.equal(x.editor.children.length,0);assert.equal(x.analyze.disabled,true);
 choose('application/pdf',16);authorize();result={kind:'diet'};await x.analyze.onclick();assert.match(x.status.textContent,/Revisá cada dato de tu dieta/);assert.equal(x.editor.children.length,1);assert.equal(x.file.files.length,0);assert.equal(x.analyze.disabled,true);
 choose('application/pdf',16);authorize();blockRead=true;const flight=x.analyze.onclick();assert.equal(x.analyze.disabled,true);assert.match(x.status.textContent,/Leyendo/);x.consent.checked=false;x.consent.onchange();assert.match(x.status.textContent,/cancelado/);pending(new Uint8Array(16).buffer);await flight;assert.equal(calls,3);assert.equal(discards,1);assert.equal(x.analyze.disabled,true);
 x.panel.open=false;x.panel.events.toggle();assert.equal(x.file.files.length,0);assert.equal(x.consent.checked,false);
 enabled=false;open();choose('application/pdf',16);authorize();assert.equal(x.analyze.disabled,true);assert.match(x.status.textContent,/no está habilitada/);await x.analyze.onclick();assert.equal(calls,3);
 enabled=true;const y=api('routine',host);y.panel.open=true;y.panel.events.toggle();assert.equal(y.analyze.textContent,'Analizar rutina');assert.equal(y.file.attrs['aria-label'],'Archivo de rutina (PDF, JPG o PNG)');assert.match(y.status.textContent,/archivo de tu rutina/);assert.ok(y.panel.children.some(e=>e.tag==='label'&&e.textContent.includes('mi rutina')));
 y.file.files=[{type:'image/png',size:16,arrayBuffer:async()=>new Uint8Array(16).buffer}];y.file.onchange();y.consent.checked=true;y.consent.onchange();result={kind:'diet'};await y.analyze.onclick();assert.match(y.status.textContent,/Importar mi dieta/);assert.equal(y.editor.children.length,0);assert.equal(y.consent.checked,false);
}
await testImportPreflight(readFileSync(new URL('../src/document-import-ui.js',import.meta.url),'utf8'),assert);


// UX-016: run the real local review editor with a synthetic DOM; no provider or writer.
function testDocumentReviewGuide(source,assert){
 const from=source.indexOf('function createDocumentReviewGuide('),to=source.indexOf("mount('diet',",from);
 const renderFrom=source.indexOf(' function render(){',from),renderTo=source.indexOf("  const saveButton=button(editor,'Revisar y guardar'",renderFrom);
 assert.ok(from>=0&&to>renderFrom&&renderTo>renderFrom);
 let focused=null;
 class Element{
  constructor(tag,text=''){this.tag=tag;this.textContent=text;this.children=[];this.parent=null;this.value='';this.checked=false;this.open=false;this.attrs={};this.validity={badInput:false};this.events={};this.hidden=false;}
  get isConnected(){return this===host||!!this.parent?.isConnected}
  append(...x){for(const e of x){e.parent=this;this.children.push(e)}}prepend(...x){for(const e of x){e.parent=this;this.children.unshift(e)}}
  replaceChildren(...x){for(const e of this.children)e.parent=null;this.children=[];this.append(...x)}
  addEventListener(k,f){this.events[k]=f}setAttribute(k,v){this.attrs[k]=v}removeAttribute(k){delete this.attrs[k]}
  add(o){this.append(o)}get options(){return this.children}querySelector(q){return this.children.find(x=>x.value==='?')}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);this.parent=null}
  focus(){focused=this;}
 }
 const host=new Element('host'),n=(tag,text)=>new Element(tag,text),button=(parent,text,fn)=>{const b=n('button',text);b.onclick=fn;parent.append(b);return b};
 const field=(parent,label,value,change,type='text')=>{const l=n('label',label),x=n('input');x.type=type;x.value=value==null?'':String(value);x.onchange=()=>change(x.value);l.append(x);parent.append(l);return x};
 const Option=function(text,value){this.textContent=text;this.value=value;this.tag='option';this.children=[];this.remove=function(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);this.parent=null}};
 const select=(parent,label,options,value,change)=>{const l=n('label',label),x=n('select');for(const [v,t] of options)x.add(new Option(t,v));x.value=value??'';x.onchange=()=>change(x.value);l.append(x);parent.append(l);return x};
 const walk=x=>[x,...x.children.flatMap(walk)],win={asiaSchedule829:{objectives:['Fuerza'],equipment:['Gimnasio']},addEventListener(){}},Gym={names104:()=>['Sentadilla'],equipment104:['Gimnasio'],groups104:['Cuádriceps','Glúteos']},D={dietScheduleCoverage};
 const create=new Function('n','button','field','select','Option','window','Gym','D','data','date','labels','editor','panel','kind','draft','reviewGuide',source.slice(from,source.indexOf('function mount(',from))+source.slice(renderFrom,renderTo)+'return reviewGuide;}return render();');
 const run=(kind,draft)=>{const editor=n('div'),panel=n('details');panel.open=true;host.append(panel);panel.append(editor);const guide=create(n,button,field,select,Option,win,Gym,D,{settings:{}},()=> '2026-12-07',['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'],editor,panel,kind,draft,null);return {editor,panel,guide};};
 const plan={kind:'routine',name:'Rutina',notes:null,uncertainties:['Revisar repeticiones'],days:[{label:'Piernas',weekday:1,cardio:{state:'planned',order:null,activity:'Bici',minutes:null,source:'Bici'},sections:[{label:'Fuerza',items:[{name:'Sentadilla',sets:null,min:8,max:10,rest:0,source:'Sentadilla'}]}]}]};
 const x=run('routine',plan),byLabel=(x,label)=>walk(x.editor).find(e=>e.tag==='label'&&e.textContent===label)?.children[0],byButton=(x,label)=>walk(x.editor).find(e=>e.tag==='button'&&e.textContent===label),guideStatus=x.editor.children[0].children[1];
 const jump=byButton(x,'Ir al primer pendiente'),issue=byLabel(x,'Revisé las incertidumbres y corregí los datos.'),order=byLabel(x,'Orden del cardio'),sets=byLabel(x,'Series'),dayBox=sets.parent.parent.parent;
 assert.match(guideStatus.textContent,/4 campos/);assert.equal(jump.disabled,false);jump.onclick();assert.equal(focused,issue);
 issue.checked=true;x.guide.refresh();assert.match(guideStatus.textContent,/3 campos/);dayBox.open=false;jump.onclick();assert.equal(focused,order);assert.equal(dayBox.open,true);
 order.value='after';order.onchange();sets.value='3';sets.onchange();x.guide.refresh();assert.equal(jump.disabled,false);assert.equal(plan.days[0].sections[0].items[0].rest,0);const rest=byLabel(x,'Descanso en segundos'),restError=walk(x.editor).find(e=>e.id===rest.attrs['aria-describedby']);assert.equal(rest.attrs['aria-invalid'],'true');assert.match(restError.textContent,/15 y 600/);jump.onclick();assert.equal(focused,rest);rest.value='15';rest.onchange();x.guide.refresh();assert.equal(jump.disabled,true);assert.equal(rest.attrs['aria-invalid'],undefined);assert.equal(restError.hidden,true);assert.equal(plan.days[0].cardio.minutes,null);
 const preview=walk(x.editor).find(e=>e.tag==='details'&&e.children[0]?.textContent==='Vista previa del borrador'),previewText=()=>preview.children[2].children.map(e=>e.textContent).join('\n');assert.equal(preview.children[2].children.length,0);preview.open=true;preview.events.toggle();assert.match(previewText(),/nuevas plantillas Gym/);assert.match(previewText(),/después de fuerza.*duración no indicada/);assert.match(previewText(),/1 ejercicio indicado/);const previewNodes=preview.children[2].children;x.guide.refresh();assert.equal(preview.children[2].children,previewNodes);
 const schedule=byLabel(x,'Programar también en mi calendario (requiere calendario personal activo o período posterior al original)');schedule.checked=true;schedule.onchange();x.guide.refresh();assert.match(previewText(),/programa de calendario.*Inicio pendiente/);assert.match(guideStatus.textContent,/8 campos/);jump.onclick();assert.equal(focused,byLabel(x,'Minutos previstos (vacío = no indicado)'));const minutes=byLabel(x,'Tiempo disponible por sesión (minutos)');minutes.value='29';minutes.onchange();x.guide.refresh();assert.equal(minutes.attrs['aria-invalid'],'true');schedule.checked=false;schedule.onchange();x.guide.refresh();assert.equal(jump.disabled,true);assert.equal(minutes.attrs['aria-invalid'],undefined);assert.equal(minutes.value,'29');
 sets.validity.badInput=true;x.guide.refresh();assert.equal(jump.disabled,false);sets.validity.badInput=false;x.guide.refresh();assert.equal(jump.disabled,true);sets.value='13';sets.onchange();x.guide.refresh();assert.equal(sets.attrs['aria-invalid'],'true');sets.value='3';sets.onchange();const maxReps=byLabel(x,'Repeticiones máximas');maxReps.value='7';maxReps.onchange();x.guide.refresh();assert.equal(maxReps.attrs['aria-invalid'],'true');assert.match(walk(x.editor).find(e=>e.id===maxReps.attrs['aria-describedby']).textContent,/iguales o mayores/);maxReps.value='10';maxReps.onchange();const cardio=byLabel(x,'Minutos previstos (vacío = no indicado)');cardio.value='361';cardio.onchange();x.guide.refresh();assert.equal(cardio.attrs['aria-invalid'],'true');cardio.value='';cardio.onchange();x.guide.refresh();assert.equal(jump.disabled,true);
 const activity=byLabel(x,'Actividad (vacío = no indicada)');activity.value='Caminata';activity.oninput();x.guide.refresh();assert.match(previewText(),/Caminata/);
 cardio.value='25';cardio.oninput();x.guide.refresh();assert.match(previewText(),/25 min/);cardio.value='361';cardio.oninput();x.guide.refresh();assert.match(previewText(),/duración por corregir/);assert.ok(!previewText().includes('361 min'));cardio.value='';cardio.oninput();x.guide.refresh();assert.match(previewText(),/duración no indicada/);
 schedule.checked=true;schedule.onchange();const rs=byLabel(x,'Inicio'),re=byLabel(x,'Fin');rs.value='2026-12-07';rs.oninput();re.value='2026-12-20';re.oninput();x.guide.refresh();assert.match(previewText(),/2026-12-07 a 2026-12-20/);schedule.checked=false;schedule.onchange();x.guide.refresh();
 const name=byLabel(x,'Ejercicio (elegí del catálogo o escribí el nombre)');name.value='Nuevo';name.oninput();x.guide.refresh();assert.match(guideStatus.textContent,/1 pendiente de revisión/);jump.onclick();assert.equal(focused,byButton(x,'Actualizar ejercicios nuevos'));byButton(x,'Actualizar ejercicios nuevos').onclick();x.guide.refresh();assert.match(guideStatus.textContent,/4 campos/);name.value='Sentadilla';name.onchange();x.guide.refresh();assert.equal(jump.disabled,true);
 preview.open=false;preview.events.toggle();assert.equal(preview.children[2].children.length,0);x.panel.open=false;focused=null;jump.onclick();assert.equal(focused,null);preview.open=true;preview.events.toggle();assert.equal(preview.children[2].children.length,0);
 const diet={kind:'diet',name:'Dieta',notes:null,uncertainties:[],days:[{label:'A',weekday:1,sections:[{label:'Desayuno',items:[{name:'Avena',quantity:null,source:'Avena'}]}]},{label:'B',weekday:1,sections:[{label:'Desayuno',items:[{name:'Leche',quantity:null,source:'Leche'}]}]}]};
 const y=run('diet',diet),status=y.editor.children[0].children[1],dietJump=byButton(y,'Ir al primer pendiente');assert.match(status.textContent,/1 pendiente de revisión/);dietJump.onclick();assert.equal(focused,byLabel(y,'Lunes'));focused.value='0';focused.onchange();y.guide.refresh();assert.equal(dietJump.disabled,true);assert.equal(diet.days[0].sections[0].items[0].quantity,null);const dp=walk(y.editor).find(e=>e.tag==='details'&&e.children[0]?.textContent==='Vista previa del borrador');dp.open=true;dp.events.toggle();const dt=()=>dp.children[2].children.map(e=>e.textContent).join('\n');assert.match(dt(),/1 de 7 días de semana asignados/);assert.match(dt(),/2 cantidades no indicadas/);assert.match(dt(),/No representa una ingesta/);assert.ok(!dt().includes('asignaciones por confirmar'));
 const amount=byLabel(y,'Cantidad (vacío = no indicada)');amount.value='50 g';amount.oninput();y.guide.refresh();assert.match(dt(),/1 cantidad no indicada/);assert.equal(diet.days[0].sections[0].items[0].quantity,'50 g');amount.value='';amount.oninput();y.guide.refresh();assert.match(dt(),/2 cantidades no indicadas/);assert.equal(diet.days[0].sections[0].items[0].quantity,null);
 const planText=byLabel(y,'Nombre del plan'),sectionText=byLabel(y,'Comida o sección'),food=byLabel(y,'Alimento'),notesText=byLabel(y,'Indicaciones (revisar)');
 const textError=control=>walk(y.editor).find(e=>e.id===control.attrs['aria-describedby']);
 const edit=(control,value)=>{control.value=value;control.oninput();y.guide.refresh();};
 edit(planText,'x'.repeat(81));assert.equal(planText.attrs['aria-invalid'],'true');assert.match(textError(planText).textContent,/80 caracteres/);dietJump.onclick();assert.equal(focused,planText);edit(planText,'Dieta');assert.equal(planText.attrs['aria-invalid'],undefined);
 edit(sectionText,' Desayuno');assert.match(textError(sectionText).textContent,/espacios/);edit(sectionText,'Desayuno');
 edit(food,'x'.repeat(121));assert.match(textError(food).textContent,/120 caracteres/);edit(food,' Avena ');assert.equal(food.attrs['aria-invalid'],undefined);assert.equal(diet.days[0].sections[0].items[0].name,'Avena');
 edit(amount,'x'.repeat(101));assert.match(textError(amount).textContent,/100 caracteres/);edit(amount,'   ');assert.equal(amount.attrs['aria-invalid'],undefined);assert.equal(diet.days[0].sections[0].items[0].quantity,null);
 edit(notesText,'x'.repeat(1001));assert.match(textError(notesText).textContent,/1000 caracteres/);edit(notesText,'');assert.equal(notesText.attrs['aria-invalid'],undefined);assert.equal(diet.notes,null);
 edit(planText,'Dieta\u007f');assert.match(textError(planText).textContent,/caracteres no admitidos/);edit(planText,'Dieta');assert.equal(dietJump.disabled,true);
 const start=byLabel(y,'Inicio'),end=byLabel(y,'Fin'),monday=byLabel(y,'Lunes');
 assert.equal(start.attrs['aria-describedby'],'documentDietCoverageV12');assert.equal(end.attrs['aria-describedby'],'documentDietCoverageV12');
 start.value='';start.oninput();y.guide.refresh();assert.equal(dietJump.disabled,false);dietJump.onclick();assert.equal(focused,start);assert.match(dt(),/Inicio pendiente/);
 start.value='2026-12-08';start.oninput();end.value='2026-12-09';end.oninput();y.guide.refresh();assert.equal(dietJump.disabled,false);dietJump.onclick();assert.equal(focused,end);
 end.value='2026-12-14';end.oninput();y.guide.refresh();assert.equal(dietJump.disabled,true);assert.match(dt(),/2026-12-08 a 2026-12-14/);
 end.value='2028-12-14';end.oninput();y.guide.refresh();assert.equal(dietJump.disabled,false);dietJump.onclick();assert.equal(focused,end);
 end.value='2026-12-07';end.oninput();y.guide.refresh();assert.equal(dietJump.disabled,false);end.value='2026-12-14';end.oninput();y.guide.refresh();assert.equal(dietJump.disabled,true);
 monday.value='';monday.onchange();y.guide.refresh();assert.match(status.textContent,/1 pendiente de revisión/);dietJump.onclick();assert.equal(focused,monday);assert.match(dt(),/0 de 7 días/);
 monday.value='0';monday.onchange();y.guide.refresh();assert.equal(dietJump.disabled,true);assert.equal(diet.days[0].sections[0].items[0].quantity,null);
 const z=run('diet',{kind:'diet',name:'Dieta flexible',notes:null,uncertainties:[],days:[{label:'Flexible',weekday:null,sections:[{label:'Almuerzo',items:[{name:'Arroz',quantity:null,source:'Arroz'}]}]}]}),zJump=byButton(z,'Ir al primer pendiente');assert.equal(zJump.disabled,false);zJump.onclick();assert.equal(focused,byLabel(z,'Domingo'));byButton(z,'Usar este día tipo los siete días').onclick();z.guide.refresh();assert.equal(zJump.disabled,false);zJump.onclick();assert.equal(focused,byLabel(z,'Fin'));const zEnd=byLabel(z,'Fin');zEnd.value='2026-12-13';zEnd.oninput();z.guide.refresh();assert.equal(zJump.disabled,true);
}
testDocumentReviewGuide(readFileSync(new URL('../src/document-import-ui.js',import.meta.url),'utf8'),assert);

function testDocumentDraftSummary(source,assert){
 const a=source.indexOf('function documentDraftSummary('),z=source.indexOf('function mount(',a);assert.ok(a>=0&&z>a);
 const summarize=new Function('labels',source.slice(a,z)+'return documentDraftSummary;')(['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado']);
 const d={kind:'diet',name:'<plan>',days:[{label:'Tipo A',weekday:null,sections:[{label:'Desayuno',alternatives:[{label:'A',items:[{name:'Avena',quantity:'50 g'}]},{label:'B',items:[{name:'Tostada',quantity:null}]}]}]}]};
 const before=JSON.stringify(d),opts={config:{dayMap:[0,null,null,null,null,null,null],start:'2026-12-07',end:'2026-12-14'},ambiguousDays:new Set([1])},out=summarize(d,opts).join('\n');
 assert.match(out,/<plan>/);assert.match(out,/2 alternativas \(no se suman como una comida\)/);assert.match(out,/1 cantidad no indicada/);assert.match(out,/1 de 7 días de semana asignados/);assert.match(out,/1 asignación por confirmar/);assert.equal(JSON.stringify(d),before);
 const r={kind:'routine',name:'R',days:[{label:'Día',weekday:1,sections:[{items:[{name:'X',rest:0}]}],cardio:{state:'none'}}]};
 assert.match(summarize(r).join('\n'),/sin cardio/);assert.match(summarize(r).join('\n'),/no se programan sesiones/);
}
testDocumentDraftSummary(readFileSync(new URL('../src/document-import-ui.js',import.meta.url),'utf8'),assert);

function testImportTouchTargetsV12(source,assert){
 const a=source.indexOf('function button('),z=source.indexOf('function field(',a);assert.ok(a>=0&&z>a);
 const parent={children:[],append(x){this.children.push(x)}},n=(tag,text)=>({tag,textContent:text,style:{}});let clicks=0;
 const create=new Function('n',source.slice(a,z)+'return button;')(n),b=create(parent,'Revisar y guardar',()=>clicks++);
 assert.equal(b.type,'button');assert.equal(b.style.minHeight,'44px');assert.equal(b.style.minWidth,'44px');assert.equal(b.style.maxWidth,'100%');assert.equal(b.style.whiteSpace,'normal');assert.equal(b.style.overflowWrap,'anywhere');assert.equal(parent.children[0],b);b.onclick();assert.equal(clicks,1);
}
testImportTouchTargetsV12(readFileSync(new URL('../src/document-import-ui.js',import.meta.url),'utf8'),assert);
