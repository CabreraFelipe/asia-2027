// Compose the pure native recovery rules into the existing report at build time.
// The original recovery819.js and all its UI/Health consumers remain untouched.
export function weeklyRecoverySourceV12(native,weekly){
 const begin="(function(){'use strict';",end="const api={build,advice,mapped};";
 if(typeof native!=='string'||native.split(begin).length!==2||native.split(end).length!==2)throw Error('Marcadores de recuperación nativa');
 const start=native.indexOf(begin)+begin.length,stop=native.indexOf(end);
 if(stop<=start||typeof weekly!=='string'||weekly.split('export function weeklyRecoveryV12(').length!==2)throw Error('Fuente semanal inválida');
 return 'const weeklyRecoveryNativeV12=(()=>{'+native.slice(start,stop)+'\nreturn Object.freeze({build});})();\n'+
  'const weeklyRecoveryEngineV12=(()=>{\n'+weekly.replace('export function weeklyRecoveryV12(','function weeklyRecoveryV12(')+'\nreturn weeklyRecoveryV12;})();\n';
}
