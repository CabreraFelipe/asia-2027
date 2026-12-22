import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { clock } from "../../../shared/gym";
import { useAccountApi } from "../../account";
import { useConfirmDialog } from "../../confirm-dialog";
import { useArrowProtection } from "../../account-navigation";
import { Button, Card, Field, Status } from "../../ui";
import { type DraftExercise, exercisesFromSets, fmtDay, invalid, type Session, setText, toExerciseNotes, toSets } from "./model";
import { ExerciseEditor, inputCls } from "./train";

const SOURCE = { classic: "Sesión importada", pro: "Sesión importada · PRO", app: null };

export function GymHistory() {
  const api = useAccountApi();
  const { requestConfirm, confirmation } = useConfirmDialog();
  const [sessions, setSessions] = useState<Session[] | null>(null);
  const [more, setMore] = useState(false);
  const [page, setPage] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ sessions: Session[]; more: boolean }>(`/gym/sessions?page=${page}`).then(
      (r) => { setSessions((s) => [...(page ? (s ?? []) : []), ...r.sessions]); setMore(r.more); },
      (e) => setError(e.message),
    );
  }, [page, api]);

  async function remove(s: Session) {
    if (!await requestConfirm({ title: "¿Borrar esta sesión?", description: `«${s.name ?? "Entrenamiento"}» del ${fmtDay(s.date)}. No se puede deshacer.`, confirmLabel: "Borrar", tone: "danger" })) return;
    try {
      await api(`/gym/sessions/${s.id}`, { method: "DELETE", headers: { "If-Match": `"${s.revision}"` } });
      setSessions((list) => list?.filter((x) => x.id !== s.id) ?? null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (!sessions) return error ? <Status tone="error">{error}</Status> : <Status>Cargando tus sesiones…</Status>;
  return (
    <>
      {confirmation}
      <h1 className="text-3xl font-extrabold">Sesiones</h1>
      {error && <Status tone="error">{error}</Status>}
      {!sessions.length && (
        <Card title="Todavía no hay sesiones">
          <p className="text-soft">Cuando termines un entrenamiento lo vas a ver acá. <Link className="font-bold text-accent underline" to="/gym">Elegí una rutina</Link>.</p>
        </Card>
      )}
      {sessions.map((s) => {
        const exercises = [...Map.groupBy(s.sets, (x) => x.exerciseOrder).values()];
        const effective = s.sets.filter((x) => x.kind === "effective" && x.done).length;
        return (
          <Card key={s.id}>
            <details>
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3">
                <span className="min-w-0">
                  <span className="block truncate font-bold">{s.name ?? (s.source === "pro" ? "Sesión PRO" : "Entrenamiento")}</span>
                  <span className="text-sm text-soft">{fmtDay(s.date)}{s.durationSec ? ` · ${clock(s.durationSec)}` : ""}</span>
                </span>
                <span className="shrink-0 text-right text-sm text-soft tabular-nums">{exercises.length} ejercicios<br />{effective} series</span>
              </summary>
              <div className="mt-3 grid gap-2 text-sm">
                {exercises.map((sets) => (
                  <div key={sets[0]!.exerciseOrder}>
                    <p className="font-bold">{sets[0]!.exerciseName}</p>
                    <p className="text-soft">
                      {sets.map((x) => `${x.kind === "warmup" ? "Aprox. " : ""}${setText(x)}${x.done ? "" : " (no hecha)"}`).join(" · ")}
                    </p>
                    {s.exerciseNotes?.find(n => n.exerciseOrder === sets[0]!.exerciseOrder) && <p className="mt-1 whitespace-pre-wrap break-words text-soft"><span className="font-bold text-ink">Nota: </span>{s.exerciseNotes.find(n => n.exerciseOrder === sets[0]!.exerciseOrder)!.text}</p>}
                  </div>
                ))}
                {s.cardio && <p><span className="font-bold">Cardio:</span> <span className="text-soft">{s.cardio}</span></p>}
                {SOURCE[s.source] ? (
                  <p className="text-xs text-soft">{SOURCE[s.source]} · solo lectura.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <Link to={`/gym/resumen/${encodeURIComponent(s.id)}`} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 font-bold hover:bg-line">Ver resumen</Link>
                    <Link to={`/gym/historial/${s.id}`} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 font-bold hover:bg-line">Editar</Link>
                    <Button variant="ghost" type="button" className="text-danger" onClick={() => remove(s)}>Borrar</Button>
                  </div>
                )}
              </div>
            </details>
          </Card>
        );
      })}
      {more && <Button variant="ghost" type="button" onClick={() => setPage((p) => p + 1)}>Ver sesiones anteriores</Button>}
    </>
  );
}

export function EditSession() {
  const { id } = useParams();
  return <SessionEditor key={id} id={id!} />;
}

function SessionEditor({ id }: { id: string }) {
  const api = useAccountApi();
  const navigate = useNavigate();
  const [s, setS] = useState<Session | null>(null);
  const [form, setForm] = useState<{ name: string; date: string; minutes: string; cardio: string; exercises: DraftExercise[] } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);
  const original = s ? { name: s.name ?? "", date: s.date, minutes: s.durationSec === null ? "" : String(s.durationSec / 60), cardio: s.cardio ?? "", exercises: exercisesFromSets(s.sets, s.exerciseNotes) } : null;
  useArrowProtection(saving ? "busy" : form && original && s?.source === "app" && JSON.stringify(form) !== JSON.stringify(original) ? "dirty" : null);

  useEffect(() => {
    const controller = new AbortController();
    api<Session>(`/gym/sessions/${id}`, { signal: controller.signal }).then((x) => {
      if (controller.signal.aborted) return;
      setS(x);
      setForm({ name: x.name ?? "", date: x.date, minutes: x.durationSec === null ? "" : String(x.durationSec / 60), cardio: x.cardio ?? "", exercises: exercisesFromSets(x.sets, x.exerciseNotes) });
    }, (e) => { if (!controller.signal.aborted) setMsg(e.message); });
    return () => controller.abort();
  }, [id, api]);

  if (!s || !form) return msg ? <Status tone="error">{msg}</Status> : <Status>Cargando la sesión…</Status>;
  if (s.source !== "app") return <Card title="Solo lectura"><p className="text-soft">Las sesiones importadas de respaldos anteriores son de solo lectura.</p></Card>;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form || !s || inFlight.current) return;
    const minutes = form.minutes.trim() === "" ? null : Number(form.minutes.replace(",", "."));
    const bad = invalid(form.exercises) ?? (!form.name.trim() ? "Poné un nombre a la sesión." : minutes !== null && !(minutes >= 0 && minutes <= 1440) ? "La duración va de 0 a 1440 minutos." : null);
    if (bad) return setMsg(bad);
    inFlight.current = true;
    setSaving(true);
    setMsg(null);
    try {
      await api(`/gym/sessions/${id}`, {
        method: "PUT",
        headers: { "If-Match": `"${s.revision}"` },
        body: JSON.stringify({ name: form.name, date: form.date, durationSec: minutes === null ? null : Math.round(minutes * 60), cardio: form.cardio.trim() || null, sets: toSets(form.exercises), exerciseNotes: toExerciseNotes(form.exercises) }),
      });
      navigate("/gym/historial");
    } catch (err) {
      setMsg((err as Error).message);
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="grid gap-4">
      <h1 className="text-3xl font-extrabold">Editar sesión</h1>
      <fieldset disabled={saving} className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      <Card>
        <div className="grid gap-3">
          <Field id="s-name" label="Nombre" required maxLength={200} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <Field id="s-date" label="Fecha" type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            <Field id="s-min" label="Duración (min)" inputMode="decimal" value={form.minutes} onChange={(e) => setForm({ ...form, minutes: e.target.value })} />
          </div>
          <label htmlFor="s-cardio" className="grid gap-1.5 text-sm text-soft">
            Cardio realizado (opcional)
            <textarea id="s-cardio" rows={2} maxLength={1000} className={`${inputCls} px-3 py-2`} value={form.cardio} onChange={(e) => setForm({ ...form, cardio: e.target.value })} />
          </label>
        </div>
      </Card>
      {form.exercises.map((ex, i) => (
        <ExerciseEditor key={i} ex={ex} index={i} showSessionNote onChange={(x) => setForm({ ...form, exercises: form.exercises.map((y, j) => (j === i ? x : y)) })} />
      ))}
      </fieldset>
      {msg && <Status tone="error">{msg}</Status>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={saving}>{saving ? "Guardando…" : "Guardar cambios"}</Button>
        <Link to="/gym/historial" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 font-bold hover:bg-line">Cancelar</Link>
      </div>
    </form>
  );
}
