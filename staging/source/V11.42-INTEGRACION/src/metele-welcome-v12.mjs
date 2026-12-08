// MET-031: independent tutorial content/state contract; no account storage or app mount.
export const welcomeTutorialVersionV12=1;
const base=Object.freeze([
 Object.freeze({id:'home',title:'Todo empieza acá',description:'En Inicio encontrás un resumen de tu día, tus metas y las actividades previstas.'}),
 Object.freeze({id:'training',title:'Entrená a tu manera',description:'Organizá tus rutinas, registrá tus series y consultá Running y rendimiento deportivo.'}),
 Object.freeze({id:'nutrition',title:'Organizá tu alimentación',description:'Registrá tus comidas, consultá tus recetas y revisá tus objetivos nutricionales.'}),
 Object.freeze({id:'progress',title:'Mirá cuánto avanzaste',description:'Consultá tu evolución, tus marcas y tus metas. Cada esfuerzo suma.'}),
 Object.freeze({id:'profile',title:'Hacé que Metele sea tuyo',description:'Personalizá tu espacio y revisá las herramientas de planificación disponibles.'})
]);
export function welcomeStepsV12({feedbackAvailable=false}={}){
 return Object.freeze([...base,...(feedbackAvailable===true?[Object.freeze({id:'feedback',title:'Ayudanos a mejorar',description:'¿Encontraste un error? Abrí Ayudanos a mejorar y elegí Reportar un error. Si tenés una idea, elegí Sugerir una mejora. Podés adjuntar una captura y revisar tu reporte antes de enviarlo.'})]:[])]);
}
// Caller must provide verified account-specific state; never infer from a device or diary.
export function welcomeShouldOfferV12(saved,{firstUse=false}={}){
 if(saved===null||saved===undefined)return firstUse===true;
 if(saved.version!==welcomeTutorialVersionV12||!['completed','skipped'].includes(saved.status))return false;
 return false;
}
export function welcomeChoiceV12(status){
 if(!['completed','skipped'].includes(status))throw Error('Elegí completar o saltear el tutorial.');
 return Object.freeze({version:welcomeTutorialVersionV12,status});
}

// Presentation flow, independent of account persistence and navigation.
export function createWelcomeFlowV12(options={}){
 const steps=welcomeStepsV12(options);let phase='intro',index=0,choice=null;
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 function view(){return {phase,index:phase==='tour'?index:null,total:steps.length,step:phase==='tour'?steps[index]:null,choice,canBack:phase==='tour',canNext:phase==='tour'};}
 function finish(status){choice=welcomeChoiceV12(status);phase='finished';return view();}
 return Object.freeze({
  view,
  start(){check(phase==='intro','Tutorial no disponible.');phase='tour';index=0;return view();},
  next(){check(phase==='tour','Abrí el tutorial.');if(index===steps.length-1)return finish('completed');index++;return view();},
  back(){check(phase==='tour','Abrí el tutorial.');if(index===0)phase='intro';else index--;return view();},
  skip(){check(phase==='intro'||phase==='tour','Tutorial no disponible.');return finish('skipped');},
  reopen(){check(phase==='finished','Finalizá el recorrido actual.');phase='intro';index=0;choice=null;return view();},
  close(){phase='closed';index=0;choice=null;return view();}
 });
}
