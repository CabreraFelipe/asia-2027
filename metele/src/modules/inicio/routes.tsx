import { useEffect, useState } from "react";
import { Link, type RouteObject } from "react-router";
import type { InicioToday } from "../../../shared/inicio";
import { useAccountApi, useAccountId } from "../../account";
import { Avatar } from "../../avatar";
import { Card, Status } from "../../ui";
import { loadDraft, today } from "../gym/model";

const primaryCls = "inline-flex min-h-11 items-center justify-center rounded-xl bg-accent px-4 text-center font-bold text-night hover:bg-accent-hi";
const linkCls = "inline-flex min-h-11 items-center justify-center rounded-xl border border-line px-4 text-center font-bold hover:bg-line";

const fmt = (v: number | null, digits = 0) => v == null ? "—" : v.toLocaleString("es-UY", { maximumFractionDigits: digits });
const shortDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("es-UY", { day: "numeric", month: "short" });
const ago = (n: number) => (n === 0 ? "hoy" : n === 1 ? "ayer" : `hace ${n} días`);

function Bar({ value, goal }: { value: number; goal: number }) {
  return (
    <div aria-hidden className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
      <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, Math.max(0, (value / goal) * 100))}%` }} />
    </div>
  );
}

// A summary card that opens its module: the whole card is the link.
function Tile({ to, label, children }: { to: string; label: string; children: React.ReactNode }) {
  return (
    <Link to={to} className="block min-w-0 rounded-card border border-line bg-card p-5 hover:border-accent">
      <h2 className="text-sm font-bold text-soft">{label}</h2>
      {children}
    </Link>
  );
}

function Inicio() {
  const userId = useAccountId();
  const api = useAccountApi();
  const [date] = useState(today);
  const [data, setData] = useState<InicioToday | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    api<InicioToday>(`/inicio/today?date=${date}`, { signal: controller.signal }).then((value) => { if (!controller.signal.aborted) setData(value); }, (e) => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [date, api]);

  if (error) return <Card title="Inicio"><Status tone="error">{error}</Status></Card>;
  if (!data) return <Card title="Inicio"><Status>Cargando tu día…</Status></Card>;

  const { weight, nutrition: n, steps, lastWorkout, goal, loggedDays } = data;
  const draft = loadDraft(userId);
  const weekday = new Date(`${date}T12:00:00`).toLocaleDateString("es-UY", { weekday: "long", day: "numeric", month: "long" });

  return (
    <>
      <header className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <Link to="/perfil" aria-label="Cambiar avatar" className="inline-flex shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-accent"><Avatar id={data.avatarId} name={data.displayName} photo={data.avatarPhoto} /></Link>
        <div className="min-w-0 flex-1">
          <h1 className="break-words text-3xl font-extrabold">{data.displayName ? `Hola, ${data.displayName}` : "Hola"}</h1>
          <p className="text-soft first-letter:uppercase">{weekday}</p>
        </div>
        <Link to="/perfil" className={linkCls}>Mi perfil</Link>
      </header>

      {data.empty && (
        <Card title="Arrancá por acá">
          <p className="mb-4 text-soft">
            Todavía no tenés registros. Si venís de Asia 2027, importá tu respaldo de la V10.6 y vas a ver todo tu historial. Si no, empezá de cero con tu primer pesaje.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Link to="/importar" className={primaryCls}>Importar respaldo</Link>
            <Link to="/salud" className={linkCls}>Empezar de cero</Link>
          </div>
        </Card>
      )}

      <nav aria-label="Acciones rápidas" className="grid gap-2 sm:grid-cols-3">
        <Link to="/dieta" className={primaryCls}>Cargar comida</Link>
        {draft ? (
          <Link to="/gym/entrenar" className={linkCls}>Seguir entrenando</Link>
        ) : (
          <Link to="/gym" className={linkCls}>Empezar entrenamiento</Link>
        )}
        <Link to="/salud" className={linkCls}>Registrar peso</Link>
      </nav>

      <div className="grid min-w-0 gap-4 sm:grid-cols-2">
        <Tile to="/dieta" label="Dieta de hoy">
          {n.intake.kcal.source === "declared" && n.intake.protein.source === "declared" && <p className="text-xs text-soft">Del respaldo</p>}
          <p data-testid="home-intake-kcal" className="mt-1 text-2xl font-extrabold">{fmt(n.intake.kcal.value, 1)} <span className="text-base font-bold text-soft">{n.target ? `/ ${fmt(n.target.calories)} kcal` : "kcal"}</span></p>
          {n.intake.kcal.source === "declared" && n.intake.protein.source !== "declared" ? <p className="text-xs text-soft">Del respaldo</p> : n.intake.kcal.source === "foods" && n.intake.kcal.known < n.foods ? <p className="text-xs text-soft">Incompleto</p> : null}
          {n.target && n.intake.kcal.source === "foods" && n.intake.kcal.known === n.foods && n.intake.kcal.value != null && <Bar value={n.intake.kcal.value} goal={n.target.calories} />}
          <p data-testid="home-intake-protein" className="mt-3 font-bold">{fmt(n.intake.protein.value, 1)} <span className="text-soft">{n.target ? `/ ${fmt(n.target.protein)} g de proteína` : "g de proteína"}</span></p>
          {n.intake.protein.source === "declared" && n.intake.kcal.source !== "declared" ? <p className="text-xs text-soft">Del respaldo</p> : n.intake.protein.source === "foods" && n.intake.protein.known < n.foods ? <p className="text-xs text-soft">Incompleto</p> : null}
          {n.target && n.intake.protein.source === "foods" && n.intake.protein.known === n.foods && n.intake.protein.value != null && <Bar value={n.intake.protein.value} goal={n.target.protein} />}
          <p className="mt-3 text-sm text-soft">
            {n.foods ? `${n.foods} ${n.foods === 1 ? "alimento" : "alimentos"}` : "Sin comidas cargadas"} · {data.checkin ? "check-in hecho" : "falta el check-in"}
            {n.target?.planName ? ` · plan ${n.target.planName}` : n.target ? "" : " · sin meta: completá tu perfil en Dieta → Mi meta"}
          </p>
        </Tile>

        <Tile to="/gym" label="Gym">
          {lastWorkout ? (
            <>
              <p className="mt-1 break-words text-2xl font-extrabold">{lastWorkout.name ?? "Entrenamiento"}</p>
              <p className="text-soft">Último: {ago(lastWorkout.daysAgo)} · {shortDate(lastWorkout.date)}</p>
            </>
          ) : (
            <p className="mt-1 text-soft">Todavía no registraste entrenamientos.</p>
          )}
          {draft && <p className="mt-2 text-sm font-bold text-accent">Tenés un entrenamiento en curso: {draft.name}</p>}
        </Tile>

        <Tile to="/salud" label="Salud">
          {weight ? (
            <>
              <p className="mt-1 text-2xl font-extrabold">{fmt(weight.kg, 1)} kg</p>
              <p className="text-soft">
                {shortDate(weight.date)}
                {weight.deltaKg != null && ` · ${weight.deltaKg > 0 ? "+" : ""}${fmt(weight.deltaKg, 1)} kg vs ${shortDate(weight.vsDate!)}`}
              </p>
            </>
          ) : (
            <p className="mt-1 text-soft">Sin pesajes todavía.</p>
          )}
          <p className="mt-3 font-bold">
            {steps.value == null ? "Sin pasos hoy" : `${fmt(steps.value)} pasos`} <span className="text-soft">/ {fmt(steps.goal)}</span>
          </p>
          {steps.value != null && <Bar value={steps.value} goal={steps.goal} />}
          {steps.source && <p className="mt-1 text-sm text-soft">{steps.source === "health" ? "Apple Salud" : "Registro manual"}</p>}
          <p className="mt-2 text-sm font-bold text-accent">Ver actividad y editar meta →</p>
        </Tile>

        <Tile to="/progreso" label="Progreso">
          {goal ? (
            <>
              <p className="mt-1 break-words text-2xl font-extrabold">{goal.title}</p>
              {goal.target && <p className="text-soft">Objetivo: {goal.target}</p>}
              {goal.daysLeft != null && (
                <p className="mt-2 font-bold">
                  {goal.daysLeft > 0 ? `Faltan ${fmt(goal.daysLeft)} ${goal.daysLeft === 1 ? "día" : "días"}` : goal.daysLeft === 0 ? "Es hoy" : "Fecha alcanzada"}
                </p>
              )}
            </>
          ) : (
            <p className="mt-1 text-soft">Sin meta principal.</p>
          )}
          <p className="mt-2 text-sm text-soft">
            {fmt(loggedDays.count)} {loggedDays.count === 1 ? "día registrado" : "días registrados"}
            {loggedDays.from ? ` desde el ${shortDate(loggedDays.from)}` : ""} · no hay rachas que perder
          </p>
        </Tile>
      </div>
    </>
  );
}

// Owned by the inicio module. Paths are relative to "/".
export const routes: RouteObject[] = [{ index: true, element: <Inicio /> }];
