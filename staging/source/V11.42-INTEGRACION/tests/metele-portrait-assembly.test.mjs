import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync,existsSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {deflateSync} from 'node:zlib';
import {assembleReviewedPortraits} from './assemble-portrait-assets.mjs';
function chunk(type,data){const b=Buffer.concat([Buffer.from(type),data]);let crc=0xffffffff;for(const v of b){crc^=v;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}const n=Buffer.alloc(4),c=Buffer.alloc(4);n.writeUInt32BE(data.length);c.writeUInt32BE((crc^0xffffffff)>>>0);return Buffer.concat([n,b,c]);}
const h=Buffer.alloc(13);h.writeUInt32BE(256,0);h.writeUInt32BE(256,4);h[8]=8;h[9]=6;
const bytes=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',h),chunk('IDAT',deflateSync(Buffer.alloc(256*1025))),chunk('IEND',Buffer.alloc(0))]);
const asset={id:'portrait-01',variant:'original',file:'portrait-01-original.png',sha256:createHash('sha256').update(bytes).digest('hex'),width:256,height:256};
const dir=mkdtempSync(join(tmpdir(),'metele-assemble-')),source=join(dir,'source'),out=join(dir,'out');mkdirSync(source);
try{
 const review={version:1,assets:[asset]};
 assert.throws(()=>assembleReviewedPortraits(source,{version:1,assets:[]},out));assert.ok(!existsSync(out));
 assert.throws(()=>assembleReviewedPortraits(source,review,out));assert.ok(!existsSync(out));
 writeFileSync(join(source,asset.file),bytes);writeFileSync(join(source,'unreviewed.png'),bytes);
 assert.throws(()=>assembleReviewedPortraits(source,review,out));assert.ok(!existsSync(out));rmSync(join(source,'unreviewed.png'));
 assert.throws(()=>assembleReviewedPortraits(source,{version:1,assets:[{...asset,sha256:'0'.repeat(64)}]},out));assert.ok(!existsSync(out));
 assert.deepEqual(assembleReviewedPortraits(source,review,out),[asset]);
 assert.deepEqual(readFileSync(join(out,asset.file)),bytes);assert.deepEqual(JSON.parse(readFileSync(join(out,'manifest.json'),'utf8')),review);
 assert.throws(()=>assembleReviewedPortraits(source,review,out));assert.deepEqual(readFileSync(join(source,asset.file)),bytes);
}finally{rmSync(dir,{recursive:true,force:true});}
console.log('Portrait assembly: explicit review, exact digest/file set, no overwrite, synthetic archive PASS');
