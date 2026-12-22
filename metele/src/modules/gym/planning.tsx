import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { gymPlanConfig, type GymPlan, type GymPlanConfig, type GymToday } from "../../../shared/gym-plan";
import { useAccountApi, useAccountId } from "../../account";
import { useArrowProtection } from "../../account-navigation";
import { useConfirmDialog } from "../../confirm-dialog";
import { AppIcon } from "../../icons";
import { ApiError } from "../../api";
import { Button, Status } from "../../ui";
import { type Routine, today } from "./model";

export type PlanOverview = { plan: GymPlan | null; today: GymToday };
export const PLAN_PATH = "/gym/planificacion";
export const WEEKDAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"] as const;
const DAY_SHORT = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const modeLabel = (mode: GymPlan["mode"]) => mode === "days" ? "Por días" : "Por orden";
export const planModeLabel = modeLabel;
const blankDays = () => Array<string | null>(7).fill(null);

export function useLocalGymDay() {
  const [day, setDay] = useState(today);
  useEffect(() => {
    const update = () => setDay(today());
    const id = window.setInterval(update, 30_000);
    window.addEventListener("focus", update);
    document.addEventListener("visibilitychange", update);
    return () => { window.clearInterval(id); window.removeEventListener("focus", update); document.removeEventListener("visibilitychange", update); };
  }, []);
  return day;
}

// Never display a previous local day's assignment, even during the fetch
// after midnight. Refresh on returning to the app from another screen/device.
export function usePlanToday(day: string) {
  const api = useAccountApi();
  const userId = useAccountId();
  const [epoch, setEpoch] = useState(0);
  const reload = useCallback(() => setEpoch(n => n + 1), []);
  const [state, setState] = useState<{ userId: string; day: string; data?: PlanOverview; error?: string; routines?: { routines: Routine[] }; routineError?: string } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    setState(null);
    Promise.allSettled([
      api<PlanOverview>("/gym/plan?day=" + day, { signal: controller.signal }),
      api<{ routines: Routine[] }>("/gym/routines", { signal: controller.signal }),
    ]).then(([plan, routines]) => {
      if (controller.signal.aborted) return;
      setState({ userId, day,
        ...(plan.status === "fulfilled" ? { data: plan.value } : { error: (plan.reason as Error).message }),
        ...(routines.status === "fulfilled" ? { routines: routines.value } : { routineError: (routines.reason as Error).message }),
      });
    });
    return () => controller.abort();
  }, [api, day, userId, epoch]);
  useEffect(() => {
    const visible = () => { if (document.visibilityState === "visible") reload(); };
    window.addEventListener("focus", reload);
    document.addEventListener("visibilitychange", visible);
    return () => { window.removeEventListener("focus", reload); document.removeEventListener("visibilitychange", visible); };
  }, [reload]);
  const current = state?.day === day && state.userId === userId ? state : null;
  return { data: current?.data, error: current?.error, routines: current?.routines, routineError: current?.routineError, reload };
}

export function PlanWeek({ plan, day, routines, completed }: { plan: Extract<GymPlan, { mode: "days" }>; day: string; routines: Routine[]; completed: boolean }) {
  const weekday = (new Date(day).getUTCDay() + 6) % 7;
  return <ul aria-label="Tu semana" className="grid min-w-0 grid-cols-7 gap-1">
    {WEEKDAYS.map((label, i) => {
      const id = plan.days[i];
      const name = id ? (routines.find(r => r.id === id)?.name ?? "Rutina no disponible") : "Descanso";
      return <li key={label} aria-label={label + ": " + name + (i === weekday ? ", hoy" : "")} aria-current={i === weekday ? "date" : undefined}
        className={"grid min-w-0 place-items-center gap-1 rounded-lg border px-0.5 py-2 text-xs " + (i === weekday ? "border-accent bg-night font-extrabold text-accent" : "border-transparent text-soft")}>
        <span>{DAY_SHORT[i]}</span>
        {i === weekday && completed ? <span className="grid size-4 place-items-center"><AppIcon name="check" className="size-4" /></span>
          : <span aria-hidden="true" className={"size-2 rounded-full " + (id ? "bg-accent" : "border border-soft")} />}
      </li>;
    })}
  </ul>;
}

