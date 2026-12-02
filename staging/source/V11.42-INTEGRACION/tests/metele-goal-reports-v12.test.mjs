import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {previewGoalLifecycleV12} from '../src/metele-goal-reports-v12.mjs';
function cases(api){
 let n=0;const check=v=>{if(!v)throw Error("Goal case "+(n+1));n++};const reject=f=>{let failed=false;try{f()}catch{failed=true}check(failed)};
 const today="2027-03-08",id="asia-2027",g={id,title:"Asia 2027",kind:"Peso corporal",target:"72 kg",motivation:"",start:"2026-11-16",deadline:"2027-03-08",status:"Activa",closedOn:"",result:""};
 const book={version:1,primary:id,items:[g]},diary={body:{"2026-11-15":{weight:99},"2026-11-16":{weight:80},"2027-03-08":{weight:75},"2027-03-09":{weight:72}}};
 const before=JSON.stringify([book,diary]);
 const call=(action,extra={})=>previewGoalLifecycleV12({book,goalId:id,today,api,diary,action,...extra});
 const closure=call({type:"close",outcome:"partial",reflection:"Avancé"},{includeWeight:true,motivation:"Viaje"});
 check(closure.after.primary==="");check(closure.after.items[0].status==="Cerrada");check(closure.report.outcome==="partial");check(closure.report.weight.observations===2);check(closure.report.weight.changeKg===-5);check(closure.report.goal.motivation==="Viaje");check(JSON.stringify([book,diary])===before);
 const missing=call({type:"close",outcome:"not-assessable",reflection:""},{includeWeight:true,diary:{body:{}}});check(missing.report.weight.observations===0&&missing.report.weight.changeKg===null);
 check(call({type:"close",outcome:"achieved",reflection:""}).report.weight===null);
 check(call({type:"close",outcome:"achieved",reflection:""}).after.items[0].status==="Alcanzada");
 const extension=call({type:"extend",deadline:"2027-04-01"});check(extension.after.items[0].deadline==="2027-04-01"&&extension.after.primary===id&&extension.previousDeadline===g.deadline);
 reject(()=>call({type:"extend",deadline:"2027-03-01"}));reject(()=>call({type:"close",outcome:"unknown",reflection:""}));reject(()=>call({type:"close",outcome:"partial",reflection:""},{today:"2026-01-01"}));reject(()=>call({type:"close",outcome:"partial",reflection:""},{book:closure.after}));
 check(call({type:"close",outcome:"partial",reflection:""},{includeWeight:true,diary:{body:{"2026-11-16":{weight:80}}}}).report.weight.changeKg===null);
 check(closure.requiresReview&&extension.requiresReview);return n;
}
const ctx=createContext({module:{exports:{}}});for(const n of ['core105.js','extras830.js','goals101.js'])runInContext(readFileSync(new URL('../../../../'+n,import.meta.url),'utf8'),ctx);console.log('Goal lifecycle native legacy:',cases(ctx.module.exports),'checks passed');
