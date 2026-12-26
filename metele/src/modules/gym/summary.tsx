import { completeMeasurement, type ExerciseMeasurement } from "../../../shared/gym-measurements";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigationType, useParams } from "react-router";
import { clock, lastEffectiveSummary } from "../../../shared/gym";
import { type RecordFeedbackTicket, recordWeights, takeRecordFeedback, verifiedLoadRecords } from "../../../shared/gym-record-feedback";
import type { LoadRecord } from "../../../shared/gym-records";
import { useAccountApi, useAccountId } from "../../account";
import { ApiError } from "../../api";
import { Button, Card, Status } from "../../ui";
import { fmtDay, fmtKg, measurementText, type Session, today } from "./model";

type LoadState = { kind: "loading" } | { kind: "missing" } | { kind: "error" } | { kind: "ready"; session: Session; records: LoadRecord[] };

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
  const userId = useAccountId();
  const location = useLocation();
  const navigationType = useNavigationType();
  const token: unknown = location.state?.recordFeedbackToken;
  // Train replaces its route after a new save. POP (back/forward, reload) must never replay feedback.
  const feedbackToken = navigationType === "REPLACE" && typeof token === "string" ? token : undefined;
  return <SummaryContent key={JSON.stringify([userId, id, location.key, feedbackToken])} id={id!} userId={userId} feedbackToken={feedbackToken} />;
}

function RecordNotice({ records }: { records: LoadRecord[] }) {
  if (!records.length) return null;
  return <section className="rounded-card border border-accent/50 bg-card p-5" aria-labelledby="workout-record-title" data-testid="summary-load-records">
    <div className="flex items-center justify-between gap-2">
      <h2 id="workout-record-title" className="min-w-0 text-lg font-extrabold text-accent">{records.length === 1 ? "¡Nuevo récord!" : "¡Nuevos récords!"}</h2>
      <span aria-hidden="true" className="metele-record-celebration" data-testid="record-celebration">
        <span className="metele-record-star">✦</span>
        {Array.from({ length: 8 }, (_, i) => <span key={i} className="metele-record-particle" />)}
      </span>
    </div>
    <ul className="divide-y divide-line">
      {records.map((record) => {
        const { before, after } = recordWeights(record.previousKg, record.kg);
        return <li key={record.exerciseId} className="grid gap-1 py-3 last:pb-0">
          <p className="break-words text-sm font-bold">{record.exerciseName}</p>
          <p className="break-words text-2xl font-extrabold tabular-nums">{after} kg</p>
          <p className="break-words text-sm text-soft">Antes: {before} kg</p>
        </li>;
      })}
    </ul>
  </section>;
}

function SummaryContent({ id, userId, feedbackToken }: { id: string; userId: string; feedbackToken?: string }) {
  const api = useAccountApi();
  const feedback = useRef<RecordFeedbackTicket | null | undefined>(undefined);
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    // A browser back/forward cache can restore a document without remounting React.
    const discardRestoredFeedback = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      feedback.current = null;
      setState((previous) => previous.kind === "ready" && previous.records.length ? { ...previous, records: [] } : previous);
    };
    window.addEventListener("pagehide", discardRestoredFeedback);
    window.addEventListener("pageshow", discardRestoredFeedback);
    return () => {
      window.removeEventListener("pagehide", discardRestoredFeedback);
      window.removeEventListener("pageshow", discardRestoredFeedback);
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    // The effect can run twice in StrictMode; hold a consumed ticket only in this mounted summary.
    if (feedback.current === undefined) feedback.current = takeRecordFeedback(feedbackToken, userId, id, today());
    setState({ kind: "loading" });
    api<Session>(`/gym/sessions/${encodeURIComponent(id)}`, { signal: controller.signal }).then(
      (session) => {
        if (controller.signal.aborted) return;
        const ticket = feedback.current;
        feedback.current = null;
        const records = ticket && ticket.date === session.date && ticket.date === today() && ticket.expiresAt > Date.now()
          ? verifiedLoadRecords(ticket.records, session.sets) : [];
        setState(session.id === id ? { kind: "ready", session, records } : { kind: "error" });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        feedback.current = null;
        setState({ kind: error instanceof ApiError && error.status === 404 ? "missing" : "error" });
      },
    );
    return () => controller.abort();
  }, [api, id, attempt, userId, feedbackToken]);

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
  type ExerciseSummary = { key: string; name: string; count: number } & (
    { kind: "strength"; kgMin: number; kgMax: number; reps: number | null } |
    { kind: "measured"; measurements: ExerciseMeasurement[] }
  );
  const exercises = [...Map.groupBy(s.sets.toSorted((a, b) => a.exerciseOrder - b.exerciseOrder || a.setOrder - b.setOrder), (row) => JSON.stringify([row.exerciseOrder, row.exerciseName]))]
    .flatMap<ExerciseSummary>(([key, rows]) => {
      const name = rows[0]!.exerciseName;
      const measurements = rows.flatMap(row => row.measurement && row.kind === "effective" && row.done && completeMeasurement(row.measurement) ? [row.measurement] : []);
      if (measurements.length) return [{ key, name, kind: "measured", count: measurements.length, measurements }];
      const recorded = lastEffectiveSummary(rows);
      return recorded ? [{ key, name, kind: "strength", ...recorded }] : [];
    });
  const count = exercises.reduce((n, e) => n + e.count, 0);
  return <>
    <div className="grid gap-1">
      <h1 className="text-3xl font-extrabold">Entrenamiento guardado</h1>
      <p className="text-soft first-letter:uppercase">{fmtDay(s.date)}</p>
    </div>
    <RecordNotice records={state.records} />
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
          if (e.kind === "measured") return <li key={e.key} className="grid gap-1 py-3">
            <p className="break-words font-bold">{e.name}</p>
            <p className="text-sm text-soft">{e.count} {e.count === 1 ? "serie" : "series"}</p>
            <ol className="grid gap-1 text-sm text-soft">{e.measurements.map((m, i) => <li key={i} className="flex justify-between gap-2"><span>S{i + 1}</span><span className="text-right tabular-nums">{measurementText(m)}</span></li>)}</ol>
          </li>;
          const weight = e.kgMax === 0 ? "Sin carga" : e.kgMin === e.kgMax ? `${fmtKg(e.kgMin)} kg` : `${fmtKg(e.kgMin)}–${fmtKg(e.kgMax)} kg`;
          return <li key={e.key} className="grid gap-1 py-3">
            <p className="break-words font-bold">{e.name}</p>
            <p className="text-sm text-soft">{e.count} {e.count === 1 ? "serie" : "series"} · {weight}{e.reps !== null && ` × ${e.reps} reps`}</p>
          </li>;
        })}
      </ul>
    </Card>}
    {Boolean(s.exerciseNotes?.length) && <Card title="Notas del entrenamiento">
      <ul className="grid gap-3">
        {s.exerciseNotes?.map(note => <li key={note.exerciseOrder} className="grid gap-1">
          <p className="break-words font-bold">{s.sets.find(row => row.exerciseOrder === note.exerciseOrder)?.exerciseName}</p>
          <p className="whitespace-pre-wrap break-words text-sm text-soft">{note.text}</p>
        </li>)}
      </ul>
    </Card>}
    {s.cardio?.trim() && <Card title="Cardio"><p className="whitespace-pre-wrap break-words text-soft">{s.cardio}</p></Card>}
    {!count && !s.cardio?.trim() && <Card><p className="text-soft">No hay series de trabajo completas ni cardio registrado en esta sesión.</p></Card>}
    <SummaryLinks />
  </>;
}
