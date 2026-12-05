// Candidate-only changes. No writes to original V10.6; preserve recorded snapshots.
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {inspectHydrationRecordV12} from '../src/metele-nutrition-history-inventory-v12.mjs';
const changes={
  "v42.js": [
    ["window.asiaNutritionDay871=nutritionDay871;","window.asiaNutritionDay871=nutritionDay871;window.asiaNutritionConfigurationV12=()=>({configured:window.asiaExtras830.configuredNutritionV12(data.settings),reference:data.settings?.goals101?.version===1,explicitEnergy:Object.hasOwn(data.settings||{},'coachKcal50'),explicitProtein:Object.hasOwn(data.settings||{},'coachProtein50')});"],
    [
      "const g=goals||{},calories=",
      "const configured=window.asiaExtras830.configuredNutritionV12(data.settings),g=goals||{},calories="
    ],
    [
      "compare:mode==='today'||mode==='reference'",
      "compare:configured&&(mode==='today'||mode==='reference')"
    ],
    [
      "put('dietGoalLabel871',label);",
      "put('dietGoalLabel871',!window.asiaExtras830.configuredNutritionV12(data.settings)&&n.mode==='today'?'Sin metas nutricionales configuradas · registro de ingesta':label);"
    ],
    [
      "stepGoal=num(data.settings?.stepsGoal42)?data.settings.stepsGoal42:8000",
      "stepGoal=window.asiaExtras830.configuredStepsV12(data.settings)?(num(data.settings?.stepsGoal42)?data.settings.stepsGoal42:8000):null"
    ],
    [
      "stepRecord.source+' · objetivo '+show(stepGoal)",
      "stepRecord.source+(stepGoal===null?' · sin objetivo configurado':' · objetivo '+show(stepGoal))"
    ],
    [
      "put('homeKcalGoal600','Meta vigente: '+show(goals.calories)+' kcal');put('homeProteinGoal600','Meta vigente: '+show(goals.protein)+' g');",
      "put('homeKcalGoal600',window.asiaExtras830.configuredNutritionV12(data.settings)&&nutrition.compare?'Meta vigente: '+show(goals.calories)+' kcal':'Sin meta aplicable');put('homeProteinGoal600',window.asiaExtras830.configuredNutritionV12(data.settings)&&nutrition.compare?'Meta vigente: '+show(goals.protein)+' g':'Sin meta aplicable');"
    ],
    [
      "(num(v)?Math.min(100,Math.max(0,v/goal*100)):0)",
      "(num(v)&&num(goal)&&goal>0?Math.min(100,Math.max(0,v/goal*100)):0)"
    ],
    [
      "put('homeAdvice42',vac(d)?",
      "put('homeAdvice42',!window.asiaExtras830.configuredNutritionV12(data.settings)?'Registrá tu ingesta real; podés configurar tus metas cuando quieras.':vac(d)?"
    ],
    [
      "$42('stepGoal42').value=stepGoal;",
      "$42('stepGoal42').value=stepGoal??'';"
    ]
  ],
  "nutrition103.js": [
    [
      "previousCalories:goals.calories,previousProtein:goals.protein",
      "previousCalories:x.configuredNutritionV12(settings)?goals.calories:null,previousProtein:x.configuredNutritionV12(settings)?goals.protein:null"
    ],
    [
      "value:initial.calories",
      "value:x.configuredNutritionV12(data.settings)?initial.calories:''"
    ],
    [
      "value:initial.protein",
      "value:x.configuredNutritionV12(data.settings)?initial.protein:''"
    ],
    [
      "value:60",
      "value:x.configuredNutritionV12(data.settings)?60:''"
    ],
    [
      "value:(initial.mealShares103||[10,35,20,35])[i]",
      "value:initial.mealShares103?.[i]??(x.configuredNutritionV12(data.settings)?[10,35,20,35][i]:'')"
    ],
    [
      "make('p',`${g.calories} kcal · ${g.protein} g proteína`)",
      "make('p',x.configuredNutritionV12(data.settings)?`${g.calories} kcal · ${g.protein} g proteína`:'Todavía no configuraste objetivos nutricionales.')"
    ],
    [
      "JSON.stringify([c.st,g.calories,g.protein,date()])",
      "JSON.stringify([c.st,g.calories,g.protein,x.configuredNutritionV12(data.settings),date()])"
    ],
    [
      "${before.calories} → ${p.calories} kcal; ${before.protein} → ${p.protein} g de proteína",
      "${x.configuredNutritionV12(data.settings)?before.calories+' → ':''}${p.calories} kcal; ${x.configuredNutritionV12(data.settings)?before.protein+' → ':''}${p.protein} g de proteína"
    ],
    [
      "${h.previousCalories} → ${p.calories} kcal; ${h.previousProtein} → ${p.protein} g proteína",
      "${h.previousCalories===null?'Sin meta anterior; ':h.previousCalories+' → '}${p.calories} kcal; ${h.previousProtein===null?'':h.previousProtein+' → '}${p.protein} g proteína"
    ]
  ],
  "nutrition817.js": [
    [
      "const api={compose92,",
      "function closeWithoutTarget(record,form){const t=total(record?.foods52??[]),official=saved(record);if(t.kcal===null||t.protein===null||!same(official,t)||!same(official,form)||official.intakeComplete!==form.intakeComplete)throw Error('Revisá que el detalle y los totales guardados coincidan.');const old=snapshot(record);if(old)return {already:true,patch:null,goals:old};if(official.intakeComplete&&record?.ad===''&&record?.nutritionGoal880==null)return {already:true,patch:null,goals:null};return {already:false,goals:null,patch:{intakeComplete:true,ad:'',nutritionGoal880:null}};}\nconst api={closeWithoutTarget,compose92,"
    ]
  ],
  "nutrition52.js": [
    ["el('plate880').onchange=()=>{const root=el('platePortions880');root.replaceChildren();const i=el('plate880').value;if(i==='')return;const plate=plates880[Number(i)];const d=selected(),m=meal880;const inputs=[],guide=guide880(plate,d,m);root.append(node('p',guide.message),node('p','Ajustá a lo que comiste (0 = no comí).'));for(const [id,q] of guide.rows){const row=node('div'),label=node('label',food880[id].name.replace(/ \\(ml\\)$/,'')+' · '+(food880[id].unit||'g')),n=node('input');n.type='number';n.min='0';n.max='2000';n.step='any';n.inputMode='decimal';n.value=q;n.id='portion880-'+id;label.htmlFor=n.id;row.append(label,n);root.append(row);inputs.push([id,n]);}const sum=node('p');const update=()=>{try{const a=inputs.flatMap(([id,n])=>Number(n.value)>0?[entry880(id,Number(n.value))]:[]);const t=rules817.total(a);sum.textContent=fmt(t.kcal)+' kcal · '+fmt(t.protein)+' g proteína'+macroText901(t)+' (sin aceite ni extras)';}catch(e){sum.textContent=e.message;}};inputs.forEach(([,n])=>n.oninput=update);root.append(sum,btn('Guardar cantidades',()=>tryMeal880(()=>{if(d!==selected()||m!==meal880)throw Error('Cambió la comida o fecha. Elegí nuevamente el plato.');if(inputs.some(([,n])=>n.value===''||!num(Number(n.value),0,2000)))throw Error('Revisá todas las cantidades.');const rows=inputs.flatMap(([id,n])=>Number(n.value)>0?[entry880(id,Number(n.value))]:[]);if(!rows.length)throw Error('No hay cantidades para registrar.');if(saveRows880([...raw817(),...rows])){root.replaceChildren();el('plate880').value='';}})));update();};",
     "el('plate880').onchange=()=>{const root=el('platePortions880');root.replaceChildren();const i=el('plate880').value;if(i==='')return;const plate=plates880[Number(i)];const d=selected(),m=meal880;const inputs=[],guide=guide880(plate,d,m);root.append(node('p',guide.message),node('p','Ajustá a lo que comiste (0 = no comí).'));for(const [id,q] of guide.rows){const row=node('div'),label=node('label',food880[id].name.replace(/ \\(ml\\)$/,'')+' · '+(food880[id].unit||'g')),n=node('input');n.type='number';n.min='0';n.max='2000';n.step='any';n.inputMode='decimal';n.value=q;n.id='portion880-'+id;label.htmlFor=n.id;row.append(label,n);root.append(row);inputs.push([id,n]);}const sum=node('p');const current=()=>root.contains(sum)&&el('plate880').value===i&&d===selected()&&m===meal880;const checkedRows=()=>{if(inputs.some(([,n])=>n.validity.badInput||n.value===''||!num(Number(n.value),0,2000)))throw Error('Revisá todas las cantidades.');return inputs.flatMap(([id,n])=>Number(n.value)>0?[entry880(id,Number(n.value))]:[])};const update=()=>{if(!current())return;save.disabled=true;try{const a=checkedRows();save.disabled=!a.length;const t=rules817.total(a);sum.textContent=fmt(t.kcal)+' kcal · '+fmt(t.protein)+' g proteína'+macroText901(t)+' (sin aceite ni extras)';}catch(e){sum.textContent=e.message;}};inputs.forEach(([,n])=>n.oninput=update);const save=btn('Guardar cantidades',()=>tryMeal880(()=>{if(!current())throw Error('Cambió la revisión, comida o fecha. Elegí nuevamente el plato.');const rows=checkedRows();if(!rows.length)throw Error('No hay cantidades para registrar.');if(saveRows880([...raw817(),...rows])){root.replaceChildren();el('plate880').value='';}}));root.append(sum,save);update();};"],
    [
      "for(const [i,r] of composeDraft92.rows.entries()){const f=lookup889(r.id),div=node('div');",
      "const draft=composeDraft92;for(const [i,r] of draft.rows.entries()){const f=lookup889(r.id),div=node('div');const currentRow=()=>composeDraft92===draft&&draft.rows[i]===r&&root.contains(div);"
    ],
    [
      "input.oninput=()=>{r[key]=input.value;composeTotals92();};",
      "input.oninput=()=>{if(!currentRow())return;r[key]=input.value;composeTotals92();};"
    ],
    [
      "btn('Quitar alimento',()=>{composeDraft92.rows.splice(i,1);if(!composeDraft92.rows.length)composeDraft92=null;composeRender92();composeSearch92();})",
      "btn('Quitar alimento',()=>{if(!currentRow())return;draft.rows.splice(i,1);if(!draft.rows.length)composeDraft92=null;composeRender92();composeSearch92();})"
    ],
    [
      "el('addFood880').disabled=!f;let preview='Ingresá lo que comiste.';if(f&&el('qty880').value!==''){try{const x=entry880(f.id,q);preview=fmt(x.kcal)+' kcal · '+fmt(x.protein)+' g proteína'+macroText901(x);}catch(e){preview=e.message;}}el('foodPreview880').textContent=preview;",
      "const quantity=el('qty880');el('addFood880').disabled=true;let preview='Ingresá lo que comiste.';if(quantity.validity.badInput)preview='Ingresá una cantidad válida.';else if(f&&quantity.value!==''){try{const x=entry880(f.id,q);preview=fmt(x.kcal)+' kcal · '+fmt(x.protein)+' g proteína'+macroText901(x);el('addFood880').disabled=false;}catch(e){preview=e.message;}}el('foodPreview880').textContent=preview;"
    ],
    [
      "historyDraft903={day:selected(),meal:meal880,from:at,rows:structuredClone(rows)};review903.hidden=false;",
      "historyDraft903={day:selected(),meal:meal880,from:at,rows:structuredClone(rows)};const draft=historyDraft903;review903.hidden=false;"
    ],
    [
      "const scaled=()=>controls.filter(c=>c.check.checked).map(({x,amount})=>{const factor=Number(amount.value);if(!num(factor,.01,10))throw Error('Revisá el multiplicador de cada porción (0,01–10).');const r={...x,meal830:historyDraft903.meal,",
      "const scaled=()=>controls.filter(c=>c.check.checked).map(({x,amount})=>{const factor=Number(amount.value);if(amount.validity.badInput||!num(factor,.01,10))throw Error('Revisá el multiplicador de cada porción (0,01–10).');const r={...x,meal830:draft.meal,"
    ],
    [
      "const update=()=>{try{const a=scaled();const t=rules817.total(a);total.textContent=",
      "const update=()=>{if(historyDraft903!==draft)return;save.disabled=true;try{const a=scaled();const t=rules817.total(a);save.disabled=!a.length;total.textContent="
    ],
    [
      "if(!historyDraft903||historyDraft903.day!==selected()||historyDraft903.meal!==meal880)throw Error('Cambió la fecha o comida. Volvé al destino original o descartá la revisión.');",
      "if(historyDraft903!==draft||draft.day!==selected()||draft.meal!==meal880)throw Error('Cambió la revisión, fecha o comida. Volvé al destino original o descartá la revisión.');"
    ],
    [
      "review903.append(total,save,btn('Descartar revisión',discardHistory903),message);",
      "review903.append(total,save,btn('Descartar revisión',()=>{if(historyDraft903===draft)discardHistory903();}),message);"
    ],
    [
      "water.id='water52';water.innerHTML=",
      "water.id='water52';water.open=true;water.innerHTML="
    ],
    [
      "id=\"waterToday880\">Hoy</button></div>",
      "id=\"waterToday880\">Hoy</button><button class=\"secondary\" type=\"button\" id=\"waterDiaryDateV12\">Usar fecha del diario</button></div>"
    ],
    [
      "el('waterDate52').onchange=changeWater880;",
      "el('waterDiaryDateV12').onclick=()=>{const d=selected();if(!dayOK(d)||d>date())return waterMessage880('Elegí una fecha válida en el diario.');el('waterDate52').value=d;changeWater880();};el('waterDate52').onchange=changeWater880;"
    ],
    [
      "function renderWater880(){el('waterDate52').max=date();const r=data.diet[waterDay880]||{},v=r.water52;el('waterTotal52').textContent=num(v,0,10000)?fmt(v)+' ml':'—';",
      "function renderWater880(){el('waterDate52').max=date();const validDate=dayOK(waterDay880)&&waterDay880<=date(),raw=validDate?data.diet[waterDay880]:undefined,r=raw||{},v=r.water52,inspection=inspectHydrationRecordV12(raw,validDate&&Object.hasOwn(data.diet,waterDay880)),known=inspection.registeredMl!==null,review=inspection.status==='review-required',label=validDate?(waterDay880===date()?'Hoy':waterDay880):'Fecha inválida';el('water52').querySelector('summary').textContent='Hidratación · '+label+(validDate?' · '+(review?(known?fmt(v)+' ml · Revisar historial':'Revisar registro'):known?fmt(v)+' ml':'Sin registro'):'');el('waterTotal52').textContent=known?fmt(v)+' ml':'—';for(const id of ['water100880','water25052','water50052','waterAdd880','waterSub880','waterSave52','waterClear52','waterValue52'])el(id).disabled=!validDate||review;if(!validDate||review){for(const id of ['waterMinus100880','waterMinus250880','waterMinus500880'])el(id).disabled=true;const root=el('waterHistory880');root.replaceChildren();if(review){root.append(node('p','El registro necesita revisión. Los datos se conservan sin cambios; no se permite editar ni reemplazar el historial desde esta vista.'));waterMessage880('Historial pendiente de revisión.');}else waterMessage880('Elegí una fecha válida, no futura.');return;}if(el('waterStatus880').textContent==='Historial pendiente de revisión.')waterMessage880('');el('waterClear52').disabled=!known;for(const [id,n] of [['water100880',100],['water25052',250],['water50052',500]])el(id).disabled=(known?inspection.registeredMl:0)+n>10000;"
    ],
    [
      "menuBox.replaceChildren();if(!dayOK(d)",
      "menuBox.replaceChildren();if(data.settings?.goals101?.version!==1)return;if(!dayOK(d)"
    ],
    [
      "function budget889(){const d=selected();if(d!==date()",
      "function budget889(){const d=selected();if(!window.asiaExtras830.configuredNutritionV12(data.settings)||d!==date()"
    ],
    [
      "const historic=goalSnapshot880(r),g=historic||window.asiaGoals50?.()",
      "const historic=goalSnapshot880(r),g=historic||window.asiaGoals50?.()"
    ],
    [
      "root.replaceChildren();if(!t)return;const a=node('p',meal880+",
      "root.replaceChildren();if(!historic&&!window.asiaExtras830.configuredNutritionV12(data.settings)){root.append(node('p','Sin objetivo nutricional configurado. Registrá tus cantidades reales.'));return;}if(!t)return;const a=node('p',meal880+"
    ],
    [
      "const ref=plate[1];if(d!==date()",
      "const ref=plate[1];if(!window.asiaExtras830.configuredNutritionV12(data.settings)||d!==date()"
    ],
    [
      "return rules817.classify(r,g,Boolean(window.asiaVacation44?.(d)))",
      "return rules817.classify(r,window.asiaExtras830.configuredNutritionV12(data.settings)?g:null,Boolean(data.settings?.goals101?.version===1&&window.asiaVacation44?.(d)))"
    ],
    [
      "raw817();const result=rules817.close(r,form817(),d===date()?g:{calories:g.calories,protein:g.protein},Boolean(window.asiaVacation44?.(d)));",
      "raw817();const configured=window.asiaExtras830.configuredNutritionV12(data.settings);const result=configured?rules817.close(r,form817(),d===date()?g:{calories:g.calories,protein:g.protein},Boolean(data.settings?.goals101?.version===1&&window.asiaVacation44?.(d))):rules817.closeWithoutTarget(r,form817());"
    ],
    [
      "if(!confirm(historical+'¿Registraste todo lo que comiste, incluyendo bebidas, aceite y extras? Se evalúa con '+g.calories+' kcal / '+g.protein+' g.'))return;",
      "if(!confirm((configured?historical:'')+'¿Registraste todo lo que comiste, incluyendo bebidas, aceite y extras? '+(configured?'Se evalúa con '+g.calories+' kcal / '+g.protein+' g.':'Se guardará como completo, sin evaluación ni metas inventadas.')+(d===date()&&!Object.hasOwn(r,'waterHistory880')&&(!Object.hasOwn(r,'water52')||r.water52===null)?'\\n\\nTodavía no registraste agua hoy. Podés hacerlo en Hidratación o cerrar el día igualmente.':'')))return;"
    ],
    [
      "mealMsg880('Día cerrado y cumplimiento guardado.');",
      "mealMsg880(configured?'Día cerrado y cumplimiento guardado.':'Día cerrado sin evaluación de metas.');"
    ]
  ],
  "coach.js": [
    [
      "el('coachGoals50').textContent=`${g.calories} kcal · ${g.protein} g · ${g.steps} pasos`;",
      "el('coachGoals50').textContent=(window.asiaExtras830.configuredNutritionV12(data.settings)?`${g.calories} kcal · ${g.protein} g`:'Sin metas nutricionales')+' · '+(window.asiaExtras830.configuredStepsV12(data.settings)?g.steps+' pasos':'Sin objetivo de pasos');"
    ],
    [
      "el('coachDiet50').textContent=vacation(date())?",
      "el('coachDiet50').textContent=!window.asiaExtras830.configuredNutritionV12(data.settings)?'Configurá tus propios objetivos antes de evaluar tu ingesta.':vacation(date())?"
    ]
  ],
  "coach89.js": [
    [
      "const stall=window.asiaProgress818?.stall887?.(data,now,72) || null;",
      "const historical=window.asiaSchedule829.referenceAt(now,data.settings),stall=historical?window.asiaProgress818?.stall887?.(data,now,72)||null:null;const currentGoals=window.asiaGoals50(),personalGoals={...currentGoals,...(!window.asiaExtras830.configuredNutritionV12(data.settings)?{calories:null,protein:null}:{}),...(!window.asiaExtras830.configuredStepsV12(data.settings)?{steps:null}:{})};"
    ],
    [
      "goals:window.asiaGoals50(),slot",
      "goals:personalGoals,slot"
    ],
    [
      "trajectory:window.asiaProgress818?.trajectory887(data.body,now),stall",
      "trajectory:historical?window.asiaProgress818?.trajectory887(data.body,now):null,stall"
    ]
  ]
};
export function patchPersonalNutritionV12(web){for(const [n,rows] of Object.entries(changes)){const path=web+'/diary/'+n;let source=readFileSync(path,'utf8');for(const [a,b] of rows){if(source.split(a).length!==2)throw Error('Marcador nutrición '+n+': '+a.slice(0,100));source=source.replace(a,()=>b)}if(n==='nutrition52.js'){const marker='function renderWater880(){';if(source.split(marker).length!==2)throw Error('Marcador lectura hidratación');source=source.replace(marker,()=>inspectHydrationRecordV12.toString()+'\n'+marker);}writeFileSync(path,source);execFileSync(process.execPath,['--check',path],{stdio:'inherit'});}}
