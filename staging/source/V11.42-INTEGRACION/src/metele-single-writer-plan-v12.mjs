// Pure proposal for a future single writer, not a persistence adapter.
// Account/revision labels must originate from trusted, account-scoped reads.
// The caller must atomically revalidate the cutover/diary scope before writing.
// No existing interface is connected; legacy writers remain untouched.
import {inventoryGymConfigurationV12} from './metele-gym-configuration-inventory-v12.mjs';
import {projectNutritionHistoryV12} from './metele-unified-history-projection-v12.mjs';
import {prepareGymActiveParityV12} from './metele-gym-active-parity-v12.mjs';
import {prepareNutritionClosureV12,prepareSyntheticNutritionReopenV12} from './metele-nutrition-closure-v12.mjs';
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
const nativeFood=f=>f&&typeof f.id==='string'&&!f.id.startsWith('v6-food-')&&!Object.hasOwn(f,'legacyBasis')&&!Object.hasOwn(f,'legacySource');
export function planNutritionWriteV12(snapshot,request,rules){
 const {diary,read}=scope(snapshot,request,'preferences');
 check(typeof rules?.change84==='function','Motor Nutrición no disponible');
 const p=projectNutritionHistoryV12({diary,preferencesRead:read,validate84:rules.validate84,nativeRules:rules.nativeRules,totals84:rules.totals84});
 const groupFor=date=>p.days.find(d=>d.date===date);
 const state=copy(read.payload),c=copy(request.command),group=groupFor(request.date);
 const clearDate=(g,allowTrash=false)=>!g?.legacy&&g?.copyCount==null&&(!g?.needsReview||allowTrash&&g.reviewReasons.every(r=>r==='review-provenance')&&g.trash.length>0);
 check(p.undated.length===0&&clearDate(group,c.type==='restore'),'Historial clásico requiere conciliación');
 // Neither the existing audit nor trash is silently truncated.
 check(state.audit.length<200,'Historial de auditoría requiere preservación');
 const trashClaims=id=>state.trash.map((t,index)=>({t,index})).filter(({t})=>t.area==='foods'&&t.item.id===id);
 const occupied=id=>state.foods.some(f=>f.id===id)||trashClaims(id).length>0;
 const validNewId=id=>typeof id==='string'&&/^[a-zA-Z0-9-]{1,100}$/.test(id)&&!id.startsWith('v6-food-')&&!occupied(id);
 let action;
 if(c.type==='copy'){
  check(c.confirmed===true&&day(c.from)&&c.from!==request.date&&clearDate(groupFor(c.from)),'Copia requiere confirmación y origen conciliado');
  const originals=state.foods.filter(f=>f.day===c.from&&(c.meal===null||f.meal===c.meal));
  check(originals.length>0&&originals.every(nativeFood),'Origen no verificable');
  check(Array.isArray(c.ids)&&c.ids.length===originals.length&&new Set(c.ids).size===c.ids.length&&c.ids.every(validNewId),'Identidades de copia incompatibles');
  action={type:'copy',from:c.from,to:request.date,meal:c.meal,ids:c.ids};
 }else{
  check(typeof request.recordId==='string','Identidad inválida');
  const old=state.foods.find(f=>f.id===request.recordId),claims=trashClaims(request.recordId);
  if(c.type==='create'){
   check(validNewId(request.recordId)&&obj(c.fields)&&Object.keys(c.fields).every(k=>foodFields.has(k)),'Identidad o campos incompatibles');
   action={type:'upsert',area:'foods',item:{...c.fields,id:request.recordId,day:request.date}};
  }else if(c.type==='edit'){
   check(claims.length===0&&nativeFood(old)&&old.day===request.date&&obj(c.fields)&&Object.keys(c.fields).length>0&&Object.keys(c.fields).every(k=>foodFields.has(k)),'Edición o identidad incompatible');
   action={type:'upsert',area:'foods',item:{...old,...c.fields}};
  }else if(c.type==='delete'){
   check(c.confirmed===true,'Eliminación requiere confirmación');
   check(nativeFood(old)&&old.day===request.date&&claims.length===0,'Identidad no verificable');
   check(state.trash.length<100,'Papelera llena; no se descartarán registros');
   action={type:'delete',area:'foods',id:request.recordId};
  }else if(c.type==='restore'){
   check(c.confirmed===true,'Recuperación requiere confirmación');
   check(!old&&claims.length===1&&nativeFood(claims[0].t.item)&&claims[0].t.item.day===request.date&&claims[0].t.at===c.deletedAt,'Identidad o versión de papelera incompatible');
   action={type:'restore',index:claims[0].index};
  }else throw Error('Operación Nutrición todavía no habilitada en el contrato');
 }
 const next=rules.change84(state,action,request.now);
 rules.validate84(next);
 return proposal(request,'preferences',next);
}


