// Draft adapter for the existing account-scoped diary CAS. No mount, no automatic calendar changes.
export function createVacationPersistenceV12({editing,verify,today,canUse,accountId,validateBook,validateDiary}={}){
 const check=(v,m)=>{if(!v)throw Error(m)},copy=x=>JSON.parse(JSON.stringify(x)),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 check(/^acct_[a-f0-9]{32}$/.test(accountId)&&[verify,today,canUse,validateBook,validateDiary,editing?.coachSnapshot,editing?.commitCoachDiary].every(x=>typeof x==='function'),'Vacaciones no disponibles');
 let pending=null,flight=false,closed=false,epoch=0;
 const guard=()=>check(!closed&&canUse(),'Sesión no disponible');
 const read=s=>{
  check(s?.accountId===accountId&&Number.isSafeInteger(s.revision)&&s.revision>=1&&Number.isSafeInteger(s.proRevision)&&s.proRevision>=0&&typeof s.diary==='string','Diario o cuenta no verificados');
  const d=JSON.parse(s.diary);validateDiary(d);
  return d;
 };
 function calculate(d,command,date){return calculateVacationChangeV12(d,command,date,{validateBook,validateDiary});}
 async function review(command,expectedDiary){
  guard();check(!flight,'Operación en curso');pending=null;flight=true;const mark=++epoch;
  try{await verify();guard();const snap=copy(await editing.coachSnapshot());guard();const d=read(snap),date=today();
   check(snap.diary===expectedDiary,'El diario cambió');
   const cmd=copy(command),result=calculate(d,cmd,date);
   const after=await editing.coachSnapshot();guard();
   check(mark===epoch&&eq(snap,after)&&date===today(),'Revisión cambió');
   pending={snap,cmd,date,result};return {book:copy(result.book),revision:snap.revision,proRevision:snap.proRevision,changesCalendar:false};
  }finally{flight=false}
 }
 async function apply(command,expectedDiary){
  guard();check(!flight,'Operación en curso');const r=pending;pending=null;
  check(r&&eq(command,r.cmd)&&r.snap.diary===expectedDiary&&r.date===today(),'Revisá nuevamente');
  flight=true;const mark=epoch;
  try{await verify();guard();const snap=copy(await editing.coachSnapshot());guard();
   check(eq(snap,r.snap),'Cambió el diario o Gym PRO');
   const result=calculate(read(snap),r.cmd,r.date);
   check(eq(result,r.result),'La propuesta cambió');
   const after=await editing.coachSnapshot();guard();
   check(mark===epoch&&eq(after,snap)&&r.date===today(),'Cambió la revisión');
   const ack=await editing.commitCoachDiary(snap,result.diary);
   check(ack?.accountId===accountId&&ack.revision===snap.revision+1&&ack.proRevision===snap.proRevision,'Guardado no confirmado; volvé a consultar');
   await verify();guard();
   return {revision:ack.revision,proRevision:ack.proRevision,book:copy(result.book),localOnly:true,changesCalendar:false};
  }finally{flight=false}
 }
 return Object.freeze({review,apply,discard(){epoch++;pending=null},close(){closed=true;epoch++;pending=null}});
}

export function calculateVacationChangeV12(d,command,date,{validateBook,validateDiary}){
 const check=(v,m)=>{if(!v)throw Error(m)},copy=x=>JSON.parse(JSON.stringify(x)),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d,field='personalVacationsV12';
 validateDiary(d);
  check(day(date)&&command&&typeof command==='object'&&!Array.isArray(command),'Solicitud inválida');
  const legacy=d.settings?.goals101?.version===1;
  const book=validateBook(d[field],{legacy});
  const periods=copy(book.periods);
  if(command.kind==='create'||command.kind==='edit'){
   check(Object.keys(command).length===2&&command.period&&typeof command.period==='object','Solicitud inválida');
   const p=copy(command.period),i=periods.findIndex(x=>x.id===p.id);
   check(p.cancelled===false&&day(p.start)&&p.start>date,'Solo períodos futuros sin cancelar');
   if(command.kind==='create'){check(i===-1,'Período ya existe');periods.push(p)}
   else{check(i>=0&&!periods[i].cancelled&&periods[i].start>date,'Período no editable');periods[i]=p}
  }else if(command.kind==='cancel'){
   check(Object.keys(command).length===2&&typeof command.id==='string','Solicitud inválida');
   const i=periods.findIndex(x=>x.id===command.id);
   check(i>=0&&!periods[i].cancelled&&periods[i].start>date,'Período no cancelable');
   periods[i]={...periods[i],cancelled:true};
  }else throw Error('Acción desconocida');
  const next=validateBook({version:1,periods},{legacy});
  const result={...d,[field]:next};validateDiary(result);
  check(eq(Object.fromEntries(Object.entries(result).filter(([k])=>k!==field)),Object.fromEntries(Object.entries(d).filter(([k])=>k!==field))),'El diario original cambió');
  return {diary:JSON.stringify(result),book:next};
 }
