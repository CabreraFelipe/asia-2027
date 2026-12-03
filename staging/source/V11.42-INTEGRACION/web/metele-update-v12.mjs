// Public version probe from the authenticated shell; never sends account data or reloads automatically.
const hash=/^[a-f0-9]{64}$/;
export function packageVersion(source){
 if(typeof source!=='string'||source.length>65536)return null;
 const matches=[...source.matchAll(/^\/\/ asia-pilot-package-sha256: ([a-f0-9]{64})\r?$/gm)];
 return matches.length===1&&hash.test(matches[0][1])?matches[0][1]:null;
}
export function safeToUpdate(c,maintenanceBusy=false){
 return c.state==='maintenance'&&!c.busy&&!c.hasPlan&&!c.recoveryOnly&&!maintenanceBusy&&!['retry-required','review-required'].includes(c.syncState?.kind);
}
export function createVersionMonitor({current,controller,fetcher=fetch,blocked=()=>false,onChange=()=>{},reload,confirmUpdate=()=>false}){
 if(!hash.test(current))throw Error('Huella local inválida');
 let latest=null,checking=false,applying=false,stopped=false,message='';
 const state=()=>({current,latest,checking,applying,message,available:latest!==null&&latest!==current,canApply:!stopped&&!checking&&!applying&&latest!==null&&latest!==current&&safeToUpdate(controller,blocked())});
 const emit=()=>{if(!stopped)onChange(state())};
 async function read(){
  const response=await fetcher('/v11.42/entry.js',{method:'GET',credentials:'omit',cache:'no-store',redirect:'error'});
  if(!response.ok)throw Error('Versión no disponible');
  const version=packageVersion(await response.text());if(!version)throw Error('Versión no verificable');return version;
 }
 async function check(){
  if(stopped||checking||applying)return;
  checking=true;emit();
  try{const version=await read();if(!stopped){latest=version;message=''}}
  catch{if(!stopped){latest=null;message='No se pudo comprobar la versión. Reintentá con conexión.'}}
  finally{checking=false;emit()}
 }
 async function apply(){
  if(!state().canApply)return false;
  const target=latest;
  if(!confirmUpdate())return false;
  applying=true;emit();
  try{
   const version=await read();if(stopped)return false;latest=version;
   if(version!==target){message='La versión cambió. Revisá el nuevo aviso.';return false}
   if(!safeToUpdate(controller,blocked())){message='Terminá las operaciones pendientes antes de actualizar.';return false}
   const pending=await controller.inspectPending();
   if(stopped)return false;
   if(pending!==null||!safeToUpdate(controller,blocked())){message='Hay cambios u operaciones pendientes. Guardá y conciliá antes de actualizar.';return false}
   reload();return true;
  }catch{if(!stopped)message='No se pudo confirmar una actualización segura. No se recargó.';return false}
  finally{applying=false;emit()}
 }
 return Object.freeze({state,check,apply,render:emit,stop(){stopped=true}});
}
export function mountVersionMonitor({doc,anchor,controller,current,maintenanceBusy=()=>false}){
 const win=doc.defaultView,root=doc.createElement('section'),status=doc.createElement('p'),version=doc.createElement('p'),check=doc.createElement('button'),apply=doc.createElement('button');
 root.id='meteleUpdateV12';root.setAttribute('aria-label','Actualizaciones de Metele');status.setAttribute('role','status');version.id='meteleVersionV12';
 check.id='meteleCheckUpdateV12';check.type='button';check.textContent='Buscar actualización';apply.id='meteleApplyUpdateV12';apply.type='button';apply.textContent='Actualizar ahora';
 const blocked=()=>maintenanceBusy()||[...anchor.querySelectorAll('input[type=password],input[type=file]')].some(e=>e.value!=='');
 const monitor=createVersionMonitor({current,controller,blocked,reload:()=>win.location.reload(),confirmUpdate:()=>win.confirm('¿Actualizar Metele? Guardá cualquier formulario antes de continuar. El diario debe estar cerrado.'),onChange:s=>{
  version.textContent='Versión aplicada: '+s.current.slice(0,12);
  status.textContent=s.message||(s.checking?'Comprobando versión…':s.applying?'Verificando cambios pendientes…':s.available?'Hay una versión nueva ('+s.latest.slice(0,12)+'). Guardá y cerrá el diario, resolvé cambios pendientes y actualizá cuando quieras.':s.latest?'Estás usando la versión disponible.':'');
  check.disabled=s.checking||s.applying;apply.hidden=!s.available;apply.disabled=!s.canApply;
 }});
 root.append(version,status,check,apply);anchor.append(root);
 check.onclick=()=>monitor.check();apply.onclick=()=>monitor.apply();
 const probe=()=>{if(doc.visibilityState==='visible')void monitor.check()};
 const timer=win.setInterval(probe,60000);win.addEventListener('online',probe);win.addEventListener('focus',probe);doc.addEventListener('visibilitychange',probe);anchor.addEventListener('input',monitor.render);anchor.addEventListener('change',monitor.render);
 monitor.render();void monitor.check();
 return {render:monitor.render,remove(){monitor.stop();win.clearInterval(timer);win.removeEventListener('online',probe);win.removeEventListener('focus',probe);doc.removeEventListener('visibilitychange',probe);anchor.removeEventListener('input',monitor.render);anchor.removeEventListener('change',monitor.render);root.remove()}};
}
