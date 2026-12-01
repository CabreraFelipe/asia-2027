import {createVacationPersistenceV12} from '../src/vacation-persistence-v12.mjs';
async function cases(create){
 const check=(v,m)=>{if(!v)throw Error(m||'Case '+(count+1));count++},reject=async f=>{let fail=false;try{await f()}catch{fail=true}check(fail)},copy=x=>JSON.parse(JSON.stringify(x));
 let count=0;
 const id='acct_'+'a'.repeat(32),other='acct_'+'b'.repeat(32),p={id:'vac-'+ 'c'.repeat(32),start:'2027-02-01',end:'2027-02-07',cancelled:false},cmd={kind:'create',period:p};
 const original={body:{},work:{},diet:{'2026-12-26':{vacActivity44:false}},settings:{goals101:{version:1,items:[{id:'asia-2027'}]}}};
 const validateBook=(x,{legacy})=>{if(x===undefined)return {version:1,periods:[]};if(x.version!==1||!Array.isArray(x.periods)||new Set(x.periods.map(p=>p.id)).size!==x.periods.length||legacy&&x.periods.some(p=>!p.cancelled&&p.start<='2027-01-07'&&p.end>='2026-12-26'))throw Error('Invalid fixture book');return copy(x)};
 const validateDiary=d=>{if(!d.body||!d.work||!d.diet)throw Error('Invalid fixture diary')};
 let snap={accountId:id,revision:1,proRevision:0,diary:JSON.stringify(original)},writes=0,date='2026-12-01',usable=true,ackBad=false;
 const editing={coachSnapshot:async()=>copy(snap),commitCoachDiary:async(expected,diary)=>{if(JSON.stringify(expected)!==JSON.stringify(snap))throw Error('CAS');snap={...snap,revision:snap.revision+1,diary};writes++;return {accountId:ackBad?other:snap.accountId,revision:snap.revision,proRevision:snap.proRevision}}};
 const open=()=>create({editing,verify:async()=>{},today:()=>date,canUse:()=>usable,accountId:id,validateBook,validateDiary});
 let c=open(),before=snap.diary;
 await reject(()=>c.apply(cmd,before));
 const view=await c.review(cmd,before);check(writes===0&&view.book.periods.length===1&&!view.changesCalendar);
 view.book.periods[0].start='2028-01-01';await reject(()=>c.apply({...cmd,period:{...p,start:'2028-01-01'}},before));check(writes===0);
 await c.review(cmd,before);snap.proRevision++;await reject(()=>c.apply(cmd,before));check(writes===0);
 await c.review(cmd,before);snap.accountId=other;await reject(()=>c.apply(cmd,before));check(writes===0);snap.accountId=id;
 await c.review(cmd,before);c.discard();await reject(()=>c.apply(cmd,before));
 await c.review(cmd,before);date='2026-12-02';await reject(()=>c.apply(cmd,before));date='2026-12-01';
 await c.review(cmd,before);const r=await c.apply(cmd,before);check(writes===1&&r.localOnly&&!r.changesCalendar);
 const saved=JSON.parse(snap.diary);delete saved.personalVacationsV12;check(JSON.stringify(saved)===JSON.stringify(original));
 await reject(()=>c.review(cmd,snap.diary));
 const edit={kind:'edit',period:{...p,end:'2027-02-08'}};before=snap.diary;await c.review(edit,before);await c.apply(edit,before);check(writes===2);
 const cancel={kind:'cancel',id:p.id};before=snap.diary;await c.review(cancel,before);const cancelled=await c.apply(cancel,before);check(writes===3&&cancelled.book.periods[0].cancelled);
 await reject(()=>c.review(edit,snap.diary));await reject(()=>c.review(cancel,snap.diary));
 await reject(()=>c.review({kind:'create',period:{...p,id:'legacy-overlap',start:'2026-12-26',end:'2027-01-07'}},snap.diary));
 await reject(()=>c.review({kind:'create',period:{...p,id:'historical',start:date}},snap.diary));
 usable=false;await reject(()=>c.review(cmd,snap.diary));usable=true;c.close();await reject(()=>c.review(cmd,snap.diary));
 c=open();const second={kind:'create',period:{...p,id:'vac-'+'d'.repeat(32)}};before=snap.diary;await c.review(second,before);ackBad=true;await reject(()=>c.apply(second,before));check(writes===4); // ambiguous acknowledgment must be re-read, never blindly retry
 await reject(()=>c.apply(second,before));check(writes===4);
 return count;
}
console.log('Vacation persistence contract (injected synthetic validators):',await cases(createVacationPersistenceV12),'checks passed');
