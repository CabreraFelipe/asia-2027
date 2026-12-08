import assert from 'node:assert/strict';
import {validateFeedbackDraftV12,validateFeedbackAnalysisV12,createFeedbackDraftFlowV12} from '../src/metele-feedback-contract-v12.mjs';
import {welcomeStepsV12,welcomeShouldOfferV12,welcomeChoiceV12,createWelcomeFlowV12} from '../src/metele-welcome-v12.mjs';
const d={version:1,kind:'error',description:'El botón no responde.\nProbé otra vez.',section:'Gym',attachment:null};
assert.deepEqual(validateFeedbackDraftV12(d),d);assert.notEqual(validateFeedbackDraftV12(d),d);
const photo={...d,attachment:{type:'image/png',size:5*1024*1024}};
assert.deepEqual(validateFeedbackDraftV12(photo),photo);
assert.deepEqual(validateFeedbackDraftV12({...d,kind:'suggestion'}),{...d,kind:'suggestion'});
for(const x of [{...d,description:' '},{...d,description:'x'.repeat(2001)},{...d,description:'x\u0000'},{...d,kind:'other'},{...d,section:'https://private.example'},{...d,accountId:'private'},{...d,diary:{}},{...d,attachment:{type:'image/png',size:7}},{...d,attachment:{type:'image/png',size:5*1024*1024+1}},{...d,attachment:{type:'image/svg+xml',size:100}},{...d,attachment:{type:'image/jpeg',size:100,name:'private.jpg'}},{...d,attachment:{type:'image/jpeg',size:100,bytes:'secret'}}])assert.throws(()=>validateFeedbackDraftV12(x));
const report={version:1,summary:'Fallo informado',priority:'high',evidence:['Texto del usuario'],hypothesis:'Pendiente de verificar',proposal:'Revisar el control',acceptance:['Probar pulsación'],risks:['Posible regresión'],confidence:'low'};
const result=validateFeedbackAnalysisV12(report);assert.equal(result.reproduction,'unverified');assert.equal(result.decision,'pending');assert.deepEqual(report.evidence,['Texto del usuario']);assert.equal(report.decision,undefined);
for(const x of [{...report,decision:'approved'},{...report,reproduction:'verified'},{...report,execute:'deploy'},{...report,priority:'automatic'},{...report,confidence:'certain'},{...report,evidence:[]},{...report,proposal:''},{...report,risks:Array(13).fill('x')}])assert.throws(()=>validateFeedbackAnalysisV12(x));
assert.equal(welcomeStepsV12().length,5);assert.equal(welcomeStepsV12({feedbackAvailable:true}).length,6);assert.equal(welcomeStepsV12({feedbackAvailable:true}).at(-1).id,'feedback');assert.match(welcomeStepsV12({feedbackAvailable:true}).at(-1).description,/Reportar un error.*Sugerir una mejora/);assert.ok(!welcomeStepsV12({feedbackAvailable:'true'}).some(x=>x.id==='feedback'));
assert.ok(welcomeShouldOfferV12(null,{firstUse:true}));assert.equal(welcomeShouldOfferV12(null),false);
for(const status of ['completed','skipped']){const saved=welcomeChoiceV12(status);assert.deepEqual(saved,{version:1,status});assert.equal(welcomeShouldOfferV12(saved,{firstUse:true}),false);}
assert.equal(welcomeShouldOfferV12({version:0,status:'completed'},{firstUse:true}),false);assert.throws(()=>welcomeChoiceV12('other'));
for(const [kind,expected] of [['error','Contanos qué pasó (hasta 2000 caracteres).'],['suggestion','Contanos qué mejorarías (hasta 2000 caracteres).']]){
 let message;try{validateFeedbackDraftV12({version:1,kind,description:'',section:'Gym',attachment:null});}catch(e){message=e.message;}
 assert.equal(message,expected);
}
console.log('MET-030/031 independent contracts PASS');

const flow=createFeedbackDraftFlowV12('Gym');
assert.equal(flow.view().phase,'editing');assert.equal(flow.view().canReview,false);assert.throws(()=>flow.review());
flow.setDescription('La pantalla no responde.');assert.equal(flow.view().canReview,true);
const attachment={type:'image/png',size:200};flow.setAttachment(attachment);attachment.size=3;
assert.equal(flow.view().draft.attachment.size,200);assert.equal(flow.view().draft.section,'Gym');
assert.throws(()=>flow.setAttachment({type:'image/svg+xml',size:200}));assert.equal(flow.view().draft.attachment.size,200);
const reviewed=flow.review();assert.equal(reviewed.phase,'review');assert.equal(reviewed.preview.description,'La pantalla no responde.');assert.equal(reviewed.canReview,false);
reviewed.preview.description='Manipulado';assert.equal(flow.view().preview.description,'La pantalla no responde.');
flow.edit();assert.equal(flow.view().preview,null);assert.equal(flow.view().draft.description,'La pantalla no responde.');
flow.review();flow.setKind('suggestion');assert.equal(flow.view().phase,'editing');assert.equal(flow.view().preview,null);
flow.setAttachment(null);assert.equal(flow.view().draft.attachment,null);assert.throws(()=>flow.setDescription('x'.repeat(2001)));
flow.setDescription('   ');assert.equal(flow.view().canReview,false);assert.throws(()=>flow.review());
flow.setDescription('Propuesta de mejora');assert.equal(flow.review().preview.kind,'suggestion');
assert.equal(flow.cancel().draft,null);assert.equal(flow.view().preview,null);assert.throws(()=>flow.setDescription('No'));assert.throws(()=>flow.review());assert.throws(()=>createFeedbackDraftFlowV12('private/path'));
assert.equal(createFeedbackDraftFlowV12('Nutrición').view().draft.description,'');
const tour=createWelcomeFlowV12({feedbackAvailable:true});
assert.equal(tour.view().phase,'intro');assert.equal(tour.view().total,6);assert.throws(()=>tour.next());assert.equal(tour.start().step.id,'home');assert.equal(tour.back().phase,'intro');
tour.start();assert.equal(tour.next().step.id,'training');assert.equal(tour.back().step.id,'home');
for(let i=0;i<5;i++)tour.next();
assert.equal(tour.view().step.id,'feedback');assert.deepEqual(tour.next().choice,{version:1,status:'completed'});assert.throws(()=>tour.next());
assert.equal(tour.reopen().choice,null);assert.equal(tour.start().index,0);assert.deepEqual(tour.skip().choice,{version:1,status:'skipped'});assert.throws(()=>tour.skip());
tour.reopen();assert.deepEqual(tour.skip().choice,{version:1,status:'skipped'});assert.equal(tour.close().choice,null);assert.throws(()=>tour.reopen());
const plain=createWelcomeFlowV12();assert.equal(plain.view().total,5);plain.start();for(let i=0;i<4;i++)plain.next();assert.equal(plain.view().step.id,'profile');assert.equal(plain.next().choice.status,'completed');
const independent=createWelcomeFlowV12();assert.equal(independent.view().choice,null);assert.equal(independent.view().phase,'intro');
console.log('MET-030/031 local flows PASS');
