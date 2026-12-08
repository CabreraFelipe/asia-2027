// MET-031: independent, unmounted view. No account persistence, navigation, or network.
import {createWelcomeFlowV12} from './metele-welcome-v12.mjs';
export function createWelcomeViewV12({document,feedbackAvailable=false,onChoice=()=>{}}={}){
 if(!document||typeof document.createElement!=='function'||typeof onChoice!=='function')throw Error('Vista no disponible.');
 const flow=createWelcomeFlowV12({feedbackAvailable}),n=(tag,text)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;return x;};
 const root=n('section');root.className='card metele-welcome-v12';root.setAttribute('aria-label','Bienvenida y tutorial de Metele');
 let generation=0,closed=false;
 function render(focus=false){
  const v=flow.view(),mark=++generation;root.replaceChildren();root.hidden=v.phase==='closed';
  if(root.hidden)return;
  const title=n('h2');title.tabIndex=-1;
  const actions=n('div');actions.className='metele-welcome-actions';
  function button(label,action,secondary=false){const x=n('button',label);x.type='button';if(secondary)x.className='secondary';x.style.minHeight='44px';x.style.minWidth='44px';x.style.maxWidth='100%';x.style.whiteSpace='normal';x.onclick=()=>{if(closed||mark!==generation)return;const next=action();render(true);if(next.phase==='finished'&&next.choice)onChoice(next.choice);};actions.append(x);return x;}
  if(v.phase==='intro'){
   title.textContent='¡Qué bueno tenerte acá!';root.append(title,n('p','Entrená, organizá tu alimentación y cuidá tu bienestar.'),n('p','A tu ritmo. A tu manera.'),n('p','El tutorial es opcional. Podés saltearlo y empezar cuando quieras.'));
   button('Conocer Metele',flow.start);button('Saltear tutorial',flow.skip,true);
  }else if(v.phase==='tour'){
   title.textContent=v.step.title;const progress=n('progress');progress.max=v.total;progress.value=v.index+1;progress.setAttribute('aria-label','Progreso del tutorial');
   root.append(title,n('p','Paso '+(v.index+1)+' de '+v.total),progress,n('p',v.step.description));
   button(v.index===0?'Volver a bienvenida':'Anterior',flow.back,true);button(v.index===v.total-1?'Finalizar tutorial':'Siguiente',flow.next);button('Saltear tutorial',flow.skip,true);
  }else if(v.phase==='finished'){
   title.textContent=v.choice.status==='completed'?'¡Ahora sí, a meterle!':'¡A meterle a tu ritmo!';
   root.append(title,n('p','No se trata de hacerlo perfecto. Se trata de seguir metiéndole.'),n('p','Podés volver a consultar este tutorial cuando quieras.'));
   button('Volver a ver el tutorial',flow.reopen,true);
  }
  root.append(actions);if(focus)title.focus();
 }
 render();
 return Object.freeze({root,view:flow.view,close(){if(closed)return;closed=true;flow.close();render();}});
}
