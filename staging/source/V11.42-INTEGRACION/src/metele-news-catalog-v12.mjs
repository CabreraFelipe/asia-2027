import {meteleNewsV12,markMeteleNewsV12} from './metele-news-v12.mjs';
// Actual feature guidance for the private candidate; not a release announcement.
export const METELE_NEWS_CATALOG_V12=Object.freeze([Object.freeze({id:'news-private-news-guide',date:'2026-12-01',version:'V11.42',kind:'guide',title:'Tu centro de novedades',body:'Consultá los avisos desde la campana. Podés marcar cada aviso como leído cuando quieras; tu historial de lectura se conserva en tu cuenta. Esta es una versión privada de pruebas.'})]);
export function calculateNewsReadV12(diary,command){
 const check=(v,m)=>{if(!v)throw Error(m)};
 check(diary&&typeof diary==='object'&&!Array.isArray(diary)&&command&&Object.keys(command).length===2&&Object.hasOwn(command,'selected')&&Object.hasOwn(command,'view'),'Lectura inválida');
 const next=markMeteleNewsV12(METELE_NEWS_CATALOG_V12,diary.meteleNewsReadV12,command.selected);
 check(JSON.stringify(next)===JSON.stringify(command.view),'Cambió la lectura revisada');
 check(JSON.stringify(next)!==JSON.stringify(meteleNewsV12(METELE_NEWS_CATALOG_V12,diary.meteleNewsReadV12).state),'La lectura ya estaba registrada');
 return {...diary,meteleNewsReadV12:next};
}
