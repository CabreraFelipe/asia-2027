// Build-time only: static, approved catalog. No user images, uploads, or network.
import {readFileSync,readdirSync,lstatSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {portraits,validateManifest} from '../src/metele-portraits.mjs';
const signature=Buffer.from([137,80,78,71,13,10,26,10]);
export function verifyPortraitBytes(asset,bytes){
 if(!Buffer.isBuffer(bytes)||bytes.length<45||bytes.length>1024*1024||!bytes.subarray(0,8).equals(signature))throw Error('PNG de avatar inválido');
 if(bytes.readUInt32BE(8)!==13||bytes.toString('ascii',12,16)!=='IHDR'||bytes.readUInt32BE(16)!==asset.width||bytes.readUInt32BE(20)!==asset.height)throw Error('Dimensiones de avatar inválidas');
 if(createHash('sha256').update(bytes).digest('hex')!==asset.sha256)throw Error('Huella de avatar incorrecta');
 // Bound chunk lengths, require image data and terminal IEND. Visual and decoder review remains separate.
 let pos=8,hasData=false,ended=false;
 while(pos+12<=bytes.length){
  const size=bytes.readUInt32BE(pos),type=bytes.toString('ascii',pos+4,pos+8);
  if(size>bytes.length-pos-12||!/^[A-Za-z]{4}$/.test(type)||type==='IHDR'&&pos!==8)throw Error('Estructura PNG inválida');
  if(type==='IDAT'&&size>0)hasData=true;
  pos+=12+size;
  if(type==='IEND'){if(size!==0||pos!==bytes.length)throw Error('Final PNG inválido');ended=true;break;}
 }
 if(!hasData||!ended)throw Error('PNG incompleto');
 return true;
}
export function verifyPortraitDirectory(dir,{requireComplete=false}={}){
 const readRegular=name=>{const path=join(dir,name),stat=lstatSync(path);if(!stat.isFile()||stat.size>1024*1024)throw Error('Recurso no regular o demasiado grande');return readFileSync(path)};
 const raw=JSON.parse(readRegular('manifest.json').toString('utf8')),assets=validateManifest(raw,portraits);
 const expected=['manifest.json',...assets.map(a=>a.file)].sort(),actual=readdirSync(dir).sort();
 if(JSON.stringify(expected)!==JSON.stringify(actual))throw Error('Archivos de avatar no coinciden con el manifest');
 for(const a of assets)verifyPortraitBytes(a,readRegular(a.file));
 if(requireComplete&&portraits.some(p=>p.variants.some(v=>!assets.some(a=>a.id===p.id&&a.variant===v))))throw Error('Catálogo ilustrado incompleto');
 return assets;
}
