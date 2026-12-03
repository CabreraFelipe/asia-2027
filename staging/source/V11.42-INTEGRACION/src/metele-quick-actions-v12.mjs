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
