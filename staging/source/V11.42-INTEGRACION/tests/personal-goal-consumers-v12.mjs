import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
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
export function patchPersonalGoalConsumersV12(web){for(const [name,rows] of Object.entries(changes)){const path=web+'/diary/'+name;let s=readFileSync(path,'utf8');for(const [a,b] of rows){if(s.split(a).length!==2)throw Error('Marcador personalización: '+name+' '+a.slice(0,100));s=s.replace(a,()=>b)}writeFileSync(path,s);execFileSync(process.execPath,['--check',path],{stdio:'inherit'})}}
