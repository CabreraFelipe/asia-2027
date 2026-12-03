// Preserve the five owner-provided SVGs recorded in 82bed4d; no UI integration.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,lstatSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const approved=Object.freeze({
  "metele_app_icon.svg": {
    "bytes": 2138,
    "blob": "89db0ac1b6776d244734134151215ca2e808a9d8"
  },
  "metele_isotipo_claro.svg": {
    "bytes": 1187,
    "blob": "e668bcc1b39ad8c2959593b187cb7e5ea33bbde2"
  },
  "metele_isotipo_oscuro.svg": {
    "bytes": 1187,
    "blob": "a95e7caf423cfa57e15dee3cfbbaf73be9420360"
  },
  "metele_wordmark_claro.svg": {
    "bytes": 8309,
    "blob": "71d3e9e538d69e20411326f6a2e2c4dff2a027c4"
  },
  "metele_wordmark_oscuro.svg": {
    "bytes": 8309,
    "blob": "0d9639bf29872929779034a1ff6629e1f258fe80"
  }
});
const source=fileURLToPath(new URL('../web/brand-v12/',import.meta.url));
const packaged=fileURLToPath(new URL('../dist/assets/v11.42/brand-v12/',import.meta.url));
const blobHash=bytes=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
function verify(dir){
 const names=Object.keys(approved).sort();
 assert.deepEqual(readdirSync(dir).filter(n=>n.toLowerCase().endsWith('.svg')).sort(),names,'Exact approved SVG set');
 return names.map(name=>{
  const file=join(dir,name),expected=approved[name],stat=lstatSync(file);
  assert.ok(stat.isFile(),'Regular file required: '+name);
  assert.equal(stat.size,expected.bytes,'Exact SVG size: '+name);
  const bytes=readFileSync(file);
  assert.equal(blobHash(bytes),expected.blob,'Original Git blob mismatch: '+name);
  return bytes;
 });
}
const original=verify(source),built=verify(packaged);
assert.deepEqual(built,original,'Original and packaged SVG bytes must match');
const changed=Buffer.from(original[0]);changed[changed.length-1]^=1;
assert.notEqual(blobHash(changed),blobHash(original[0]),'Same-length modification must change hash');
assert.notEqual(blobHash(original[0].subarray(0,-1)),blobHash(original[0]),'Truncation must change hash');
console.log('Original Metele SVG preservation: 5 pinned Git blobs, exact sizes, package parity and negative hash checks PASS');
