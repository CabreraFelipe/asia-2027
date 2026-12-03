// Pure active-session parity operations for the future single Gym writer.
// No account lookup, storage, persistence or migration. The writer must
// verify account, revisions, legacy absence and recovery durability first.
import {applyGym,validateGym} from '../../../../gym84.mjs';
const check=(ok,m)=>{if(!ok)throw Error(m)};
const copy=x=>structuredClone(x);
const entryFields=new Set(['id','exerciseId','name','sets','reps','rest','group','series','discomfort','note']);
const setFields=new Set(['kg','reps','rir','done','kind']);
const blank=e=>Object.keys(e).every(k=>entryFields.has(k))&&e.discomfort===null&&e.note===''&&e.group===''&&
 e.series.every(s=>Object.keys(s).every(k=>setFields.has(k))&&s.kind==='effective'&&s.done===false&&s.kg===null&&s.reps===null&&s.rir===null);
export function prepareGymActiveParityV12(state,request){
 validateGym(state);
 check(request?.confirmed===true,'Operación requiere confirmación');
 check(typeof request.sessionId==='string'&&state.active?.id===request.sessionId,'Sesión activa cambió');
 check(request.date===state.active.date&&Number.isSafeInteger(request.now)&&request.now>=state.active.start,'Fecha o reloj incompatible');
 const original=copy(state.active),rest=copy(state.rest);
 let next=copy(state),requiresRecovery=false;
 switch(request.type){
 case 'substitute':{
  const entry=next.active.entries.find(e=>e.id===request.entryId);
  check(entry&&entry.exerciseId===request.expectedExerciseId,'Ejercicio cambió');
  check(blank(entry),'El ejercicio contiene registros, agrupaciones o extensiones que deben preservarse');
  const replacement=next.library.find(e=>e.id===request.replacementExerciseId);
  check(replacement&&replacement.id!==entry.exerciseId&&!next.active.entries.some(e=>e.id!==entry.id&&(e.exerciseId===replacement.id||e.name===replacement.name)),'Alternativa no disponible o repetida');
  // Only replace the exercise identity in the current session. No loads,
  // warmups or exercise-specific metadata are transferred.
  entry.exerciseId=replacement.id;entry.name=replacement.name;
  requiresRecovery=true;
  break;
 }
 case 'discard':
  next=applyGym(next,{type:'discard'},request.now);
  requiresRecovery=true;
  break;
 case 'resetRest':
  next=applyGym(next,{type:'rest',seconds:0},request.now);
  break;
 default:throw Error('Operación todavía no habilitada');
 }
 validateGym(next);
 return {nextPayload:next,beforeActive:original,beforeRest:rest,
  requiresRecovery,requiresCutoverGate:true,writePerformed:false};
}
