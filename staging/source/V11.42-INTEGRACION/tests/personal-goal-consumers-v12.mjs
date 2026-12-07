import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
const changes={
 "progress818.js": [
  [
   "const report=windowReport(data,start,end),adherence=",
   "const reference=data.settings?.goals101?.version===1,report=windowReport(data,start,end),adherence="
  ],
  [
   "v=vac887(d),inPlan=d>=prep887&&d<trip887;",
   "v=reference&&vac887(d),inPlan=d>=prep887&&d<trip887;"
  ],
  [
   "if(v)vacation++;else if(!inPlan)outside++;else{eligible++;",
   "if(!reference){const status=globalThis.asiaPersonalGoalPolicyV12.historicNutrition(r,core105);if(status){eligible++;adherence[status]++;historicalGoals++;}else if(['yes','partial','no'].includes(r.ad)){eligible++;legacy[r.ad]++;}else outside++;}else if(v)vacation++;else if(!inPlan)outside++;else{eligible++;"
  ]
 ],
 "simulator825.js": [
  [
   "Explorá escenarios hipotéticos hacia los 72 kg.",
   "Explorá escenarios hipotéticos de descenso hacia tu propia meta de peso."
  ],
  [
   "const today=date();if(initialDay!==today){const end=PLAN_END>=today&&diff(PLAN_END,today)<=180?PLAN_END:add(today,30);",
   "const today=date(),p=root.asiaPersonalGoalPolicyV12.policy(data.settings,root.asiaGoals101.validate,today),stamp=JSON.stringify([today,p.weight]);if(initialDay!==stamp){const deadline=p.weight?.deadline,end=deadline&&deadline>=today&&diff(deadline,today)<=180?deadline:add(today,30);"
  ],
  [
   "initialDay=today;invalidate();",
   "initialDay=stamp;invalidate();"
  ],
  [
   "g=root.asiaGoals50?.();",
   "p=root.asiaPersonalGoalPolicyV12.policy(data.settings,root.asiaGoals101.validate,today),g=root.asiaExtras830.configuredNutritionV12(data.settings)?root.asiaGoals50?.():null;"
  ],
  [
   "return {today,h,g};",
   "el('simRun825').disabled=!p.weight;return {today,h,g,p};"
  ],
  [
   "function chart(out,h,r,today){",
   "function chart(out,h,r,today,goal){"
  ],
  [
   "Math.min(...points.map(p=>p.kg),PLAN_GOAL)-.2,hi=Math.max(...points.map(p=>p.kg),PLAN_GOAL)+.2",
   "Math.min(...points.map(p=>p.kg),goal)-.2,hi=Math.max(...points.map(p=>p.kg),goal)+.2"
  ],
  [
   "{today,h}=s,out=el('simResult825');",
   "{today,h,p}=s,out=el('simResult825');"
  ],
  [
   "signature=null;if(!h.anchor||h.age>7)",
   "signature=null;if(!p.weight){el('simStatus825').textContent='Elegí una meta principal de peso con un valor en kg. No se usa una meta de referencia.';return;}if(!h.anchor||h.age>7)"
  ],
  [
   "try{const phase=root.asiaPlanner820?.phase,r=simulate({today,end:el('simEnd825').value,weight:h.anchor.kg,",
   "if(h.anchor.kg<p.weight.kg&&!p.legacyScenario){el('simStatus825').textContent='Este simulador solo representa descenso o mantenimiento, no aumento de peso.';return;}try{const phase=p.legacyScenario?root.asiaPlanner820?.phase:()=> 'active',r=simulate({today,end:el('simEnd825').value,weight:h.anchor.kg,goal:p.weight.kg,"
  ],
  [
   "if(h.anchor.kg<=PLAN_GOAL)",
   "if(h.anchor.kg<=p.weight.kg)"
  ],
  [
   "chart(out,h,r,today);",
   "if(!p.legacyScenario)out.append(make('p','Escenario matemático: todos los días cuentan. Aún no incorpora tu calendario personal ni vacaciones.','tiny'));chart(out,h,r,today,p.weight.kg);"
  ],
  [
   "el('simStatus825').textContent='Elegí los supuestos y simulá. No se guardan cambios.';",
   "el('simStatus825').textContent=root.asiaPersonalGoalPolicyV12.policy(data.settings,root.asiaGoals101.validate,date()).weight?'Elegí los supuestos y simulá. No se guardan cambios.':'Elegí una meta principal de peso en kg para simular.';"
  ]
 ],
 "features896.js": [
  ["return events.sort((a,b)=>b.date.localeCompare(a.date));}",
   "// MET-019: extend the existing timeline with validated native activity records.\n const book=root.asiaExtras830?.goals101;\n if(typeof book==='function'&&day(today)){\n  let goals;try{goals=book(data.settings?.goals101)}catch{}\n  if(goals&&root.asiaRunning1174&&data.running1174!==undefined){\n   let runs;try{runs=Object.values(root.asiaRunning1174.validate(data.running1174,goals).sessions).filter(r=>r.day<=today).sort((a,b)=>(a.day+a.time).localeCompare(b.day+b.time))}catch{}\n   if(runs){\n    for(const n of [1,10,25,50])addEvent(runs[n-1]?.day,n===1?'Primera carrera registrada':n+' carreras registradas','Running · sin racha obligatoria');\n    let total=0;const targets=[10,50,100,250];for(const r of runs){total+=r.distanceM;while(targets.length&&total>=targets[0]*1000){const km=targets.shift();addEvent(r.day,km+' km acumulados','Running · distancia registrada');}}\n   }\n  }\n  if(goals&&root.asiaSport1177&&data.sport1177!==undefined){\n   let s;try{s=root.asiaSport1177.validate(data.sport1177,goals)}catch{}\n   if(s){const sessions=Object.values(s.sessions).filter(r=>r.day<=today).sort((a,b)=>a.day.localeCompare(b.day)||a.id.localeCompare(b.id)),metrics=Object.values(s.metrics).filter(r=>r.day<=today).sort((a,b)=>a.day.localeCompare(b.day)||a.id.localeCompare(b.id));\n    for(const n of [1,10,25])addEvent(sessions[n-1]?.day,n===1?'Primera sesión deportiva registrada':n+' sesiones deportivas registradas','Rendimiento deportivo · no incluye actividades previstas');\n    addEvent(metrics[0]?.day,'Primera medición deportiva registrada','Rendimiento deportivo · registro, no evaluación del rendimiento');\n   }\n  }\n }\n return events.sort((a,b)=>b.date.localeCompare(a.date));}"],
  [
   "const events=[],start='2026-11-16',end=today<'2027-03-08'?today:'2027-03-08';",
   "const events=[],reference=data.settings?.goals101?.version===1,start=reference?'2026-11-16':'1900-01-01',end=reference&&today>'2027-03-08'?'2027-03-08':today;"
  ],
  [
   "&&d<today&&!vac(d)&&r.intakeComplete===true",
   "&&d<today&&(!reference||!vac(d))&&r.intakeComplete===true"
  ],
  [
   "for(const target of [78,76,74,72])",
   "for(const target of reference?[78,76,74,72]:[])"
  ],
  [
   "if(today>='2027-01-08'){const next=",
   "if(reference&&today>='2027-01-08'){const next="
  ],
  [
   "if(today>='2027-03-08')addEvent",
   "if(reference&&today>='2027-03-08')addEvent"
  ],
  [
   "validWeek=selectedWeek>='2026-11-23'&&selectedWeek<='2027-03-08'&&selectedWeek<=date();",
   "validWeek=root.asiaPersonalGoalPolicyV12.reviewWeek(selectedWeek,date());"
  ],
  [
   "Primer control: 23 de noviembre. Todavía no hay una semana del programa cerrada.",
   "Elegí un lunes no futuro de tu período de seguimiento."
  ],
  [
   "wdesc.textContent=`${c.start} a ${c.end} · ${c.adherence.yes} cumplidos, ${c.adherence.partial} parciales, ${c.adherence.no} no cumplidos, ${c.pending} pendientes, ${c.vacation} vacaciones. ${c.vacation?'Seguimiento flexible.':r.complete<5?'Priorizá registrar antes de extraer conclusiones.':'Revisá qué hábitos fueron sostenibles.'}`;",
   "wdesc.textContent=data.settings?.goals101?.version===1?`${c.start} a ${c.end} · ${c.adherence.yes} cumplidos, ${c.adherence.partial} parciales, ${c.adherence.no} no cumplidos, ${c.pending} pendientes, ${c.vacation} vacaciones.`:`${c.start} a ${c.end} · ${c.evaluated} evaluaciones nutricionales guardadas, ${c.legacyCount} antiguas o incompletas, ${c.outside} días sin evaluación. No se recalculan metas históricas.`;"
  ]
 ],
 "v44.js": [
  [
   "function milestones(now,diets,works,bodies,health){const inPlan=d=>dayOK(d)&&d>=start&&d<=end&&d<=now,",
   "function milestones(now,diets,works,bodies,health,settings){const reference=settings===undefined||settings?.goals101?.version===1,inPlan=d=>dayOK(d)&&d<=now&&(!reference||d>=start&&d<=end),"
  ],
  [
   "normal=ds.filter(([d,r])=>!vacation(d)&&r.ad==='yes')",
   "normal=ds.filter(([d,r])=>reference?!vacation(d)&&r.ad==='yes':globalThis.asiaPersonalGoalPolicyV12.historicNutrition(r,core105)==='yes')"
  ],
  [
   "for(let d=start;d<=end&&d<=now;d=shift(d,1)){",
   "for(const d of reference?(()=>{const dates=[];for(let d=start;d<=end&&d<=now;d=shift(d,1))dates.push(d);return dates})():ds.map(([d])=>d)){ "
  ],
  [
   "['✈️','Llegó el viaje',now>=end,'8 de marzo de 2027']]};}",
   "['✈️','Llegó el viaje',now>=end,'8 de marzo de 2027']].filter((_,i)=>reference||i<10)};}"
  ],
  [
   "milestones(d,data.diet,data.work,data.body,window.asiaHealthDay42),root=",
   "milestones(d,data.diet,data.work,data.body,window.asiaHealthDay42,data.settings),root="
  ]
 ]
};
Object.assign(changes,{
 "coach.js": [
  [
   "forecast:'Progreso hacia el viaje'",
   "forecast:'Progreso hacia tu meta'"
  ],
  [
   "vacation=d=>window.asiaVacation44(d)",
   "vacation=d=>window.asiaSchedule829.referenceAt(d,data.settings)&&window.asiaVacation44(d)"
  ],
  [
   "const trajectory=window.asiaProgress818.trajectory887(data.body,mode==='weekly'?control:today,end);const projection=trajectory.slope!==undefined&&!trajectory.unsteady?",
   "const goalPolicy=window.asiaPersonalGoalPolicyV12.policy(data.settings,window.asiaExtras830.goals101,today),trajectory=goalPolicy.legacyScenario?window.asiaProgress818.trajectory887(data.body,mode==='weekly'?control:today,end):window.asiaProgress818.trajectoryPersonalV12(data.body,mode==='weekly'?control:today,end);const projection=goalPolicy.legacyScenario&&trajectory.slope!==undefined&&!trajectory.unsteady?"
  ],
  [
   "goals:goals(),vacation:window.asiaVacationContext44()",
   "goals:window.asiaPersonalGoalPolicyV12.coachGoals(data.settings,goals(),window.asiaExtras830),vacation:window.asiaVacationContext44()"
  ],
  [
   "weight_goal_tracking:{target_kg:72,mean_7_kg:round(trajectory.mean7),difference_kg:round(trajectory.gap),n:trajectory.count7}",
   "weight_goal_tracking:{target_kg:goalPolicy.weight?.kg??null,mean_7_kg:round(trajectory.mean7),difference_kg:goalPolicy.weight&&num(trajectory.mean7)?round(trajectory.mean7-goalPolicy.weight.kg):null,n:trajectory.count7}"
  ],
  [
   "Nutrición: solo evaluaciones completas del programa; estados antiguos se conservan aparte.",
   "Nutrición: evaluaciones guardadas y completas; estados antiguos se conservan aparte. Sin meta configurada no proponer objetivos numéricos como si estuvieran vigentes."
  ],
  [
   "const g=goals(),kind=p.kind",
   "if(!window.asiaPersonalGoalPolicyV12.policy(data.settings,window.asiaExtras830.goals101,date()).legacyScenario)return {ok:false,reason:'Los ajustes del motor original no se aplican a una meta personal. Revisá tus objetivos desde la configuración.'};const g=goals(),kind=p.kind"
  ],
  [
   "¿Confirmás aplicar este ajuste a las metas de Asia 2027?",
   "¿Confirmás aplicar este ajuste a tus metas?"
  ]
 ],
 "coach89.js": [
  [
   "trajectory=null,stall=null})",
   "trajectory=null,stall=null,reference=true})"
  ],
  [
   "vac=today>='2026-12-26'&&today<='2027-01-07',active=today>='2026-11-23'&&today<'2027-03-08'&&!vac",
   "vac=reference&&today>='2026-12-26'&&today<='2027-01-07',active=!reference||today>='2026-11-23'&&today<'2027-03-08'&&!vac"
  ],
  [
   "vac?'Vacaciones: actividad opcional, sin compensar descansos.':today<'2026-11-23'",
   "vac?'Vacaciones: actividad opcional, sin compensar descansos.':reference&&today<'2026-11-23'"
  ],
  [
   "':today>='2027-03-08'?'El programa llegó a su fecha final.'",
   "':reference&&today>='2027-03-08'?'El programa llegó a su fecha final.'"
  ],
  [
   "if(flags.length&&!planned&&today<'2027-03-08')",
   "if(flags.length&&!planned&&(!reference||today<'2027-03-08'))"
  ],
  [
   "const t=guidance({today:now,diary:data.diet,goals:personalGoals,slot",
   "const t=guidance({today:now,diary:data.diet,goals:personalGoals,reference:historical,slot"
  ],
  [
   "trajectory:historical?window.asiaProgress818?.trajectory887(data.body,now):null,stall",
   "trajectory:historical?window.asiaProgress818?.trajectory887(data.body,now):window.asiaProgress818?.trajectoryPersonalV12(data.body,now),stall"
  ],
  [
   "${trajectory.count7}/7 pesajes",
   "${trajectory.count7}/7 pesajes"
  ],
  [
   "stallText.textContent='Todavía no hay datos suficientes para analizar una meseta real.';",
   "stallText.textContent=historical?'Todavía no hay datos suficientes para analizar una meseta real.':'Revisá la tendencia registrada en Progreso. No aplicamos los criterios de estancamiento del programa original a tus metas personales.';"
  ]
 ],
 "adaptive823.js": [
  [
   "if(!active(d)||sleep===null",
   "if(!(data.settings?.goals101?.version===2?globalThis.asiaSchedule829?.planned(d,data.settings)===ri:active(d))||sleep===null"
  ],
  [
   "if(!day(d)||!core105.recordedTarget(goals))throw Error('Fecha o metas inválidas.');",
   "const personal=data.settings?.goals101?.version!==1&&data.settings!==undefined,configured=core105.recordedTarget(goals);if(!day(d)||!configured&&!personal)throw Error('Fecha o metas inválidas.');"
  ],
  [
   "if(!active(date))vacation++;",
   "if(!personal&&!active(date))vacation++;"
  ],
  [
   "if(Math.abs(r.intakeKcal-goals.calories)<=150)adherent++;",
   "if(!personal&&Math.abs(r.intakeKcal-goals.calories)<=150)adherent++;"
  ],
  [
   "complete:cal.length,adherent,vacation",
   "complete:cal.length,adherent:personal?null:adherent,vacation"
  ],
  [
   "const sufficient=active(d)&&",
   "const sufficient=!personal&&configured&&active(d)&&"
  ],
  [
   "if(!sufficient)return result;",
   "if(personal){result.reason='Comparación de registros cerrados. No se recalifican ingestas con la meta actual ni se sugieren ajustes del programa original.';return result;}if(!sufficient)return result;"
  ],
  [
   "function read(){const g=window.asiaGoals50();return {g,r:nutrition(data,date(),g)};}",
   "function read(){const g=window.asiaPersonalGoalPolicyV12.coachGoals(data.settings,window.asiaGoals50(),window.asiaExtras830);return {g,r:nutrition(data,date(),g)};}"
  ],
  [
   "if(r.recent.protein!==null&&r.recent.protein<g.protein)",
   "if(data.settings?.goals101?.version===1&&g.protein!==null&&r.recent.protein!==null&&r.recent.protein<g.protein)"
  ]
 ]
});
Object.assign(changes,{
  "training102.js": [
    [
      "list.append(n('h3','Programas guardados'),n('p','Asia 2027 · programa original, conservado.'));",
      "list.append(n('h3','Programas guardados'));if(schedule.usesReference(data.settings))list.append(n('p','Asia 2027 · programa original, conservado.'));else if(!schedule.programmes(data.settings).length)list.append(n('p','Todavía no guardaste programas de entrenamiento.'));"
    ]
  ],
  "progress54.js": [
    [
      "a.download='asia-2027-informe-'+reportData818.current.end+'.csv';",
      "a.download=(data.settings?.goals101?.version===1?'asia-2027-informe-':'metele-informe-')+reportData818.current.end+'.csv';"
    ],
    [
      "w.optional+' opcionales · '+w.vacation+' días de vacaciones'",
      "w.optional+' opcionales'+(data.settings?.goals101?.version===1?' · '+w.vacation+' días de vacaciones':'')"
    ]
  ]
});

