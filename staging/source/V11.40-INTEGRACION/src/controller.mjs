// Integrated candidate controller. Synthetic only, not a deployed PWA.
import {sessionReader} from '../../V11.26-INTEGRACION/src/session-vault.mjs';
import {openOfflineEditing,reconcileOffline,exportOfflineConflict} from '../../V11.37-INTEGRACION/src/offline-session.mjs';
import {prepareLargeSync} from '../../V11.38-INTEGRACION/src/large-sync-client.mjs';
import {prepareFullImport} from '../../V11.35-INTEGRACION/src/full-archive.mjs';
import {prepareSelectiveRestore} from '../../V11.32-INTEGRACION/src/selective-restore.mjs';
import {createAccountServices} from '../../V11.39-INTEGRACION/src/service-client.mjs';
import {syncManaged1170} from './managed-sync1170.mjs';
const check=(x,m)=>{if(!x)throw Error(m)};
const same=(a,b)=>a.accountId===b.accountId&&a.csrf===b.csrf;
function transient(){const m=new Map();return Object.freeze({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size}})}
export async function createController({origin,fetcher=fetch,repository,pending,policy,passphrase,mount,beforeOpen=async()=>{},expectedIdentity=null,managedWrite=false,recoveryOnly=false,recoveryReview=null,recoveryAction=null,onState=()=>{},now=Date.now}){
 check(/^https:\/\/asia-v1111-identity-staging\.[a-z0-9-]+\.workers\.dev$/.test(origin)&&typeof mount==='function'&&typeof beforeOpen==='function','Origen o montaje inválido');
 const read=sessionReader({origin,fetcher}),identity=await read();
 check(!expectedIdentity||same(identity,expectedIdentity),'La sesión cambió');
 let revokeView=null;
 let state='maintenance',busy=false,plan=null,editing=null,services=null,view=null,closing=false,locked=false,restricted=recoveryOnly===true,syncState=null;
 const publish=next=>{state=next;try{onState(next)}catch{}};
 function lock(){if(locked||state==='closed')return;locked=true;syncState=null;revokeView?.();services?.close();view?.remove();view=null;publish('locked')}
 function active(){if(editing&&now()>=editing.deadline)lock();check(!locked&&state!=='closed','Sesión bloqueada')}
 async function verify(){active();let s;try{s=await read()}catch(e){if(e.revoked===true)lock();throw e}
  active();if(!same(s,identity)){lock();throw Error('La sesión cambió')}return s}
 const options={readSession:verify,origin,fetcher,repository,pending,policy,passphrase,now,managedWrite};
 const maintenance=()=>check(state==='maintenance'&&!busy&&!plan,'Cerrá el diario y la operación pendiente');
 const normal=()=>{check(!restricted,'Modo exclusivo de recuperación. Volvé a verificar el acceso antes de abrir o sincronizar.');maintenance()};
 async function operation(fn){check(!busy,'Operación en curso');busy=true;try{return await fn()}finally{busy=false}}
 async function prepare(fn){maintenance();return operation(async()=>{
  await verify();const p=await fn();plan=p;let active=true;
  return Object.freeze({...Object.fromEntries(Object.entries(p).filter(([k])=>!['commit','apply','cancel'].includes(k))),
   cancel(){check(active&&!busy,'Plan cerrado o en curso');active=false;p.cancel();plan=null},
   async apply(confirm){check(active&&plan===p&&state==='maintenance','Plan cerrado');return operation(async()=>{try{await verify();const result=await (p.commit??p.apply)(confirm);active=false;plan=null;return result}catch(e){p.cancel();active=false;plan=null;throw e}})}
  });
 })}
 async function closeEditing(){
  closing=true;try{check(view.pending()===0,'Hay operaciones en curso');await editing.flush();await editing.close();revokeView?.();services.close();view?.remove();view=null;editing=null;services=null;if(!locked)publish('maintenance')}finally{closing=false}
 }
 async function syncNow(reconcileBranch){
  try{const result=await syncManaged1170(options,{reconcileBranch});active();syncState=result;return result}
  catch(e){if(!locked)syncState={kind:'retry-required'};throw e}
 }
 publish('maintenance');
 return Object.freeze({
  get state(){return state},get recoveryOnly(){return restricted},get canManagedSync(){return managedWrite&&!restricted},get syncState(){return syncState},get canRetrySync(){return managedWrite&&!restricted&&state==='maintenance'&&!busy&&!plan&&syncState?.kind==='retry-required'},get hasPlan(){return plan!==null},get busy(){return busy},get status(){return editing?.status??null},
  async probeSession(){if(locked||state==='closed')return 'skipped';if(editing&&now()>=editing.deadline){lock();return 'expired'}if(busy)return 'skipped';return operation(async()=>{try{await verify();return 'verified'}catch{return locked?'locked':'unavailable'}})},
  async openDiary(){normal();return operation(async()=>{
   await verify();const initialSetup=(await beforeOpen())===true;await verify();editing=await openOfflineEditing({...options,onStatus:()=>{try{onState(state)}catch{}}});
   try{
    services=await createAccountServices({origin,readSession:verify,fetcher});
    let calls=0,revoked=false;const temporary=transient();
    revokeView=()=>{revoked=true;while(temporary.length)temporary.removeItem(temporary.key(0))};
    const readable=()=>{active();check(!revoked,'Diario cerrado')};
    const writable=()=>{readable();check(!closing,'Diario cerrándose')};
    const guarded=fn=>async(...a)=>{writable();calls++;try{const result=await fn(...a);readable();return result}finally{calls--}};
    const m=editing.moduleStore,serviceFacade=Object.freeze({available:()=>!revoked&&!closing&&!locked&&now()<editing.deadline&&services.available(),request:guarded(services.request)});
    const storage=Object.freeze({getItem(k){readable();return editing.storage.getItem(k)},setItem(k,v){writable();editing.storage.setItem(k,v)},removeItem(k){writable();editing.storage.removeItem(k)},key(i){readable();return editing.storage.key(i)},get length(){readable();return editing.storage.length}});
    const sessionStorage=Object.freeze({getItem(k){readable();return temporary.getItem(k)},setItem(k,v){writable();temporary.setItem(k,v)},removeItem(k){writable();temporary.removeItem(k)},key(i){readable();return temporary.key(i)},get length(){readable();return temporary.length}});
    const fixture=Object.freeze({storage,initialGoalSetup:initialSetup&&storage.getItem('asia2027-v1')===null,sessionStorage,services:serviceFacade,moduleStore:Object.freeze({read:guarded(m.read),write:guarded(m.write),readPair:guarded(m.readPair),replacePair:guarded(m.replacePair),close(){}})});
    view=await mount(fixture);check(view&&typeof view.remove==='function','Montaje incompleto');
    await verify();
    view.pending=()=>calls;view.show?.();publish('editing');
   }catch(e){revokeView?.();services?.close();view?.remove?.();view=null;try{await editing.close()}catch{}editing=null;throw e}
  })},
  async closeDiary(){check(state==='editing'&&!busy&&!closing,'Diario no disponible');return operation(async()=>{
   await closeEditing();
  })},
  async saveAndSync(){check(managedWrite&&!restricted&&!busy&&!plan&&!closing&&['editing','maintenance'].includes(state),'Sincronización no disponible');return operation(async()=>{if(state==='editing')await closeEditing();return syncNow(true)})},
  async retryManagedSync(){check(managedWrite&&!restricted&&syncState?.kind==='retry-required','No hay reintento solicitado');maintenance();return operation(()=>syncNow(false))},
  async reconcile(confirmation){normal();return operation(async()=>{await verify();return reconcileOffline({...options,maintenanceConfirmed:true,confirmed:confirmation===true})})},
  async inspectPending(){maintenance();return operation(async()=>{await verify();const p=await pending.inspect(identity.accountId);return p?{phase:p.phase}:null})},
  async exportConflict(backupPhrase){normal();return operation(()=>exportOfflineConflict({...options,backupPhrase}))},
  prepareRecoveryReview({oldPhrase,backupPhrase}){return prepare(async()=>{check(typeof recoveryReview==='function','Revisión no disponible');return recoveryReview({...options,oldPhrase,backupPhrase,maintenanceConfirmed:true})})},
  prepareRecoveryAction({oldPhrase,backupPhrase}){return prepare(async()=>{check(typeof recoveryAction==='function','Recuperación no disponible');const p=await recoveryAction({...options,oldPhrase,backupPhrase,maintenanceConfirmed:true});return Object.freeze({...p,async apply(c){if(['ready','ready-finalize'].includes(p.kind))restricted=true;return p.apply(c)}})})},
  prepareSync({allowTransportChange=false}={}){normal();return prepare(async()=>{check(!await pending.inspect(identity.accountId),'Conciliá primero los cambios pendientes');return prepareLargeSync({...options,maintenanceConfirmed:true,allowTransportChange})})},
  prepareImport({envelope,sourcePhrase}){normal();return prepare(async()=>{check(!await pending.inspect(identity.accountId),'Conciliá primero los cambios pendientes');return prepareFullImport({...options,envelope,sourcePhrase,accountPhrase:passphrase})})},
  prepareRestore({envelope,recoveryPhrase,backupPhrase}){normal();return prepare(async()=>{check(!await pending.inspect(identity.accountId),'Conciliá primero los cambios pendientes');return prepareSelectiveRestore({...options,repository:repository.local,envelope,recoveryPhrase,backupPhrase})})},
  async logout(){maintenance();return operation(async()=>{await verify();check(!await pending.inspect(identity.accountId),'Conciliá primero los cambios pendientes');const r=await fetcher(origin+'/v11.11/auth/logout',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'X-Asia-CSRF':identity.csrf}});check(r.ok&&(await r.json()).ok===true,'Cierre remoto no confirmado');publish('closed')})}
 });
}
