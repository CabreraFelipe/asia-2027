import { useArrowProtection } from "../../account-navigation";
import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { canReviewNutrition, type CoachPermissions } from "../../../shared/coach-consent";
import { targetLabel, type NutritionTarget } from "../../../shared/dieta";
import { type weightGoalView } from "../../../shared/progreso";
import { ACTIVITY_LABEL, ADULT_REQUIRED, GOAL_LABEL, proposalWithinBounds, proposalExplanation, evidenceText, type ReviewEvidenceSummary } from "../../../shared/meta";
import { useAccountApi } from "../../account";
import { useConfirmDialog } from "../../confirm-dialog";
import { ApiError } from "../../api";
import { Button, Card, Field, Status } from "../../ui";
import { fmt, Select } from "./parts";

type Target = NutritionTarget | null;
type State = {
  profile: { sex: "m" | "f" | null; birthYear: number | null; heightM: number | null; activity: keyof typeof ACTIVITY_LABEL | null; goalDirection: keyof typeof GOAL_LABEL | null };
  weightKg: number | null;
  weightGoal: ReturnType<typeof weightGoalView>;
  adultEligible: boolean;
  consent: { revision: string | null; permissions: CoachPermissions };
  pendingAllowed: boolean;
  base: { calories: number; protein: number; bmr: number; maintenance: number } | null;
  target: Target;
  pending: { id: string; kcal: number; protein: number; reason: string; adjusted: boolean; comparison?:{before:{calories:number;protein:number};bounds:Parameters<typeof proposalWithinBounds>[1];evidence:ReviewEvidenceSummary|null}|null } | null;
  canUndo: boolean;
  undoId: string | null;
  reviewsLeft: number;
};

function ProposalReview({pending,busy,onApprove,onDismiss}:{pending:NonNullable<State["pending"]>;busy:boolean;onApprove:(numbers:{kcal:number;protein:number})=>void;onDismiss:()=>void}){
  const [editing,setEditing]=useState(false);
  const [kcal,setKcal]=useState(String(pending.kcal)),[protein,setProtein]=useState(String(pending.protein));
  const next={kcal:Number(kcal),protein:Number(protein)};
  const comparison=pending.comparison;
  const edited=next.kcal!==pending.kcal||next.protein!==pending.protein;
  useArrowProtection(busy ? "busy" : edited ? "dirty" : null);
  const valid=Boolean(comparison&&kcal.trim()&&protein.trim()&&proposalWithinBounds(next,comparison.bounds));
  return <div className="grid gap-3">
    <p className="text-xl font-extrabold tabular-nums">Te propongo {fmt(pending.kcal)} kcal · {fmt(pending.protein)} g de proteína</p>
    {comparison&&<>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-line p-3"><p className="text-xs text-soft">Tu meta actual</p><p className="font-bold tabular-nums">{fmt(comparison.before.calories)} kcal</p><p>{fmt(comparison.before.protein)} g proteína</p></div>
        <div className="rounded-xl border border-accent p-3"><p className="text-xs text-soft">{edited?"Tu edición":"Propuesta final"}</p><p className="font-bold tabular-nums">{valid?fmt(next.kcal):"—"} kcal</p><p>{valid?fmt(next.protein):"—"} g proteína</p></div>
      </div>
      {editing&&<div className="grid gap-2">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Calorías de la propuesta" id="proposal-kcal" type="number" step={1} value={kcal} min={comparison.bounds.kcalMin} max={comparison.bounds.kcalMax} onChange={e=>setKcal(e.target.value)} disabled={busy}/>
          <Field label="Proteína de la propuesta (g)" id="proposal-protein" type="number" step={1} value={protein} min={comparison.bounds.proteinMin} max={comparison.bounds.proteinMax} onChange={e=>setProtein(e.target.value)} disabled={busy}/>
        </div>
        {!valid&&<Status tone="error">Esos números quedan fuera de los límites. Probá con otros; tu meta sigue igual.</Status>}
        <Button variant="ghost" disabled={busy} onClick={()=>{setKcal(String(pending.kcal));setProtein(String(pending.protein));setEditing(false);}}>Volver a la propuesta original</Button>
      </div>}
      {valid&&<p>{proposalExplanation(comparison.before,next,pending.adjusted,edited)}</p>}
      {comparison.evidence&&<details className="rounded-xl border border-line p-3"><summary className="cursor-pointer font-bold">En qué me basé</summary><p className="mt-2 text-sm text-soft">{evidenceText(comparison.evidence)}</p></details>}
    </>}
    {!comparison&&<p className="text-soft">Volvé a abrir Mi meta antes de aprobar.</p>}
    <p className="text-xs text-soft">Vos decidís. No cambio tu meta hasta que apruebes.</p>
    <div className="flex flex-wrap gap-2">
      <Button disabled={busy||!valid} onClick={()=>onApprove(next)}>Aprobar</Button>
      {!editing&&<Button variant="ghost" disabled={busy||!comparison} onClick={()=>setEditing(true)}>Editar propuesta</Button>}
      <Button variant="ghost" disabled={busy} onClick={onDismiss}>Descartar</Button>
    </div>
  </div>;
}

