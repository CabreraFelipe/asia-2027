// Candidate-only changes. No writes to original V10.6; preserve recorded snapshots.
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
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
      "function closeWithoutTarget(record,form,vacation=false){const t=total(record?.foods52??[]),official=saved(record);if(t.kcal===null||t.protein===null||!same(official,t)||!same(official,form)||official.intakeComplete!==form.intakeComplete)throw Error('Revisá que el detalle y los totales guardados coincidan.');const old=snapshot(record);if(old)return {already:true,patch:null,goals:old};if(official.intakeComplete&&record?.ad===(vacation?'vac':'')&&record?.nutritionGoal880==null)return {already:true,patch:null,goals:null};return {already:false,goals:null,patch:{intakeComplete:true,ad:vacation?'vac':'',nutritionGoal880:null}};}\nconst api={closeWithoutTarget,compose92,"
    ]
  ],
  "nutrition52.js": [
    [
      "menuBox.replaceChildren();if(!dayOK(d)",
      "menuBox.replaceChildren();if(data.settings?.goals101?.version!==1)return;if(!dayOK(d)"
    ],
    [
      "ad:window.asiaVacation44?.(d)?'vac':''",
      "ad:window.asiaVacationNutritionV12?.(d)?'vac':''"
    ],
    [
      "el('ad').value=window.asiaVacation44?.(d)?'vac':''",
      "el('ad').value=window.asiaVacationNutritionV12?.(d)?'vac':''"
    ],
    [
      "function budget889(){const d=selected();if(d!==date()",
      "function budget889(){const d=selected();if(window.asiaVacationNutritionV12?.(d)||!window.asiaExtras830.configuredNutritionV12(data.settings)||d!==date()"
    ],
    [
      "const historic=goalSnapshot880(r),g=historic||window.asiaGoals50?.()",
      "const historic=goalSnapshot880(r),g=historic||window.asiaGoals50?.()"
    ],
    [
      "root.replaceChildren();if(!t)return;const a=node('p',meal880+",
      "root.replaceChildren();if(!historic&&window.asiaVacationNutritionV12?.(d)&&!window.asiaVacation44?.(d)){root.append(node('p','Vacaciones flexibles: registrá cantidades reales sin comparar metas.'));return;}if(!historic&&!window.asiaExtras830.configuredNutritionV12(data.settings)){root.append(node('p','Sin objetivo nutricional configurado. Registrá tus cantidades reales.'));return;}if(!t)return;const a=node('p',meal880+"
    ],
    [
      "const ref=plate[1];if(d!==date()",
      "const ref=plate[1];if(window.asiaVacationNutritionV12?.(d)||!window.asiaExtras830.configuredNutritionV12(data.settings)||d!==date()"
    ],
    [
      "return rules817.classify(r,g,Boolean(window.asiaVacation44?.(d)))",
      "return rules817.classify(r,window.asiaExtras830.configuredNutritionV12(data.settings)?g:null,Boolean(window.asiaVacationNutritionV12?.(d)))"
    ],
    [
      "raw817();const result=rules817.close(r,form817(),d===date()?g:{calories:g.calories,protein:g.protein},Boolean(window.asiaVacation44?.(d)));",
      "raw817();const flexible=window.asiaVacationNutritionV12?.(d)===true,legacyFlexible=window.asiaVacation44?.(d)===true,configured=window.asiaExtras830.configuredNutritionV12(data.settings)&&(!flexible||legacyFlexible);const result=configured?rules817.close(r,form817(),d===date()?g:{calories:g.calories,protein:g.protein},legacyFlexible):rules817.closeWithoutTarget(r,form817(),flexible);"
    ],
    [
      "if(!confirm(historical+'¿Registraste todo lo que comiste, incluyendo bebidas, aceite y extras? Se evalúa con '+g.calories+' kcal / '+g.protein+' g.'))return;",
      "if(!confirm((configured?historical:'')+'¿Registraste todo lo que comiste, incluyendo bebidas, aceite y extras? '+(configured?'Se evalúa con '+g.calories+' kcal / '+g.protein+' g.':'Se guardará como completo, sin evaluación ni metas inventadas.')))return;"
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
export function patchPersonalNutritionV12(web){for(const [n,rows] of Object.entries(changes)){const path=web+'/diary/'+n;let source=readFileSync(path,'utf8');for(const [a,b] of rows){if(source.split(a).length!==2)throw Error('Marcador nutrición '+n+': '+a.slice(0,100));source=source.replace(a,()=>b)}writeFileSync(path,source);execFileSync(process.execPath,['--check',path],{stdio:'inherit'});}}
