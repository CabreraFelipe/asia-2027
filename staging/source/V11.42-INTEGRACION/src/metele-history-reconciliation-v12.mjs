// Read-only evidence for reconciliation. No record suppression or persistence.
// Call only on snapshots already scoped to the same account.
import {projectGymHistoryV12,projectNutritionHistoryV12} from './metele-unified-history-projection-v12.mjs';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const equal=(a,b)=>{
 if(Object.is(a,b))return true;
 if(Array.isArray(a)||Array.isArray(b))return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>equal(v,b[i]));
 if(!obj(a)||!obj(b))return false;
 const keys=Object.keys(a);
 return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
};
export function inspectGymReconciliationV12(args){
 if(typeof args?.legacyRules?.exportSelected!=='function')throw Error('Regla de copia Gym no disponible');
 const projection=projectGymHistoryV12(args);
 const rows=[...projection.days.flatMap(d=>d.records),...projection.undated];
 const legacy=new Map(rows.filter(r=>r.ref[0]==='legacy').map(r=>[r.ref[1],r]));
 const pro=new Map(rows.filter(r=>r.ref[0]==='pro').map(r=>[r.ref[1],r]));
 const evidence=projection.links.map(link=>{
  const l=legacy.get(link.legacyKey),p=pro.get(link.proId);
  const refs=[['legacy',link.legacyKey],['pro',link.proId]];
  let status='unresolved-provenance';
  if(link.kind==='snapshot-provenance'&&l&&p){
   status='representation-unverifiable';
   try{
    const expected=args.legacyRules.exportSelected([structuredClone(p.record)],{work:{}},[p.ref[1]]).work;
    if(Object.hasOwn(expected,l.ref[1])){
     status=equal(expected[l.ref[1]],l.record)?'exact-export-representation':'diverged-representation';
    }
   }catch{/* Original rule cannot reconstruct this representation. */}
   const competing=projection.watchConflicts.some(c=>c.refs.some(r=>refs.some(v=>equal(v,r)))&&
     c.refs.some(r=>!refs.some(v=>equal(v,r))));
   if(competing)status='competing-watch-claim';
   if(projection.active?.id===p.ref[1])status='active-identity-conflict';
  }
  return {refs,status,requiresReview:true};
 });
 return {projection,evidence,automaticDeduplication:false,readOnly:true};
}
export function inspectNutritionReconciliationV12(args){
 if(typeof args?.empty84!=='function'||typeof args?.importFoods84!=='function')throw Error('Regla de copia Nutrición no disponible');
 const projection=projectNutritionHistoryV12(args);
 const evidence=projection.days.filter(d=>d.copyCount!==null).map(d=>{
  const refs=d.proRows.map(r=>r.ref);
  let status='copy-unverifiable';
  if(d.trash.length)status='copy-with-trash';
  else if(!d.legacyRows||d.legacyRows.length!==d.copyCount)status='copy-count-mismatch';
  else{
   try{
    const expected=args.importFoods84(args.empty84(),d.date,structuredClone(d.legacyRows.map(r=>r.record))).foods;
    const actual=new Map(d.proRows.map(r=>[r.record.id,r.record]));
    const matches=expected.every(row=>actual.has(row.id)&&equal(actual.get(row.id),row));
    status=matches&&actual.size===expected.length?'copy-compatible-unverified':'copy-diverged-or-extended';
   }catch{/* No verifiable reconstruction; preserve originals. */}
  }
  // Positional IDs and day/count markers do not establish source revision.
  // The old import also omitted meal/fiber/barcode and official daily totals.
  return {date:d.date,refs,status,requiresReview:true};
 });
 return {projection,evidence,automaticDeduplication:false,readOnly:true};
}
