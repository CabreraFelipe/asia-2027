import {validateGoalHistoryV12} from './metele-goal-history-v12.mjs';
import {prepareGoalReviewV12} from './metele-goal-review-v12.mjs';
// Recompute the exact reviewed proposal against the current diary and verified PRO snapshot.
export function calculateGoalCommitV12(diary,command,today,apis,gym){
 const check=(v,m)=>{if(!v)throw Error(m)};
 check(command&&Object.keys(command).length===6&&['id','goalId','action','include','includeWeight','view'].every(k=>Object.hasOwn(command,k))&&/^goal-event-[a-f0-9]{32}$/.test(command.id),'Solicitud de meta inválida');
 const prior=validateGoalHistoryV12(diary.goalHistoryV12,diary.settings?.goals101,apis.goals.validate);
 check(!prior.entries.some(e=>e.id===command.id),'Evento ya registrado');
 const review=prepareGoalReviewV12({diary,goalId:command.goalId,today,action:command.action,include:command.include,includeWeight:command.includeWeight,apis,gym});
 check(review.state==='review'&&JSON.stringify(review)===JSON.stringify(command.view),'Revisá nuevamente la meta o resolvé los planes vinculados');
 const entry={id:command.id,goalId:command.goalId,kind:review.kind,day:today,previousDeadline:review.kind==='extension'?review.previousDeadline:null,newDeadline:review.kind==='extension'?review.newDeadline:null,report:review.report};
 const history=validateGoalHistoryV12({version:1,entries:[...prior.entries,entry]},review.after,apis.goals.validate);
 const next={...diary,settings:{...diary.settings,goals101:review.after},goalHistoryV12:history};
 apis.validateDiary(next);
 return next;
}