// Synthetic integration contract only. Labels in these fixtures do not
// authenticate a real read or establish that a writer cutover has occurred.
// This envelope is deliberately not executable by any repository adapter.
export function planCoordinatedWriteV12(snapshot,request,rules){
 const c=snapshot?.coordination,expected=request?.expectedCoordination;
 check(obj(c)&&obj(expected)&&c.synthetic===true&&c.writerMode==='pro-only'&&
  c.accountId===request.accountId,'Coordinación sintética o escritor no verificable');
 check(typeof request.operationId==='string'&&/^[a-zA-Z0-9-]{1,100}$/.test(request.operationId)&&
  day(request.date)&&Number.isSafeInteger(request.now)&&request.now>0,'Identidad de operación inválida');
 const keys=['diaryVaultRevision','moduleVaultRevision','writerEpoch'];
 check(keys.every(k=>revision(c[k])&&c[k]===expected[k]),'Conflicto de revisión coordinada');
 const kind=request.kind;
 check(['gym-active','gym-history','nutrition-edit','nutrition-close','nutrition-reopen'].includes(kind),'Operación coordinada incompatible');
 const nutrition=kind.startsWith('nutrition');
 let goalRevision=null;
 if(nutrition){
  const g=snapshot.goalRead;
  check(g?.accountId===request.accountId&&g.date===request.date&&g.verified===true&&
   revision(g.revision)&&g.revision===request.expectedGoalRevision,'Metas o revisión de fecha no verificadas');
  goalRevision=g.revision;
 }
 let plan;
 if(kind==='gym-active'){
  const command=request.command;
  if(['substitute','discard','resetRest'].includes(command?.type)){
   const {read}=gymScope(snapshot,request,rules);
   check(read.payload.active?.id===request.recordId&&read.payload.active.date===request.date,'Sesión activa cambió');
   const parity=prepareGymActiveParityV12(read.payload,{...copy(command),sessionId:request.recordId,date:request.date,now:request.now});
   plan={...proposal(request,'gym',parity.nextPayload),beforeActive:parity.beforeActive,
    beforeRest:parity.beforeRest,requiresRecovery:parity.requiresRecovery};
  }else plan=planGymWriteV12(snapshot,request,rules);
 }else if(kind==='gym-history')plan=planFinalizedGymEditV12(snapshot,request,rules);
 else if(kind==='nutrition-edit')plan=planNutritionWriteV12(snapshot,request,rules);
 else if(kind==='nutrition-reopen')plan=prepareSyntheticNutritionReopenV12(snapshot,request,rules);
 else plan=prepareNutritionClosureV12(snapshot,request,rules);
 const historical=plan.status==='historical-preserved';
 return {status:historical?'historical-preserved':'synthetic-proposal',
  operationId:request.operationId,kind,accountId:request.accountId,date:request.date,
  preconditions:{diaryRevision:request.expectedDiaryRevision,moduleRevision:request.expectedModuleRevision,
   module:nutrition?'preferences':'gym',diaryVaultRevision:c.diaryVaultRevision,
   moduleVaultRevision:c.moduleVaultRevision,writerEpoch:c.writerEpoch,goalRevision},
  plan,requiresAtomicRevalidation:!historical,
  requiresDurableRecovery:!historical&&(plan.requiresRecovery===true||plan.requiresHistoryBackup===true||plan.requiresDurableRecovery===true),
  requiresOfficialLocation:['nutrition-close','nutrition-reopen'].includes(kind)&&!historical,
  canCommit:false,writePerformed:false};
}


// Evaluate an intentionally synthetic lost-response scenario for proposals
// that would change only a module. This is not a receipt implementation,
// authentication, persistence, or a mechanism for approving a real retry.
// The exact JSON comparisons here concern synthetic fixture representations.
export function inspectSyntheticOperationOutcomeV12(planned,evidence){
 const result=status=>({status,autoRetry:false,canCommit:false,writePerformed:false,syntheticOnly:true});
 if(!obj(planned)||planned.status!=='synthetic-proposal'||planned.canCommit!==false||
  planned.writePerformed!==false||planned.requiresAtomicRevalidation!==true||
  !['gym-active','gym-history','nutrition-edit'].includes(planned.kind)||
  !obj(planned.plan?.nextPayload)||!obj(planned.preconditions))return result('unsupported-proposal');
 const p=planned.preconditions;
 if(![p.diaryRevision,p.moduleRevision,p.diaryVaultRevision,p.moduleVaultRevision,p.writerEpoch].every(revision)||
  p.moduleRevision>=Number.MAX_SAFE_INTEGER-1||p.moduleVaultRevision>=Number.MAX_SAFE_INTEGER-1||
  p.module!==(planned.kind==='nutrition-edit'?'preferences':'gym')||
  (planned.kind==='nutrition-edit'?!revision(p.goalRevision):p.goalRevision!==null))return result('unsupported-proposal');
 if(evidence?.synthetic!==true||!obj(evidence.receipt)||!obj(evidence.readback))return result('outcome-uncertain');
 const {receipt,readback}=evidence;
 if(receipt.synthetic!==true||readback.synthetic!==true||receipt.outcome!=='applied'||
  receipt.operationId!==planned.operationId||receipt.accountId!==planned.accountId||
  JSON.stringify(receipt.proposal)!==JSON.stringify(planned))return result('outcome-uncertain');
 // No receipt is inferred from unchanged data or an advanced revision alone.
 // A later read is not exact evidence of the expected immediate result.
 const expected={diaryRevision:p.diaryRevision,moduleRevision:p.moduleRevision+1,module:p.module,
  diaryVaultRevision:p.diaryVaultRevision,moduleVaultRevision:p.moduleVaultRevision+1,
  writerEpoch:p.writerEpoch,goalRevision:p.goalRevision};
 if(readback.accountId!==planned.accountId||readback.date!==planned.date||
  !Object.entries(expected).every(([k,v])=>readback[k]===v)||
  JSON.stringify(readback.payload)!==JSON.stringify(planned.plan.nextPayload))return result('outcome-uncertain');
 // Matching synthetic evidence is not a verified production receipt.
 return result('synthetic-evidence-matches');
}
