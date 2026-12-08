// MET-030: independent data contracts. No transport, persistence, files, provider or app mount.
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const exact=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const text=(v,min,max)=>typeof v==='string'&&v.trim().length>=min&&v.length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v);
const copy=x=>JSON.parse(JSON.stringify(x));
// A bounded metadata preview, NOT verification of attachment content or authorization to transmit.
export const feedbackSectionsV12=Object.freeze(['Inicio','Gym','Running','Deporte','Nutrición','Salud','Progreso','Agenda','Metas','Coach','Perfil','Otro']);
export function validateFeedbackDraftV12(draft){
 check(exact(draft,['version','kind','description','section','attachment']),'Revisá los campos del reporte.');
 check(draft.version===1&&['error','suggestion'].includes(draft.kind),'Elegí el tipo de reporte.');
 check(text(draft.description,1,2000),'Contanos qué pasó o qué mejorarías (hasta 2000 caracteres).');
 check(feedbackSectionsV12.includes(draft.section),'Apartado no reconocido.');
 if(draft.attachment!==null){const a=draft.attachment;
  check(exact(a,['type','size'])&&['image/jpeg','image/png'].includes(a.type)&&Number.isSafeInteger(a.size)&&a.size>=8&&a.size<=5*1024*1024,'Elegí una imagen JPG o PNG de hasta 5 MiB.');
 }
 return copy(draft);
}
// Provider output is untrusted. This contract cannot authorize an action or establish reproduction.
export function validateFeedbackAnalysisV12(report){
 check(exact(report,['version','summary','priority','evidence','hypothesis','proposal','acceptance','risks','confidence']),'Informe de análisis inválido.');
 check(report.version===1&&['low','medium','high','critical'].includes(report.priority)&&['low','medium','high'].includes(report.confidence),'Clasificación inválida.');
 for(const k of ['summary','hypothesis','proposal'])check(text(report[k],1,2000),'Informe incompleto.');
 for(const k of ['evidence','acceptance','risks'])check(Array.isArray(report[k])&&report[k].length>=1&&report[k].length<=12&&report[k].every(v=>text(v,1,600)),'Detalles del informe inválidos.');
 return {...copy(report),reproduction:'unverified',decision:'pending'};
}
