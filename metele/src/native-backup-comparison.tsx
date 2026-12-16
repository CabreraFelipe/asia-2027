import { useEffect, useRef, useState } from "react";
import { previewNativeMerge } from "../shared/native-backup-merge-preview";
import type { NativeSnapshot } from "../shared/native-backup-snapshot";
import { ACCOUNT_INVALIDATED, useAccountId } from "./account";
import { readNativeComparisonAccount } from "./native-backup";
import { Button, Status } from "./ui";

type Counts=ReturnType<typeof previewNativeMerge>["counts"];
export function NativeBackupComparison({source,close}:{source:NativeSnapshot;close:()=>void}) {
  const userId=useAccountId();
  const active=useRef<AbortController|null>(null);
  const [counts,setCounts]=useState<Counts|null>(null);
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
    active.current=controller;setBusy(true);setCounts(null);setError("");
    try {
      const current=await readNativeComparisonAccount(userId,controller.signal);
      if(controller.signal.aborted||active.current!==controller) return;
      setCounts(previewNativeMerge(source,current).counts);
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
    {error&&<Status tone="error">{error}</Status>}
  </div>;
}
