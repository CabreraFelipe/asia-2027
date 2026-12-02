import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {deflateSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {verifyPortraitBytes,verifyPortraitDirectory} from './verify-portrait-assets.mjs';
// Synthetic PNG fixture, never part of the public avatar catalog.
function chunk(name,data){const body=Buffer.concat([Buffer.from(name),data]);let crc=0xffffffff;for(const b of body){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}const len=Buffer.alloc(4),end=Buffer.alloc(4);len.writeUInt32BE(data.length);end.writeUInt32BE((crc^0xffffffff)>>>0);return Buffer.concat([len,body,end]);}
const hdr=Buffer.alloc(13);hdr.writeUInt32BE(256,0);hdr.writeUInt32BE(256,4);hdr[8]=8;hdr[9]=6;
const bytes=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',hdr),chunk('IDAT',deflateSync(Buffer.alloc(256*(1+256*4)))),chunk('IEND',Buffer.alloc(0))]);
const sha=b=>createHash('sha256').update(b).digest('hex'),asset={id:'portrait-01',variant:'original',file:'portrait-01-original.png',sha256:sha(bytes),width:256,height:256};
assert.equal(verifyPortraitBytes(asset,bytes),true);
assert.throws(()=>verifyPortraitBytes({...asset,sha256:'0'.repeat(64)},bytes),/Huella/);
assert.throws(()=>verifyPortraitBytes({...asset,width:128},bytes),/Dimensiones/);
const truncated=bytes.subarray(0,-12);assert.throws(()=>verifyPortraitBytes({...asset,sha256:sha(truncated)},truncated),/incompleto/);
const dir=mkdtempSync(join(tmpdir(),'metele-portraits-'));try{
 const manifest=assets=>writeFileSync(join(dir,'manifest.json'),JSON.stringify({version:1,assets}));
 manifest([]);assert.deepEqual(verifyPortraitDirectory(dir),[]);assert.throws(()=>verifyPortraitDirectory(dir,{requireComplete:true}),/incompleto/);
 manifest([asset]);assert.throws(()=>verifyPortraitDirectory(dir),/no coinciden/);
 writeFileSync(join(dir,asset.file),bytes);assert.deepEqual(verifyPortraitDirectory(dir),[asset]);assert.throws(()=>verifyPortraitDirectory(dir,{requireComplete:true}),/incompleto/);
 writeFileSync(join(dir,'unlisted.png'),bytes);assert.throws(()=>verifyPortraitDirectory(dir),/no coinciden/);
 rmSync(join(dir,'unlisted.png'));writeFileSync(join(dir,asset.file),Buffer.from('fake'));assert.throws(()=>verifyPortraitDirectory(dir),/PNG/);
}finally{rmSync(dir,{recursive:true,force:true});}
const source=fileURLToPath(new URL('../web/avatars-v12/',import.meta.url)),packaged=fileURLToPath(new URL('../dist/assets/v11.42/avatars-v12/',import.meta.url));
const assets=verifyPortraitDirectory(source);assert.deepEqual(verifyPortraitDirectory(packaged),assets);
assert.deepEqual(readFileSync(join(source,'manifest.json')),readFileSync(join(packaged,'manifest.json')));
console.log('Portrait assets: bytes, SHA-256, dimensions, chunk bounds, exact manifest and packaged parity PASS; '+assets.length+' actual assets');
