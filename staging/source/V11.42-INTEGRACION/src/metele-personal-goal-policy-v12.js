// Read-only account policy; no changes to historical data.
(function(root){'use strict';
 const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 function policy(settings,validateGoals,today){
  if(typeof validateGoals!=='function'||!day(today))throw Error('Contexto de metas inválido');
  const book=validateGoals(settings?.goals101),g=book.items.find(x=>x.id===book.primary&&x.status==='Activa'&&x.start<=today);
  const match=g?.kind==='Peso corporal'?/^(\d{2,3}(?:[.,]\d{1,2})?)\s*kg$/i.exec(g.target.trim()):null,value=match?Number(match[1].replace(',','.')):null;
  const weight=Number.isFinite(value)&&value>=20&&value<=300?{id:g.id,title:g.title,kg:value,deadline:g.deadline||null}:null;
  return {reference:settings?.goals101?.version===1,legacyScenario:settings?.goals101?.version===1&&g?.id==='asia-2027'&&value===72&&g.deadline==='2027-03-08',primary:g?.id??null,weight};
 }
 function reviewWeek(control,today){return day(control)&&day(today)&&control<=today&&new Date(control+'T00:00:00Z').getUTCDay()===1}
 function historicNutrition(record,core){const g=record?.nutritionGoal880;return record?.intakeComplete===true&&['yes','partial','no'].includes(record.ad)&&g&&core?.recordedTarget(g)&&g.kcal===record.intakeKcal&&g.proteinG===record.proteinG&&g.ad===record.ad?record.ad:null}
 function coachGoals(settings,goals,extras){const configured=extras.configuredNutritionV12(settings),steps=extras.configuredStepsV12(settings);return {...goals,...(!configured?{calories:null,protein:null}:{}),...(!steps?{steps:null}:{})};}
 function bodyGoalText(settings,validateGoals,today){
  if(settings?.goals101?.version!==2)return 'Mediciones y evolución propias; sin objetivo de peso predefinido.';
  const {weight}=policy(settings,validateGoals,today);
  return weight?'Meta principal de peso: '+String(weight.kg).replace('.',',')+' kg'+(weight.deadline?' · hasta '+weight.deadline:' · sin fecha límite')+'. No se inventan mediciones.':'Mediciones y evolución propias; sin objetivo de peso predefinido.';
 }
 const api=Object.freeze({policy,reviewWeek,historicNutrition,coachGoals,bodyGoalText});root.asiaPersonalGoalPolicyV12=api;
})(globalThis);
