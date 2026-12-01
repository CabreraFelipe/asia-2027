import {createMeteleNewsControllerV12,createNewsDiarySnapshotV12} from '../src/metele-news-ui-v12.mjs';
async function cases(){
 let n=0;const check=v=>{if(!v)throw Error("News UI case "+(n+1));n++};const reject=async f=>{let failed=false;try{await f()}catch{failed=true}check(failed)};
 const a={id:"news-a",date:"2026-12-01",version:"V12.0",kind:"release",title:"Una mejora",body:"Texto"};let state={version:1,read:[]},revision="1",commits=0,fail=false;
 const c=createMeteleNewsControllerV12({catalog:[a],readSnapshot:()=>({state,revision}),commitRead:async x=>{commits++;if(fail||x.expectedRevision!==revision)return false;state=x.state;revision=String(Number(revision)+1);return true},readUpdateState:()=>({})});
 check(c.read().unread===1&&commits===0);fail=true;await reject(()=>c.mark([a.id]));check(c.read().unread===1);fail=false;check((await c.mark([a.id])).unread===0);const saved=commits;await c.mark([a.id]);check(commits===saved);await reject(()=>c.mark(["news-unknown"]));c.close();await reject(async()=>c.read());
 return n;
}
console.log('News UI controller:',await cases(),'checks passed');


async function lifecycleCases(){
 const a={id:"news-a",date:"2026-12-01",version:"V12.0",kind:"release",title:"Una mejora",body:"Texto"},b={...a,id:"news-b"};
 const ready={waitingVerified:true,sameScope:true,dirty:false,activeWorkout:false,syncing:false,recovering:false,editing:false,storageVerified:true};
 let n=0;const check=x=>{if(!x)throw Error("News lifecycle case "+(n+1));n++};const reject=async f=>{let error=false;try{await f()}catch{error=true}check(error)};
 let revision="1",state={version:1,read:[]},mode="ack-only",resolve=null,calls=0;
 const c=createMeteleNewsControllerV12({catalog:[a,b],readSnapshot:()=>({revision,state}),readUpdateState:()=>ready,commitRead:async x=>{
  calls++;
  if(x.expectedRevision!==revision)return false;
  if(mode==="ack-only")return true;
  if(mode==="same-revision"){state=x.state;return true}
  if(mode==="drop-history"){state={version:1,read:[b.id]};revision=String(Number(revision)+1);return true}
  if(mode==="defer"){await new Promise(ok=>{resolve=ok});if(x.expectedRevision!==revision)return false}
  state=x.state;revision=String(Number(revision)+1);return true;
 }});
 check(c.read().unread===2&&c.read().update.ready);
 await reject(()=>c.mark([a.id]));check(c.read().unread===2);
 mode="same-revision";await reject(()=>c.mark([a.id]));
 // Restore a verified synthetic state; never treat the invalid receipt as success.
 state={version:1,read:[a.id]};revision="2";mode="drop-history";
 await reject(()=>c.mark([b.id]));
 state={version:1,read:[a.id]};revision="4";mode="defer";
 let pending=c.mark([b.id]);check(c.read().update.reason==="busy"&&!c.read().update.ready);
 const before=calls;await reject(()=>c.mark([a.id]));check(calls===before);
 resolve();const saved=await pending;check(saved.unread===0&&saved.update.ready);
 const writes=calls;await c.mark([a.id]);check(calls===writes);
 state={version:1,read:[a.id]};revision="6";pending=c.mark([b.id]);revision="7";resolve();await reject(()=>pending);check(c.read().unread===1);
 pending=c.mark([b.id]);c.close();resolve();await reject(()=>pending);await reject(async()=>c.read());const closedCalls=calls;await reject(()=>c.mark([a.id]));check(calls===closedCalls);
 return n;
}
console.log("News lifecycle and confirmation:",await lifecycleCases(),"checks passed");

const catalog=[{id:'news-guide',date:'2026-12-01',version:'V11.42',kind:'guide',title:'Guía',body:'Texto'}];
let raw=null,state,verified=true,calls=0;
const readSnapshot=createNewsDiarySnapshotV12({catalog,readDiary:()=>{if(!verified)throw Error('Sin permiso');return {raw,state}}});
const fresh=createMeteleNewsControllerV12({catalog,readSnapshot,readUpdateState:()=>null,commitRead:async()=>{calls++;state={version:1,read:['news-guide']};raw=JSON.stringify(state);return true}});
let count=0;const check=x=>{if(!x)throw Error('Fresh news '+(count+1));count++},reject=async f=>{let failed=false;try{await f()}catch{failed=true}check(failed)};
const initial=readSnapshot();check(typeof initial.revision==='string'&&!initial.writable&&fresh.read().unread===1&&!fresh.read().writable);
check(readSnapshot().revision===initial.revision);await reject(()=>fresh.mark(['news-guide']));check(calls===0);
raw='{"body":{},"settings":{}}';check(readSnapshot().revision!==initial.revision&&fresh.read().writable&&fresh.read().unread===1);
check((await fresh.mark(['news-guide'])).unread===0&&calls===1);
verified=false;await reject(async()=>fresh.read());verified=true;
raw=null;await reject(async()=>fresh.read());state=undefined;check(fresh.read().unread===1&&!fresh.read().writable);
fresh.close();await reject(async()=>fresh.read());
console.log('News fresh account and verified revision:',count,'checks passed');
