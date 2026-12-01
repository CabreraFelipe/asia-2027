import {createMeteleNewsControllerV12} from '../src/metele-news-ui-v12.mjs';
async function cases(){
 let n=0;const check=v=>{if(!v)throw Error("News UI case "+(n+1));n++};const reject=async f=>{let failed=false;try{await f()}catch{failed=true}check(failed)};
 const a={id:"news-a",date:"2026-12-01",version:"V12.0",kind:"release",title:"Una mejora",body:"Texto"};let state={version:1,read:[]},revision="1",commits=0,fail=false;
 const c=createMeteleNewsControllerV12({catalog:[a],readSnapshot:()=>({state,revision}),commitRead:async x=>{commits++;if(fail||x.expectedRevision!==revision)return false;state=x.state;revision=String(Number(revision)+1);return true},readUpdateState:()=>({})});
 check(c.read().unread===1&&commits===0);fail=true;await reject(()=>c.mark([a.id]));check(c.read().unread===1);fail=false;check((await c.mark([a.id])).unread===0);const saved=commits;await c.mark([a.id]);check(commits===saved);await reject(()=>c.mark(["news-unknown"]));c.close();await reject(async()=>c.read());
 return n;
}
console.log('News UI controller:',await cases(),'checks passed');
