// First stage of a single Gym history: lossless source inventory, not migration.
// Date/name similarity never proves identity. Keep unmatched and incomplete records.
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const check=(ok,m)=>{if(!ok)throw Error(m)};
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const clone=x=>structuredClone(x);
const exact=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function inventoryGymHistoryV12({diary,gymRead,validateGym}={}){
 check(obj(diary)&&obj(diary.work??{}),'Diario no verificable');
 check(typeof validateGym==='function'&&obj(gymRead)&&Number.isSafeInteger(gymRead.revision)&&gymRead.revision>=0&&obj(gymRead.payload),'Lectura Gym no verificable');
 check(gymRead.revision!==0||Object.keys(gymRead.payload).length===0,'Revisión inicial incompatible');
 const gym=gymRead.revision?validateGym(gymRead.payload):null;
 const legacy=Object.entries(diary.work??{}).map(([key,record])=>{
  const match=/^(\d{4}-\d{2}-\d{2})_(0|[1-9]\d*)$/.exec(key),valid=!!match&&day(match[1])&&Number.isSafeInteger(Number(match[2]));
  return {key,day:valid?match[1]:null,slot:valid?Number(match[2]):null,record:clone(record),validKey:valid};
 });
 const pro=(gym?.sessions??[]).map(record=>({id:record.id,day:record.date,record:clone(record)}));
 const byId=new Map(pro.map(x=>[x.id,x]));
 const claims=new Map(),issues=[],links=[];
 for(const row of legacy){
  if(!row.validKey||!obj(row.record))issues.push({kind:'legacy-structure',key:row.key});
  const marker=row.record?.pro826;
  if(marker===undefined)continue;
  if(!obj(marker)||typeof marker.id!=='string'){issues.push({kind:'invalid-marker',key:row.key});continue;}
  const list=claims.get(marker.id)??[];list.push(row);claims.set(marker.id,list);
 }
 for(const [id,rows] of claims){
  const match=byId.get(id);
  for(const row of rows){
   // Embedded original PRO snapshot can prove provenance, but the editable
   // classic record may contain newer data. Never suppress either representation.
   const verified=rows.length===1&&!!match&&row.validKey&&row.day===match.day&&exact(row.record.pro826,match.record);
   links.push({legacyKey:row.key,proId:id,kind:verified?'snapshot-provenance':'requires-review'});
   if(!verified)issues.push({kind:'unresolved-marker',key:row.key,proId:id});
  }
 }
 const days=new Map();
 for(const row of legacy)if(row.day){const group=days.get(row.day)??{legacyKeys:[],proIds:[]};group.legacyKeys.push(row.key);days.set(row.day,group);}
 for(const row of pro){const group=days.get(row.day)??{legacyKeys:[],proIds:[]};group.proIds.push(row.id);days.set(row.day,group);}
 const chronology=[...days].sort(([a],[b])=>a.localeCompare(b)).map(([date,group])=>({date,...group,needsReconciliation:group.legacyKeys.length>0&&group.proIds.length>0}));
 return {legacy,pro,chronology,links,issues,active:gym?.active?clone(gym.active):null,gymRevision:gymRead.revision,
  sourceCounts:{legacy:legacy.length,pro:pro.length},combinedSessionCount:null,
  readOnly:true};
}
