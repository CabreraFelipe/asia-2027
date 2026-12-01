import {projectHealthSources,appleLegacyRows} from '../src/health-sources.mjs';
import {normalizeDailyHealthV12,mergeDailyHealthV12} from '../src/health-daily-adapter-v12.mjs';
function adapterCases(){
 let count=0;const check=v=>{if(!v)throw Error("Adapter case "+(count+1));count++};const reject=f=>{let failed=false;try{f()}catch{failed=true}check(failed)};
 const d="2026-12-01",source={id:"health_"+"a".repeat(32),provider:"healthkit",status:"active",label:"Apple Salud",metrics:["step_count","walking_running_distance","sleep","apple_exercise_time","heart_rate_variability"]};
 const row=(metric,value,unit,revision=1)=>({day:d,metric,value,unit,revision,updatedAt:1795700000000});
 const records=[row("step_count",0,"count"),row("walking_running_distance",3000,"m"),row("sleep",420,"min"),row("apple_exercise_time",1800,"s")];
 const call=(rows=records,s=source)=>normalizeDailyHealthV12({source:s,batch:{version:1,aggregation:"daily-total",records:rows},from:d,to:d,today:d});
 const out=call(),get=m=>out.find(r=>r.metric===m);
 check(get("step_count").qty===0);check(get("walking_running_distance").qty===3&&get("walking_running_distance").units==="km");check(get("sleep").qty===7);check(get("apple_exercise_time").qty===30);check(out.every(r=>r.sourceId===source.id));check(call([]).length===0);
 check(call([...records,records[0]]).length===4);check(JSON.stringify(call([...records].reverse()))===JSON.stringify(out));
 reject(()=>call([...records,row("step_count",10,"count")]));reject(()=>call([row("step_count",0.5,"count")]));reject(()=>call([row("sleep",25,"h")]));reject(()=>call([row("sleep",7,"km")]));reject(()=>call([row("heart_rate_variability",50,"ms")]));
 reject(()=>call([{...records[0],sourceId:"other"}]));reject(()=>call([{...records[0],day:"2026-12-02"}]));reject(()=>call(records,{...source,status:"revoked"}));reject(()=>call(records,{...source,metrics:["step_count"]}));reject(()=>call(records,{...source,provider:"health-connect"}));
 const android=call(records.slice(0,3),{...source,provider:"health-connect",label:"Android"});check(android.length===3);check(appleLegacyRows(projectHealthSources({sources:[{...source,provider:"health-connect",label:"Android"}],records:android,from:d,to:d,today:d})).length===0);
 const revised=call([row("step_count",12,"count"),row("step_count",15,"count",2)]);check(revised.length===2&&revised[1].qty===15);
 reject(()=>normalizeDailyHealthV12({source,batch:{version:1,aggregation:"samples",records},from:d,to:d,today:d}));
 return count;
}
console.log('Health daily adapter:',adapterCases(),'checks passed');

function mergeCases(){
 let n=0;const check=v=>{if(!v)throw Error("Merge case "+(n+1));n++};const reject=f=>{let bad=false;try{f()}catch{bad=true}check(bad)};
 const d="2026-12-01",source={id:"health_"+"a".repeat(32),provider:"healthkit",status:"active",label:"Apple Salud",metrics:["step_count","resting_heart_rate"]};
 const row=(value,revision=1,day=d)=>({day,metric:"step_count",value,unit:"count",revision,updatedAt:1795700000000});
 const batch=records=>({version:1,aggregation:"daily-total",records});
 const call=(previous,rows,s=source)=>mergeDailyHealthV12({source:s,previous,batch:batch(rows),from:d,to:d,today:d});
 const first=call([], [row(100)]);check(first.added===1&&first.changed);
 const before=JSON.stringify(first.records);const replay=call(first.records,[row(100)]);check(replay.added===0&&!replay.changed);check(JSON.stringify(replay.records)===before);
 const second=call(first.records,[row(200,2)]);check(second.records.length===2&&second.added===1);check(JSON.stringify(first.records)===before);check(second.records[0]!==first.records[0]);
 reject(()=>call(second.records,[row(999)]));reject(()=>call(second.records,[row(999,2)]));
 reject(()=>call([{...first.records[0],sourceId:"health_"+"b".repeat(32)}],[row(200,2)]));
 reject(()=>call(first.records,[row(200,2)],{...source,status:"revoked"}));
 check(call(second.records,[]).added===0);check(call(second.records,[]).records.length===2);
 const old={...first.records[0],day:"2025-01-01"};
 const keep=call([old,...second.records],[row(200,2)]);check(keep.records.length===3&&keep.records[0].day==="2025-01-01");
 reject(()=>call([old,{...old,qty:77}],[]));
 reject(()=>call(first.records,[{...row(60),metric:"resting_heart_rate",unit:"bpm"}]));
 const p=projectHealthSources({sources:[source],records:second.records,from:d,to:d,today:d});check(p.length===1&&p[0].qty===200);
 return n;
}
console.log('Health daily merge:',mergeCases(),'checks passed');