type EditorData = { plan: GymPlan | null; routines: Routine[] };
export function GymPlanning() {
  const api = useAccountApi();
  const userId = useAccountId();
  const [epoch, setEpoch] = useState(0);
  const [result, setResult] = useState<{ userId: string; data?: EditorData; error?: string } | null>(null);
  const reload = () => { setResult(null); setEpoch(n => n + 1); };
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      api<PlanOverview>("/gym/plan?day=" + today(), { signal: controller.signal }),
      api<{ routines: Routine[] }>("/gym/routines", { signal: controller.signal }),
    ]).then(([state, list]) => {
      if (!controller.signal.aborted) setResult({ userId, data: { plan: state.plan, routines: list.routines } });
    }).catch(error => { if (!controller.signal.aborted) setResult({ userId, error: (error as Error).message }); });
    return () => controller.abort();
  }, [api, userId, epoch]);
  const current = result?.userId === userId ? result : null;
  return <>
    <h1 className="text-2xl font-extrabold sm:text-3xl">Mi planificación</h1>
    {current?.error ? <div className="grid gap-2"><Status tone="error">{current.error}</Status><Button variant="ghost" onClick={reload}>Reintentar</Button></div>
      : current?.data ? <PlanEditor key={userId + ":" + epoch} data={current.data} reload={reload} /> : <Status>Cargando tu planificación…</Status>}
  </>;
}

