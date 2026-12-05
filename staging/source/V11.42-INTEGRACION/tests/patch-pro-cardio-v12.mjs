import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const core=[
 [
  "export function validateGym(x){",
  "const cardioOrdersV12=['none','before','after'];\nconst strengthDoneV12=s=>s.entries.some(e=>e.series.some(t=>t.done&&t.kind==='effective'));\nfunction validateCardioSessionV12(s){\n if(!Object.hasOwn(s,'cardioV12'))return;\n const c=s.cardioV12;\n check(c&&typeof c==='object'&&!Array.isArray(c)&&Object.keys(c).length===3&&['order','phase','minutes'].every(k=>Object.hasOwn(c,k))&&cardioOrdersV12.includes(c.order)&&['strength','cardio','close'].includes(c.phase)&&(c.minutes===null||int(c.minutes,1,360)),'Cardio PRO inválido');\n check(c.order==='none'?c.phase==='strength'&&c.minutes===null:c.order==='before'?c.phase!=='close'&&(c.phase==='strength'||c.minutes===null&&!s.entries.some(e=>e.series.some(t=>t.done))):c.phase==='strength'?c.minutes===null:strengthDoneV12(s)&&(c.phase==='close'||c.minutes===null),'Fase de cardio PRO incompatible');\n if(s.finish!==null)check(c.order==='after'?c.phase==='close':c.phase==='strength','Cardio PRO sin resolver al finalizar');\n}\nexport function cardioChoice84V12(state,routineId,date){\n check(day(date),'Fecha inválida');const r=find(state.routines,routineId),matches=state.planned.filter(p=>p.routineId===routineId&&p.date===date),order=r.cardioPlanV12??'none';\n check(matches.length<=1||order==='none','Hay varias planificaciones de esta rutina en el día; revisalas primero');\n return {eligible:matches.length===1&&order!=='none',order:matches.length===1?order:'none'};\n}\nexport function validateGym(x){"
 ],
 [
  "'Rutina inválida');for(const e of r.entries)",
  "'Rutina inválida');if(Object.hasOwn(r,'cardioPlanV12'))check(cardioOrdersV12.includes(r.cardioPlanV12)&&(!r.id.startsWith('original-')||r.cardioPlanV12==='none'),'Preferencia de cardio PRO inválida');for(const e of r.entries)"
 ],
 [
  "e.series.forEach(set)}}for(const p of x.planned)",
  "e.series.forEach(set)}validateCardioSessionV12(s);}for(const p of x.planned)"
 ],
 [
  "se=()=>find(cur().entries,c.entryId);switch(c.type){",
  "se=()=>find(cur().entries,c.entryId);if(a?.cardioV12&&a.cardioV12.phase!=='strength'&&['set','move','addSet','warmup','removeSet','detail','rest','pause','resume'].includes(c.type))fail('Completá u omití el cardio antes de registrar fuerza');switch(c.type){"
 ],
 [
  "x.active={id:c.id,routineId:r.id,name:r.name,date:c.date,start:now,finish:null,entries:r.entries.map(e=>({...copy(e),name:find(x.library,e.exerciseId).name,series:Array.from({length:e.sets},blank),discomfort:null,note:''}))};x.rest={end:0,paused:0};break}",
  "const choice=cardioChoice84V12(x,r.id,c.date),mode=c.cardioOrderV12??choice.order;check(!Object.hasOwn(c,'cardioOrderV12')||choice.eligible&&cardioOrdersV12.includes(c.cardioOrderV12),'Cardio no previsto para esta rutina y día');x.active={id:c.id,routineId:r.id,name:r.name,date:c.date,start:now,finish:null,entries:r.entries.map(e=>({...copy(e),name:find(x.library,e.exerciseId).name,series:Array.from({length:e.sets},blank),discomfort:null,note:''})),...(choice.eligible?{cardioV12:{order:mode,phase:mode==='before'?'cardio':'strength',minutes:null}}:{})};x.rest={end:0,paused:0};break}"
 ],
 [
  "case 'finish':cur();check(a.entries.some(e=>e.series.some(t=>t.done&&t.kind==='effective')),'Registrá al menos una serie efectiva');",
  "case 'cardioBeginV12':{const v=cur().cardioV12;check(v?.order==='after'&&v.phase==='strength'&&strengthDoneV12(cur()),'Completá al menos una serie efectiva antes del cardio posterior');v.phase='cardio';x.rest={end:0,paused:0};break}\ncase 'cardioRecordV12':{const v=cur().cardioV12;check(v&&v.phase==='cardio'&&(c.minutes===null||int(c.minutes,1,360)),'Registrá minutos reales u omití el cardio');v.minutes=c.minutes;v.phase=v.order==='before'?'strength':'close';break}\ncase 'finish':cur();check(!a.cardioV12||(a.cardioV12.order==='after'?a.cardioV12.phase==='close':a.cardioV12.phase==='strength'),'Resolvé el cardio antes de finalizar');check(a.entries.some(e=>e.series.some(t=>t.done&&t.kind==='effective')),'Registrá al menos una serie efectiva');"
 ]
],lab=[
 [
  "const all=[...hist.sessions,...hist.pro].sort((a,b)=>a.date.localeCompare(b.date)),opts=all.map(s=>[s.id,s.date+' · '+(s.source||'PRO')+' · '+s.name]);if(opts.length>=2){const a=sel('Sesión anterior',opts,opts.some(o=>o[0]===selectedCompareA)?selectedCompareA:opts[0][0]),b=sel('Sesión posterior',opts,opts.some(o=>o[0]===selectedCompareB)?selectedCompareB:opts.at(-1)[0]),out=elem('p');a.onchange=()=>selectedCompareA=a.value;b.onchange=()=>selectedCompareB=b.value;p.append(field('Sesión anterior',a),field('Sesión posterior',b),button('Comparar ejercicio',()=>{const c=compare(all.find(s=>s.id===a.value),all.find(s=>s.id===b.value),selectedEx);out.textContent=!c.a.sets||!c.b.sets?'No hay series comparables en ambas sesiones.':`Cambio: ${c.sets} series · ${c.reps} reps · ${c.externalVolume} kg·rep de carga externa`}),out)}",
  "const all=[...hist.sessions.map(s=>({key:'V6:'+s.id,source:'V6',session:s})),...hist.pro.map(s=>({key:'PRO:'+s.id,source:'PRO',session:s}))].sort((a,b)=>a.session.date.localeCompare(b.session.date)),opts=all.map(x=>[x.key,x.session.date+' · '+x.source+' · '+x.session.name]);if(opts.length>=2){const a=sel('Sesión anterior',opts,opts.some(o=>o[0]===selectedCompareA)?selectedCompareA:opts[0][0]),b=sel('Sesión posterior',opts,opts.some(o=>o[0]===selectedCompareB)?selectedCompareB:opts.at(-1)[0]),out=elem('p');out.setAttribute('role','status');a.onchange=()=>{selectedCompareA=a.value;out.textContent=''};b.onchange=()=>{selectedCompareB=b.value;out.textContent=''};p.append(field('Sesión anterior',a),field('Sesión posterior',b),button('Comparar ejercicio',()=>{const x=all.find(s=>s.key===a.value),y=all.find(s=>s.key===b.value);if(!x||!y||x.key===y.key){out.textContent='Elegí dos sesiones diferentes.';return}if(x.session.date>y.session.date){out.textContent='Elegí primero la sesión de fecha anterior.';return}if(x.session.date===y.session.date&&x.source!==y.source&&x.session.routineId===y.session.routineId){out.textContent='Posible coincidencia entre historial anterior y PRO; elegí sesiones distintas verificadas.';return}const c=compare(x.session,y.session,selectedEx);out.textContent=!c.a.sets||!c.b.sets?'No hay series comparables en ambas sesiones.':(x.session.date===y.session.date?'Diferencia entre sesiones del mismo día: ':'Cambio: ')+c.sets+' series · '+c.reps+' reps · '+c.externalVolume+' kg·rep de carga externa'}),out)}"
 ],
 [
  "records,compare,validateGym}",
  "records,compare,validateGym,cardioChoice84V12}"
 ],
 [
  "panel.append(field('Nombre',name));draft.entries.forEach",
  "panel.append(field('Nombre',name));const cardio=sel('Cardio habitual',[['none','Sin cardio'],['before','Antes de fuerza'],['after','Después de fuerza']],draft.cardioPlanV12??'none');cardio.onchange=()=>draft.cardioPlanV12=cardio.value;panel.append(field('Cardio habitual',cardio));draft.entries.forEach"
 ],
 [
  "pick.onchange=()=>selected=pick.value;date.onchange=()=>when=date.value;return card('Entrenamiento',field('Rutina',pick),field('Fecha',date),button('Iniciar sesión',()=>commit({type:'start',id:uid(),routineId:pick.value,date:date.value}),true))",
  "pick.onchange=()=>{selected=pick.value;render()};date.onchange=()=>{when=date.value;render()};let choice=null,issue='';if(!pick.value||!date.value)issue='Elegí una rutina y una fecha válidas.';else try{choice=cardioChoice84V12(state,pick.value,date.value)}catch(e){issue=e?.message||'No se pudo verificar la planificación de cardio.'}const order=choice?.eligible?sel('Cardio solo hoy',[['before','Antes de fuerza'],['after','Después de fuerza'],['none','Omitir solo hoy']],choice.order):null;const start=button('Iniciar sesión',()=>{if(issue||!choice)throw Error(issue||'Planificación no verificada');const current=cardioChoice84V12(state,pick.value,date.value);if(current.eligible!==choice.eligible||current.order!==choice.order)throw Error('Cambió la planificación; revisala antes de iniciar');return commit({type:'start',id:uid(),routineId:pick.value,date:date.value,...(order?{cardioOrderV12:order.value}:{})})},true);start.disabled=!!issue;return card('Entrenamiento',field('Rutina',pick),field('Fecha',date),...(issue?[elem('p',issue)]:[]),...(order?[field('Cardio previsto · cambiar solo hoy',order)]:[]),start)"
 ],
 [
  "p.querySelector('.clock').id='clock84';p.append(row(",
  "p.querySelector('.clock').id='clock84';const cv=s.cardioV12;if(cv?.phase==='cardio'){const minutes=input('Minutos realmente realizados','','number',1,360,1);return card(cv.order==='before'?'Cardio antes de fuerza':'Cardio después de fuerza',elem('p','Registrá los minutos realizados; no se copian minutos previstos.'),field('Minutos reales',minutes),button('Registrar y continuar',()=>{if(minutes.value==='')throw Error('Ingresá los minutos realizados');return commit({type:'cardioRecordV12',minutes:Number(minutes.value)})},true),button('Omitir cardio',()=>commit({type:'cardioRecordV12',minutes:null})),button('Descartar sesión',()=>{if(confirm('¿Descartar solo esta sesión nueva?'))return commit({type:'discard'})}))}if(cv?.phase==='close')return card('Cierre de sesión',elem('p',cv.minutes===null?'Cardio omitido o no registrado':cv.minutes+' min reales de cardio'),button('Finalizar sesión',()=>{if(confirm('¿Guardar y terminar?'))return commit({type:'finish'})},true),button('Descartar sesión',()=>{if(confirm('¿Descartar solo esta sesión nueva?'))return commit({type:'discard'})}));if(cv?.order==='before')p.append(elem('p',cv.minutes===null?'Cardio previo omitido o no registrado':cv.minutes+' min reales de cardio previo'));p.append(row("
 ],
 [
  "p.append(row(button('Finalizar sesión',()=>{if(confirm('¿Guardar y terminar?'))return commit({type:'finish'})},true),",
  "p.append(row(button(cv?.order==='after'?'Continuar a cardio':'Finalizar sesión',()=>{if(cv?.order==='after'){if(confirm('¿Pasar a cardio y terminar el descanso actual?'))return commit({type:'cardioBeginV12'});}else if(confirm('¿Guardar y terminar?'))return commit({type:'finish'})},true),"
 ],
 [
  "if(hist.unmatched)p.append",
  "for(const s of hist.pro.filter(s=>s.cardioV12))p.append(elem('p',s.date+' · '+s.name+' · '+(s.cardioV12.minutes===null?'Cardio sin registro de minutos':s.cardioV12.minutes+' min reales de cardio')+' · PRO'));if(hist.unmatched)p.append"
 ]
];
function apply(s,list){for(const [a,b] of list){if(s.split(a).length!==2)throw Error('Marcador cardio PRO: '+a.slice(0,100));s=s.replace(a,()=>b)}return s}
export const patchProCoreV12=s=>apply(s,core);
export const patchProLabV12=s=>apply(s,lab);
export function patchProCardioV12(web,server){for(const [path,fn] of [[web+'/gym84.mjs',patchProCoreV12],[web+'/diary/gym84.mjs',patchProCoreV12],[server+'/gym84.mjs',patchProCoreV12],[web+'/gym84_lab.mjs',patchProLabV12],[web+'/diary/gym84_lab.mjs',patchProLabV12],[server+'/gym84_lab.mjs',patchProLabV12]]){writeFileSync(path,fn(readFileSync(path,'utf8')));execFileSync(process.execPath,['--check',path],{stdio:'inherit'})}}

// Apply only to the diary that already loads the original performance API.
export function patchHistoricalGymEstimateV12(source){
 const marker="r.estimated1RM?.toFixed(1)";
 if(source.split(marker).length!==2)throw Error('Marcador 1RM histórico ausente');
 return source.replace(marker,"(historySource==='V6'?window.asiaGymPerformance94?.records93(window.asiaGymPerformance94.performance93(old,state.library.find(e=>e.id===selectedEx)?.name,date(),data.settings)).estimate:r.estimated1RM)?.toFixed(1)");
}