export function Meta() {
  const api = useAccountApi();
  const { requestConfirm, confirmation } = useConfirmDialog();
  const [s, setS] = useState<State | null>(null);
  const [msg, setMsg] = useState<{ tone: "info" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useArrowProtection(busy ? "busy" : null);
  const requestKey = useRef<string | null>(null);
  useEffect(() => { requestKey.current = null; }, [api]);
  const load = useCallback(() => api<State>("/coach").then(setS, (e) => setMsg({ tone: "error", text: e.message })), [api]);
  useEffect(() => { load(); }, [load]);

  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await fn();
      setMsg({ tone: "info", text: done });
      await load();
    } catch (e) {
      await load();
      setMsg({ tone: "error", text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  async function requestReview() {
    const key=requestKey.current ?? crypto.randomUUID();
    requestKey.current=key;
    try {
      await api("/coach/review",{method:"POST",headers:{"x-metele-coach-request":key}});
      requestKey.current=null;
    } catch (error) {
      // On network/ambiguous 5xx errors retry with the same key, never silently repeat AI.
      if (error instanceof ApiError && error.status>=400 && error.status<500 && error.code!=="coach_request_in_progress") requestKey.current=null;
      await load();
      throw error;
    }
  }

  function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    run(() => api("/coach/profile", {
      method: "PUT",
      body: JSON.stringify({
        sex: f.get("sex"), birthYear: Number(f.get("birthYear")), heightM: Number(f.get("heightM")),
        activity: f.get("activity"), goalDirection: f.get("goalDirection"),
      }),
    }), "Perfil guardado.");
  }

  if (!s) return msg ? <Status tone="error">{msg.text}</Status> : <Status>Cargando tu meta…</Status>;
  const p = s.profile;
  const ageBlocked = p.birthYear != null && s.adultEligible === false;
  const ready = Boolean(s.base) && !ageBlocked;
  const consentReady = canReviewNutrition(s.consent.permissions) && s.consent.permissions.nutrition;
  const hasProfileAndWeight = Object.values(p).every((value) => value != null) && s.weightKg != null;

  return (
    <>
      {confirmation}
      <h1 className="text-3xl font-extrabold">Mi meta</h1>
      {msg && <Status tone={msg.tone}>{msg.text}</Status>}

      <Card title="Meta diaria">
        {s.target ? (
          <>
            <p className="text-2xl font-extrabold tabular-nums">{fmt(s.target.calories)} kcal · {fmt(s.target.protein)} g de proteína</p>
            <p className="mt-1 text-soft">
              {targetLabel(s.target)}.
            </p>
          </>
        ) : ageBlocked ? (
          <p className="text-soft">{ADULT_REQUIRED}</p>
        ) : (
          <p className="text-soft">
            Todavía no tenés meta. Completá tu perfil acá abajo
            {s.weightKg == null && <> y <Link className="text-accent underline" to="/salud">registrá un pesaje</Link></>} y la calculamos con tus datos.
          </p>
        )}
        {s.base && (
          <p className="mt-3 text-sm text-soft">
            Estimación con tu perfil: metabolismo en reposo {fmt(s.base.bmr)} kcal, mantenimiento {fmt(s.base.maintenance)} kcal → meta base {fmt(s.base.calories)} kcal y {fmt(s.base.protein)} g de proteína.
          </p>
        )}
      </Card>

      <Card title="Objetivo de peso">
        {s.weightGoal?.kg!=null ? <>
          <p className="text-2xl font-extrabold tabular-nums">{s.weightGoal.kg.toLocaleString("es-UY")} kg</p>
          <p className="text-sm text-soft">{s.weightGoal.title} · {s.weightGoal.status}{!s.weightGoal.deadline && " · Sin plazo"}</p>
          {s.weightGoal.issue && <p className="mt-2 text-sm text-soft">{s.weightGoal.issue}</p>}
          {s.weightGoal.notice && <p className="mt-2 text-sm text-soft">{s.weightGoal.notice}</p>}
        </> : <p className="text-soft">No tenés un peso objetivo en tu meta principal. Es opcional.</p>}
        <Link className="mt-2 inline-block text-accent underline" to="/progreso">Gestionar objetivos en Progreso</Link>
      </Card>

      <Card title="Elegir mi meta">
        <p className="mb-3 text-sm text-soft">Podés elegir qué meta usar. Cambiarla no elimina tus planes ni tus registros. Las propuestas anteriores dejan de ser aplicables si cambia tu meta.</p>
        <div className="grid gap-2">
          {s.target?.origin !== "calculated" && <Button variant="ghost" disabled={busy || !ready} onClick={() => run(() => api("/coach/target", { method: "PUT", body: JSON.stringify({ origin: "calculated" }) }), "Meta calculada aplicada.")}>Usar meta calculada</Button>}
          <Link to="/dieta/planes" className="min-h-11 rounded-xl border border-line px-4 py-2.5 text-center font-bold">Elegir un plan de nutrición</Link>
        </div>
        <form key={s.target ? `${s.target.origin}-${s.target.calories}-${s.target.protein}` : "none"} className="mt-3 grid gap-3" onSubmit={event => {
          event.preventDefault();
          const f = new FormData(event.currentTarget);
          run(() => api("/coach/target", { method: "PUT", body: JSON.stringify({ origin: "manual", calories: Number(f.get("calories")), protein: Number(f.get("protein")) }) }), "Meta manual guardada.");
        }}>
          <p className="text-sm text-soft">Si ya tenés una meta definida, podés ingresarla vos. No es una recomendación del Coach.</p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Meta manual (kcal)" id="manual-kcal" name="calories" type="number" required min={1000} max={6000} step={1} defaultValue={s.target?.calories} />
            <Field label="Meta manual (g proteína)" id="manual-protein" name="protein" type="number" required min={30} max={400} step={1} defaultValue={s.target?.protein} />
          </div>
          <Button type="submit" disabled={busy}>Guardar meta manual</Button>
        </form>
      </Card>

      <Card title="Permisos del Coach">
        <p className="mb-3 text-sm text-soft">Elegí qué datos puedo enviar a la IA de Cloudflare para revisar tu meta. No necesitás habilitar el Coach para usar metele. Cambiar permisos descarta propuestas pendientes, no tus metas guardadas.</p>
        <form key={s.consent.revision ?? "none"} className="grid gap-3" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const permissions = { profile: form.has("profile"), weight: form.has("weight"), nutrition: form.has("nutrition"), activity: form.has("activity") };
          run(() => api("/coach/consent", { method: "PUT", body: JSON.stringify({ expectedRevision: s.consent.revision, permissions }) }), "Permisos guardados.");
        }}>
          {([
            ["profile", "Perfil y meta nutricional (necesario para revisar tu meta)"],
            ["weight", "Pesajes (necesario para revisar tu meta)"],
            ["nutrition", "Registros de alimentación y cumplimiento anotado (necesario para revisar el historial)"],
            ["activity", "Pasos registrados"],
          ] as const).map(([key, label]) => (
            <label key={key} className="flex min-h-11 items-center gap-3 text-sm">
              <input type="checkbox" name={key} defaultChecked={s.consent.permissions[key]} disabled={busy} className="size-5 shrink-0 accent-accent" />
              {label}
            </label>
          ))}
          <Button type="submit" disabled={busy}>Guardar permisos</Button>
        </form>
      </Card>

      <Card title="Coach">
        {ageBlocked ? (
          <div className="grid gap-2">
            <p className="text-soft">{ADULT_REQUIRED} Podés seguir registrando tus comidas.</p>
            {s.pending && <Button variant="ghost" disabled={busy} onClick={() => run(() => api(`/coach/proposals/${s.pending!.id}/dismiss`, { method: "POST" }), "Propuesta descartada.")}>Descartar propuesta anterior</Button>}
          </div>
        ) : !ready ? (
          <div className="grid gap-2">
            <p className="text-soft">{hasProfileAndWeight ? "Con estos datos no puedo calcular una meta orientativa. Revisá tu perfil y tu pesaje." : "Completá tu perfil y anotá un pesaje para calcular tu meta. Después revisamos tu historial."}</p>
            {s.pending && <Button variant="ghost" disabled={busy} onClick={() => run(() => api(`/coach/proposals/${s.pending!.id}/dismiss`, { method: "POST" }), "Propuesta descartada.")}>Descartar propuesta anterior</Button>}
          </div>
        ) : !consentReady || (s.pending && !s.pendingAllowed) ? (
          <div className="grid gap-2">
            <p className="text-soft">{consentReady ? "Esta propuesta quedó desactualizada. Si querés, hacemos otra revisión." : "Para revisar tu meta con el historial necesito permiso para usar tu perfil, tus pesajes y tu alimentación."}</p>
            {s.pending && <Button variant="ghost" disabled={busy} onClick={() => run(() => api(`/coach/proposals/${s.pending!.id}/dismiss`, { method: "POST" }), "Propuesta descartada.")}>Descartar propuesta anterior</Button>}
            <Button disabled={busy || !consentReady || s.reviewsLeft === 0} variant="ghost" onClick={() => run(requestReview, "Ya tengo una propuesta para vos.")}>Pedir revisión al coach</Button>
          </div>
        ) : s.pending ? (
          <ProposalReview key={s.pending.id} pending={s.pending} busy={busy} onApprove={numbers=>run(()=>api(`/coach/proposals/${s.pending!.id}/apply`,{method:"POST",body:JSON.stringify(numbers)}),"Propuesta aprobada. Revisá tu meta vigente.")} onDismiss={()=>run(()=>api(`/coach/proposals/${s.pending!.id}/dismiss`,{method:"POST"}),"Propuesta descartada.")}/>
        ) : (
          <div className="grid gap-3">
            <p className="text-soft">
              ¿Querés que revisemos cómo venís? Puedo usar los datos que autorizaste de las últimas 4 semanas. Para arrancar necesito al menos 7 días anteriores con datos de calorías y proteína, y dos pesajes separados por al menos 7 días, uno de ellos en las últimas 2 semanas. Los días se cierran solos y podés corregirlos cuando quieras. Vos decidís si cambiamos algo.
            </p>
            <Button disabled={busy || s.reviewsLeft === 0} onClick={() => run(requestReview, "Ya tengo una propuesta para vos.")}>
              {busy ? "Estoy revisando tus datos…" : "Pedir revisión al coach"}
            </Button>
            <p className="text-sm text-soft">
              {s.reviewsLeft ? `Te quedan ${s.reviewsLeft} intentos de revisión.` : "Por ahora no quedan revisiones disponibles."} Los intentos iniciados cuentan aunque la IA no responda. La revisión se procesa con Workers AI de Cloudflare.
            </p>
          </div>
        )}
        {s.canUndo && s.undoId && !s.pending && (
          <Button variant="ghost" className="mt-3" disabled={busy} onClick={async () => {
            const undoId = s.undoId;
            if (undoId && await requestConfirm({ title: "¿Deshacer el último ajuste?", description: "Vas a volver a la meta anterior al último ajuste del Coach.", confirmLabel: "Deshacer" })) await run(() => api(`/coach/proposals/${undoId}/undo`, { method: "POST" }), "Ajuste deshecho. Revisá tu meta vigente.");
          }}>
            Deshacer el último ajuste
          </Button>
        )}
      </Card>

      <Card title="Tu perfil">
        <form className="grid gap-3" onSubmit={saveProfile}>
          <div className="grid grid-cols-2 gap-3">
            <Select label="Sexo biológico" id="meta-sex" name="sex" required defaultValue={p.sex ?? ""}>
              <option value="" disabled>Elegí</option>
              <option value="f">Mujer</option>
              <option value="m">Hombre</option>
            </Select>
            <Field label="Año de nacimiento" id="meta-birth" name="birthYear" type="number" inputMode="numeric" required min={1920} max={new Date().getUTCFullYear() - 18} defaultValue={p.birthYear ?? ""} />
            <Field label="Altura (m)" id="meta-height" name="heightM" type="number" inputMode="decimal" required min={1.2} max={2.3} step={0.01} placeholder="1,75" defaultValue={p.heightM ?? ""} />
            <Select label="Objetivo" id="meta-goal" name="goalDirection" required defaultValue={p.goalDirection ?? ""}>
              <option value="" disabled>Elegí</option>
              {Object.entries(GOAL_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </div>
          <Select label="Actividad" id="meta-activity" name="activity" required defaultValue={p.activity ?? ""}>
            <option value="" disabled>Elegí</option>
            {Object.entries(ACTIVITY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <Button type="submit" disabled={busy}>Guardar perfil</Button>
        </form>
      </Card>
    </>
  );
}
