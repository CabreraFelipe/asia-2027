// Read-only comparison of already captured, validated portable payloads.
// This is not an importer, a proof of origin capture, or migration authorization.
import {validatePayload} from '../../V11.36-INTEGRACION/src/sync.mjs';
import {MODULES} from '../../../../store84.mjs';
import {inspectLegacy88} from '../../../../migration88.mjs';
const check=(x,m)=>{if(!x)throw Error(m)};
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const missing=Symbol('absent');
const at=(o,k)=>Object.hasOwn(o,k)?o[k]:missing;
const state=(a,b,cmp=equal)=>a===missing?b===missing?'absent':'extra':b===missing?'missing':cmp(a,b)?'same':'changed';
const count=n=>Number.isSafeInteger(n)&&n>=0;
function coverage(c){
 check(exact(c,['originVerified','localStorageEnumerated','indexedDBEnumerated','remoteReviewed','unknownEntries','unreadModules','activeSessions'])&&['originVerified','localStorageEnumerated','indexedDBEnumerated','remoteReviewed'].every(k=>typeof c[k]==='boolean')&&['unknownEntries','unreadModules','activeSessions'].every(k=>count(c[k])),'Cobertura de origen inválida');
 return {...c};
}
function groups(d){
 if(d===missing)return {};
 return {body:at(d,'body'),diet:at(d,'diet'),work:at(d,'work'),photos:at(d,'photos'),settings:at(d,'settings'),other:Object.fromEntries(Object.entries(d).filter(([k])=>!['body','diet','work','photos','settings'].includes(k)))};
}
function groupRow(name,a,b){
 const av=at(a,name),bv=at(b,name),status=state(av,bv);
 const obj=x=>x===missing||x===undefined?{}:x;
 const left=obj(av),right=obj(bv),keys=new Set([...Object.keys(left),...Object.keys(right)]);
 const totals={same:0,missing:0,changed:0,extra:0};
 for(const k of keys){const s=state(at(left,k),at(right,k));if(s!=='absent')totals[s]++}
 return {group:name,status,counts:totals};
}
export function compareMigrationIntegrityV12({source,destination,policy,originCoverage}={}){
 const origin=coverage(originCoverage);
 check(policy&&Array.isArray(policy.portable)&&policy.groups&&new Set(policy.portable).size===policy.portable.length,'Política no disponible');
 const s=validatePayload(source,policy),d=validatePayload(destination,policy),a=Object.fromEntries(s.entries),b=Object.fromEntries(d.entries);
 const rows=[...policy.portable.map(k=>({category:'entry',key:k,status:state(at(a,k),at(b,k),(x,y)=>x===y)})),...MODULES.map(k=>({category:'module',key:k,status:state(at(s.modules,k),at(d.modules,k))}))];
 const sd=Object.hasOwn(a,'asia2027-v1')?JSON.parse(a['asia2027-v1']):missing,dd=Object.hasOwn(b,'asia2027-v1')?JSON.parse(b['asia2027-v1']):missing;
 const sourceCounts=sd===missing?null:inspectLegacy88(sd),destinationCounts=dd===missing?null:inspectLegacy88(dd);
 const sourceGroups=groups(sd),destinationGroups=groups(dd),diary=['body','diet','work','photos','settings','other'].map(k=>groupRow(k,sourceGroups,destinationGroups));
 const counts={same:0,absent:0,missing:0,changed:0,extra:0};for(const r of rows)counts[r.status]++;
 const knownPayloadEqual=counts.missing===0&&counts.changed===0&&counts.extra===0;
 const coverageDeclared=origin.originVerified&&origin.localStorageEnumerated&&origin.indexedDBEnumerated&&origin.remoteReviewed&&origin.unknownEntries===0&&origin.unreadModules===0&&origin.activeSessions===0;
 return {version:1,kind:'migration-integrity-review',rows,diary,sourceCounts,destinationCounts,counts,knownPayloadEqual,originCoverage:origin,coverageDeclared,eligibleForHumanReview:knownPayloadEqual&&coverageDeclared&&sd!==missing,sourceCaptureVerified:false,migrationAuthorized:false,changesOriginal:false};
}
