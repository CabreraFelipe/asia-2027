import { NATIVE_SNAPSHOT_TABLES, SnapshotError, type NativeSnapshot } from "./native-backup-snapshot";

export const NATIVE_RESTORE_ROW_MAX=2000;
const MAX_GUARD_TABLE_BYTES=1024*1024;
const MAX_GUARD_BYTES=8*1024*1024;
export class NativeRestoreBudgetError extends SnapshotError {
  constructor(readonly limit:"header"|"photos"|"total"|"rows"|"reviewed"){
    super(limit==="header"?"Los datos de la copia y de tu cuenta superan juntos el límite de recuperación de esta versión. Elegir menos fotos no reduce ese límite. Conservá tu copia.":limit==="photos"?"La selección supera el máximo de 64 fotos por recuperación. Probá una selección más chica.":limit==="total"?"La selección supera el límite de 16 MiB por recuperación. Probá recuperar menos categorías por vez.":limit==="rows"?"La selección supera el máximo de 2.000 registros por recuperación. Elegí menos registros o conservá la copia si el grupo no se puede dividir.":"Tu cuenta supera el límite de revisión de esta versión. No se puede resolver eligiendo menos registros. Conservá tu copia.");
  }
}
// Canonical projections used by the atomic guard itself. The same size check
// runs before client confirmation. Never weaken the guard to admit large accounts.
export function nativeReviewedProjections(snapshot:NativeSnapshot){
  const encoder=new TextEncoder();
  let total=0;
  return NATIVE_SNAPSHOT_TABLES.map(spec=>{
    const serialized=JSON.stringify(snapshot.tables[spec.table].map(row=>spec.columns.map(key=>row[key])));
    const size=encoder.encode(serialized).byteLength;
    total+=size;
    if(size>MAX_GUARD_TABLE_BYTES||total>MAX_GUARD_BYTES)throw new NativeRestoreBudgetError("reviewed");
    return serialized;
  });
}
export function checkNativeRestoreRows(rowCount:number){
  if(rowCount>NATIVE_RESTORE_ROW_MAX)throw new NativeRestoreBudgetError("rows");
}