// MET-004: expose the evidence of the existing decision, not a second engine.
// This changes only the generated diary, never the pinned V10.6 source.
function formatProgressionEvidenceV12(result){
 const e=result.lastEvidence;
 if(!e||!Array.isArray(result.last)||!result.last.length)return '';
 const number=n=>n.toLocaleString('es-UY',{maximumFractionDigits:2});
 const series=result.last.map(s=>number(s.kg)+' kg × '+s.reps).join(' / ');
 const rir=e.rir===null?'sin registro suficiente':String(e.rir);
 const technique=e.technique===true?'confirmada':e.technique===false?'no confirmada':'sin registro';
 return ' · Última sesión comparable ('+e.day+'): '+series+' · RIR mínimo: '+rir+' · Técnica: '+technique+'.';
}
function patchProgressionEvidenceV12(source){
 const pairs=[
  ["const last=rows[0];const base={dates:rows.map(r=>r.day),last:comparable(last)?last.sets.map(s=>({kg:s.kg,reps:s.reps})):null};",
   "const last=rows[0];const base={dates:rows.map(r=>r.day),last:comparable(last)?last.sets.map(s=>({kg:s.kg,reps:s.reps})):null,lastEvidence:comparable(last)?{day:last.day,rir:effectiveRir(last),technique:typeof last.eff?.technique==='boolean'?last.eff.technique:null}:null};"],
  ["const api={gym,nutrition,active,undoRecord,canUndo,effectiveRir};",
   formatProgressionEvidenceV12.toString()+"\nconst api={gym,nutrition,active,undoRecord,canUndo,effectiveRir,formatProgressionEvidenceV12};"],
  ["output.textContent=r.reason+(r.dates?.length?",
   "output.textContent=r.reason+formatProgressionEvidenceV12(r)+(r.dates?.length?"]
 ];
 let patched=source;
 for(const [a,b] of pairs){if(patched.split(a).length!==2)throw Error('Marcador evidencia progresión no único: '+a.slice(0,80));patched=patched.replace(a,()=>b)}
 // Compare the actual candidate motor before and after the presentation patch.
 // Only the active-plan predicate is stubbed: no browser or persistent writes.
 const load=s=>{const context={module:{exports:{}},asiaCore105:{active:()=>true}};runInNewContext(s,context,{timeout:1000});return context.module.exports};
 const before=load(source),after=load(patched),d='2026-12-03',ex=['Press de banca',3,'8–10'];
 const row=(reps=10,rir=2,technique=true,count=3)=>({ex:{[ex[0]]:Array.from({length:count},()=>({kg:60,reps,done:true,rir828:rir}))},effort43:{[ex[0]]:{technique}}});
 const sample=(work={},fatigue=1)=>({settings:{goals101:{version:1}},work,diet:{[d]:{sleep:8,fatigue43:fatigue,recovery:5}}});
 const cases=[
  [sample(),'none',false],
  [sample({'2026-12-01_0':row(10,2,true,2)}),'none',false],
  [sample({'2026-12-01_0':row(9)}),'reps',true],
  [sample({'2026-12-01_0':row(),'2026-11-28_0':row()}),'load',true],
  [sample({'2026-12-01_0':row(10,null)}),'hold',true],
  [sample({'2026-12-01_0':row(10,0)}),'reduce',true],
  [sample({'2026-12-01_0':row()},4),'hold',true],
  [sample({'2026-12-01_0':row(10,2,false)}),'reduce',true]
 ];
 for(const [data,kind,hasEvidence] of cases){
  const snapshot=JSON.stringify(data),old=before.gym(data,d,0,ex),next=after.gym(data,d,0,ex),{lastEvidence,...decision}=next;
  assert.equal(old.kind,kind);assert.equal(JSON.stringify(decision),JSON.stringify(old));assert.equal(JSON.stringify(data),snapshot);
  assert.equal(Boolean(lastEvidence),hasEvidence);
  const label=after.formatProgressionEvidenceV12(next);
  assert.equal(Boolean(label),hasEvidence);
  if(hasEvidence){assert.ok(label.includes('Última sesión comparable (2026-12-01)'));assert.ok(label.includes('60 kg × '));assert.ok(label.includes(lastEvidence.rir===null?'RIR mínimo: sin registro suficiente':'RIR mínimo: '+lastEvidence.rir))}
 }
 console.log('MET-004: 8 escenarios del motor existente, decisión y datos intactos; evidencia descriptiva PASS');
 return patched;
}

export function patchPersonalGoalConsumersV12(web){for(const [name,rows] of Object.entries(changes)){const path=web+'/diary/'+name;let s=readFileSync(path,'utf8');for(const [a,b] of rows){if(s.split(a).length!==2)throw Error('Marcador personalización: '+name+' '+a.slice(0,100));s=s.replace(a,()=>b)}if(name==='adaptive823.js')s=patchProgressionEvidenceV12(s);writeFileSync(path,s);execFileSync(process.execPath,['--check',path],{stdio:'inherit'})}}
