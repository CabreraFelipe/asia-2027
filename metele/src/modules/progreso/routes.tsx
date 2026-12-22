import { useCallback, useEffect, useState } from "react";
import type { RouteObject } from "react-router";
import { type Projection, type weightGoalView, shift } from "../../../shared/progreso";
import { useAccountApi } from "../../account";
import { Card, Status } from "../../ui";
import { fmt, fmtDay, WeekBars, WeightChart } from "./charts";
import { Goals } from "./goals";
import { Photos } from "./photos";

const fmtLoggedLoad = (kg: number) => kg.toLocaleString("es-UY", { maximumFractionDigits: 2 });

type Summary = {
  today: string;
  weights: { date: string; weight: number; avg: number }[];
  baselineKg: number | null;
  heightM: number | null;
  bmi: number | null;
  primaryGoal: { title: string; deadline: string | null; targetKg: number | null } | null;
  weightGoal: ReturnType<typeof weightGoalView>;
  projection: Projection | null;
  composition: { key: "fat" | "fatMass" | "muscle" | "waist"; last: { date: string; value: number } | null; delta: number | null }[];
  adherence: { week: string; yes: number; rated: number; pct: number }[];
  training: { week: string; sessions: number; volume: number }[];
  prs: { exercise: string; exerciseId?: string; catalogLabel?:string; kg: number; reps: number; e1rm: number; date: string }[];
  loadPrs?: { exercise: string; exerciseId?: string; catalogLabel?:string; kg: number; reps: number; date: string }[];
};

// Only these statuses carry a trustworthy rate (V10.6 does not extrapolate unsteady trends).
const MODELLED = ["reached", "notReached", "wrongWay"];
const COMPOSITION = { fat: ["Grasa corporal", "%", "pp"], fatMass: ["Masa grasa", "kg", "kg"], muscle: ["Masa muscular", "kg", "kg"], waist: ["Cintura", "cm", "cm"] } as const;
const WEEKS = 12;
const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const signed = (v: number, digits = 1) => `${v > 0 ? "+" : ""}${fmt(v, digits)}`;

function Tile({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-line p-3">
      <dt className="text-sm text-soft">{label}</dt>
      <dd className="text-xl font-extrabold tabular-nums">{value}</dd>
      {detail && <dd className="text-xs text-soft">{detail}</dd>}
    </div>
  );
}

function Weight({ s }: { s: Summary }) {
  const [all, setAll] = useState(false);
  const p = s.projection;
  const target = s.weightGoal?.active && !s.weightGoal.issue ? s.weightGoal.kg : null;
  const deadline = s.primaryGoal?.deadline ?? null;
  const shown = all ? s.weights : s.weights.filter((w) => w.date >= shift(s.today, -89));
  const latest = s.weights.at(-1);
  const line = p?.base !== undefined && p.scenario !== undefined && deadline && MODELLED.includes(p.status)
    ? { from: s.today, fromKg: p.base, to: deadline, toKg: p.scenario }
    : null;
  const label = shown.length
    ? `Peso de ${fmtDay(shown[0]!.date, true)} a ${fmtDay(shown.at(-1)!.date, true)}: ${shown.length} pesajes, de ${fmt(shown[0]!.weight)} a ${fmt(shown.at(-1)!.weight)} kg; media móvil al último pesaje ${fmt(shown.at(-1)!.avg)} kg.` +
      (target !== null ? ` Meta ${fmt(target)} kg.` : "") +
      (line ? ` Proyección al ${fmtDay(line.to, true)}: ${fmt(line.toKg)} kg.` : "")
    : "";

  return (
    <Card title="Peso">
      <dl className="mb-4 grid grid-cols-2 gap-3">
        <Tile label="Último pesaje" value={latest ? `${fmt(latest.weight)} kg` : "—"} detail={latest ? fmtDay(latest.date, true) : "Sin pesajes"} />
        <Tile label="Media 7 días" value={latest ? `${fmt(latest.avg)} kg` : "—"} detail="al último pesaje" />
        <Tile label="Desde el inicio" value={latest && s.baselineKg !== null ? `${signed(latest.weight - s.baselineKg)} kg` : "—"} detail={s.baselineKg !== null ? `peso inicial ${fmt(s.baselineKg)} kg` : "Sin peso inicial"} />
        <Tile label="IMC" value={fmt(s.bmi)} detail={s.heightM ? `altura ${fmt(s.heightM, 2)} m` : "Cargá tu altura en el perfil"} />
      </dl>
      {s.weightGoal?.kg!=null && <p className="mb-2 text-sm text-soft">Peso objetivo: {fmt(s.weightGoal.kg)} kg · {s.weightGoal.status}{!s.weightGoal.deadline&&" · Sin plazo"}</p>}
      {s.weightGoal?.issue && <p className="mb-2 text-sm text-soft">{s.weightGoal.issue}</p>}
      {s.weightGoal?.notice && <p className="mb-2 text-sm text-soft">{s.weightGoal.notice}</p>}
      {shown.length ? (
        <WeightChart weights={shown} targetKg={target} projection={line} label={label} />
      ) : (
        <p className="text-soft">{s.weights.length ? "No hay pesajes en los últimos 90 días." : "Todavía no hay pesajes."}</p>
      )}
      {s.weights.length > 0 && (
        <fieldset className="mt-3 flex gap-2">
          <legend className="sr-only">Período del gráfico</legend>
          {([false, true] as const).map((v) => (
            <button key={String(v)} type="button" aria-pressed={all === v} onClick={() => setAll(v)}
              className={`min-h-11 rounded-xl px-4 text-sm font-bold ${all === v ? "bg-accent text-night" : "border border-line text-ink"}`}>
              {v ? "Todo" : "90 días"}
            </button>
          ))}
        </fieldset>
      )}
      <Forecast s={s} />
    </Card>
  );
}

