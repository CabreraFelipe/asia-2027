import { useArrowProtection } from "../../account-navigation";
import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import type { RouteObject } from "react-router";
import type { StepsPreference } from "../../../shared/profile";
import { BODY_FIELDS, type BodyKey } from "../../../shared/salud";
import { useAccountApi } from "../../account";
import { useConfirmDialog } from "../../confirm-dialog";
import { Button, Card, Field, Status } from "../../ui";

type Daily = { rows: { date: string; metric: string; value: number; source?: "health" | "manual" }[]; stepsGoal: number };
type Body = { date: string } & Record<BodyKey, number | null>;

// Local calendar day, offset by n days.
const dayStr = (n = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const fmt = (v: number | null, digits = 0) => (v === null ? "—" : v.toLocaleString("es-UY", { maximumFractionDigits: digits }));
const fmtDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("es-UY", { weekday: "short", day: "numeric", month: "short" });
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

function StepsGoal({ onSaved }: { onSaved: (goal: number) => void }) {
  const api = useAccountApi();
  const [data, setData] = useState<StepsPreference | null>(null);
  const [value, setValue] = useState("");
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState<{ tone: "info" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  useArrowProtection(saving ? "busy" : editing && data && value !== (data.preferredStepsGoal?.toString() ?? "") ? "dirty" : null);
  const busy = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();
    api<StepsPreference>("/perfil/pasos", { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) return;
      setData(result);
      setValue(result.preferredStepsGoal?.toString() ?? "");
    }, (e: Error) => { if (!controller.signal.aborted) setMessage({ tone: "error", text: e.message }); });
    return () => { mounted.current = false; controller.abort(); };
  }, [api]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!data || busy.current) return;
    const preferredStepsGoal = value.trim() ? Number(value) : null;
    if (preferredStepsGoal !== null && (!Number.isInteger(preferredStepsGoal) || preferredStepsGoal < 1 || preferredStepsGoal > 200_000)) {
      setMessage({ tone: "error", text: "Ingresá una cantidad entera de 1 a 200.000 pasos." });
      return;
    }
    busy.current = true;
    setSaving(true);
    setMessage(null);
    try {
      await api("/perfil/pasos", { method: "PUT", body: JSON.stringify({ preferredStepsGoal }) });
      const result = await api<StepsPreference>("/perfil/pasos");
      if (!mounted.current) return;
      setData(result);
      setValue(result.preferredStepsGoal?.toString() ?? "");
      onSaved(result.effectiveStepsGoal);
      setEditing(false);
      setMessage({ tone: "info", text: "Meta de pasos guardada." });
    } catch (e) {
      if (mounted.current) setMessage({ tone: "error", text: (e as Error).message });
    } finally {
      busy.current = false;
      if (mounted.current) setSaving(false);
    }
  }

  return (
    <section className="mb-4 grid gap-3 rounded-xl border border-line p-3" aria-label="Meta de pasos">
      {!data ? (!message && <Status>Cargando tu meta…</Status>) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm text-soft">Meta diaria de pasos</p>
              <p className="text-xl font-extrabold tabular-nums">Meta actual: {fmt(data.effectiveStepsGoal)} pasos</p>
            </div>
            {!editing && <Button variant="ghost" type="button" onClick={() => { setValue(data.preferredStepsGoal?.toString() ?? ""); setEditing(true); setMessage(null); }}>Editar meta</Button>}
          </div>
          {editing && <form onSubmit={save} className="grid gap-3">
            <Field id="steps-goal" label="Pasos por día" type="number" min={1} max={200000} step={1} inputMode="numeric" placeholder={String(data.inheritedStepsGoal)} value={value} disabled={saving} onChange={(e) => setValue(e.target.value)} />
            <p className="text-xs text-soft">Vacío: se usa tu meta anterior o predeterminada ({fmt(data.inheritedStepsGoal)} pasos).</p>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={saving || (value.trim() ? Number(value) : null) === data.preferredStepsGoal}>{saving ? "Guardando…" : "Guardar meta de pasos"}</Button>
              <Button type="button" variant="ghost" disabled={saving} onClick={() => { setEditing(false); setMessage(null); }}>Cancelar</Button>
            </div>
          </form>}
        </>
      )}
      {message && <Status tone={message.tone}>{message.text}</Status>}
    </section>
  );
}

