import {meteleNewsV12,markMeteleNewsV12} from './metele-news-v12.mjs';
// Draft only. Use the existing encrypted account-scoped diary CAS, not native storage.
export function createNewsReadAdapterV12({catalog,editing,verify,canUse,accountId,validateDiary}={}){
 const check=(v,m)=>{if(!v)throw Error(m)},clone=x=>JSON.parse(JSON.stringify(x)),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 check(/^acct_[a-f0-9]{32}$/.test(accountId)&&[editing?.coachSnapshot,editing?.commitCoachDiary,verify,canUse,validateDiary].every(x=>typeof x==='function'),'Novedades no disponibles');
 const entries=clone(catalog);meteleNewsV12(entries);
 let cached=null,closed=false,flight=false,epoch=0,sequence=0;
 const guard=()=>check(!closed&&canUse(),'Sesión no disponible');
 const read=s=>{
  check(s?.accountId===accountId&&Number.isSafeInteger(s.revision)&&s.revision>=1&&Number.isSafeInteger(s.proRevision)&&s.proRevision>=0&&typeof s.diary==='string','Revisión no verificada');
  const d=JSON.parse(s.diary);validateDiary(d);return {diary:d,state:meteleNewsV12(entries,d.meteleNewsReadV12).state};
 };
 const remember=(snap,state)=>{cached={snap:clone(snap),state:clone(state),revision:'news-'+(++sequence)};return readSnapshot()};
 function readSnapshot(){guard();check(cached,'Consultá nuevamente');return {revision:cached.revision,state:clone(cached.state)}}
 async function refresh(){
  guard();check(!flight,'Operación en curso');flight=true;cached=null;const mark=++epoch;
  try{await verify();guard();const s=clone(await editing.coachSnapshot()),r=read(s);await verify();guard();const after=await editing.coachSnapshot();guard();check(mark===epoch&&eq(s,after),'Revisión cambió');return remember(s,r.state)}
  finally{flight=false}
 }
 async function commitRead(command){
  guard();check(!flight&&cached,'Revisá nuevamente');check(command&&Object.keys(command).length===2&&command.expectedRevision===cached.revision&&Object.hasOwn(command,'state'),'Revisión obsoleta');
  const initial=cached;flight=true;const mark=epoch;
  try{
   await verify();guard();const s=clone(await editing.coachSnapshot());guard();check(mark===epoch&&eq(s,initial.snap),'Revisión obsoleta');
   const {diary,state}=read(s),desired=meteleNewsV12(entries,command.state).state;
   check(eq(command.state,desired)&&state.read.every(id=>desired.read.includes(id)),'No se puede borrar historial de lectura');
   const added=desired.read.filter(id=>!state.read.includes(id)),next=markMeteleNewsV12(entries,state,added);
   check(eq(next,desired),'Lectura inválida');
   if(eq(next,state))return true;
   const updated={...diary,meteleNewsReadV12:next};validateDiary(updated);
   const expected=JSON.stringify(updated),after=await editing.coachSnapshot();guard();check(mark===epoch&&eq(after,s),'Revisión obsoleta');
   const ack=await editing.commitCoachDiary(s,expected);
   check(ack?.accountId===accountId&&ack.revision===s.revision+1&&ack.proRevision===s.proRevision,'Guardado no confirmado');
   await verify();guard();const confirmed=clone(await editing.coachSnapshot());guard();
   check(mark===epoch&&confirmed.accountId===accountId&&confirmed.revision===ack.revision&&confirmed.proRevision===ack.proRevision&&confirmed.diary===expected,'Guardado no confirmado');
   const verified=read(confirmed);remember(confirmed,verified.state);return true;
  }catch(e){cached=null;throw e}finally{flight=false}
 }
 return Object.freeze({refresh,readSnapshot,commitRead,invalidate(){epoch++;cached=null},close(){closed=true;epoch++;cached=null}});
}
