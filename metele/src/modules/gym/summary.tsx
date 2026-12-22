import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { clock, lastEffectiveSummary } from "../../../shared/gym";
import { useAccountApi } from "../../account";
import { ApiError } from "../../api";
import { Button, Card, Status } from "../../ui";
import { fmtDay, fmtKg, type Session } from "./model";

type LoadState = { kind: "loading" } | { kind: "missing" } | { kind: "error" } | { kind: "ready"; session: Session };

const back = "inline-flex min-h-11 items-center justify-center rounded-xl border border-line px-4 font-bold hover:bg-line";
const primary = "inline-flex min-h-11 items-center justify-center rounded-xl bg-accent px-4 font-bold text-night hover:bg-accent-hi";

function SummaryLinks() {
  return <div className="grid gap-2 sm:grid-cols-2">
    <Link to="/gym" className={primary}>Volver a Gym</Link>
    <Link to="/gym/historial" className={back}>Ver historial</Link>
  </div>;
}

export function WorkoutSummary() {
  const { id } = useParams();
  return <SummaryContent key={id} id={id!} />;
}

function SummaryContent({ id }: { id: string }) {
  const api = useAccountApi();
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setState({ kind: "loading" });
    api<Session>(`/gym/sessions/${encodeURIComponent(id)}`, { signal: controller.signal }).then(
      (session) => {
        if (!controller.signal.aborted) setState(session.id === id ? { kind: "ready", session } : { kind: "error" });
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setState({ kind: error instanceof ApiError && error.status === 404 ? "missing" : "error" });
      },
    );
    return () => controller.abort();
  }, [api, id, attempt]);

  if (state.kind !== "ready") return <>
    <h1 className="text-3xl font-extrabold">Resumen del entrenamiento</h1>
    <Card>
      {state.kind === "loading" ? <Status>Cargando tu entrenamiento…</Status> : <>
        <Status tone="error">{state.kind === "missing" ? "No encontramos ese entrenamiento." : "No pudimos cargar este resumen."}</Status>
        {state.kind === "error" && <Button className="mt-3" variant="ghost" onClick={() => setAttempt((n) => n + 1)}>Reintentar</Button>}
      </>}
    </Card>
    <SummaryLinks />
  </>;

  const s = state.session;
  // Keep distinct routine positions separate, even when names repeat. Only valid, completed effective sets count.
  const exercises = [...Map.groupBy(s.sets.toSorted((a, b) => a.exerciseOrder - b.exerciseOrder || a.setOrder - b.setOrder), (row) => JSON.stringify([row.exerciseOrder, row.exerciseName]))]
    .flatMap(([key, rows]) => {
      const recorded = lastEffectiveSummary(rows);
      return recorded ? [{ key, name: rows[0]!.exerciseName, ...recorded }] : [];
    });
  const count = exercises.reduce((n, e) => n + e.count, 0);
  return <>
    <div className="grid gap-1">
      <h1 className="text-3xl font-extrabold">Entrenamiento guardado</h1>
      <p className="text-soft first-letter:uppercase">{fmtDay(s.date)}</p>
    </div>
    <Card>
      <h2 className="mb-4 break-words text-xl font-extrabold">{s.name ?? "Entrenamiento"}</h2>
      <dl className="grid grid-cols-3 gap-2">
        <div className="min-w-0 rounded-xl bg-night p-2 sm:p-3">
          <dt className="text-xs text-soft">Duración</dt>
          <dd data-testid="summary-duration" className="mt-1 break-words font-bold tabular-nums">{s.durationSec === null ? "—" : clock(s.durationSec)}</dd>
        </div>
        <div className="min-w-0 rounded-xl bg-night p-2 sm:p-3">
          <dt className="text-xs text-soft">Ejercicios</dt>
          <dd data-testid="summary-exercises" className="mt-1 font-bold tabular-nums">{exercises.length}</dd>
        </div>
        <div className="min-w-0 rounded-xl bg-night p-2 sm:p-3">
          <dt className="text-xs text-soft">Series de trabajo</dt>
          <dd data-testid="summary-sets" className="mt-1 font-bold tabular-nums">{count}</dd>
        </div>
      </dl>
    </Card>
    {exercises.length > 0 && <Card title="Ejercicios realizados">
      <ul className="divide-y divide-line" data-testid="summary-exercise-list">
        {exercises.map((e) => {
          const weight = e.kgMax === 0 ? "Sin carga" : e.kgMin === e.kgMax ? `${fmtKg(e.kgMin)} kg` : `${fmtKg(e.kgMin)}–${fmtKg(e.kgMax)} kg`;
          return <li key={e.key} className="grid gap-1 py-3">
            <p className="break-words font-bold">{e.name}</p>
            <p className="text-sm text-soft">{e.count} {e.count === 1 ? "serie" : "series"} · {weight}{e.reps !== null && ` × ${e.reps} reps`}</p>
          </li>;
        })}
      </ul>
    </Card>}
    {s.cardio?.trim() && <Card title="Cardio"><p className="whitespace-pre-wrap break-words text-soft">{s.cardio}</p></Card>}
    {!count && !s.cardio?.trim() && <Card><p className="text-soft">No hay series de trabajo completas ni cardio registrado en esta sesión.</p></Card>}
    <SummaryLinks />
  </>;
}
