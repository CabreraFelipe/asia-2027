// Offline staging only. Explicit reviewed inventory, no automatic approval.
// Usage: node assemble-portrait-assets.mjs reviewed-dir review.json new-output-dir
import {readFileSync,writeFileSync,lstatSync,readdirSync,mkdirSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {portraits,validateManifest} from '../src/metele-portraits.mjs';
import {verifyPortraitBytes,verifyPortraitDirectory} from './verify-portrait-assets.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
export function assembleReviewedPortraits(source,review,out){
 if(!review||Object.keys(review).length!==2||review.version!==1||!Array.isArray(review.assets)||!review.assets.length)throw Error('Se requiere revisión explícita de recursos');
 if(existsSync(out))throw Error('El destino debe ser nuevo');
 // Manifest validation binds each reviewed digest to a stable local filename.
 const assets=validateManifest(review,portraits),names=assets.map(a=>a.file).sort();
 if(JSON.stringify(readdirSync(source).sort())!==JSON.stringify(names))throw Error('Archivos revisados no coinciden con inventario');
 const files=assets.map(a=>{const p=join(source,a.file),st=lstatSync(p);if(!st.isFile()||st.size>1024*1024)throw Error('Archivo inválido');const bytes=readFileSync(p);verifyPortraitBytes(a,bytes);return {a,bytes}});
 // Validate all files before creating the output directory. Never overwrite originals.
 mkdirSync(out,{recursive:false});
 for(const {a,bytes} of files)writeFileSync(join(out,a.file),bytes,{flag:'wx'});
 writeFileSync(join(out,'manifest.json'),JSON.stringify({version:1,assets},null,2)+'\n',{flag:'wx'});
 verifyPortraitDirectory(out);return assets;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [source,reviewFile,out]=process.argv.slice(2);
 if(!source||!reviewFile||!out||process.argv.length!==5)throw Error('Uso: reviewed-dir review.json new-output-dir');
 if(lstatSync(reviewFile).size>1024*1024)throw Error('Inventario demasiado grande');
 const assets=assembleReviewedPortraits(source,JSON.parse(readFileSync(reviewFile,'utf8')),out);
 console.log('Recursos revisados empaquetados: '+assets.length+'; revisar integración antes de publicar');
}