function Forecast({ s }: { s: Summary }) {
  const p = s.projection;
  const g = s.primaryGoal;
  if (!g) return <p className="mt-4 text-soft">Elegí una meta principal para ver la proyección.</p>;
  if (!p) return <p className="mt-4 text-soft">La proyección es opcional. Requiere una meta de peso activa, un peso objetivo numérico y una fecha. No tenés que fijar un plazo.</p>;
  return (
    <div className="mt-4 grid gap-2 rounded-xl border border-line p-3" aria-live="polite">
      <h3 className="font-bold">Proyección · {g.title}</h3>
      {p.mean7 !== null && <p className="text-sm text-soft">Media de los últimos 7 días cerrados: {fmt(p.mean7, 2)} kg ({p.count7}/7 días con pesaje).</p>}
      {p.slope !== undefined && MODELLED.includes(p.status) && (
        <dl className="grid grid-cols-2 gap-3">
          <Tile label="Ritmo" value={`${signed(p.slope * 7, 2)} kg/sem`} detail={`${p.n} pesajes, 6 semanas`} />
          <Tile label={`Al ${fmtDay(g.deadline!, true)}`} value={`${fmt(p.scenario)} kg`} detail={p.vacDays ? `sin pausa: ${fmt(p.projected)} kg` : "a este ritmo"} />
          {p.reachDate !== undefined && (
            <Tile label="Fecha estimada de cruce" value={p.reachDate ? fmtDay(p.reachDate, true) : "—"} detail={p.reachDate ? "a este ritmo" : "con este ritmo, no"} />
          )}
        </dl>
      )}
      <p className={p.status === "reached" || p.status === "atGoal" ? "font-bold text-accent" : ""}>{p.message}</p>
      <p className="text-xs text-soft">
        Regresión lineal de los pesajes de las últimas 6 semanas cerradas.{p.vacDays ? ` Los ${p.vacDays} días de vacaciones que quedan van a ritmo cero.` : ""} No es una predicción clínica.
      </p>
    </div>
  );
}

function Composition({ s }: { s: Summary }) {
  const rows = s.composition.filter((c) => c.last);
  if (!rows.length) return null;
  return (
    <Card title="Composición corporal">
      <dl className="grid grid-cols-2 gap-3">
        {rows.map((c) => {
          const [label, unit, deltaUnit] = COMPOSITION[c.key];
          return <Tile key={c.key} label={label} value={`${fmt(c.last!.value)} ${unit}`} detail={`${fmtDay(c.last!.date, true)}${c.delta !== null ? ` · ${signed(c.delta)} ${deltaUnit} desde la primera` : ""}`} />;
        })}
      </dl>
      <p className="mt-2 text-xs text-soft">Cada indicador usa sus propias fechas. Bioimpedancia: estimación.</p>
    </Card>
  );
}

function Adherence({ s }: { s: Summary }) {
  const weeks = s.adherence.slice(-WEEKS);
  return (
    <Card title="Adherencia semanal">
      {weeks.length ? (
        <WeekBars
          items={weeks.map((w) => ({ week: w.week, value: w.pct, text: `${w.pct} % (${w.yes} de ${w.rated} días cumplidos)` }))}
          max={100}
          unit="Adherencia"
          label={`Adherencia de las últimas ${weeks.length} semanas: ${weeks.map((w) => `${w.pct} %`).join(", ")}. Promedio ${Math.round(weeks.reduce((a, w) => a + w.pct, 0) / weeks.length)} %.`}
          caption="Semanas de lunes a domingo. Porcentaje de días «Cumplido» entre los días evaluados; vacaciones y días sin evaluar no cuentan."
        />
      ) : (
        <p className="text-soft">Todavía no evaluaste días en Dieta.</p>
      )}
    </Card>
  );
}

