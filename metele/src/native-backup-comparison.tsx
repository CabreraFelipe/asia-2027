import { useEffect, useRef, useState } from "react";
import { selectNativeMerge } from "../shared/native-backup-merge-selection";
import { validateNativeRestoreValues } from "../shared/native-backup-restore-values";
import { previewNativeMerge } from "../shared/native-backup-merge-preview";
import type { NativeSnapshot } from "../shared/native-backup-snapshot";
import { ACCOUNT_INVALIDATED, useAccountId } from "./account";
import { ApiError } from "./api";
import { nativeRestoreRequestBudget, NativeRestoreBudgetError } from "../shared/native-backup-restore-request";
import { readNativeComparisonAccount,prepareNativeRecovery,confirmNativeRecovery,type NativeRecoveryConfirmation } from "./native-backup";
import { reopenNativeSelection } from "../shared/native-backup-inspect";
import { NativeCryptoError } from "../shared/native-backup-crypto";
import { Field } from "./ui";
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
type Planned={groups:number;history:boolean;photos:number;rows:number;profile:boolean;historyCounts:Record<string,number>};
type Attempt={body:Blob;expected:Planned};
type Decision=Comparison["decisions"][number];
const selectionKey=(row:Pick<Decision,"table"|"sourceId">)=>JSON.stringify([row.table,row.sourceId]);
const PAGE_SIZE=25;

