import { type FormEvent, useCallback, useEffect, useState } from "react";
import { GOAL_KINDS, GOAL_STATES, isClosed, uniquePrimary } from "../../../shared/progreso";
import { useAccountApi } from "../../account";
import { useConfirmDialog } from "../../confirm-dialog";
import { Button, Card, Field, Status } from "../../ui";
import { fmtDay } from "./charts";

type Goal = {
  id: string; title: string; kind: string | null; target: string | null; targetWeightKg: number | null; motivation: string | null; startDate: string | null;
  deadline: string | null; status: string; closedOn: string | null; result: string | null; isPrimary: boolean;
};
const control = "min-h-11 w-full min-w-0 rounded-xl border border-line bg-night px-3 text-base text-ink";

// V10.1 goals101 phase().
function phase(g: Goal, today: string) {
  if (isClosed(g.status) || g.status === "Pausada") return g.status;
  if (g.startDate && today < g.startDate) return "Pendiente de inicio";
  if (!g.deadline) return "Sin plazo";
  return today > g.deadline ? "Fecha pasada · revisá el resultado" : today === g.deadline ? "Fecha objetivo" : "En curso";
}

export function Goals({ today, onChange }: { today: string; onChange: () => void }) {
  const api = useAccountApi();
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Goal | "new" | null>(null);
  const load = useCallback(() => api<{ goals: Goal[] }>("/progreso/goals").then((r) => setGoals(r.goals), (e) => setError(e.message)), [api]);
  useEffect(() => { load(); }, [load]);

  if (error) return <Card title="Metas"><Status tone="error">{error}</Status></Card>;
  if (!goals) return <Card title="Metas"><Status>Cargando metas…</Status></Card>;

  const primary = uniquePrimary(goals);
  return (
    <Card title="Metas">
      {editing ? (
        <GoalForm goal={editing === "new" ? null : editing} today={today} onCancel={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); onChange(); }} />
      ) : (
        <Button variant="ghost" onClick={() => setEditing("new")}>Crear meta</Button>
      )}
      {goals.length === 0 && <p className="mt-3 text-soft">Todavía no tenés metas.</p>}
      {!primary && goals.some((g) => !isClosed(g.status)) && <p className="mt-3 text-soft">Elegí una meta principal.</p>}
      <ul className="mt-4 grid gap-3">
        {goals.map((g) => (
          <li key={g.id} className="min-w-0 rounded-xl border border-line p-3 [overflow-wrap:anywhere]">
            <h3 className="font-bold">{g.title}</h3>
            <p className="text-sm text-soft">{[g.kind, phase(g, today), primary?.id === g.id && "Meta principal"].filter(Boolean).join(" · ")}</p>
            {g.target && <p className="mt-1">Objetivo: {g.target}</p>}
            {g.targetWeightKg!=null && <p className="mt-1 font-bold">Peso objetivo: {g.targetWeightKg.toLocaleString("es-UY")} kg</p>}
            <p className="text-xs text-soft">
              Inicio: {g.startDate ? fmtDay(g.startDate, true) : "—"} · Fecha objetivo: {g.deadline ? fmtDay(g.deadline, true) : "sin fecha"}
              {g.closedOn && ` · Cierre: ${fmtDay(g.closedOn, true)}`}
            </p>
            {g.result && <p className="mt-1 text-sm">Resultado: {g.result}</p>}
            {!isClosed(g.status) && !editing && (
              <Button variant="ghost" className="mt-2" onClick={() => setEditing(g)} aria-label={`Editar ${g.title}`}>Editar</Button>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function GoalForm({ goal, today, onCancel, onSaved }: { goal: Goal | null; today: string; onCancel: () => void; onSaved: () => void }) {
  const api = useAccountApi();
  const { requestConfirm, confirmation } = useConfirmDialog();
  const [status, setStatus] = useState(goal?.status ?? "Activa");
  const [kind,setKind]=useState(goal?.kind??"Otro");
  const [error, setError] = useState<string | null>(null);
  const closing = isClosed(status);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const s = (k: string) => String(f.get(k) ?? "");
    const body = {
      title: s("title"), kind: s("kind"), target: s("target"), targetWeightKg: kind==="Peso corporal"&&s("targetWeightKg")!==""?Number(s("targetWeightKg")):null, motivation: s("motivation"), startDate: s("startDate"),
      deadline: s("deadline") || null, status, closedOn: closing ? s("closedOn") : null, result: closing ? s("result") : null,
      isPrimary: !closing && f.get("isPrimary") === "on",
    };
    if (closing && !await requestConfirm({ title: "¿Cerrar esta meta?", description: "Quedará en el historial y ya no la vas a poder editar.", confirmLabel: "Cerrar meta", tone: "danger" })) return;
    try {
      await api(goal ? `/progreso/goals/${goal.id}` : "/progreso/goals", { method: goal ? "PUT" : "POST", body: JSON.stringify(body) });
      onSaved();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3" aria-labelledby="goal-form-title">
      {confirmation}
      <h3 id="goal-form-title" className="font-bold">{goal ? "Editar meta" : "Nueva meta"}</h3>
      <Field label="Nombre" id="g-title" name="title" defaultValue={goal?.title} maxLength={200} required />
      <label htmlFor="g-kind" className="grid gap-1.5 text-sm text-soft">Tipo de meta
        <select id="g-kind" name="kind" className={control} value={kind} onChange={e=>setKind(e.target.value)}>{GOAL_KINDS.map((k) => <option key={k}>{k}</option>)}</select>
      </label>
      <Field label="Objetivo concreto (texto opcional)" id="g-target" name="target" defaultValue={goal?.target ?? ""} maxLength={200} />
      {kind==="Peso corporal" && <><Field label="Peso objetivo (kg, opcional)" id="g-target-weight" name="targetWeightKg" type="number" min={20} max={300} step={0.1} defaultValue={goal?.targetWeightKg??""}/><p className="text-xs text-soft">Ingresalo solo si querés fijar un peso final. No lo deducimos de tu texto ni de tus pesajes.</p></>}
      <label htmlFor="g-motivation" className="grid gap-1.5 text-sm text-soft">¿Por qué es importante? (opcional)
        <textarea id="g-motivation" name="motivation" rows={3} maxLength={1000} className={`${control} py-2`} defaultValue={goal?.motivation ?? ""} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Inicio" id="g-start" name="startDate" type="date" defaultValue={goal?.startDate ?? today} required />
        <Field label="Fecha objetivo (opcional)" id="g-deadline" name="deadline" type="date" defaultValue={goal?.deadline ?? ""} />
      </div>
      {goal && (
        <label htmlFor="g-status" className="grid gap-1.5 text-sm text-soft">Estado
          <select id="g-status" className={control} value={status} onChange={(e) => setStatus(e.target.value)}>{GOAL_STATES.map((s) => <option key={s}>{s}</option>)}</select>
        </label>
      )}
      {closing ? (
        <>
          <Field label="Fecha de cierre" id="g-closed" name="closedOn" type="date" defaultValue={today} max={today} required />
          <label htmlFor="g-result" className="grid gap-1.5 text-sm text-soft">Resultado o reflexión (opcional)
            <textarea id="g-result" name="result" rows={3} maxLength={2000} className={`${control} py-2`} />
          </label>
        </>
      ) : (
        <label htmlFor="g-primary" className="flex min-h-11 items-center gap-3">
          <input id="g-primary" name="isPrimary" type="checkbox" defaultChecked={goal?.isPrimary} className="size-5 accent-accent" />
          Meta principal
        </label>
      )}
      <p className="text-xs text-soft">Alcanzada o Cerrada las decidís vos: que pase la fecha no cierra la meta.</p>
      {error && <Status tone="error">{error}</Status>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit">Guardar meta</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button>
      </div>
    </form>
  );
}
