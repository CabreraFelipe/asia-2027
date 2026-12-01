import {meteleNewsV12,markMeteleNewsV12,safeUpdateV12} from '../src/metele-news-v12.mjs';
function cases(){
 let n=0;const check=v=>{if(!v)throw Error("Case "+(n+1));n++};const reject=f=>{let failed=false;try{f()}catch{failed=true}check(failed)};
 const a={id:"news-one",date:"2026-12-01",version:"V12.0",kind:"release",title:"Nueva versión",body:"Cambios disponibles."},b={...a,id:"news-two",date:"2026-12-02",kind:"guide"},c=[a,b];
 const v=meteleNewsV12(c);check(v.unread===2&&v.entries[0].id===b.id);const s=markMeteleNewsV12(c,v.state,[a.id]);check(meteleNewsV12(c,s).unread===1);check(v.state.read.length===0);check(JSON.stringify(markMeteleNewsV12(c,s,[a.id]))===JSON.stringify(s));check(meteleNewsV12(c).unread===2);
 check(meteleNewsV12([b],s).state.read.includes(a.id));reject(()=>markMeteleNewsV12(c,s,["news-unknown"]));reject(()=>meteleNewsV12([a,a]));reject(()=>meteleNewsV12([{...a,date:"2026-02-30"}]));reject(()=>meteleNewsV12([{...a,body:"<script>"}]));reject(()=>meteleNewsV12(c,{version:1,read:[a.id,a.id]}));reject(()=>meteleNewsV12(c,{version:2,read:[]}));
 const state={waitingVerified:true,sameScope:true,dirty:false,activeWorkout:false,syncing:false,recovering:false,editing:false,storageVerified:true};check(safeUpdateV12(state).ready);for(const k of ["dirty","activeWorkout","syncing","recovering","editing"])check(!safeUpdateV12({...state,[k]:true}).ready);for(const k of ["waitingVerified","sameScope","storageVerified"])check(!safeUpdateV12({...state,[k]:false}).ready);check(!safeUpdateV12({}).ready);return n;
}
console.log('News and safe update:',cases(),'checks passed');
