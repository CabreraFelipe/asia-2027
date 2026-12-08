// MET-007: read-only selection of existing native actions.
// No navigation, storage, inferred preferences, network or automatic recording.
const allowed=Object.freeze(['food','running','measurement','water']);
const training=Object.freeze(['classic','pro']);
const validList=(v,values)=>Array.isArray(v)&&v.length<=values.length&&new Set(v).size===v.length&&v.every(k=>values.includes(k));
export function quickActionsV12({unlocked=false,verified=false,enabled=false,preferred=[],available=[],active='unknown'}={}){
 if(unlocked!==true||verified!==true||enabled!==true)return [];
 if(!validList(preferred,allowed)||!validList(available,[...allowed,...training]))throw Error('Acciones rápidas inválidas');
 if(!['none','classic','pro','conflict','unknown'].includes(active))throw Error('Estado de entrenamiento inválido');
 // If the source is uncertain, never steer the user to another activity.
 if(active==='unknown'||active==='conflict')return [];
 if(training.includes(active))return available.includes(active)?[{id:'resume-'+active,route:active,label:'Continuar entrenamiento',priority:true}]:[];
 const names={food:'Registrar comida',running:'Registrar carrera',measurement:'Registrar medición',water:'Registrar agua'};
 return preferred.filter(k=>available.includes(k)).map(k=>({id:k,route:k,label:names[k],priority:false}));
}


// Existing session flags must be fully initialized and unambiguous.
// The classic stopwatch is not assumed to be a new Gym session.
export function quickTrainingStateV12({proReady,proActive,classicSession,classicTimer}={}){
 if(proReady!==true||[proActive,classicSession,classicTimer].some(x=>typeof x!=='boolean'))return 'unknown';
 if(proActive&&(classicSession||classicTimer))return 'conflict';
 if(proActive)return 'pro';
 if(classicSession||classicTimer)return 'classic';
 return 'none';
}

// Host integration contract: the caller supplies a fresh account-scoped context
// and explicit native opening callbacks. No dynamic lookups, fallbacks or saves.
// A stale rendered action is rejected even if its route still exists elsewhere.
export function invokeQuickActionV12({actionId,renderedContext,readContext,routes}={}){
 if(typeof readContext!=='function'||!renderedContext||renderedContext.unlocked!==true||renderedContext.verified!==true||typeof renderedContext.scope!=='string'||!renderedContext.scope)return {opened:false,reason:'unverified'};
 const current=readContext();
 if(!current||current.scope!==renderedContext.scope||current.unlocked!==true||current.verified!==true)return {opened:false,reason:'stale'};
 const signature=x=>JSON.stringify([x.scope,x.enabled,x.preferred,x.available,x.active]);
 if(signature(renderedContext)!==signature(current))return {opened:false,reason:'stale'};
 const action=quickActionsV12(current).find(x=>x.id===actionId);
 if(!action||!routes||!Object.hasOwn(routes,action.route)||typeof routes[action.route]!=='function')return {opened:false,reason:'unavailable'};
 // Native handlers retain their own date, unsaved-draft and visibility guards.
 // A returned false is cancellation, not success. No second route is attempted.
 const result=routes[action.route]();
 return {opened:result===true,reason:result===true?null:'native-result-unconfirmed'};
}
