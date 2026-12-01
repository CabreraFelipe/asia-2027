import {inventoryLegacyVacation,vacationBook,previewVacation,vacationCalendarPreview} from '../src/personal-vacations-v12.mjs';
function runTests(){
 let n=0;const check=v=>{if(!v)throw Error("Case "+(n+1));n++};const reject=f=>{let failed=false;try{f()}catch{failed=true}check(failed)};
 const p={id:"vac-"+"a".repeat(32),title:"Viaje",start:"2027-02-01",end:"2027-02-07",approach:"maintain",disciplines:["strength","running"],minutes:20,daysPerWeek:3,equipment:[],nutrition:"flexible",cancelled:false};const b=(periods,opts)=>vacationBook({version:1,periods},opts);
 check(vacationBook().periods.length===0);check(b([p]).periods.length===1);reject(()=>b([{...p,end:"2027-01-01"}]));reject(()=>b([{...p,minutes:120}]));reject(()=>b([p,{...p,id:"vac-"+"b".repeat(32)}]));reject(()=>b([{...p,start:"2026-12-26",end:"2027-01-07"}],{legacy:true}));check(b([p],{legacy:true}).periods.length===1);
 const core={asia:{vacationStart:"2026-12-26",vacationEnd:"2027-01-07"}},source={diet:{"2026-12-27":{vacActivity44:true},"2026-12-28":{vacActivity44:false},"2026-12-29":{}}};const before=JSON.stringify(source),i=inventoryLegacyVacation(source,core);check(i.activity.length===2&&i.activity[1].value===false);check(i.resume==="2027-01-08");check(JSON.stringify(source)===before);reject(()=>inventoryLegacyVacation(source,{asia:{}}));
 const result=previewVacation(p,{disciplines:["running"]});check(result.options.length===1&&result.unmatched[0]==="strength");check(result.options[0].description.includes("Caminata")&&!result.changesOriginal);check(previewVacation({...p,approach:"rest",daysPerWeek:0},{disciplines:["running"]}).options.length===0);check(previewVacation({...p,equipment:["safe-running-route"]},{disciplines:["running"]}).options[0].description.includes("Trote"));return n;
}
console.log('Vacation draft:',runTests(),'checks passed');

function calendarTests(){
 const p={id:"vac-"+"b".repeat(32),title:"Descanso",start:"2027-02-01",end:"2027-02-07",approach:"maintain",disciplines:["strength","running","sport"],minutes:25,daysPerWeek:2,equipment:["safe-running-route"],nutrition:"flexible",cancelled:false};
 const diary={settings:{},work:{"2027-02-01_0":{}},running1174:{sessions:{}},sport1177:{profiles:{p:{safeSpace:true,symptoms:"Sin síntomas preocupantes"}},sessions:{}}};
 const apis={strength:{planned:d=>d==="2027-02-01"||d==="2027-02-05"?0:null},running:{planned:(_,d)=>d==="2027-02-02"?{minutes:40}:d==="2027-02-06"?{minutes:30}:null},sport:{planned:(_,d)=>d==="2027-02-03"?{minutes:30,profileId:"p"}:null,eventsOn:(_,d)=>d==="2027-02-04"?[{}]:[]}};
 let count=0;const check=v=>{if(!v)throw Error("Calendar case "+(count+1));count++};const before=JSON.stringify(diary);const gym={active:null,sessions:[],planned:[]};const result=vacationCalendarPreview(p,diary,apis,"2027-02-01",{gym});
 check(result.originalDays.length===5);check(result.protectedDays.some(x=>x.day==="2027-02-01"&&x.reason==="recorded"));check(result.protectedDays.some(x=>x.day==="2027-02-03"&&x.reason==="sport-event"));check(result.suggestions.length===2&&result.suggestions[0].day==="2027-02-02"&&result.suggestions[0].minutes===20);check(result.suggestions[1].day==="2027-02-06"&&result.suggestions[1].minutes===15);check(!result.changesOriginal&&result.requiresReview);check(JSON.stringify(diary)===before);check(vacationCalendarPreview({...p,approach:"rest",daysPerWeek:0},diary,apis,"2027-02-01").suggestions.length===0);check(vacationCalendarPreview(p,diary,apis,"2027-02-07").suggestions.length===0);check(vacationCalendarPreview({...p,cancelled:true},diary,apis,"2027-02-01").suggestions.length===0);check(vacationCalendarPreview({...p,daysPerWeek:1},diary,apis,"2027-02-01",{gym}).suggestions.length===1);return count;
}
console.log("Vacation calendar:",calendarTests(),"checks passed");

function travelCases(){
 const p={id:'vac-'+'c'.repeat(32),title:'Viaje',start:'2027-02-01',end:'2027-02-07',approach:'maintain',disciplines:['running','sport'],minutes:20,daysPerWeek:3,equipment:['safe-running-route'],nutrition:'flexible',cancelled:false};
 const diary={settings:{goals101:{version:2}},work:{},sport1177:{profiles:{p:{safeSpace:true,symptoms:'Sin síntomas preocupantes'}}}};
 const api={strength:{planned:()=>null},running:{planned:(_,d)=>d===p.start?{minutes:40}:null},sport:{planned:(_,d)=>d==='2027-02-03'?{minutes:40,profileId:'p'}:null,eventsOn:()=>[]}};
 let n=0;const check=v=>{if(!v)throw Error('Travel case '+(n+1));n++};const reject=f=>{let bad=false;try{f()}catch{bad=true}check(bad)};
 const gym={active:null,sessions:[],planned:[]};
 const run=(period=p,travel={},d=diary)=>vacationCalendarPreview(period,d,api,p.start,{gym,...travel});
 check(run().suggestions.length===1);check(run().protectedDays.some(x=>x.reason==='travel-space-review'));
 check(run(p,{safeSportSpace:true}).suggestions.length===2);
 check(run({...p,equipment:[]}).suggestions.length===0);
 check(run({...p,equipment:[]}).protectedDays.some(x=>x.reason==='travel-route-review'));
 for(const gym of [{active:{date:p.start},sessions:[],planned:[]},{active:null,sessions:[{date:p.start}],planned:[]},{active:null,sessions:[],planned:[{date:p.start}]}]){check(run(p,{gym}).suggestions.length===0);check(run(p,{gym}).protectedDays.some(x=>x.reason==='gym-pro'))}
 check(run(p,{gym:undefined,safeSportSpace:true}).suggestions.length===0);
 check(run(p,{gym:undefined}).protectedDays.some(x=>x.reason==='gym-pro-unavailable'));
 check(run(p,{gym:{...gym,active:{date:'2027-01-31'}},safeSportSpace:true}).suggestions.length===0);
 for(const invalid of [null,{}, {...gym,active:{}},{...gym,sessions:[null]},{...gym,planned:[{date:'2027-02-30'}]}])reject(()=>run(p,{gym:invalid}));
 reject(()=>run(p,{gym:{}}));reject(()=>run({...p,start:'2026-12-26',end:'2027-01-07'},{},{...diary,settings:{goals101:{version:1}}}));
 return n;
}
console.log('Travel safeguards:',travelCases(),'checks passed');
