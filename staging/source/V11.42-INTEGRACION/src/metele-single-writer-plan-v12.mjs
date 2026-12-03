// Pure proposal for a future single writer, not a persistence adapter.
// Account/revision labels must originate from trusted, account-scoped reads.
// The caller must atomically revalidate the cutover/diary scope before writing.
// No existing interface is connected; legacy writers remain untouched.
import {inventoryGymConfigurationV12} from './metele-gym-configuration-inventory-v12.mjs';
import {projectNutritionHistoryV12} from './metele-unified-history-projection-v12.mjs';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const check=(ok,m)=>{if(!ok)throw Error(m)};
const revision=x=>Number.isSafeInteger(x)&&x>=0&&x<Number.MAX_SAFE_INTEGER;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const copy=x=>structuredClone(x);
function scope(snapshot,request,module){
 check(obj(snapshot)&&obj(request)&&typeof request.accountId==='string'&&/^acct_[a-f0-9]{32}$/.test(request.accountId),'Cuenta no verificable');
 const {diaryRead,moduleRead}=snapshot;
 check(obj(diaryRead)&&obj(moduleRead)&&diaryRead.accountId===request.accountId&&moduleRead.accountId===request.accountId&&moduleRead.name===module,'Cuenta o módulo incompatible');
 check(revision(diaryRead.revision)&&revision(moduleRead.revision)&&diaryRead.revision===request.expectedDiaryRevision&&moduleRead.revision===request.expectedModuleRevision,'Conflicto de revisión');
 check(obj(diaryRead.payload)&&obj(moduleRead.payload)&&moduleRead.revision>0,'Inicialización o lectura no verificada');
 check(day(request.date)&&obj(request.command)&&Number.isSafeInteger(request.now)&&request.now>0,'Operación inválida');
 return {diary:diaryRead.payload,read:moduleRead};
}
function proposal(request,module,payload){
 return {accountId:request.accountId,module,expectedDiaryRevision:request.expectedDiaryRevision,
  expectedModuleRevision:request.expectedModuleRevision,nextPayload:copy(payload),requiresCutoverGate:true,writePerformed:false};
}
const gymActions=new Set(['start','set','move','addSet','warmup','removeSet','detail','rest','pause','resume','finish']);
function gymScope(snapshot,request,rules){
 const {diary,read}=scope(snapshot,request,'gym');
 check(typeof rules?.applyGym==='function','Motor Gym no disponible');
 const inventory=inventoryGymConfigurationV12({diary,gymRead:read,validateGym:rules.validateGym,legacyRules:rules.legacyRules,
  scheduleRules:rules.scheduleRules,legacyActiveReads:snapshot.legacyActiveReads});
 check(snapshot.legacyActiveAccountId===request.accountId&&inventory.activeSources.every(s=>['absent','stored-null'].includes(s.status)),'Sesión clásica activa o no verificable');
 check(!Object.values(inventory.classic).some(s=>s.status==='invalid'),'Configuración clásica no verificada');
 check(!inventory.history.legacy.some(r=>r.day===request.date||r.day===null),'Historial clásico requiere conciliación');
 return {read,inventory};
}
export function planGymWriteV12(snapshot,request,rules){
 const {read}=gymScope(snapshot,request,rules);
 const command=copy(request.command),state=copy(read.payload);
 check(gymActions.has(command.type),'Operación Gym todavía no habilitada en el contrato');
 if(command.type==='start'){
  check(command.date===request.date&&command.id===request.recordId&&!state.sessions.some(s=>s.id===command.id)&&state.active===null,'Sesión existente o fecha incompatible');
 }else check(state.active?.id===request.recordId&&state.active.date===request.date,'Sesión activa cambió');
 const next=rules.applyGym(state,command,request.now);
 rules.validateGym(next);
 return proposal(request,'gym',next);
}
// Historical editing is a proposal only. A recovery copy of the previous
// record and the original clock must survive any future committed edit.
export function planFinalizedGymEditV12(snapshot,request,rules){
 const {read,inventory}=gymScope(snapshot,request,rules);
 const state=copy(read.payload),c=copy(request.command);
 check(c.confirmed===true,'Edición histórica requiere confirmación');
 check(state.active===null,'Finalizá la sesión activa antes de editar el historial');
 const session=state.sessions.find(s=>s.id===request.recordId);
 check(session?.date===request.date&&session.finish!==null,'Sesión histórica no verificable');
 check(!inventory.history.legacy.some(r=>r.record?.pro826?.id===session.id||
  session.watchId84&&r.record?.watchId43===session.watchId84),'Identidad histórica requiere conciliación');
 const original=copy(session);
 if(c.type==='editSeries'){
  const entry=session.entries.find(e=>e.id===c.entryId);
  check(entry&&Number.isInteger(c.index)&&c.index>=0&&c.index<entry.series.length,'Serie histórica no verificable');
  check(obj(c.values)&&Object.keys(c.values).length>0&&Object.keys(c.values).every(k=>['kg','reps','rir','done'].includes(k)),'Campos de serie incompatibles');
  entry.series[c.index]={...entry.series[c.index],...c.values};
  check(session.entries.some(e=>e.series.some(s=>s.kind==='effective'&&s.done===true)),'Conservá al menos una serie efectiva completada');
 }else if(c.type==='editDetail'){
  const entry=session.entries.find(e=>e.id===c.entryId);
  check(entry&&obj(c.values)&&Object.keys(c.values).length>0&&Object.keys(c.values).every(k=>['note','discomfort'].includes(k)),'Detalle histórico incompatible');
  Object.assign(entry,c.values);
 }else if(c.type==='unlinkWatch'){
  check(typeof session.watchId84==='string'&&session.watchId84===c.expectedWatchId,'Vínculo de reloj cambió');
  // Use the existing Gym action; no source activity is erased.
  const next=rules.applyGym(state,{type:'watchLink',id:session.id,watchId:null},request.now);
  rules.validateGym(next);
  return {...proposal(request,'gym',next),requiresHistoryBackup:true,beforeRecord:original};
 }else throw Error('Edición histórica todavía no habilitada');
 rules.validateGym(state);
 return {...proposal(request,'gym',state),requiresHistoryBackup:true,beforeRecord:original};
}
const foodFields=new Set(['meal','name','source','kcal','protein','carbs','fat','fiber']);
export function planNutritionWriteV12(snapshot,request,rules){
 const {diary,read}=scope(snapshot,request,'preferences');
 check(typeof rules?.change84==='function','Motor Nutrición no disponible');
 const p=projectNutritionHistoryV12({diary,preferencesRead:read,validate84:rules.validate84,nativeRules:rules.nativeRules,totals84:rules.totals84});
 const group=p.days.find(d=>d.date===request.date);
 check(p.undated.length===0&&!group?.legacy&&!group?.needsReview,'Historial clásico requiere conciliación');
 const state=copy(read.payload),c=copy(request.command);
 // Do not truncate a full audit in this preparation phase.
 check(state.audit.length<200,'Historial de auditoría requiere preservación');
 check(typeof request.recordId==='string'&&!state.trash.some(t=>t.area==='foods'&&t.item.id===request.recordId),'Identidad en papelera o inválida');
 let item;
 if(c.type==='create'){
  check(obj(c.fields)&&Object.keys(c.fields).every(k=>foodFields.has(k))&&!state.foods.some(f=>f.id===request.recordId),'Identidad o campos incompatibles');
  item={...c.fields,id:request.recordId,day:request.date};
 }else if(c.type==='edit'){
  const old=state.foods.find(f=>f.id===request.recordId);
  check(old?.day===request.date&&obj(c.fields)&&Object.keys(c.fields).length>0&&Object.keys(c.fields).every(k=>foodFields.has(k)),'Edición o identidad incompatible');
  item={...old,...c.fields};
 }else throw Error('Operación Nutrición todavía no habilitada en el contrato');
 const next=rules.change84(state,{type:'upsert',area:'foods',item},request.now);
 rules.validate84(next);
 return proposal(request,'preferences',next);
}