function NativeGroupPicker({table,label,items,source,selected,locked,onChange}:{table:Table;label:string;items:Decision[];source:NativeSnapshot;selected:ReadonlySet<string>;locked:boolean;onChange:(items:Decision[],checked:boolean)=>void}){
  const [page,setPage]=useState(0);
  const count=items.filter(item=>selected.has(selectionKey(item))).length;
  const pages=Math.ceil(items.length/PAGE_SIZE);
  const index=Math.min(page,pages-1);
  function description(item:Decision,position:number){
    const row=table==="food_entries"?undefined:source.tables[table].find(value=>value.id===item.sourceId);
    const details=table==="food_entries"?[item.sourceId]:[row?.date,row?.view,row?.exercise_name,row?.name,row?.title].filter((value):value is string=>typeof value==="string"&&value.length>0);
    return ["Registro "+(position+1),...new Set(details.map(value=>value.slice(0,80)))].join(" · ");
  }
  return <div className="grid gap-1">
    <label className="flex min-h-11 items-center gap-3 text-sm">
      <input type="checkbox" checked={count===items.length} ref={element=>{if(element)element.indeterminate=count>0&&count<items.length;}} disabled={locked} onChange={event=>onChange(items,event.currentTarget.checked)}/>
      <span>{label} ({items.length})</span>
    </label>
    {items.length>1&&<details className="ml-6 rounded-lg border border-line p-2 text-sm">
      <summary className="min-h-11 cursor-pointer py-3">Elegir registros de {label.toLowerCase()} ({count} de {items.length})</summary>
      <div className="grid gap-1">
        {items.slice(index*PAGE_SIZE,(index+1)*PAGE_SIZE).map((item,i)=><label key={selectionKey(item)} className="flex min-h-11 items-center gap-3 break-words">
          <input type="checkbox" checked={selected.has(selectionKey(item))} disabled={locked} onChange={event=>onChange([item],event.currentTarget.checked)}/>
          <span className="min-w-0">{description(item,index*PAGE_SIZE+i)}</span>
        </label>)}
      </div>
      {pages>1&&<div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="ghost" disabled={index===0} onClick={()=>setPage(index-1)}>Anterior</Button>
        <span>Página {index+1} de {pages}</span>
        <Button type="button" variant="ghost" disabled={index+1>=pages} onClick={()=>setPage(index+1)}>Siguiente</Button>
      </div>}
    </details>}
  </div>;
}
export function NativeBackupComparison({source,file,close,onLock}:{source:NativeSnapshot;file:File;close:()=>void;onLock:(locked:boolean)=>void}) {
  const userId=useAccountId();
  const active=useRef<AbortController|null>(null);
  const [review,setReview]=useState<Review|null>(null);
  const [selected,setSelected]=useState<Set<string>>(()=>new Set());
  const [includeHistory,setIncludeHistory]=useState(false);
  const [planned,setPlanned]=useState<Planned|null>(null);
  const [attempt,setAttempt]=useState<Attempt|null>(null);
  const [result,setResult]=useState<NativeRecoveryConfirmation|null>(null);
  const [sending,setSending]=useState(false);
  const counts=review?.comparison.counts;
  const eligible=review?.comparison.decisions.filter(row=>row.state==="new")??[];
  const groups=Object.entries(LABELS).map(([table,label])=>({table:table as Table,label,items:eligible.filter(row=>row.table===table)})).filter(row=>row.items.length>0);
  const historyCount=HISTORY.reduce((sum,table)=>sum+source.tables[table].length,0);
  const selectedCount=eligible.filter(row=>selected.has(selectionKey(row))).length;
  function changeSelection(items:Decision[],checked:boolean) {
    setSelected(old=>{
      const next=new Set(old);
      for(const item of items){const key=selectionKey(item);if(checked)next.add(key);else next.delete(key);}
      return next;
    });
    setPlanned(null);setError("");
  }
  function reviewSelection() {
    if(!review) return;
    setPlanned(null);setError("");
    try {
      const chosen=eligible.filter(row=>selected.has(selectionKey(row))).map(({table,sourceId})=>({table,sourceId}));
      const plan=selectNativeMerge(source,review.current,chosen,includeHistory);
      nativeRestoreRequestBudget({version:"metele-native-restore-request-v1",operationId:"00000000-0000-4000-8000-000000000000",source,reviewed:review.current,selection:chosen,includeHistory});
      const tables=plan.selectedSnapshot.tables;
      const rows=Object.entries(tables).filter(([table])=>table!=="users"&&table!=="imports"&&table!=="legacy_blobs").reduce((sum,[,items])=>sum+items.length,0);
      setPlanned({groups:plan.selectedGroups,history:includeHistory,photos:tables.photos.length,rows,profile:plan.profileSelected,historyCounts:plan.historyCounts});
    } catch(error) {
      if(error instanceof NativeRestoreBudgetError){setError(error.message);return;}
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
    active.current=controller;setBusy(true);setReview(null);setSelected(new Set());setIncludeHistory(false);setPlanned(null);setError("");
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
  async function recover(phrase?:string) {
    if(active.current||!planned||!review||result)return;
    const controller=new AbortController();
    active.current=controller;setSending(true);onLock(true);setError("");
    const retrying=attempt!==null;
    let prepared=attempt;
    try {
      if(!prepared){
        const chosen=eligible.filter(row=>selected.has(selectionKey(row))).map(({table,sourceId})=>({table,sourceId}));
        const plan=selectNativeMerge(source,review.current,chosen,includeHistory);
        const ids=new Set(plan.selectedSnapshot.tables.photos.map(row=>String(row.id)));
        const bytes=await reopenNativeSelection(file,phrase??"",source,ids,controller.signal);
        if(controller.signal.aborted||active.current!==controller)return;
        const body=await prepareNativeRecovery({version:"metele-native-restore-request-v1",operationId:crypto.randomUUID(),source,reviewed:review.current,selection:chosen,includeHistory},bytes);
        if(controller.signal.aborted||active.current!==controller)return;
        prepared={body,expected:planned};setAttempt(prepared);
      }
      const confirmed=await confirmNativeRecovery(userId,prepared.body,prepared.expected,controller.signal);
      if(controller.signal.aborted||active.current!==controller)return;
      setResult(confirmed);setAttempt(null);
    }catch(error){
      if(active.current===controller&&!controller.signal.aborted){
        // A definitive pre-write rejection can unlock only a first submission.
        // An earlier uncertain response may still have committed: retain its UUID
        // and body even if a subsequent request receives a stale-review rejection.
        if(!retrying&&prepared&&error instanceof ApiError&&error.status===409&&error.code==="restore_review_stale"){
          setAttempt(null);setReview(null);setSelected(new Set());setIncludeHistory(false);setPlanned(null);onLock(false);
          setError("Tu cuenta cambió desde la comparación. No se aplicó esta recuperación. Volvé a comparar con tu cuenta antes de confirmar.");
          return;
        }
        setError(prepared?"No pudimos confirmar este intento. Es posible que se haya guardado. Reintentá el mismo intento o cerrá y revisá tu cuenta.":error instanceof NativeCryptoError?error.message:"No pudimos preparar la recuperación. Revisá la frase, el tamaño de la copia y la selección. No se envió la recuperación.");
        if(!prepared)onLock(false);
      }
    }finally{
      if(active.current===controller){active.current=null;setSending(false);}
    }
  }
  if(result)return <div data-testid="native-recovery-result" className="grid gap-3">
    <Status>Recuperación confirmada.</Status>
    <p>Grupos recuperados: {result.selectedGroups}. Registros: {result.records}. Perfil: {result.profile?"recuperado":"sin cambios"}.</p>
    <p className="text-sm text-soft">El servidor confirmó la operación. Revisá tus datos y conservá el archivo original. El historial archivado no se vuelve a activar.</p>
    <Button type="button" onClick={()=>{setResult(null);onLock(false);void compare();}}>Continuar con la misma copia</Button>
    <Button type="button" variant="ghost" onClick={close}>Cerrar confirmación</Button>
  </div>;
  return <div className="mb-3 grid gap-3">
    <Button type="button" onClick={compare} disabled={busy||sending||Boolean(attempt)}>{busy?"Comparando…":"Comparar con mi cuenta"}</Button>
    {counts&&<div data-testid="native-merge-comparison" className="grid gap-2">
      <dl className="grid grid-cols-2 gap-3">
        {([["Nuevos",counts.new],["Coinciden",counts.matched],["Con diferencias",counts.conflict],["Requieren revisión",counts.review]] as const).map(([label,count])=><div key={label} className="rounded-xl bg-night p-3"><dt className="text-sm text-soft">{label}</dt><dd className="text-2xl font-extrabold tabular-nums">{count}</dd></div>)}
      </dl>
      <p className="text-sm text-soft">Se cuentan grupos de registros; un entrenamiento incluye sus series. Una coincidencia no acredita identidad histórica. Las fotos coincidentes requieren verificar sus archivos. El historial se revisa aparte. Estos resultados corresponden al momento de la comparación.</p>
    </div>}
    {review&&<div className="grid gap-3 rounded-xl border border-line p-3">
      <h3 className="font-bold">Elegí qué recuperar</h3>
      <p className="text-sm text-soft">Podés elegir categorías completas o registros nuevos individuales. Las series, ejercicios de rutina y alimentos asociados se recuperan junto con su grupo. Los demás datos se conservan sin cambios.</p>
      {groups.length===0&&<p className="text-sm text-soft">No encontramos grupos nuevos para seleccionar.</p>}
      {groups.map(group=><NativeGroupPicker key={group.table} table={group.table} label={group.label} items={group.items} source={source} selected={selected} locked={sending||Boolean(attempt)} onChange={changeSelection}/>)}
      <p className="text-sm text-soft">Grupos seleccionados: {selectedCount}.</p>
      {historyCount>0&&<label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={includeHistory} disabled={sending||Boolean(attempt)} onChange={event=>{setIncludeHistory(event.currentTarget.checked);setPlanned(null);setError("");}}/><span>Archivar historial antiguo ({historyCount} registros)</span></label>}
      <Button type="button" variant="ghost" onClick={reviewSelection} disabled={sending||Boolean(attempt)||(!selectedCount&&!includeHistory)}>Revisar selección</Button>
      {planned&&<div data-testid="native-merge-selection" className="grid gap-2 rounded-xl bg-night p-3 text-sm">
        <p className="font-bold">Selección preparada</p>
        <p>Grupos nuevos seleccionados: {planned.groups}. Registros asociados (incluidas fotos y configuración, sin contar perfil ni historial): {planned.rows}. Fotos: {planned.photos}.</p>
        <p>Archivo histórico: {planned.history?"solicitado, requiere comprobación":"no solicitado"}.</p>
        <p className="text-soft">Solo se agregarán los grupos elegidos. Conservá el archivo original. Volvé a ingresar la frase para confirmar; no se enviará al servidor.</p>
        {!attempt&&<form className="grid gap-3" onSubmit={event=>{
          event.preventDefault();
          if(sending)return;
          const form=event.currentTarget;
          const phrase=String(new FormData(form).get("recovery-phrase")??"");
          form.reset();void recover(phrase);
        }}>
          <Field id="native-recovery-phrase" name="recovery-phrase" label="Frase para confirmar recuperación" type="password" autoComplete="off" maxLength={1024} required disabled={sending}/>
          <Button type="submit" disabled={sending}>Confirmar recuperación</Button>
        </form>}
        {sending&&<Status>Preparando o recuperando tus datos… No cierres esta pantalla.</Status>}
        {attempt&&!sending&&<div className="grid gap-2">
          <Button type="button" onClick={()=>void recover()}>Reintentar recuperación</Button>
          <Button type="button" variant="ghost" onClick={close}>Cerrar y revisar mi cuenta</Button>
          <p className="text-soft">Si cerrás, se pierde el intento temporal. Antes de recuperar de nuevo, compará el archivo con tu cuenta.</p>
        </div>}
      </div>}
    </div>}
    {error&&<Status tone="error">{error}</Status>}
  </div>;
}
