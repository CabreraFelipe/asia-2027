import {vacationTodayV12} from '../src/personal-vacations-v12.mjs';
function dailyCases(){
 const p={id:'vac-'+'1'.repeat(32),title:'Viaje',start:'2027-02-01',end:'2027-02-14',approach:'maintain',disciplines:['running'],minutes:20,daysPerWeek:2,equipment:['safe-running-route'],nutrition:'flexible',cancelled:false};
 const api={strength:{planned:()=>null},running:{planned:(_,d)=>['2027-02-01','2027-02-03','2027-02-05','2027-02-08','2027-02-09'].includes(d)?{minutes:40}:null},sport:{planned:()=>null,eventsOn:()=>[]}};
 const diary={settings:{goals101:{version:2}},diet:{},body:{},work:{},personalVacationsV12:{version:1,periods:[p]}},gym={active:null,planned:[],sessions:[]},before=JSON.stringify(diary);
 let n=0;const check=x=>{if(!x)throw Error('Daily case '+(n+1));n++},run=(day,d=diary,context={gym})=>vacationTodayV12(d,api,day,context);
 check(run('2027-01-31').state==='outside');
 check(run('2027-02-01').state==='optional'&&run('2027-02-01').suggestion.minutes===20);
 check(run('2027-02-02').state==='protected'&&run('2027-02-02').reason==='adjacent-activity');
 check(run('2027-02-03').state==='optional'&&run('2027-02-03').capacity.remaining===1);
 check(run('2027-02-05').reason==='weekly-capacity');
 check(run('2027-02-08').state==='optional'&&run('2027-02-08').capacity.remaining===2);
 check(run('2027-02-15').state==='return');
 check(run('2027-02-16').state==='outside');
 check(run('2027-02-01',diary,{}).reason==='gym-pro-unavailable');
 check(run('2027-02-01',diary,{gym:{...gym,active:{date:'2027-01-31'}}}).reason==='gym-pro');
 check(run('2027-02-03',{...diary,work:{'2027-02-03_0':{}}}).reason==='recorded');
 check(run('2027-02-03',{...diary,work:{'2027-02-02_0':{}}}).reason==='weekly-capacity');
 check(run('2027-02-03',{...diary,running1174:{sessions:{x:{day:'2027-02-02'}}}}).reason==='weekly-capacity');
 check(run('2027-02-03',{...diary,sport1177:{sessions:{x:{day:'2027-02-02'}}}}).reason==='weekly-capacity');
 check(run('2027-02-03',diary,{gym:{...gym,sessions:[{date:'2027-02-02'}]}}).reason==='weekly-capacity');
 const withPeriod=x=>({...diary,personalVacationsV12:{version:1,periods:[{...p,...x}]}});
 check(run('2027-02-01',withPeriod({approach:'rest',daysPerWeek:0})).state==='rest');
 check(run('2027-02-01',withPeriod({cancelled:true})).state==='outside');
 check(run('2027-02-01',withPeriod({equipment:[]})).reason==='travel-route-review');
 check(JSON.stringify(diary)===before);
 return n;
}
console.log('Vacation daily guidance:',dailyCases(),'checks passed');
