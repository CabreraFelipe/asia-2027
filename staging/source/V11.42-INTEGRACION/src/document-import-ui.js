// Native diary UI. No direct network, no automatic save, no synthetic inference fallback.
(()=>{'use strict';
const D=window.asiaImportedDiet,G=window.asiaDocumentPlan,Gym=window.asiaGym826,P=window.asiaCoachPersist1184;
if(!D||!G||!Gym||!P)return;
const session=typeof asiaCandidateSession!=='undefined'?asiaCandidateSession:null;
const grant=session?.coachSyntheticOnly===true?null:session?.documentImport;
const allowed=()=>grant?.mode==='provider'&&typeof grant.analyze==='function'&&typeof grant.discard==='function'&&grant.available?.()===true;
const n=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e},check=(x,m)=>{if(!x)throw Error(m)};
const labels=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
const statusLabels={followed:'Cumplida',partial:'Parcial',skipped:'No realizada'};
const current=()=>check(!blocked600&&localStorage.getItem(key)===disk600,'El diario cambió. Volvé a abrirlo.');
let busy=false;
async function save(kind,proposal,expected,stillCurrent=()=>true){current();await P.review(kind,proposal);current();check(stillCurrent(),'La revisión cambió. Revisá y confirmá nuevamente.');return P.apply(kind,proposal,expected)}
function button(parent,text,fn){const b=n('button',text);b.type='button';b.style.minHeight='44px';b.style.minWidth='44px';b.style.maxWidth='100%';b.style.whiteSpace='normal';b.style.overflowWrap='anywhere';b.onclick=fn;parent.append(b);return b}
function field(parent,label,value,change,type='text'){const l=n('label',label),x=n('input');x.type=type;x.value=value??'';x.onchange=()=>change(x.value);l.append(x);parent.append(l);return x}
function select(parent,label,options,value,change){const l=n('label',label),x=n('select');for(const [v,t] of options)x.add(new Option(t,v));x.value=value??'';x.onchange=()=>change(x.value);l.append(x);parent.append(l);return x}
// UX-016: advisory navigation only; native review and save remain authoritative.
function createDocumentReviewGuide(editor,isCurrent,onRefresh=()=>{}){
 const box=n('div'),summary=n('p'),details=n('p');summary.setAttribute('role','status');
 box.append(n('h3','Pendientes de revisión'),summary,details);
 let fields=[],last='';
 const watch=(control,label,pending,section=null)=>{fields.push({control,label,pending,section});return control;};
 function pendingFields(){fields=fields.filter(x=>x.control.isConnected);return fields.filter(x=>x.pending());}
 function refresh(){
  if(!isCurrent()||!box.isConnected)return [];
  const items=pendingFields(),text=items.length?items.length===1?'Hay 1 pendiente de revisión.':'Hay '+items.length+' campos o confirmaciones pendientes.':'No se detectan faltantes en esta guía. Revisá todos los datos antes de guardar.',description=items.slice(0,3).map(x=>typeof x.label==='function'?x.label():x.label).join(' · ')+(items.length>3?' · y '+(items.length-3)+' más':'');
  const signature=JSON.stringify([text,description]);
  if(signature!==last){summary.textContent=text;details.textContent=description;last=signature;}
  next.disabled=!items.length;onRefresh(items);return items;
 }
 const next=button(box,'Ir al primer pendiente',()=>{const first=refresh()[0];if(!first)return;if(first.section)first.section.open=true;first.control.focus();});
 next.disabled=true;editor.append(box);return {watch,refresh};
}
// Read-only summary of the current draft, not a native save proposal.
function documentDraftSummary(d,{scheduleRoutine=false,routineConfig=null,config=null,ambiguousDays=new Set()}={}){
 const routine=d.kind==='routine',lines=[];
 lines.push((d.name?.trim()||'Nombre pendiente')+' · '+d.days.length+' '+(routine?(d.days.length===1?'día de rutina':'días de rutina'):(d.days.length===1?'día tipo de dieta':'días tipo de dieta')));
 let total=0,alternatives=0,unknown=0;
 for(const day of d.days){
  let count=0,choices=0,missing=0;
  for(const section of day.sections){
   const options=section.alternatives??[{items:section.items}];
   if(section.alternatives)choices+=options.length;
   for(const option of options)for(const item of option.items){count++;if(!routine&&item.quantity===null)missing++;}
  }
  total+=count;alternatives+=choices;unknown+=missing;
  const weekday=day.weekday===null?'sin día específico':labels[day.weekday]??'día pendiente';
  let detail=(day.label?.trim()||'Día sin nombre')+' · '+weekday+' · '+count+(routine?(count===1?' ejercicio indicado':' ejercicios indicados'):(count===1?' alimento indicado':' alimentos indicados'));
  if(choices)detail+=' · '+choices+(choices===1?' alternativa':' alternativas')+' (no se suman como una comida)';
  if(missing)detail+=' · '+missing+(missing===1?' cantidad no indicada':' cantidades no indicadas');
  if(routine&&day.cardio){const c=day.cardio;if(c.state==='planned')detail+=' · Cardio previsto: '+(c.activity||'actividad no indicada')+' · '+(c.order==='before'?'antes de fuerza':c.order==='after'?'después de fuerza':'orden pendiente')+' · '+(c.minutes===null?'duración no indicada':Number.isInteger(c.minutes)&&c.minutes>=1&&c.minutes<=360?c.minutes+' min':'duración por corregir');else detail+=' · '+(c.state==='none'?'sin cardio':'cardio no especificado');}
  lines.push(detail);
 }
 if(routine){lines.push(total+(total===1?' ejercicio indicado':' ejercicios indicados')+' en total (incluye repeticiones entre días).');lines.push(scheduleRoutine?'Destino elegido: nuevas plantillas y programa de calendario. '+(routineConfig?.start||'Inicio pendiente')+' a '+(routineConfig?.end||'fin pendiente')+'. Fechas sujetas a validación.':'Destino elegido: nuevas plantillas Gym; no se programan sesiones.');}
 else{lines.push(total+(total===1?' alimento indicado':' alimentos indicados')+(alternatives?' en secciones y alternativas':'')+(unknown?' · '+unknown+(unknown===1?' cantidad no indicada':' cantidades no indicadas'):'')+'. No representa una ingesta ni un total nutricional.');const mapped=config?.dayMap?.filter(x=>x!==null).length??0;lines.push('Destino elegido: menú y calendario de dieta · '+mapped+' de 7 días de semana asignados'+(ambiguousDays.size?' · '+ambiguousDays.size+(ambiguousDays.size===1?' asignación por confirmar':' asignaciones por confirmar'):'')+'. '+(config?.start||'Inicio pendiente')+' a '+(config?.end||'fin pendiente')+'. Fechas sujetas a validación.');}
 return lines;
}
function mount(kind,host){
 if(!host)return;
 const subject=kind==='diet'?'dieta':'rutina';
 const panel=n('details'),status=n('p'),editor=n('div'),file=n('input'),consent=n('input'),cl=n('label','Autorizo enviar el archivo de mi '+subject+' al proveedor de IA para analizarlo.');
 panel.className='card sectionfold';panel.id=kind==='diet'?'documentDietImportV12':'documentRoutineImportV12';status.setAttribute('role','status');
 file.type='file';file.accept='application/pdf,image/jpeg,image/png';file.setAttribute('aria-label','Archivo de '+subject+' (PDF, JPG o PNG)');consent.type='checkbox';cl.prepend(consent);status.id=panel.id+'-status';file.setAttribute('aria-describedby',status.id);consent.setAttribute('aria-describedby',status.id);
 panel.append(n('summary',kind==='diet'?'Importar mi dieta (PDF o foto)':'Importar mi rutina (PDF o foto)'),n('p','Revisá el resultado antes de guardarlo. No se modifican metas ni registros anteriores. El archivo puede contener datos privados: quitá los identificadores innecesarios antes de enviarlo.'),file,cl);
 let draft=null,generation=0,originDiary=null,activeMark=null,editRevision=0,reviewGuide=null;
 // UX-015: metadata-only preflight. No file bytes are read until the existing consent gate.
 const validFile=f=>f&&['application/pdf','image/jpeg','image/png'].includes(f.type)&&f.size>=8&&f.size<=10*1024*1024;
 const unavailable='La importación por IA todavía no está habilitada para esta cuenta.';
 function fileFeedback(f){if(!f)return 'Seleccioná un archivo de tu '+subject+' (PDF, JPG o PNG).';if(!['application/pdf','image/jpeg','image/png'].includes(f.type))return 'Formato no admitido. Elegí PDF, JPG o PNG.';if(f.size>10*1024*1024)return 'El archivo supera 10 MB. Elegí uno más pequeño.';if(f.size<8)return 'El archivo está vacío o es demasiado pequeño. Elegí otro archivo.';return '';}
 function syncAnalyze(){const enabled=allowed();analyze.disabled=!enabled||activeMark!==null||!panel.open||!validFile(file.files?.[0])||!consent.checked;file.disabled=!enabled;consent.disabled=!enabled;}
 function readyFeedback(){return !allowed()?unavailable:fileFeedback(file.files?.[0])||(!consent.checked?'Autorizá el análisis del archivo seleccionado.':'Archivo seleccionado y autorizado. Podés analizarlo.');}
 for(const event of ['input','change'])editor.addEventListener(event,()=>editRevision++,true);
 for(const event of ['input','change','click'])editor.addEventListener(event,()=>reviewGuide?.refresh());
 editor.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&b.textContent!=='Revisar y guardar')editRevision++},true);
 function invalidateAnalysis(){const wasActive=activeMark!==null&&activeMark===generation;generation++;if(wasActive)grant?.discard?.();}
 function reset(){invalidateAnalysis();reviewGuide=null;draft=null;originDiary=null;file.value='';consent.checked=false;editor.replaceChildren();syncAnalyze();}
 const analyze=button(panel,'Analizar '+subject,async()=>{
  if(busy||!panel.open)return;
  const selected=file.files?.[0];
  if(!allowed()||!validFile(selected)||!consent.checked){status.textContent=readyFeedback();syncAnalyze();return;}
  try{current()}catch{status.textContent='El diario cambió. Volvé a abrirlo antes de analizar.';return;}
  busy=true;const mark=++generation;activeMark=mark;syncAnalyze();reviewGuide=null;draft=null;editor.replaceChildren();status.textContent='Leyendo archivo…';let phase='read';
  try{current();check(allowed()&&consent.checked&&validFile(selected),'Seleccioná un PDF, JPG o PNG válido (hasta 10 MB) y autorizá su análisis.');
   const original=disk600,bytes=new Uint8Array(await selected.arrayBuffer());let result;
   try{check(mark===generation&&panel.open&&consent.checked&&file.files?.[0]===selected,'El archivo o consentimiento cambió');phase='provider';status.textContent='Analizando '+subject+'…';result=await grant.analyze({mime:selected.type,bytes},true)}finally{bytes.fill(0)}
   if(mark!==generation||!panel.open||!consent.checked||file.files?.[0]!==selected)return;phase='diary';current();check(original===disk600,'El diario cambió durante el análisis.');phase='result';if(result?.kind!==kind){phase='kind';throw Error('Sección incorrecta');}draft=G.validateExtractedPlan(result);originDiary=original;render();status.textContent='Revisá cada dato de tu '+subject+' antes de guardar.';
  }catch(e){if(mark===generation){reviewGuide=null;draft=null;originDiary=null;editor.replaceChildren();const messages={read:'No se pudo leer el archivo.',provider:'No se pudo completar el análisis. Revisá el archivo y la conexión.',diary:'El diario cambió durante el análisis. Volvé a abrirlo.',kind:'El documento corresponde a otra sección. Si querés importar '+(kind==='diet'?'una rutina, abrí «Importar mi rutina (PDF o foto)».':'una dieta, abrí «Importar mi dieta (PDF o foto)».') ,result:'No se pudo preparar una revisión válida del documento.'};status.textContent=messages[phase]+' Para intentar nuevamente, seleccioná el archivo y autorizá su análisis.';}}
  finally{activeMark=null;busy=false;if(mark===generation){file.value='';consent.checked=false}syncAnalyze()}
 });
 button(panel,'Descartar borrador',()=>{reset();status.textContent='Borrador descartado.'});
 panel.append(editor,status);host.append(panel);
 syncAnalyze();status.textContent=readyFeedback();
 file.onchange=()=>{invalidateAnalysis();reviewGuide=null;draft=null;originDiary=null;consent.checked=false;editor.replaceChildren();status.textContent=readyFeedback();syncAnalyze();};
 consent.onchange=()=>{if(!consent.checked&&activeMark!==null&&activeMark===generation){invalidateAnalysis();status.textContent='Análisis cancelado. Podés autorizarlo nuevamente.'}else if(activeMark===null)status.textContent=readyFeedback();syncAnalyze();};
 panel.addEventListener('toggle',()=>{if(!panel.open){reset();status.textContent=readyFeedback();}else syncAnalyze();});window.addEventListener('pagehide',reset);
 function render(){
  editor.replaceChildren();const d=draft;if(!d)return;
  let refreshSummary=()=>{};
  const guide=reviewGuide=createDocumentReviewGuide(editor,()=>draft===d&&panel.open,()=>refreshSummary());
  const empty=x=>x.value.trim()===''||!!x.validity?.badInput;
  const watch=(x,label,pending,section)=>guide.watch(x,label,pending??(()=>empty(x)),section);
  // Keep the advisory summary in step with current controls, not only blur/change.
  const liveField=(...args)=>{const x=field(...args);x.oninput=x.onchange;return x;};
  // Advisory checks mirror the existing target template constraints, never adjust source values.
  let fieldSequence=0;
  // Advisory text feedback follows the extracted-plan bounds; native review is authoritative.
  function watchText(parent,x,label,max,section=null,{optional=false,trim=false}={}){
   const error=n('p','');error.id=(kind==='diet'?'documentDiet':'documentRoutine')+'TextErrorV12-'+(++fieldSequence);error.hidden=true;parent.append(error);x.setAttribute('aria-describedby',error.id);
   return watch(x,label,()=>{
    const value=trim?x.value.trim():x.value;
    const message=!value?(optional?'':'Completá este campo.'):value.trim()!==value?'Quitá los espacios al inicio y al final.':value.length>max?'Usá hasta '+max+' caracteres.':/[\u0000-\u001f\u007f]/.test(value)?'Revisá los caracteres no admitidos.':'';
    if(error.textContent!==message)error.textContent=message;error.hidden=!message;if(message)x.setAttribute('aria-invalid','true');else x.removeAttribute('aria-invalid');
    return !!message;
   },section);
  }
  function watchQuantity(parent,x,label,min,max,section=null,optional=()=>false,extra=()=>false,extraMessage='',active=()=>true){
   const error=n('p','');error.id=(kind==='diet'?'documentDiet':'documentRoutine')+'NumericErrorV12-'+(++fieldSequence);error.hidden=true;parent.append(error);
   x.inputMode='numeric';x.step='1';x.min=String(min);x.max=String(max);x.setAttribute('aria-describedby',error.id);
   return watch(x,label,()=>{
    const blank=x.value===''&&!x.validity?.badInput,v=blank?NaN:Number(x.value),invalid=!(blank&&optional())&&(x.validity?.badInput||!Number.isInteger(v)||v<min||v>max);
    const message=!active()?'':invalid?'Ingresá un entero entre '+min+' y '+max+'.':extra()?extraMessage:'';
    if(error.textContent!==message)error.textContent=message;error.hidden=!message;if(message)x.setAttribute('aria-invalid','true');else x.removeAttribute('aria-invalid');
    return !!message;
   },section);
  }
  const validDay=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&v>='1900-01-01'&&v<='2199-12-31'&&Number.isFinite(Date.parse(v))&&new Date(Date.parse(v)).toISOString().slice(0,10)===v;
  const validName=(v,max)=>v.trim()===v&&v.length<=max&&/^[\p{L}\p{N} .·_–-]+$/u.test(v);
  let syncProgrammeName=()=>{},syncDayNames=()=>{},syncWeekdays=()=>{};
  const planName=field(editor,'Nombre del plan',d.name,v=>{d.name=v;syncProgrammeName(v)});
  planName.oninput=planName.onchange;watchText(editor,planName,'Nombre del plan',80);
  const initialNotes=d.notes;
  const notes=field(editor,'Indicaciones (revisar)',initialNotes,updateNotes);
  const comparison=n('details');
  comparison.append(n('summary','Ver transcripción inicial'),n('p',initialNotes??'El análisis no incluyó indicaciones.'));
  button(comparison,'Restaurar texto',()=>{
   notes.value=initialNotes??'';
   updateNotes();
   notes.focus();
  });
  comparison.hidden=true;
  editor.append(comparison);
  function updateNotes(){
   d.notes=notes.value.trim()||null;
   comparison.hidden=d.notes===initialNotes;
   if(comparison.hidden)comparison.open=false;
  }
  notes.oninput=updateNotes;watchText(editor,notes,'Indicaciones (hasta 1000 caracteres)',1000,null,{optional:true,trim:true});
  if(kind==='routine')editor.append(n('p','Las indicaciones generales revisadas se conservarán en las plantillas. El texto de origen de cada ejercicio es una referencia; los valores revisados prevalecen. Las indicaciones en texto no se convierten automáticamente en cargas, repeticiones ni registros.'));
  for(const issue of d.uncertainties)editor.append(n('p','Revisar: '+issue));
  const reviewedIssues=n('input');
  if(d.uncertainties.length){const l=n('label','Revisé las incertidumbres y corregí los datos.');reviewedIssues.type='checkbox';l.prepend(reviewedIssues);editor.append(l);watch(reviewedIssues,'Confirmar incertidumbres ('+d.uncertainties.length+')',()=>!reviewedIssues.checked)}
  const newExercises=new Map(),knownNames=Gym.names104(data.settings),known=new Set(knownNames);
  const catalogue=n('datalist');catalogue.id='documentExerciseNamesV12';for(const name of knownNames){const o=n('option');o.value=name;catalogue.append(o)}if(kind==='routine')editor.append(catalogue);
  d.days.forEach((day,dayIndex)=>{
   const box=n('details'),summary=n('summary',day.label);box.open=true;box.append(summary);
   const dayName=field(box,'Nombre del día',day.label,v=>{day.label=v;summary.textContent=v;syncDayNames(dayIndex,v)});
   dayName.oninput=dayName.onchange;if(kind==='routine')watch(dayName,()=>('Día '+(dayIndex+1)+' · nombre válido (hasta 64 caracteres)'),()=>!validName(dayName.value,64),box);else watchText(box,dayName,()=>('Día '+(dayIndex+1)+' · nombre'),80,box);
   const weekdayInput=select(box,'Día de semana',[['','Sin día específico'],...labels.map((l,i)=>[String(i),l])],day.weekday===null?'':String(day.weekday),v=>{day.weekday=v===''?null:Number(v);syncWeekdays()});if(kind==='routine')watch(weekdayInput,()=>day.label+' · día de semana distinto para programar',()=>scheduleRoutine&&(day.weekday===null||d.days.some(other=>other!==day&&other.weekday===day.weekday)),box);
   if(kind==='routine'&&day.cardio){
    const c=day.cardio,card=n('div');card.className='metric';card.append(n('strong','Cardio detectado'));
    card.append(n('p',c.state==='unspecified'?'El documento no especifica cardio.':c.state==='none'?'El documento indica que no hay cardio.':'Cardio previsto en el documento.'));
    if(c.state==='planned'){
      watch(select(card,'Orden del cardio',[['','Elegí antes o después'],['before','Antes de fuerza'],['after','Después de fuerza']],c.order??'',v=>c.order=v||null),()=>day.label+' · orden del cardio',null,box);
      watchText(card,liveField(card,'Actividad (vacío = no indicada)',c.activity,v=>c.activity=v.trim()||null),()=>day.label+' · actividad de cardio',120,box,{optional:true,trim:true});
      const cardioMinutes=liveField(card,'Minutos previstos (vacío = no indicado)',c.minutes,v=>c.minutes=v===''?null:Number(v),'number');watchQuantity(card,cardioMinutes,()=>day.label+' · duración de cardio (1–360 min)',1,360,box,()=>!scheduleRoutine);
      card.append(n('p','Los minutos previstos no se registran como realizados. Para programar en calendario, confirmá la duración si no figura.'));
     }
    if(c.source)card.append(n('small','Texto de origen: '+c.source));box.append(card);
   }
   for(const section of day.sections){watchText(box,liveField(box,'Comida o sección',section.label,v=>section.label=v),()=>day.label+' · nombre de la sección',80,box);
    for(const option of section.alternatives??[{items:section.items}]){
     if(option.label!==undefined)watchText(box,liveField(box,'Alternativa',option.label,v=>option.label=v),()=>day.label+' · nombre de la alternativa',80,box);
     for(const item of option.items){const row=n('div');row.append(n('small','Texto de origen: '+item.source));const nameInput=liveField(row,kind==='diet'?'Alimento':'Ejercicio (elegí del catálogo o escribí el nombre)',item.name,v=>item.name=v.trim());watchText(row,nameInput,()=>day.label+' · '+(kind==='diet'?'nombre del alimento':'nombre del ejercicio'),120,box,{trim:true});if(kind==='routine')nameInput.setAttribute('list',catalogue.id);
      if(kind==='diet')watchText(row,liveField(row,'Cantidad (vacío = no indicada)',item.quantity,v=>item.quantity=v.trim()||null),()=>day.label+' · cantidad de '+(item.name||'alimento'),100,box,{optional:true,trim:true});
      else{
       const quantities={};
       for(const [k,t,min,max] of [['sets','Series',1,12],['min','Repeticiones mínimas',1,100],['max','Repeticiones máximas',1,100],['rest','Descanso en segundos',15,600]]){
        const x=field(row,t,item[k],v=>item[k]=v===''?null:Number(v),'number');quantities[k]=x;
        watchQuantity(row,x,()=>day.label+' · '+(item.name||'ejercicio')+' · '+t,min,max,box,()=>false,()=>k==='max'&&quantities.min.value!==''&&x.value!==''&&Number(x.value)<Number(quantities.min.value),'Las repeticiones máximas deben ser iguales o mayores que las mínimas.');
       }
      }
      box.append(row)
     }
    }
   }editor.append(box)
  });
  if(kind==='routine'){
   const extra=n('div');editor.append(extra);let displayedNewNames=[];
   const collect=()=>[...new Set(d.days.flatMap(x=>x.sections.flatMap(s=>s.items.map(i=>i.name))))].filter(x=>!known.has(x));
   function showNew(){extra.replaceChildren();displayedNewNames=collect();for(const name of displayedNewNames){
    let item=newExercises.get(name);if(!item){item={name,equipment:'',part:'',groups:[],technique:'',unilateral:null};newExercises.set(name,item)}
    const box=n('details');box.open=true;box.append(n('summary','Ejercicio nuevo: '+name),n('p','Confirmá la ficha o corregí el nombre para usar un ejercicio existente.'));
    const equipmentInput=select(box,'Equipamiento',[['','Elegí'],...Gym.equipment104.map(x=>[x,x])],item.equipment,v=>item.equipment=v);watch(equipmentInput,name+' · equipamiento',()=>collect().includes(name)&&empty(equipmentInput),box);
    const zoneInput=select(box,'Zona',[['','Elegí'],['upper','Tren superior'],['lower','Tren inferior'],['full','Cuerpo completo']],item.part,v=>item.part=v);watch(zoneInput,name+' · zona',()=>collect().includes(name)&&empty(zoneInput),box);
    box.append(n('p','Grupos musculares (1 a 3)'));
    let firstGroup=null;for(const group of Gym.groups104){const l=n('label',group),c=n('input');c.type='checkbox';if(!firstGroup)firstGroup=c;c.checked=item.groups.includes(group);c.onchange=()=>{item.groups=c.checked?[...item.groups,group]:item.groups.filter(g=>g!==group)};l.prepend(c);box.append(l)}if(firstGroup)watch(firstGroup,name+' · grupos musculares (1 a 3)',()=>collect().includes(name)&&(item.groups.length<1||item.groups.length>3),box);
    field(box,'Nota técnica (opcional, escrita por vos)',item.technique,v=>item.technique=v);
    const sideInput=select(box,'¿Se registra por lado?',[['','Elegí'],['yes','Sí'],['no','No']],item.unilateral===null?'':item.unilateral?'yes':'no',v=>item.unilateral=v===''?null:v==='yes');watch(sideInput,name+' · registro por lado',()=>collect().includes(name)&&empty(sideInput),box);
    extra.append(box)
   }}
   const updateExercises=button(editor,'Actualizar ejercicios nuevos',showNew);watch(updateExercises,'Actualizar fichas de ejercicios nuevos',()=>collect().some(name=>!displayedNewNames.includes(name)));showNew();
  }
  const config={start:date(),end:date(),dayMap:Array(7).fill(null)},ambiguousDays=new Set();
  if(kind==='diet'){
   const coverage=n('p');coverage.id='documentDietCoverageV12';coverage.setAttribute('role','status');
   let calendarCoverage=null,calendarInvalid=false;
   const showCoverage=()=>{
    calendarCoverage=null;calendarInvalid=false;
    try{calendarCoverage=D.dietScheduleCoverage(config.start,config.end,config.dayMap);}
    catch(e){calendarInvalid=true;coverage.textContent=e.message;return;}
    if(ambiguousDays.size){coverage.textContent='Revisá los días del documento y elegí un día tipo o Sin plan para: '+[...ambiguousDays].map(w=>labels[w]).join(', ')+'.';return;}
    const x=calendarCoverage;
    coverage.textContent=x.missingWeekdays.length?'Revisá las fechas: no hay '+x.missingWeekdays.map(w=>labels[w]).join(', ')+' en el período.':x.scheduledDays+' días con dieta prevista. '+(x.scheduledDays?'El resto queda sin plan.':'Asigná los días que correspondan.');
   };
   const dietStart=field(editor,'Inicio',config.start,v=>{config.start=v;showCoverage()},'date'),dietEnd=field(editor,'Fin',config.end,v=>{config.end=v;showCoverage()},'date');
   for(const x of [dietStart,dietEnd]){x.oninput=x.onchange;x.setAttribute('aria-describedby',coverage.id);}
   const invalidDate=x=>!!x.validity?.badInput||!validDay(x.value);
   watch(dietStart,'Fecha de inicio válida',()=>invalidDate(dietStart));
   watch(dietEnd,'Período válido que incluya los días asignados',()=>invalidDate(dietEnd)||!invalidDate(dietStart)&&(calendarInvalid||(!ambiguousDays.size&&!!calendarCoverage?.missingWeekdays.length)));
   const maps=[],manual=new Set();
   for(let w=0;w<7;w++)maps.push(select(editor,labels[w],[['','Sin plan'],...d.days.map((x,i)=>[String(i),x.label])],'',v=>{
    if(v==='?'||!maps[w].isConnected||draft!==d||!panel.open)return;
    if(v!==''&&(!/^\d+$/.test(v)||!d.days[Number(v)]||(d.days[Number(v)].weekday!==null&&d.days[Number(v)].weekday!==w))){maps[w].value=ambiguousDays.has(w)?'?':config.dayMap[w]===null?'':String(config.dayMap[w]);return;}
    manual.add(w);ambiguousDays.delete(w);maps[w].querySelector('option[value="?"]')?.remove();
    config.dayMap[w]=v===''?null:Number(v);maps[w].value=v;showCoverage();
   }));
   for(const [w,m] of maps.entries())watch(m,labels[w]+' · confirmar asignación',()=>ambiguousDays.has(w));
   const firstAssignable=()=>maps.findIndex((_,w)=>d.days.some(day=>day.weekday===null||day.weekday===w));
   for(const [w,m] of maps.entries())watch(m,'Asignar al menos un día de dieta',()=>!ambiguousDays.size&&config.dayMap.every(i=>i===null)&&firstAssignable()===w);
   syncDayNames=(index,name)=>{for(const m of maps){const option=Array.from(m.options).find(o=>o.value===String(index));if(option)option.textContent=name;}};
   const allDays=d.days.length===1?button(editor,'Usar este día tipo los siete días',()=>{if(draft!==d||!panel.open||!allDays.isConnected||d.days[0].weekday!==null)return;config.dayMap.fill(0);for(let w=0;w<7;w++){manual.add(w);maps[w].querySelector('option[value="?"]')?.remove();maps[w].value='0'}ambiguousDays.clear();showCoverage()}):null;
   syncWeekdays=()=>{
    for(let w=0;w<7;w++){
     const m=maps[w],matches=d.days.flatMap((x,i)=>x.weekday===w?[i]:[]);
     for(const o of m.options)if(o.value!==''&&o.value!=='?'){const day=d.days[Number(o.value)];o.disabled=day.weekday!==null&&day.weekday!==w}
     if(manual.has(w)){
      const ix=config.dayMap[w];
      if(ix!==null&&d.days[ix].weekday!==null&&d.days[ix].weekday!==w){
       config.dayMap[w]=null;ambiguousDays.add(w);const placeholder=new Option('Revisá la asignación','?');placeholder.disabled=true;m.prepend(placeholder);m.value='?';
      }
      continue;
     }
     m.querySelector('option[value="?"]')?.remove();ambiguousDays.delete(w);
     config.dayMap[w]=matches.length===1?matches[0]:null;
     if(matches.length>1){const o=new Option('Elegí el día tipo','?');o.disabled=true;m.prepend(o);m.value='?';ambiguousDays.add(w)}
     else m.value=config.dayMap[w]===null?'':String(config.dayMap[w]);
    }
    if(allDays)allDays.hidden=d.days[0].weekday!==null;
    showCoverage();
   };
   editor.append(coverage);syncWeekdays();
  }
  const api={Gym,S:window.asiaSchedule829,T:window.asiaTraining102,R:window.asiaRunning1174,Sport:window.asiaSport1177};
  let scheduleRoutine=false;
  const routineConfig={name:d.name,start:'',end:'',objective:'',equipment:'',minutes:null,equipmentConfirmed:false};
  if(kind==='routine'){
   const l=n('label','Programar también en mi calendario (requiere calendario personal activo o período posterior al original)'),c=n('input');c.type='checkbox';l.prepend(c);editor.append(l);
   const fields=n('div');fields.hidden=true;editor.append(fields);c.onchange=()=>{scheduleRoutine=c.checked;fields.hidden=!c.checked};watch(c,'Programación: se requieren de 2 a 6 días de rutina',()=>scheduleRoutine&&(d.days.length<2||d.days.length>6));
   let programmeEdited=false;
   const programmeName=field(fields,'Nombre del programa',routineConfig.name,v=>{routineConfig.name=v;programmeEdited=true});
   programmeName.oninput=programmeName.onchange;watch(programmeName,'Nombre del programa (hasta 48 caracteres)',()=>scheduleRoutine&&!validName(programmeName.value,48));
   syncProgrammeName=v=>{if(!programmeEdited){routineConfig.name=v;programmeName.value=v;}};
   const startInput=liveField(fields,'Inicio',routineConfig.start,v=>routineConfig.start=v,'date'),endInput=liveField(fields,'Fin',routineConfig.end,v=>routineConfig.end=v,'date');watch(startInput,'Fecha de inicio válida, hoy o posterior',()=>scheduleRoutine&&(!validDay(startInput.value)||startInput.value<date()));watch(endInput,'Fecha de fin válida (período de hasta 52 semanas)',()=>scheduleRoutine&&(!validDay(endInput.value)||validDay(startInput.value)&&(endInput.value<startInput.value||Date.parse(endInput.value)-Date.parse(startInput.value)>363*86400000)));
   const objectiveInput=select(fields,'Objetivo',[['','Elegí'],...api.S.objectives.map(x=>[x,x])],'',v=>routineConfig.objective=v);watch(objectiveInput,'Objetivo del programa',()=>scheduleRoutine&&!api.S.objectives.includes(objectiveInput.value));
   const equipmentInput=select(fields,'Equipamiento',[['','Elegí'],...api.S.equipment.map(x=>[x,x])],'',v=>routineConfig.equipment=v);watch(equipmentInput,'Equipamiento del programa',()=>scheduleRoutine&&!api.S.equipment.includes(equipmentInput.value));
   const minutesInput=field(fields,'Tiempo disponible por sesión (minutos)',null,v=>routineConfig.minutes=v===''?null:Number(v),'number');watchQuantity(fields,minutesInput,'Tiempo disponible por sesión (30–120 min)',30,120,null,()=>false,()=>false,'',()=>scheduleRoutine);
   const eq=n('label','Confirmo que tengo el material de todos los ejercicios importados'),ec=n('input');ec.type='checkbox';ec.onchange=()=>routineConfig.equipmentConfirmed=ec.checked;eq.prepend(ec);fields.append(eq);watch(ec,'Confirmar material de los ejercicios',()=>scheduleRoutine&&!ec.checked);
  }
  const preview=n('details'),previewRows=n('div');preview.append(n('summary','Vista previa del borrador'),n('p','Resumen de los datos revisados. No confirma que el plan sea válido ni programa o guarda información. Las alternativas no son ingestas acumuladas.'),previewRows);
  let previewBasis=null;
  refreshSummary=()=>{if(draft!==d||!panel.open||!preview.open||!preview.isConnected)return;const lines=documentDraftSummary(d,{scheduleRoutine,routineConfig,config,ambiguousDays}),basis=JSON.stringify(lines);if(basis===previewBasis)return;previewRows.replaceChildren(...lines.map(line=>n('p',line)));previewBasis=basis;};
  preview.addEventListener('toggle',()=>{if(preview.open)refreshSummary();else{previewRows.replaceChildren();previewBasis=null;}});
  editor.append(preview);
  guide.refresh();
  const saveButton=button(editor,'Revisar y guardar',async()=>{if(busy||draft!==d||!panel.open||!saveButton.isConnected)return;busy=true;const mark=generation,revision=editRevision,basis=originDiary;try{current();check(originDiary===disk600,'Cambió el diario. Analizá nuevamente.');const reviewed=G.validateExtractedPlan(d);if(reviewedIssues.checked)reviewed.uncertainties=[];let proposal,next,operation;const additions=kind==='routine'?[...new Set(reviewed.days.flatMap(x=>x.sections.flatMap(s=>s.items.map(i=>i.name))))].filter(x=>!known.has(x)).map(x=>{check(newExercises.has(x),'Actualizá las fichas de ejercicios nuevos');return newExercises.get(x)}):[];
   if(kind==='diet'){check(!ambiguousDays.size,'Confirmá las asignaciones de dieta ambiguas antes de guardar.');const id='dietplan-'+crypto.randomUUID().replaceAll('-','');proposal=D.reviewDietPlan(data.importedDietV12,reviewed,{id,...config},date());next={...data,importedDietV12:D.applyDietPlan(data.importedDietV12,proposal,date(),{confirmed:true})};operation='documentDiet'}
   else if(scheduleRoutine){const id='prog-'+crypto.randomUUID().replaceAll('-','');proposal=G.reviewRoutineProgramme(data,reviewed,{id,...routineConfig},date(),api,{additions});next=G.applyRoutineProgramme(data,proposal,date(),api,{confirmed:true});operation='documentRoutineProgramme'}
   else{proposal=G.reviewNativeRoutines(data,reviewed,Gym,{additions});next=G.applyNativeRoutines(data,proposal,Gym,{confirmed:true});operation='documentRoutine'}
   if(!confirm(kind==='diet'?'¿Guardar el menú y calendario revisados sin cambiar tus objetivos?':scheduleRoutine?'¿Guardar las plantillas y programar '+proposal.view.dates.length+' sesiones desde '+proposal.view.programme.start+' hasta '+proposal.view.programme.end+'?':'¿Guardar las nuevas plantillas Gym sin modificar las existentes?'))return;
   await save(operation,proposal,next,()=>mark===generation&&revision===editRevision&&draft===d&&panel.open&&basis===disk600);if(mark===generation){reset();status.textContent='Guardado local verificado. La sincronización se realiza por separado.'}window.asiaImportedDietRefresh?.();refresh();
  }catch(e){if(mark===generation)status.textContent=e.message||'No se pudo guardar.'}finally{busy=false}});
 }
}
mount('diet',document.getElementById('diet'));mount('routine',document.getElementById('training'));
const host=document.getElementById('diet');if(!host)return;
const panel=n('details'),content=n('div'),status=n('p'),dateInput=n('input'),nav=n('div');panel.id='importedDietTrackingV12';panel.className='card sectionfold';dateInput.type='date';dateInput.min='1900-01-01';dateInput.max='2199-12-31';dateInput.value=date();dateInput.setAttribute('aria-label','Fecha del seguimiento de dieta');status.setAttribute('role','status');
let viewRevision=0,mealEditRevision=0;
for(const event of ['input','change'])content.addEventListener(event,()=>mealEditRevision++,true);
window.addEventListener('pagehide',()=>viewRevision++);
const validDay=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>=dateInput.min&&d<=dateInput.max&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const changeDay=d=>{if(!validDay(d))return;dateInput.value=d;status.textContent='';render()};
function shiftDay(offset){if(!validDay(dateInput.value))return;changeDay(new Date(Date.parse(dateInput.value)+offset*86400000).toISOString().slice(0,10))}
const prev=button(nav,'Día anterior',()=>shiftDay(-1));
nav.append(dateInput);
const next=button(nav,'Día siguiente',()=>shiftDay(1)),todayButton=button(nav,'Hoy',()=>changeDay(date()));
function updateNavigation(){const valid=validDay(dateInput.value);prev.disabled=!valid||dateInput.value===dateInput.min;next.disabled=!valid||dateInput.value===dateInput.max;todayButton.disabled=dateInput.value===date();}
panel.append(n('summary','Mi dieta importada · seguimiento'),nav,content,status);host.append(panel);updateNavigation();
function render(){
 viewRevision++;content.replaceChildren();updateNavigation();try{current();check(validDay(dateInput.value),'Elegí una fecha válida.');const today=date(),d=D.dietDay(data.importedDietV12,dateInput.value);if(!d){content.append(n('p','No hay dieta importada para esta fecha.'));return}
 content.append(n('h3',d.name));if(d.label)content.append(n('p',d.label));if(d.notes)content.append(n('p',d.notes));

 const shopping=n('div');shopping.hidden=true;
 const shoppingButton=button(content,'Preparar lista de compras de mi dieta',()=>{
  try{
   current();if(!panel.open||!shopping.isConnected||dateInput.value!==d.day)throw Error('Volvé a abrir la dieta.');
   const M=window.asiaNutritionMenu;check(M&&typeof M.shoppingPeriodV12==='function','Selector de compras no disponible.');
   shopping.hidden=false;shoppingButton.setAttribute('aria-expanded','true');shopping.replaceChildren(n('h4','¿Para qué período?'));
   const period=n('select');period.setAttribute('aria-label','Período de compras de mi dieta');
   period.append(new Option('Hoy','today'),new Option('Esta semana (lunes a domingo)','week'),new Option('Próximos 7 días','next7'),new Option('Fechas personalizadas','custom'));
   const custom=n('div'),from=n('input'),to=n('input');from.type=to.type='date';from.value=to.value=today;
   from.setAttribute('aria-label','Desde');to.setAttribute('aria-label','Hasta');custom.append(n('span','Desde'),from,n('span','Hasta'),to);custom.hidden=true;
   const fields=n('div'),result=n('div');let review=null,picks=[];
   const clear=()=>result.replaceChildren();
   const validView=()=>{current();check(panel.open&&shopping.isConnected&&!shopping.hidden&&dateInput.value===d.day,'Volvé a abrir la dieta.');};
   function rebuild(){
    clear();fields.replaceChildren();review=null;picks=[];custom.hidden=period.value!=='custom';
    validView();const dates=M.shoppingPeriodV12(date(),period.value,from.value,to.value);
    review=D.reviewDietShoppingV12(data.importedDietV12,dates[0],dates.at(-1));
    fields.append(n('p','Se usan los días de tu dieta guardada. Elegí las alternativas; las comidas sin alternativa se proponen según tu plan.'));
    for(const planned of review.days){
     fields.append(n('h5',planned.day+(planned.name?' · '+planned.name:'')));
     if(!planned.meals.length){fields.append(n('p','Sin dieta prevista; no se incluye.'));continue}
     for(const meal of planned.meals){
      const box=n('div');box.append(n('p',meal.label));
      const sel=n('select');sel.setAttribute('aria-label',planned.day+' · '+meal.label);
      sel.append(new Option('Elegí alternativa',''),...meal.alternatives.map((a,i)=>new Option(a.label+' · '+a.items.map(x=>x.name+' ('+(x.quantity??'cantidad no indicada')+')').join(' + '),String(i))),new Option('No comprar para esta comida','skip'));
      if(meal.alternatives.length===1)sel.value='0';sel.onchange=clear;box.append(sel);fields.append(box);picks.push({day:planned.day,meal:meal.index,sel});
     }
    }
   }
   const redraw=()=>{try{rebuild()}catch(e){status.textContent=e.message}};
   period.onchange=redraw;from.onchange=redraw;to.onchange=redraw;shopping.append(period,custom,fields);
   button(shopping,'Generar lista',()=>{
    clear();try{
     validView();check(review&&picks.every(x=>x.sel.value!==''),'Elegí todas las alternativas o excluí las comidas.');
     const dates=M.shoppingPeriodV12(date(),period.value,from.value,to.value);
     check(review.from===dates[0]&&review.to===dates.at(-1),'Cambió el período; volvé a elegirlo.');
     const draft=D.buildDietShoppingV12(data.importedDietV12,review,picks.map(x=>({day:x.day,meal:x.meal,choice:x.sel.value==='skip'?null:Number(x.sel.value)})));
     result.append(n('h4','Lista de compras · borrador'),n('p','Revisá los totales antes de comprar. Solo se suman nombres idénticos y unidades explícitas compatibles; no se supone equivalencia entre alimentos crudos y cocidos, ni se registran ingestas.'));
     if(draft.noPlanDays.length)result.append(n('p','Días sin dieta: '+draft.noPlanDays.join(', ')));
     if(draft.omittedMeals.length)result.append(n('p','Comidas excluidas: '+draft.omittedMeals.length));
     function checkRow(labelText){const label=n('label'),box=n('input');box.type='checkbox';box.style.width='auto';label.append(box,document.createTextNode(' '+labelText));const line=n('p');line.append(label);return line}
     if(draft.grouped.length)result.append(n('h5','Totales para revisar'));
     for(const item of draft.grouped){
      result.append(checkRow(item.name+' · '+item.amount.toLocaleString('es-UY',{maximumFractionDigits:3})+' '+item.unit));
      const detail=n('details');detail.append(n('summary','Ver cantidades originales'),...item.sources.map(x=>n('p',x.day+' · '+x.meal+' · '+x.quantity)));result.append(detail);
     }
     if(draft.unresolved.length)result.append(n('h5','Cantidades a revisar por separado'));
     for(const item of draft.unresolved)result.append(checkRow(item.name+' · '+(item.quantity??'cantidad no indicada')+' · '+item.day+' · '+item.meal));
     status.textContent='Lista preparada. No se modificó la dieta.';
    }catch(e){status.textContent=e.message}
   });
   shopping.append(result);button(shopping,'Cerrar lista de compras',()=>{shopping.replaceChildren();shopping.hidden=true;shoppingButton.setAttribute('aria-expanded','false');shoppingButton.focus();});rebuild();
  }catch(e){status.textContent=e.message}
 });
 shoppingButton.setAttribute('aria-expanded','false');content.append(shopping);

 for(const meal of d.meals){const box=n('div');box.append(n('h4',meal.label));for(const [i,a] of meal.alternatives.entries())box.append(n('p',a.label+': '+a.items.map(x=>x.name+' · '+(x.quantity??'cantidad no indicada')).join(' + ')));
 if(d.day<=today){
  let choice=meal.log?.choice??(meal.alternatives.length===1?0:null),state=meal.log?.status??'';
  const choiceInput=select(box,'Alternativa consumida',[['','Elegí la alternativa'],...meal.alternatives.map((a,i)=>[String(i),a.label])],choice===null?'':String(choice),v=>{choice=v===''?null:Number(v);updateMeal()});
  select(box,'¿Cómo fue esta comida?',[['','Elegí un estado'],...Object.entries(statusLabels)],state,v=>{state=v;updateMeal()});
  const saveMeal=button(box,meal.log?'Actualizar registro':'Registrar cumplimiento',async()=>{
   if(busy||!panel.open||!box.isConnected||dateInput.value!==d.day)return;busy=true;
   const view=viewRevision,edit=mealEditRevision,basis=disk600;
   const sameView=()=>panel.open&&view===viewRevision&&box.isConnected&&dateInput.value===d.day;
   try{current();const b=D.validateDietPlanBook(data.importedDietV12),entry=D.reviewDietMealEntry(meal,d.planId,d.day,choice,state),nextBook=D.recordDietMeal(b,entry,date(),{confirmed:true}),p={basis:JSON.stringify(b),entry,view:D.dietDay(nextBook,d.day)};
    await save('documentDietLog',p,{...data,importedDietV12:nextBook},()=>sameView()&&edit===mealEditRevision&&basis===disk600);
    if(sameView()){status.textContent='Cumplimiento guardado. No se registró una ingesta automáticamente.';render()}
   }catch(e){if(sameView())status.textContent=e.message}finally{busy=false}
  });
  function updateMeal(){choiceInput.disabled=state==='skipped';try{D.reviewDietMealEntry(meal,d.planId,d.day,choice,state);saveMeal.disabled=false}catch{saveMeal.disabled=true}}
  updateMeal();
 }else box.append(n('p','Comida prevista. Podrás registrar lo realizado cuando llegue el día.'));
 if(meal.log){
   const chosen=meal.log.choice===null?null:meal.alternatives[meal.log.choice];
   box.append(n('p','Registrado: '+statusLabels[meal.log.status]+(chosen?' · '+chosen.label:'')));
  }else if(d.day<=today)box.append(n('p','Sin registrar'));
  content.append(box)
 }
 if(d.day<=today){const r=D.dietAdherence(data.importedDietV12,d.day,d.day,today);content.append(n('p','Registradas: '+r.recorded+'/'+r.scheduled+' · Cumplidas: '+r.followed+' · Parciales: '+r.partial+' · No realizadas: '+r.skipped+' · Sin registrar: '+r.unrecorded),n('p','Las comidas sin registrar no se consideran incumplidas. El seguimiento no registra calorías automáticamente.'))}
 }catch(e){status.textContent=e.message}}
 dateInput.onchange=()=>{status.textContent='';render()};panel.addEventListener('toggle',()=>{viewRevision++;if(panel.open)render()});window.asiaImportedDietRefresh=()=>{if(panel.open)render()};
})();