function Training({ s }: { s: Summary }) {
  const weeks = s.training.slice(-WEEKS);
  const loads = s.loadPrs ?? [];
  const hasLinked=[...loads,...s.prs].some(p=>p.exerciseId);
  const label=(p:{exerciseId?:string;catalogLabel?:string})=>p.exerciseId?(p.catalogLabel||"Del catálogo"):(hasLinked?"Sin vincular":null);
  return (
    <Card title="Entrenamiento">
      {weeks.length ? (
        <WeekBars
          items={weeks.map((w) => ({ week: w.week, value: w.volume, text: `${w.volume.toLocaleString("es-UY")} kg en ${w.sessions} ${w.sessions === 1 ? "sesión" : "sesiones"}` }))}
          unit="Volumen"
          label={`Volumen semanal de las últimas ${weeks.length} semanas, en kg: ${weeks.map((w) => w.volume.toLocaleString("es-UY")).join(", ")}.`}
          caption="Volumen = kg × repeticiones de las series efectivas hechas. Sin calentamiento."
        />
      ) : (
        <p className="text-soft">Todavía no hay series registradas.</p>
      )}
      {(loads.length > 0 || s.prs.length > 0) && <p className="mt-4 text-xs text-soft">{hasLinked?"Los ejercicios vinculados tienen sus propias marcas.":"Marcas agrupadas por nombre del ejercicio."}</p>}
      {loads.length > 0 && (
        <>
          <h3 className="mt-2 mb-2 font-bold">Mayor peso registrado</h3>
          <ol className="grid gap-2" data-testid="load-marks">
            {loads.map((p) => (
              <li key={p.exerciseId?`id:${p.exerciseId}`:`name:${p.exercise}`} className="flex min-w-0 items-baseline justify-between gap-3 border-b border-line pb-2">
                <span className="min-w-0 [overflow-wrap:anywhere]">{p.exercise}{label(p)&&<span className="block text-xs text-soft">{label(p)}</span>}<span className="block text-xs text-soft">{p.reps} reps · {fmtDay(p.date, true)}</span></span>
                <span className="shrink-0 text-right font-bold tabular-nums">{fmtLoggedLoad(p.kg)} kg</span>
              </li>
            ))}
          </ol>
        </>
      )}
      {s.prs.length > 0 && (
        <details className="mt-4">
          <summary className="min-h-11 cursor-pointer py-2.5 font-bold">1RM estimado</summary>
          <p className="mb-2 text-xs text-soft">Estimación a partir de series de 1 a 10 repeticiones.</p>
          <ol className="grid gap-2" data-testid="estimated-marks">
            {s.prs.map((p) => (
              <li key={p.exerciseId?`id:${p.exerciseId}`:`name:${p.exercise}`} className="flex min-w-0 items-baseline justify-between gap-3 border-b border-line pb-2">
                <span className="min-w-0 [overflow-wrap:anywhere]">{p.exercise}{label(p)&&<span className="block text-xs text-soft">{label(p)}</span>}<span className="block text-xs text-soft">{fmtLoggedLoad(p.kg)} kg × {p.reps} · {fmtDay(p.date, true)}</span></span>
                <span className="shrink-0 text-right font-bold tabular-nums">{fmt(p.e1rm)} kg</span>
              </li>
            ))}
          </ol>
        </details>
      )}
    </Card>
  );
}

function Progreso() {
  const api = useAccountApi();
  const [today] = useState(localToday);
  const [s, setS] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => api<Summary>(`/progreso/summary?today=${today}`).then(setS, (e) => setError(e.message)), [today, api]);
  useEffect(() => { load(); }, [load]);

  if (error) return <Card title="Progreso"><Status tone="error">{error}</Status></Card>;
  if (!s) return <Card title="Progreso"><Status>Cargando tu progreso…</Status></Card>;
  const byDate = new Map(s.weights.map((w) => [w.date, w.weight]));
  return (
    <>
      <h1 className="sr-only">Progreso</h1>
      <Weight s={s} />
      <Composition s={s} />
      <Adherence s={s} />
      <Training s={s} />
      <Photos today={today} weightOn={(d) => byDate.get(d) ?? null} />
      <Goals today={today} onChange={load} />
    </>
  );
}

// Owned by the progreso module. Paths are relative to "/progreso".
export const routes: RouteObject[] = [{ index: true, element: <Progreso /> }];
