import assert from 'node:assert/strict';
import {validateFeedbackDraftV12,validateFeedbackAnalysisV12} from '../src/metele-feedback-contract-v12.mjs';
import {welcomeStepsV12,welcomeShouldOfferV12,welcomeChoiceV12} from '../src/metele-welcome-v12.mjs';
const d={version:1,kind:'error',description:'El botón no responde.\nProbé otra vez.',section:'Gym',attachment:null};
assert.deepEqual(validateFeedbackDraftV12(d),d);assert.notEqual(validateFeedbackDraftV12(d),d);
const photo={...d,attachment:{type:'image/png',size:5*1024*1024}};
assert.deepEqual(validateFeedbackDraftV12(photo),photo);
assert.deepEqual(validateFeedbackDraftV12({...d,kind:'suggestion'}),{...d,kind:'suggestion'});
for(const x of [{...d,description:' '},{...d,description:'x'.repeat(2001)},{...d,description:'x\u0000'},{...d,kind:'other'},{...d,section:'https://private.example'},{...d,accountId:'private'},{...d,diary:{}},{...d,attachment:{type:'image/png',size:7}},{...d,attachment:{type:'image/png',size:5*1024*1024+1}},{...d,attachment:{type:'image/svg+xml',size:100}},{...d,attachment:{type:'image/jpeg',size:100,name:'private.jpg'}},{...d,attachment:{type:'image/jpeg',size:100,bytes:'secret'}}])assert.throws(()=>validateFeedbackDraftV12(x));
const report={version:1,summary:'Fallo informado',priority:'high',evidence:['Texto del usuario'],hypothesis:'Pendiente de verificar',proposal:'Revisar el control',acceptance:['Probar pulsación'],risks:['Posible regresión'],confidence:'low'};
const result=validateFeedbackAnalysisV12(report);assert.equal(result.reproduction,'unverified');assert.equal(result.decision,'pending');assert.deepEqual(report.evidence,['Texto del usuario']);assert.equal(report.decision,undefined);
for(const x of [{...report,decision:'approved'},{...report,reproduction:'verified'},{...report,execute:'deploy'},{...report,priority:'automatic'},{...report,confidence:'certain'},{...report,evidence:[]},{...report,proposal:''},{...report,risks:Array(13).fill('x')}])assert.throws(()=>validateFeedbackAnalysisV12(x));
assert.equal(welcomeStepsV12().length,5);assert.equal(welcomeStepsV12({feedbackAvailable:true}).length,6);assert.equal(welcomeStepsV12({feedbackAvailable:true}).at(-1).id,'feedback');assert.ok(!welcomeStepsV12({feedbackAvailable:'true'}).some(x=>x.id==='feedback'));
assert.ok(welcomeShouldOfferV12(null,{firstUse:true}));assert.equal(welcomeShouldOfferV12(null),false);
for(const status of ['completed','skipped']){const saved=welcomeChoiceV12(status);assert.deepEqual(saved,{version:1,status});assert.equal(welcomeShouldOfferV12(saved,{firstUse:true}),false);}
assert.equal(welcomeShouldOfferV12({version:0,status:'completed'},{firstUse:true}),false);assert.throws(()=>welcomeChoiceV12('other'));
console.log('MET-030/031 independent contracts PASS');
