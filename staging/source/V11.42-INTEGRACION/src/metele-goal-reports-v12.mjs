// Pure preview, no writes or inferred outcome.
export function previewGoalLifecycleV12({book,goalId,today,action,api,diary,includeWeight=false,motivation=""}={}){
 const check=(v,m)=>{if(!v)throw Error(m)};
 const day=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 const exact=(o,keys)=>o&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
 check(typeof api?.validate==="function"&&typeof api?.upsert==="function"&&day(today),"Contexto inválido");
 const current=api.validate(book),g=current.items.find(x=>x.id===goalId);
 check(g&&["Activa","Pausada"].includes(g.status),"Meta no disponible");
 if(action?.type==="extend"){
  check(exact(action,["type","deadline"])&&day(action.deadline)&&action.deadline>today&&action.deadline>=g.start&&(!g.deadline||action.deadline>g.deadline),"Nueva fecha inválida");
  const next=api.upsert(current,{...g,deadline:action.deadline},today);
  return {version:1,kind:"extension",before:current,after:next,previousDeadline:g.deadline,newDeadline:action.deadline,requiresReview:true};
 }
 check(exact(action,["type","outcome","reflection"])&&action.type==="close"&&["achieved","partial","not-achieved","not-assessable"].includes(action.outcome)&&typeof action.reflection==="string"&&action.reflection.length<=500&&today>=g.start,"Cierre inválido");
 check(typeof motivation==="string"&&motivation.length<=500,"Motivación inválida");
 const next=api.upsert(current,{...g,status:action.outcome==="achieved"?"Alcanzada":"Cerrada",closedOn:today,result:action.reflection,...(g.id==="asia-2027"?{motivation}:{})},today);
 const report={version:1,goal:{...g,...(g.id==="asia-2027"?{motivation}:{})},closedOn:today,outcome:action.outcome,reflection:action.reflection,coverage:{from:g.start,to:today,plannedDays:(Date.parse(today)-Date.parse(g.start))/86400000+1},weight:null};
 if(includeWeight===true&&g.kind==="Peso corporal"){
  const rows=Object.entries(diary?.body??{}).filter(([d,b])=>day(d)&&d>=g.start&&d<=today&&typeof b?.weight==="number"&&Number.isFinite(b.weight)&&b.weight>=20&&b.weight<=300).sort(([a],[b])=>a.localeCompare(b));
  report.weight={observations:rows.length,first:rows.length?{day:rows[0][0],kg:rows[0][1].weight}:null,last:rows.length?{day:rows.at(-1)[0],kg:rows.at(-1)[1].weight}:null,changeKg:rows.length>=2?Math.round((rows.at(-1)[1].weight-rows[0][1].weight)*100)/100:null};
 }
 return {version:1,kind:"closure",before:current,after:next,report,requiresReview:true};
}
