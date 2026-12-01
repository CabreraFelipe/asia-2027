import {meteleNewsV12,markMeteleNewsV12,safeUpdateV12} from './metele-news-v12.mjs';
// Account-local revision tracker. A verified absent diary is not an unknown state.
export function createNewsDiarySnapshotV12({catalog,readDiary}){
 if(typeof readDiary!=='function')throw Error('Diario no disponible');
 let basis,sequence=0,revision=null;
 return ()=>{
  const d=readDiary();
  if(!d||!(d.raw===null||typeof d.raw==='string'))throw Error('Diario no verificado');
  if(d.raw===null&&d.state!==undefined)throw Error('Diario vacío con lecturas');
  if(revision===null||basis!==d.raw){basis=d.raw;revision='news-local-'+(++sequence)}
  return {revision,state:meteleNewsV12(catalog,d.state).state,writable:d.raw!==null};
 };
}
// Explicit mount only; no storage or service-worker mutation.
export function createMeteleNewsControllerV12({catalog,readSnapshot,commitRead,readUpdateState}={}){
 if(![readSnapshot,commitRead,readUpdateState].every(x=>typeof x==="function"))throw Error("Novedades no disponibles");
 const clone=x=>JSON.parse(JSON.stringify(x)),entries=clone(catalog);
 meteleNewsV12(entries);
 let closed=false,busy=false;
 const snapshot=()=>{
  if(closed)throw Error("Sesión cerrada");
  const s=readSnapshot();
  if(!s||typeof s.revision!=="string"||s.revision.length<1||s.revision.length>256)throw Error("Estado no verificado");
  if(s.writable!==undefined&&typeof s.writable!=='boolean')throw Error('Disponibilidad no verificada');
  return {revision:s.revision,state:meteleNewsV12(entries,s.state).state,writable:s.writable!==false};
 };
 function view(s){const update=safeUpdateV12(readUpdateState());return {...meteleNewsV12(entries,s.state),writable:s.writable,update:busy&&update.ready?{ready:false,reason:"busy"}:update}}
 function read(){return view(snapshot())}
 async function mark(selected){
  if(closed||busy)throw Error("Operación no disponible");
  busy=true;
  let s,next,changed=false;
  try{
   s=snapshot();if(!s.writable)throw Error('Guardá primero tus datos personales');next=markMeteleNewsV12(entries,s.state,selected);
   changed=JSON.stringify(next)!==JSON.stringify(s.state);
   if(changed){
    if(await commitRead({expectedRevision:s.revision,state:next})!==true)throw Error("Cambios sin confirmar");
   }
   // The account-bound adapter must reject obsolete revisions; a receipt alone
   // does not establish that the read state is visible or belongs to this session.
   const verified=snapshot();
   if((changed&&verified.revision===s.revision)||next.read.some(id=>!verified.state.read.includes(id)))throw Error("Lectura no confirmada");
  }finally{busy=false}
  return read();
 }
 return Object.freeze({read,mark,close(){closed=true}});
}
export function mountMeteleNewsV12({header,controller,doc=document}={}){
 if(!header||!controller||header.querySelector("#meteleNewsV12"))throw Error("Centro no disponible");
 const brand=header.querySelector(".brand");if(!brand)throw Error("Encabezado no disponible");
 const n=(tag,t)=>{const x=doc.createElement(tag);if(t!==undefined)x.textContent=t;return x};
 const bell=n("button"),count=n("span"),panel=n("section"),close=n("button","Cerrar"),list=n("div"),status=n("p"),all=n("button","Marcar todas como leídas"),update=n("p");
 bell.id="meteleNewsV12";bell.type="button";bell.className="metele-news-bell";bell.setAttribute("aria-label","Novedades");bell.setAttribute("aria-controls","meteleNewsPanelV12");bell.setAttribute("aria-expanded","false");
 const svg=doc.createElementNS("http://www.w3.org/2000/svg","svg"),path=doc.createElementNS("http://www.w3.org/2000/svg","path");
 svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");svg.setAttribute("fill","none");svg.setAttribute("stroke","currentColor");svg.setAttribute("stroke-width","1.8");svg.setAttribute("stroke-linecap","round");svg.setAttribute("stroke-linejoin","round");path.setAttribute("d","M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4");svg.append(path);
 count.className="metele-news-count";count.setAttribute("aria-hidden","true");bell.append(svg,count);
 panel.id="meteleNewsPanelV12";panel.className="metele-news-panel";panel.hidden=true;panel.setAttribute("aria-label","Centro de novedades");status.setAttribute("role","status");close.type=all.type="button";
 panel.append(n("h2","Novedades"),close,update,list,all,status);brand.append(bell);brand.after(panel);
 let active=true,busy=false,stateError=false;
 const buttons=[];
 function render(){
  if(!active)return;const v=controller.read();
  count.textContent=v.unread>99?"99+":String(v.unread);count.hidden=v.unread===0;bell.setAttribute("aria-label","Novedades, "+v.unread+" sin leer");list.replaceChildren();buttons.length=0;
  for(const e of v.entries){
   const item=n("article"),meta=n("p",e.version+" · "+e.date+" · "+({release:"Versión",notice:"Aviso",guide:"Guía"}[e.kind]));
   item.append(n("h3",e.title),meta,n("p",e.body));if(!e.read){const mark=n("button","Marcar como leída");mark.type="button";mark.onclick=()=>markRead([e.id]);mark.disabled=busy||!v.writable;buttons.push(mark);item.append(mark)}list.append(item);
  }
  if(!v.entries.length)list.append(n("p","Todavía no hay novedades."));
  all.disabled=busy||!v.unread||!v.writable;all.onclick=()=>markRead(v.entries.filter(x=>!x.read).map(x=>x.id));
  if(!v.writable)status.textContent='Podés consultar los avisos. Guardá primero tus datos personales para registrar la lectura.';else if(status.textContent.startsWith('Podés consultar los avisos.'))status.textContent='';
  update.textContent=v.update.ready?"Actualización verificada. Guardá y cerrá la aplicación antes de volver a abrirla.":v.update.reason==="busy"?"Terminá de guardar o entrenar antes de actualizar.":"No hay una actualización verificada lista.";
 }
 function guardedRender(){if(!active)return;try{render();if(stateError&&status.textContent==="No se pudo verificar el estado.")status.textContent="";stateError=false}catch{stateError=true;count.hidden=true;bell.setAttribute("aria-label","Novedades no disponibles");list.replaceChildren();update.textContent="";all.disabled=true;status.textContent="No se pudo verificar el estado."}}
 async function markRead(ids){if(busy||!active)return;busy=true;all.disabled=true;for(const b of buttons)b.disabled=true;update.textContent="Terminá de guardar antes de actualizar.";status.textContent="Guardando…";try{await controller.mark(ids);if(active)status.textContent="Estado de lectura guardado."}catch{if(active)status.textContent="No se confirmó el guardado. Volvé a consultar."}finally{busy=false;guardedRender()}}
 function hide(){if(!active)return;panel.hidden=true;bell.setAttribute("aria-expanded","false");bell.focus()}
 bell.onclick=()=>{if(!active)return;if(!panel.hidden){hide();return}guardedRender();panel.hidden=false;bell.setAttribute("aria-expanded","true");close.focus()};
 close.onclick=hide;panel.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();hide()}});
 guardedRender();
 return Object.freeze({refresh:guardedRender,dispose(){if(!active)return;active=false;controller.close();bell.remove();panel.remove()}});
}