function PlanEditor({ data, reload }: { data: EditorData; reload: () => void }) {
  const { plan, routines } = data;
  const api = useAccountApi();
  const navigate = useNavigate();
  const { requestConfirm, confirmation } = useConfirmDialog();
  const [mode, setMode] = useState<GymPlan["mode"]>(plan?.mode ?? "days");
  const [days, setDays] = useState<(string | null)[]>(() => plan?.mode === "days" ? [...plan.days] : blankDays());
  const [order, setOrder] = useState<string[]>(() => plan?.mode === "order" ? [...plan.routineIds] : []);
  const [first, setFirst] = useState<string | null>(() => plan?.mode === "order" ? plan.routineIds[plan.cursor % plan.routineIds.length] ?? null : null);
  const [openDay, setOpenDay] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [choosingFirst, setChoosingFirst] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const busy = useRef(false);
  const live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);

  const names = new Map(routines.map(r => [r.id, r.name]));
  const nameOf = (id: string | null) => id === null ? "Descanso" : names.get(id) ?? "Rutina no disponible";
  const available = routines.filter(r => !order.includes(r.id));
  const startIndex = first ? order.indexOf(first) : -1;
  const config: GymPlanConfig = mode === "days" ? { mode, days } : { mode, routineIds: order, startIndex };
  const baseline: GymPlanConfig = plan?.mode === "order" ? { mode: "order", routineIds: plan.routineIds, startIndex: plan.cursor % plan.routineIds.length }
    : { mode: "days", days: plan?.mode === "days" ? plan.days : blankDays() };
  const dirty = JSON.stringify(config) !== JSON.stringify(baseline);
  const invalidRefs = (mode === "days" ? days.filter(id => id !== null) : order).some(id => !names.has(id));
  const valid = gymPlanConfig.safeParse(config).success && !invalidRefs;
  useArrowProtection(saving ? "busy" : dirty ? "dirty" : null);

  function setModeTo(next: GymPlan["mode"]) {
    setMode(next); setOpenDay(null); setAdding(false); setChoosingFirst(false); setMessage(null);
  }
  function add(id: string) {
    setOrder(previous => previous.includes(id) ? previous : [...previous, id]);
    if (!order.length) setFirst(id);
    setAdding(false);
  }
  function remove(id: string) {
    const next = order.filter(value => value !== id);
    setOrder(next);
    if (first === id) setFirst(next[0] ?? null);
    setChoosingFirst(false);
  }
  function move(index: number, delta: -1 | 1) {
    const next = [...order], to = index + delta;
    if (to < 0 || to >= next.length) return;
    [next[index], next[to]] = [next[to]!, next[index]!];
    setOrder(next);
  }

  async function save(value: GymPlanConfig | null) {
    if (busy.current || stale || (value && !valid)) return;
    busy.current = true;
    setSaving(true); setMessage(null);
    try {
      await api("/gym/plan", { method: "PUT", body: JSON.stringify({ expectedRevision: plan?.revision ?? null, config: value }) });
      if (live.current) navigate("/gym", { replace: true });
    } catch (error) {
      if (!live.current) return;
      if (error instanceof ApiError && error.code === "gym_plan_changed") setStale(true);
      setMessage((error as Error).message);
    } finally {
      busy.current = false;
      if (live.current) setSaving(false);
    }
  }
  async function disable() {
    if (busy.current || stale) return;
    if (await requestConfirm({ title: "¿Desactivar la planificación?", description: "Tus rutinas y entrenamientos se mantienen. Vas a elegir qué entrenar cada día.", confirmLabel: "Desactivar", tone: "danger" })) await save(null);
  }
  async function refresh() {
    if (dirty && !await requestConfirm({ title: "¿Cargar la planificación actual?", description: "Los cambios sin guardar se van a perder.", confirmLabel: "Cargar", tone: "danger" })) return;
    reload();
  }
  const choiceClass = "flex min-h-11 min-w-0 items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm font-bold hover:bg-line";
  const selectedChoice = (selected: boolean) => choiceClass + (selected ? " bg-line text-accent" : " text-ink");
  const smallAction = "grid size-11 shrink-0 place-items-center rounded-xl border border-line text-soft hover:bg-line hover:text-ink disabled:opacity-30";

  return <>
    {confirmation}
    <fieldset disabled={saving} className="grid min-w-0 gap-4">
      <legend className="mb-2 text-sm font-bold text-soft">¿Cómo preferís entrenar?</legend>
      <fieldset aria-label="Tipo de planificación" className="grid min-w-0 grid-cols-2 gap-1 rounded-xl border border-line bg-night p-1">
        {(["days", "order"] as const).map(value => <button type="button" key={value} aria-pressed={mode === value} onClick={() => setModeTo(value)}
          className={"flex min-h-12 min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-extrabold transition-colors " + (mode === value ? "bg-accent text-night" : "text-soft hover:bg-line")}>
          <AppIcon name={value === "days" ? "calendar" : "list"} />{modeLabel(value)}
        </button>)}
      </fieldset>
      <p className="text-sm text-soft">{mode === "days" ? "Elegí qué rutina te toca cada día de la semana." : "Si faltás un día, la próxima rutina sigue pendiente."}</p>
      {!routines.length && <div className="grid gap-2 rounded-card border border-line bg-card p-4"><p className="font-bold">No tenés rutinas activas</p><Link to="/gym/rutina/nueva" className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-3 font-bold text-night"><AppIcon name="plus" />Crear rutina</Link></div>}

      {mode === "days" ? <section aria-labelledby="plan-week" className="grid min-w-0 gap-2 rounded-card border border-line bg-card p-3 sm:p-4">
        <h2 id="plan-week" className="font-extrabold">Mi semana</h2>
        {WEEKDAYS.map((day, i) => <div key={day} className="min-w-0 rounded-xl border border-line bg-night">
          <button type="button" aria-expanded={openDay === i} aria-label={day + ": " + nameOf(days[i] ?? null)} onClick={() => setOpenDay(openDay === i ? null : i)}
            className="flex min-h-14 w-full min-w-0 items-center gap-2 px-3 py-2 text-left">
            <span className="w-24 shrink-0 text-sm font-bold">{day}</span>
            <span className={"min-w-0 flex-1 break-words text-right text-sm " + (days[i] ? "font-bold text-ink" : "text-soft")}>{nameOf(days[i] ?? null)}</span>
            <AppIcon name="chevron-right" className={"shrink-0 text-soft " + (openDay === i ? "rotate-90" : "")} />
          </button>
          {openDay === i && <fieldset aria-label={"Elegir rutina del " + day.toLowerCase()} className="metele-motion-enter grid min-w-0 max-h-64 gap-1 overflow-y-auto border-t border-line p-2">
            <button type="button" aria-pressed={!days[i]} className={selectedChoice(!days[i])} onClick={() => { setDays(previous => previous.map((id, j) => j === i ? null : id)); setOpenDay(null); }}>Descanso{!days[i] && <AppIcon name="check" />}</button>
            {routines.map(r => <button type="button" key={r.id} aria-pressed={days[i] === r.id} className={selectedChoice(days[i] === r.id)} onClick={() => { setDays(previous => previous.map((id, j) => j === i ? r.id : id)); setOpenDay(null); }}><span className="min-w-0 break-words">{r.name}</span>{days[i] === r.id && <AppIcon name="check" className="shrink-0" />}</button>)}
          </fieldset>}
        </div>)}
      </section> : <section aria-labelledby="plan-order" className="grid min-w-0 gap-3 rounded-card border border-line bg-card p-3 sm:p-4">
        <h2 id="plan-order" className="font-extrabold">Orden de entrenamiento</h2>
        {!order.length && <p className="text-sm text-soft">Agregá las rutinas en el orden que prefieras.</p>}
        <ol className="grid min-w-0 gap-2">
          {order.map((id, i) => <li key={id} className="grid min-w-0 gap-1 rounded-xl border border-line bg-night px-3 py-2">
            <div className="flex min-h-11 min-w-0 items-center gap-2">
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-line text-xs font-extrabold text-soft">{i + 1}</span>
              <span className="min-w-0 flex-1 break-words text-sm font-bold">{nameOf(id)}</span>
              <button type="button" className={smallAction} aria-label={"Subir " + nameOf(id)} disabled={i === 0} onClick={() => move(i, -1)}><AppIcon name="chevron-up" /></button>
              <button type="button" className={smallAction} aria-label={"Bajar " + nameOf(id)} disabled={i === order.length - 1} onClick={() => move(i, 1)}><AppIcon name="chevron-down" /></button>
              <button type="button" className="grid size-11 shrink-0 place-items-center rounded-xl text-soft hover:bg-line hover:text-danger" aria-label={"Quitar " + nameOf(id)} onClick={() => remove(id)}><AppIcon name="close" /></button>
            </div>
          </li>)}
        </ol>
        <Button variant="ghost" className="flex items-center justify-center gap-2 text-sm" disabled={!available.length || order.length >= 60} aria-expanded={adding} onClick={() => { setAdding(!adding); setChoosingFirst(false); }}><AppIcon name="plus" />Agregar rutina</Button>
        {adding && <fieldset aria-label="Rutinas disponibles" className="metele-motion-enter grid min-w-0 max-h-64 gap-1 overflow-y-auto rounded-xl border border-line bg-night p-2">
          {available.map(r => <button type="button" key={r.id} className={choiceClass} onClick={() => add(r.id)}><span className="min-w-0 break-words">{r.name}</span><AppIcon name="plus" className="shrink-0 text-accent" /></button>)}
        </fieldset>}
        {order.length > 0 && <div className="grid gap-1.5 border-t border-line pt-3">
          <span id="plan-start-label" className="text-sm font-bold text-soft">Próxima rutina</span>
          <button type="button" aria-labelledby="plan-start-label plan-start-value" aria-expanded={choosingFirst} className="flex min-h-12 min-w-0 items-center justify-between gap-2 rounded-xl border border-line bg-night px-3 text-left font-bold" onClick={() => { setChoosingFirst(!choosingFirst); setAdding(false); }}>
            <span id="plan-start-value" className="min-w-0 break-words">{first ? nameOf(first) : "Elegí por dónde empezar"}</span><AppIcon name="chevron-right" className={"shrink-0 text-soft " + (choosingFirst ? "rotate-90" : "")} />
          </button>
          {choosingFirst && <fieldset aria-label="Elegir próxima rutina" className="metele-motion-enter grid min-w-0 max-h-64 gap-1 overflow-y-auto rounded-xl border border-line bg-night p-2">
            {order.map(id => <button type="button" key={id} aria-pressed={first === id} className={selectedChoice(first === id)} onClick={() => { setFirst(id); setChoosingFirst(false); }}><span className="min-w-0 break-words">{nameOf(id)}</span>{first === id && <AppIcon name="check" className="shrink-0" />}</button>)}
          </fieldset>}
        </div>}
      </section>}
      {invalidRefs && <Status tone="error">Hay rutinas que ya no están disponibles. Cambialas o quitalas para guardar.</Status>}
      {message && <Status tone="error">{message}</Status>}
      {stale && <Button variant="ghost" onClick={() => void refresh()}>Cargar versión actual</Button>}
      <Button disabled={!valid || stale || (Boolean(plan) && !dirty)} onClick={() => void save(config)}>{saving ? "Guardando…" : "Guardar planificación"}</Button>
      {plan && <button type="button" disabled={saving || stale} className="min-h-11 text-sm font-bold text-soft hover:text-ink disabled:opacity-50" onClick={() => void disable()}>Desactivar planificación</button>}
    </fieldset>
  </>;
}
