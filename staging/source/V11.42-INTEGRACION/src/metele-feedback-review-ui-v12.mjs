// MET-030: isolated read-only review of synthetic examples. No authorization, queue or decisions.
import {validateFeedbackDraftV12,validateFeedbackAnalysisV12} from './metele-feedback-contract-v12.mjs';
export function createFeedbackReviewViewV12({document,draft,analysis=null}={}){
 if(!document||typeof document.createElement!=='function')throw Error('Vista no disponible.');
 const report=validateFeedbackDraftV12(draft),n=(tag,text)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;return x;};
 const root=n('section');root.className='card metele-feedback-review-v12';root.setAttribute('aria-label','Revisión de reporte');
 const line=(label,value)=>{const p=n('p',label+': '+value);p.style.whiteSpace='pre-wrap';p.style.overflowWrap='anywhere';return p;};
 function group(label,values){const list=n('ul');for(const value of values)list.append(n('li',value));root.append(n('h3',label),list);}
 root.append(n('h2','Revisión de reporte'),n('p','Vista aislada de solo lectura. No acredita permisos ni registra decisiones.'),line('Tipo',report.kind==='error'?'Error':'Sugerencia'),line('Apartado',report.section),n('h3','Descripción aportada'),line('Usuario',report.description),line('Imagen',report.attachment?'Metadatos declarados; contenido no verificado':'Sin imagen'));
 let validated=null;
 if(analysis!==null){try{validated=validateFeedbackAnalysisV12(analysis);}catch{}}
 if(!validated){root.append(n('h3','Análisis pendiente'),n('p',analysis===null?'Todavía no hay un informe disponible. El reporte puede revisarse manualmente.':'El informe no cumple el contrato. Requiere revisión manual.'));}
 else{
  const priorities={low:'Baja',medium:'Media',high:'Alta',critical:'Crítica'},confidence={low:'Baja',medium:'Media',high:'Alta'};
  root.append(n('h3','Informe preliminar (no verificado)'),line('Resumen',validated.summary),line('Prioridad sugerida',priorities[validated.priority]),line('Confianza declarada',confidence[validated.confidence]));
  group('Evidencia aportada',validated.evidence);root.append(line('Hipótesis',validated.hypothesis),line('Posible solución',validated.proposal));group('Criterios de aceptación',validated.acceptance);group('Riesgos',validated.risks);
 }
 root.append(line('Reproducción','No verificada'),line('Decisión','Pendiente del propietario'),n('p','Ningún informe autoriza modificaciones, ejecución ni despliegue.'));
 let closed=false;return Object.freeze({root,close(){if(closed)return;closed=true;root.replaceChildren();root.hidden=true;}});
}