function Activity() {
  const api = useAccountApi();
  const [data, setData] = useState<Daily | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState<7 | 30>(7);
  useEffect(() => { api<Daily>(`/salud/daily?from=${dayStr(-29)}&to=${dayStr()}`).then(setData, (e) => setError(e.message)); }, [api]);

  if (error) return <Card title="Actividad"><Status tone="error">{error}</Status></Card>;
  if (!data) return <Card title="Actividad"><Status>Cargando tus datos de Salud…</Status></Card>;

  const days = Array.from({ length: range }, (_, i) => dayStr(i - range + 1)).reverse();
  const value = (d: string, m: string) => data.rows.find((r) => r.date === d && r.metric === m)?.value ?? null;
  const series = (m: string) => days.map((d) => value(d, m)).filter((v): v is number => v !== null);
  const steps = series("step_count");
  const todaySteps = data.rows.find((r) => r.date === dayStr() && r.metric === "step_count");
  const tiles: [string, number | null, string, number, number][] = [
    ["Pasos", avg(steps), `meta ${fmt(data.stepsGoal)}`, 0, steps.length],
    ["Sueño", avg(series("sleep_analysis")), "h", 1, series("sleep_analysis").length],
    ["FC en reposo", avg(series("resting_heart_rate")), "lpm", 0, series("resting_heart_rate").length],
    ["VFC", avg(series("heart_rate_variability")), "ms", 0, series("heart_rate_variability").length],
  ];
  const top = Math.max(data.stepsGoal, ...steps);

  return (
    <Card title="Actividad">
      <div className="mb-4 rounded-xl bg-night p-3">
        <p className="text-sm text-soft">Pasos de hoy</p>
        <p className="text-2xl font-extrabold tabular-nums">{fmt(todaySteps?.value ?? null)} <span className="text-base text-soft">/ {fmt(data.stepsGoal)}</span></p>
        {todaySteps && <><div className="mt-2 h-2 overflow-hidden rounded-full bg-line" aria-hidden><div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, Math.max(0, todaySteps.value / data.stepsGoal * 100))}%` }} /></div><p className="mt-1 text-xs text-soft">{todaySteps.source === "manual" ? "Registro manual" : "Apple Salud"}</p></>}
      </div>
      <StepsGoal onSaved={(stepsGoal) => setData((current) => current ? { ...current, stepsGoal } : current)} />
      <fieldset className="mb-4 flex gap-2">
        <legend className="sr-only">Período</legend>
        {([7, 30] as const).map((n) => (
          <Button key={n} variant={range === n ? "primary" : "ghost"} aria-pressed={range === n} onClick={() => setRange(n)}>{n} días</Button>
        ))}
      </fieldset>
      {data.rows.length === 0 && <p className="mb-3 text-soft">Todavía no hay registros de actividad.</p>}
      <dl className="grid grid-cols-2 gap-3">
        {tiles.map(([label, v, unit, digits, n]) => (
          <div key={label} className="min-w-0 rounded-xl border border-line p-3">
            <dt className="text-sm text-soft">{label} · promedio</dt>
            <dd className="text-2xl font-extrabold tabular-nums">{fmt(v, digits)}</dd>
            <dd className="text-xs text-soft">{unit} · {n}/{range} días</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 mb-2 text-sm text-soft">
        Pasos por día · {steps.filter((s) => s >= data.stepsGoal).length} de {steps.length} días registrados alcanzaron la meta actual. {steps.length < range && "Los días sin datos no cuentan. "}Hoy puede estar incompleto.
      </p>
      <ul className="grid gap-1.5">
        {days.map((d) => {
          const s = value(d, "step_count");
          return (
            <li key={d} className="grid grid-cols-[5.5rem_1fr_4.5rem] items-center gap-2 text-sm">
              <span className="truncate text-soft">{fmtDay(d)}</span>
              <span className="relative h-2.5 overflow-hidden rounded-full bg-line" aria-hidden>
                <span className={`absolute inset-y-0 left-0 rounded-full ${s !== null && s >= data.stepsGoal ? "bg-accent" : "bg-soft"}`} style={{ width: `${s === null ? 0 : (s / top) * 100}%` }} />
              </span>
              <span className="text-right tabular-nums">{fmt(s)}</span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

const optional = BODY_FIELDS.filter(([k]) => k !== "weight");
const empty = (): Record<string, string> => ({ date: dayStr() });

function Weighins() {
  const api = useAccountApi();
  const { requestConfirm, confirmation } = useConfirmDialog();
  const [bodies, setBodies] = useState<Body[] | null>(null);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState(false);
  const [msg, setMsg] = useState<{ tone: "info" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const originalBody = editing ? bodies?.find(b => b.date === form.date) : null;
  const initialBody = originalBody ? Object.fromEntries(Object.entries(originalBody).map(([k, v]) => [k, v === null ? "" : String(v)])) : empty();
  useArrowProtection(busy ? "busy" : Object.keys({ ...form, ...initialBody }).some(k => (form[k] ?? "") !== (initialBody[k] ?? "")) ? "dirty" : null);
  const load = useCallback(() => api<{ bodies: Body[] }>("/salud/body").then((r) => setBodies(r.bodies), (e) => setMsg({ tone: "error", text: e.message })), [api]);
  useEffect(() => { load(); }, [load]);

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const reset = () => { setForm(empty()); setEditing(false); };

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const body = Object.fromEntries(BODY_FIELDS.map(([k]) => [k, form[k]?.trim() ? Number(form[k]) : null]));
    try {
      await api(`/salud/body/${form.date}`, { method: "PUT", body: JSON.stringify(body) });
      setMsg({ tone: "info", text: `Pesaje del ${fmtDay(form.date!)} guardado.` });
      reset();
      await load();
    } catch (err) {
      setMsg({ tone: "error", text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function remove(date: string) {
    if (!await requestConfirm({ title: "¿Borrar este pesaje?", description: `Vas a borrar el pesaje del ${fmtDay(date)}. No se puede deshacer.`, confirmLabel: "Borrar", tone: "danger" })) return;
    try {
      await api(`/salud/body/${date}`, { method: "DELETE" });
      setMsg({ tone: "info", text: "Pesaje borrado." });
      if (form.date === date) reset();
      await load();
    } catch (err) {
      setMsg({ tone: "error", text: (err as Error).message });
    }
  }

  function edit(b: Body) {
    setForm(Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v === null ? "" : String(v)])));
    setEditing(true);
    setMsg(null);
  }

  return (
    <Card title="Pesaje">
      {confirmation}
      <form onSubmit={save} className="grid gap-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fecha" id="b-date" type="date" required readOnly={editing} max={dayStr()} value={form.date ?? ""} onChange={(e) => set("date", e.target.value)} />
          <Field label="Peso (kg)" id="b-weight" type="number" inputMode="decimal" required step={0.1} min={20} max={300} value={form.weight ?? ""} onChange={(e) => set("weight", e.target.value)} />
        </div>
        <details className="rounded-xl border border-line p-3" open={editing && optional.some(([k]) => form[k])}>
          <summary className="flex min-h-11 cursor-pointer items-center font-bold">Composición y medidas · opcionales</summary>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {optional.map(([k, label, unit, step, min, max]) => (
              <Field key={k} label={`${label} (${unit})`} id={`b-${k}`} type="number" inputMode="decimal" step={step} min={min} max={max} value={form[k] ?? ""} onChange={(e) => set(k, e.target.value)} />
            ))}
          </div>
        </details>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy}>{editing ? "Guardar cambios" : "Guardar pesaje"}</Button>
          {editing && <Button type="button" variant="ghost" onClick={reset}>Cancelar</Button>}
        </div>
        {msg && <Status tone={msg.tone}>{msg.text}</Status>}
      </form>

      <h3 className="mt-5 mb-2 font-bold">Últimos pesajes</h3>
      {!bodies ? (
        <Status>Cargando…</Status>
      ) : bodies.length === 0 ? (
        <p className="text-soft">Todavía no registraste ningún pesaje.</p>
      ) : (
        <ul className="divide-y divide-line">
          {bodies.map((b) => (
            <li key={b.date} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="min-w-0">
                <span className="block font-bold tabular-nums">{fmt(b.weight, 1)} kg</span>
                <span className="text-sm text-soft">
                  {fmtDay(b.date)}
                  {b.fat !== null && ` · grasa ${fmt(b.fat, 1)} %`}
                  {b.muscle !== null && ` · músculo ${fmt(b.muscle, 1)} kg`}
                </span>
              </span>
              <span className="flex gap-2">
                <Button variant="ghost" aria-label={`Editar pesaje del ${fmtDay(b.date)}`} onClick={() => edit(b)}>Editar</Button>
                <Button variant="ghost" aria-label={`Borrar pesaje del ${fmtDay(b.date)}`} onClick={() => remove(b.date)}>Borrar</Button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Connect() {
  const api = useAccountApi();
  const { requestConfirm, confirmation } = useConfirmDialog();
  const generating = useRef(false);
  const [busy, setBusy] = useState(false);
  const url = `${location.origin}/api/ingest/health`;
  const [status, setStatus] = useState<{ exists: boolean; createdAt: string | null } | null>(null);
  const [token, setToken] = useState<string | null>(null);
  useArrowProtection(busy ? "busy" : token ? "dirty" : null);
  const [msg, setMsg] = useState<{ tone: "info" | "error"; text: string } | null>(null);
  useEffect(() => { api<{ exists: boolean; createdAt: string | null }>("/salud/token").then(setStatus, (e) => setMsg({ tone: "error", text: e.message })); }, [api]);

  async function generate() {
    if (!status || generating.current) return;
    generating.current = true;
    try {
      if (status.exists && !await requestConfirm({ title: "¿Generar una clave nueva?", description: "La clave actual dejará de funcionar. Vas a tener que pegar la nueva en Health Auto Export.", confirmLabel: "Generar clave", tone: "danger" })) return;
      setBusy(true);
      const r = await api<{ token: string; createdAt: string }>("/salud/token", { method: "POST" });
      setToken(r.token);
      setStatus({ exists: true, createdAt: r.createdAt });
      setMsg(null);
    } catch (e) {
      setMsg({ tone: "error", text: (e as Error).message });
    } finally {
      generating.current = false;
      setBusy(false);
    }
  }

  const copy = (text: string, what: string) =>
    navigator.clipboard.writeText(text).then(
      () => setMsg({ tone: "info", text: `${what} copiada.` }),
      () => setMsg({ tone: "error", text: "No se pudo copiar. Seleccioná el texto y copialo a mano." }),
    );

  return (
    <Card title="Conectar Apple Health">
      {confirmation}
      <p className="mb-3 text-soft">Con la app Health Auto Export tu iPhone manda pasos, sueño, FC en reposo, VFC y peso a Metele todos los días.</p>
      <p className="text-sm text-soft">Dirección (URL)</p>
      <div className="mb-3 flex items-center gap-2">
        <code className="min-w-0 flex-1 break-all rounded-xl bg-night p-3 text-sm">{url}</code>
        <Button variant="ghost" aria-label="Copiar la dirección" onClick={() => copy(url, "Dirección")}>Copiar</Button>
      </div>
      {token ? (
        <>
          <p className="text-sm text-soft">Tu clave · la ves solo esta vez</p>
          <div className="mb-3 flex items-center gap-2">
            <code className="min-w-0 flex-1 break-all rounded-xl bg-night p-3 text-sm">{token}</code>
            <Button aria-label="Copiar la clave" onClick={() => copy(token, "Clave")}>Copiar</Button>
          </div>
        </>
      ) : (
        <p className="mb-3 text-sm text-soft">
          {status?.exists && status.createdAt ? `Clave creada el ${new Date(status.createdAt).toLocaleDateString("es-UY")}. Si la perdiste, generá otra.` : "Todavía no generaste una clave."}
        </p>
      )}
      <Button variant={status?.exists ? "ghost" : "primary"} onClick={generate} disabled={!status || busy}>
        {status?.exists ? "Generar clave nueva" : "Generar clave"}
      </Button>
      {msg && <div className="mt-3"><Status tone={msg.tone}>{msg.text}</Status></div>}
      <ol className="mt-4 grid list-decimal gap-1.5 pl-5 text-sm text-soft">
        <li>En Health Auto Export andá a Automatizaciones y creá una nueva de tipo REST API.</li>
        <li>Pegá la dirección de arriba en URL.</li>
        <li>En Headers agregá <code>Authorization</code> con el valor <code>Bearer</code> seguido de un espacio y tu clave.</li>
        <li>Formato JSON, datos de Salud, y elegí pasos, energía activa, distancia, FC en reposo, VFC, sueño y peso.</li>
        <li>Agregación por día (Day) y sincronización diaria. Activala y tocá "Exportar ahora" para probar.</li>
      </ol>
    </Card>
  );
}

function Salud() {
  return (
    <>
      <h1 className="text-3xl font-extrabold">Salud</h1>
      <Activity />
      <Weighins />
      <Connect />
    </>
  );
}

// Owned by the salud module. Paths are relative to "/salud".
export const routes: RouteObject[] = [{ index: true, element: <Salud /> }];
