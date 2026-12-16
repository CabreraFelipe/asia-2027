import { useEffect, useRef, useState } from "react";
import { selectNativeMerge } from "../shared/native-backup-merge-selection";
import { validateNativeRestoreValues } from "../shared/native-backup-restore-values";
import { previewNativeMerge } from "../shared/native-backup-merge-preview";
import type { NativeSnapshot } from "../shared/native-backup-snapshot";
import { ACCOUNT_INVALIDATED, useAccountId } from "./account";
import { readNativeComparisonAccount } from "./native-backup";
import { Button, Status } from "./ui";

type Comparison=ReturnType<typeof previewNativeMerge>;
type Table=Comparison["decisions"][number]["table"];
type Review={current:NativeSnapshot;comparison:Comparison};
const LABELS:Record<Table,string>={
  body_measurements:"Pesajes y mediciones",daily_logs:"Días registrados y sus alimentos",
  exercises:"Ejercicios del catálogo",goals:"Metas",health_daily:"Registros de salud",
  journal_entries:"Notas del diario",nutrition_plans:"Planes nutricionales",routines:"Rutinas y sus ejercicios",
  saved_foods:"Recetas y favoritos",workout_sessions:"Entrenamientos y sus series",photos:"Fotografías",
  users:"Perfil",user_settings:"Configuración",food_entries:"Alimentos de días sin registro",
};
const HISTORY=["imports","legacy_blobs","audit_log","coach_proposals","workout_receipts","import_photo_attempts","import_photo_progress","import_manifests"] as const;
type Planned={groups:number;history:boolean;photos:number;rows:number};
export function NativeBackupComparison({source,close}:{source:NativeSnapshot;close:()=>void}) {
  const userId=useAccountId();
  const active=useRef<AbortController|null>(null);
  const [review,setReview]=useState<Review|null>(null);
  const [selected,setSelected]=useState<Table[]>([]);
  const [includeHistory,setIncludeHistory]=useState(false);
  const [planned,setPlanned]=useState<Planned|null>(null);
  const counts=review?.comparison.counts;
  const eligible=review?.comparison.decisions.filter(row=>row.state==="new")??[];
  const groups=Object.entries(LABELS).map(([table,label])=>({table:table as Table,label,count:eligible.filter(row=>row.table===table).length})).filter(row=>row.count>0);
  const historyCount=HISTORY.reduce((sum,table)=>sum+source.tables[table].length,0);
  const selectedCount=eligible.filter(row=>selected.includes(row.table)).length;
  function changeSelection(table:Table,checked:boolean) {
    setSelected(old=>checked?[...old,table]:old.filter(item=>item!==table));setPlanned(null);setError("");
  }
  function reviewSelection() {
    if(!review) return;
    setPlanned(null);setError("");
    try {
      const chosen=eligible.filter(row=>selected.includes(row.table)).map(({table,sourceId})=>({table,sourceId}));
      const plan=selectNativeMerge(source,review.current,chosen,includeHistory);
      const tables=plan.selectedSnapshot.tables;
      const rows=Object.entries(tables).filter(([table])=>table!=="users"&&table!=="imports"&&table!=="legacy_blobs").reduce((sum,[,items])=>sum+items.length,0);
      setPlanned({groups:plan.selectedGroups,history:includeHistory,photos:tables.photos.length,rows});
    } catch {
      setError("No pudimos preparar esa selección. Puede haber metas principales incompatibles u otros datos que requieran revisión. Probá elegir menos categorías. No se guardó nada.");
    }
  }
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    const invalidate=(event:Event)=>{
      if((event as CustomEvent<string>).detail===userId) {
        active.current?.abort();active.current=null;close();
      }
    };
    const storage=(event:StorageEvent)=>{
      if(event.key==="metele-active-account"&&event.newValue!==userId) {
        active.current?.abort();active.current=null;close();
      }
    };
    window.addEventListener(ACCOUNT_INVALIDATED,invalidate);
    window.addEventListener("storage",storage);
    return ()=>{
      window.removeEventListener(ACCOUNT_INVALIDATED,invalidate);
      window.removeEventListener("storage",storage);
      active.current?.abort();active.current=null;
    };
  },[userId,close]);
  async function compare() {
    if(active.current) return;
    const controller=new AbortController();
    active.current=controller;setBusy(true);setReview(null);setSelected([]);setIncludeHistory(false);setPlanned(null);setError("");
    try {
      const current=await readNativeComparisonAccount(userId,controller.signal);
      if(controller.signal.aborted||active.current!==controller) return;
      const snapshot=validateNativeRestoreValues(current);
      setReview({current:snapshot,comparison:previewNativeMerge(source,snapshot)});
    } catch {
      if(active.current===controller&&!controller.signal.aborted) setError("No pudimos comparar la copia con tu cuenta. Tus datos no se modificaron. Volvé a intentar.");
    } finally {
      if(active.current===controller) {active.current=null;setBusy(false);}
    }
  }
  return <div className="mb-3 grid gap-3">
    <Button type="button" onClick={compare} disabled={busy}>{busy?"Comparando…":"Comparar con mi cuenta"}</Button>
    {counts&&<div data-testid="native-merge-comparison" className="grid gap-2">
      <dl className="grid grid-cols-2 gap-3">
        {([["Nuevos",counts.new],["Coinciden",counts.matched],["Con diferencias",counts.conflict],["Requieren revisión",counts.review]] as const).map(([label,count])=><div key={label} className="rounded-xl bg-night p-3"><dt className="text-sm text-soft">{label}</dt><dd className="text-2xl font-extrabold tabular-nums">{count}</dd></div>)}
      </dl>
      <p className="text-sm text-soft">Se cuentan grupos de registros; un entrenamiento incluye sus series. Una coincidencia no acredita identidad histórica. Las fotos coincidentes requieren verificar sus archivos. El historial se revisará aparte. No se guardó nada.</p>
    </div>}
    {review&&<div className="grid gap-3 rounded-xl border border-line p-3">
      <h3 className="font-bold">Elegí qué recuperar</h3>
      <p className="text-sm text-soft">Solo podés elegir categorías con registros nuevos. Se incluyen todos los grupos nuevos de cada categoría; los demás se conservan sin cambios.</p>
      {groups.length===0&&<p className="text-sm text-soft">No encontramos grupos nuevos para seleccionar.</p>}
      {groups.map(group=><label key={group.table} className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" checked={selected.includes(group.table)} onChange={event=>changeSelection(group.table,event.currentTarget.checked)}/>
        <span>{group.label} ({group.count})</span>
      </label>)}
      {historyCount>0&&<label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={includeHistory} onChange={event=>{setIncludeHistory(event.currentTarget.checked);setPlanned(null);setError("");}}/><span>Archivar historial antiguo ({historyCount} registros)</span></label>}
      <Button type="button" variant="ghost" onClick={reviewSelection} disabled={!selectedCount&&!includeHistory}>Revisar selección</Button>
      {planned&&<div data-testid="native-merge-selection" className="grid gap-2 rounded-xl bg-night p-3 text-sm">
        <p className="font-bold">Selección preparada</p>
        <p>Grupos nuevos seleccionados: {planned.groups}. Registros asociados (incluidas fotos y configuración, sin contar perfil ni historial): {planned.rows}. Fotos: {planned.photos}.</p>
        <p>Archivo histórico: {planned.history?"solicitado, requiere comprobación":"no solicitado"}.</p>
        <p className="text-soft">Todavía no se puede confirmar la recuperación. No se guardó nada.</p>
      </div>}
    </div>}
    {error&&<Status tone="error">{error}</Status>}
  </div>;
}
