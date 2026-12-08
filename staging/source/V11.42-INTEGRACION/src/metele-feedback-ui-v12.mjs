// MET-030: isolated, unmounted report view. Metadata only; no upload or persistence.
import {createFeedbackDraftFlowV12} from './metele-feedback-contract-v12.mjs';
export function createFeedbackViewV12({document,section}={}){
 if(!document||typeof document.createElement!=='function')throw Error('Vista no disponible.');
 const flow=createFeedbackDraftFlowV12(section),n=(tag,text)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;return x;};
 const root=n('section');root.className='card metele-feedback-v12';root.setAttribute('aria-label','Ayudanos a mejorar');
 let generation=0,closed=false,confirmCancel=false;
 function render(focus=false){
  const v=flow.view(),mark=++generation;root.replaceChildren();root.hidden=v.phase==='closed';if(root.hidden)return;
  const title=n('h2',confirmCancel?'¿Descartar el reporte?':v.phase==='review'?'Revisá tu reporte':'Ayudanos a mejorar');title.tabIndex=-1;
  const actions=n('div'),status=n('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const active=()=>!closed&&mark===generation;
  function button(label,action,secondary=false){const x=n('button',label);x.type='button';if(secondary)x.className='secondary';x.style.minHeight='44px';x.style.minWidth='44px';x.style.maxWidth='100%';x.style.whiteSpace='normal';x.onclick=()=>{if(active())action();};actions.append(x);return x;}
  function label(text,field){const l=n('label',text);l.append(field);return l;}
  function attachmentText(a){return a?(a.type==='image/png'?'PNG':'JPG')+' · '+a.size+' bytes (solo metadatos)':'Sin imagen';}
  if(confirmCancel){root.append(title,n('p','Vas a perder la descripción y la selección de imagen que todavía no guardaste. No se envió ningún reporte.'));button(v.phase==='review'?'Volver a la revisión':'Seguir editando',()=>{confirmCancel=false;render(true);},true);button('Descartar reporte',()=>close());root.append(actions);if(focus)title.focus();return;}
  root.append(title,n('p','Apartado: '+v.draft.section),n('p','Evitá incluir datos personales, de salud, contraseñas o información de otras personas. Si elegís una captura, ocultá esos datos primero.'),n('p','Vista local: no se guarda ni se envía ningún reporte o imagen.'));
  if(v.phase==='editing'){
   const kind=n('select');for(const [value,caption] of [['error','Reportar un error'],['suggestion','Sugerir una mejora']]){const opt=n('option',caption);opt.value=value;kind.append(opt);}kind.value=v.draft.kind;
   const description=n('textarea');description.maxLength=2000;description.rows=5;description.value=v.draft.description;
   const count=n('p'),file=n('input');file.type='file';file.accept='image/jpeg,image/png';
   const attachment=n('p',attachmentText(v.draft.attachment));
   root.append(label('Tipo de reporte',kind),label('Descripción (máximo 2000 caracteres)',description),count,label('Foto o captura opcional (JPG/PNG, hasta 5 MiB)',file),attachment,n('p','Solo se inspeccionan tipo y tamaño declarados; no se comprueba el contenido ni se conserva la imagen.'));
   const remove=button('Quitar imagen',()=>{flow.setAttachment(null);sync();file.focus();},true);
   const review=button('Revisar reporte',()=>{try{flow.review();render(true);}catch(e){status.textContent=e.message;}});
   function sync(){const state=flow.view();description.placeholder=state.draft.kind==='error'?'Contanos qué pasó…':'Contanos qué mejorarías…';count.textContent=state.draft.description.length+' / 2000 caracteres';attachment.textContent=attachmentText(state.draft.attachment);remove.disabled=state.draft.attachment===null;review.disabled=!state.canReview;}
   kind.onchange=()=>{if(!active())return;flow.setKind(kind.value);status.textContent='';sync();};
   description.oninput=()=>{if(!active())return;try{flow.setDescription(description.value);status.textContent='';}catch(e){description.value=flow.view().draft.description;status.textContent=e.message;}sync();};
   file.onchange=()=>{if(!active()){file.value='';return;}try{const selected=file.files?.[0];if(selected){flow.setAttachment({type:selected.type,size:selected.size});status.textContent='Metadatos seleccionados. La imagen no se conserva.';}}catch(e){status.textContent=e.message+' Se mantiene la selección anterior.';}finally{file.value='';sync();}};
   sync();
  }else{
   root.append(n('p',v.preview.kind==='error'?'Tipo: error':'Tipo: sugerencia'));
   const description=n('p',v.preview.description);description.style.whiteSpace='pre-wrap';description.style.overflowWrap='anywhere';root.append(description,n('p',attachmentText(v.preview.attachment)),n('p','El envío todavía no está habilitado.'));
   button('Volver a editar',()=>{flow.edit();render(true);},true);
  }
  button('Cancelar reporte',()=>{const draft=flow.view().draft;if(draft.description.length||draft.attachment!==null){confirmCancel=true;render(true);}else close();},true);root.append(status,actions);if(focus)title.focus();
 }
 function close(){if(closed)return;closed=true;flow.cancel();render();}
 render();return Object.freeze({root,view:flow.view,close});
}
