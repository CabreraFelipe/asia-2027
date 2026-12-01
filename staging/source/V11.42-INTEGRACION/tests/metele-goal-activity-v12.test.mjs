import {goalActivityReportV12} from '../src/metele-goal-activity-v12.mjs';
function activityCases(){
 let n=0;const check=v=>{if(!v)throw Error("Activity case "+(n+1));n++};const reject=f=>{let failed=false;try{f()}catch{failed=true}check(failed)};
 const goal={id:"goal-a",start:"2026-11-01"},book={items:[goal]},closedOn="2026-12-01";
 const diary={running1174:{sessions:{a:{day:"2026-11-10",distanceM:5000,seconds:1500},b:{day:"2026-12-01",distanceM:10000,seconds:3000},c:{day:"2026-12-02",distanceM:1000,seconds:300}}},work:{"2026-11-10-a":{ex:{press:[{done:true}]}},"2026-11-10-b":{ex:{press:[{done:true}]}},"2026-11-12":{ex:{press:[{done:false}]}}},sport1177:{profiles:{a:{id:"a",goalId:goal.id},b:{id:"b",goalId:"other"}},sessions:{a:{profileId:"a",day:"2026-11-15",minutes:30},b:{profileId:"b",day:"2026-11-15",minutes:60}},metrics:{a:{profileId:"a",day:"2026-11-10"},b:{profileId:"b",day:"2026-11-10"}}}};
 const gym={sessions:[{date:"2026-11-10",entries:[{series:[{kind:"effective",done:true},{kind:"warmup",done:true},{kind:"effective",done:false}]}]}]};
 // Fixture validators verify dispatch; production must inject native validators.
 let calls=0;const api={running:{validate(x,g){check(g===book);calls++;return x??{sessions:{}}}},sport:{validate(x,g){check(g===book);calls++;return x??{profiles:{},sessions:{},metrics:{}}}},validateGym(x){calls++;return x}};
 const args={goal,closedOn,diary,book,api,gym,include:["running","strength","sport"]};
 const before=JSON.stringify([diary,gym]);const result=goalActivityReportV12(args);
 check(calls===3);check(result.running.sessions===2&&result.running.distanceM===15000&&result.running.paceSecondsPerKm===300);check(result.running.attribution==="period-only");
 check(result.strength.classic.records===2&&result.strength.classic.recordedDays===1);check(result.strength.pro.effectiveSets===1&&result.strength.combinedTotal===null);
 check(result.sport.sessions===1&&result.sport.minutes===30&&result.sport.measurements===1);check(result.sport.attribution==="linked-profiles");check(JSON.stringify([diary,gym])===before);
 const empty=goalActivityReportV12({...args,diary:{},gym:undefined});check(empty.running.distanceM===null&&empty.running.paceSecondsPerKm===null);check(empty.strength.pro===null&&empty.strength.classic.recordedDays===0);check(empty.sport.minutes===null&&empty.sport.profiles===0);
 check(goalActivityReportV12({...args,include:[]}).running===null);reject(()=>goalActivityReportV12({...args,api:{}}));reject(()=>goalActivityReportV12({...args,include:["sport","sport"]}));reject(()=>goalActivityReportV12({...args,closedOn:"2026-10-01"}));reject(()=>goalActivityReportV12({...args,book:{items:[]}}));
 return n;
}
console.log('Goal activity:',activityCases(),'checks passed');
