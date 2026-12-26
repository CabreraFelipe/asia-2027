import { distinctMeasuredReferences, measuredReferenceFor, measuredReferenceKey, type MeasuredReferenceResponse, type MeasuredReferenceWorkout } from "../../../shared/gym-measured-reference";
import { emptyMeasurement, FIELD_LABELS, MEASUREMENT_FIELDS, type MeasurementField, type MeasurementMode } from "../../../shared/gym-measurements";
import { validRoutineOriginId } from "../../../shared/gym-routine-origin";
import { useEffect, useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { MAX_SESSION_NOTE_LENGTH, applyDraftWarmups, warmupApplyBlock, type WarmupSuggestion, workoutBlockAt, moveWorkoutBlock, draftReplacementMode, replaceWorkoutExercise, type DraftReplacementMode, adjustRest, clock, firstIncompleteMarkedSetIndex, lastEffectiveSummary, nextCopy, restAfterExerciseChange, restSeconds, sessionSaveInput, toggleRestPause, workoutCompletionIssue } from "../../../shared/gym";
import { queueRecordFeedback } from "../../../shared/gym-record-feedback";
import { linkedLoadCandidates } from "../../../shared/gym-records";
import { useAccountApi, useAccountId } from "../../account";
import { ApiError } from "../../api";
import { useConfirmDialog } from "../../confirm-dialog";
import { useArrowProtection } from "../../account-navigation";
import { generalExerciseFor } from "../../../shared/gym-reference-library";
import { GeneralWorkoutGuide } from "./reference-library";
import { ExerciseGuide } from "./guide";
import { ExerciseSubstitution } from "./substitution";
import { Button, Card, Status } from "../../ui";
import { PlateCalc } from "./plate-calculator";
import { type Draft, type DraftExercise, type DraftSet, emptySet, fmtKg, fmtRest, invalid, type Last, draftLockName, isDraftStorageKey, loadDraft, measurementText, sameDraft, saveDraft, setText, today, toExerciseNotes, toSets } from "./model";

export const inputCls = "min-h-11 w-full min-w-0 rounded-xl border border-line bg-night px-2 text-base text-ink";

function measurementGrid(mode: MeasurementMode) {
  return MEASUREMENT_FIELDS[mode].length === 1
    ? "grid-cols-[1.5rem_minmax(0,1fr)_2.75rem] sm:grid-cols-[2rem_minmax(0,1fr)_2.75rem]"
    : "grid-cols-[1.5rem_repeat(2,minmax(0,1fr))_2.75rem] sm:grid-cols-[2rem_repeat(2,minmax(0,1fr))_2.75rem]";
}
const strengthGrid = "grid-cols-[1.5rem_repeat(3,minmax(0,1fr))_2.75rem] sm:grid-cols-[2rem_repeat(3,minmax(0,1fr))_2.75rem]";
function SetRow({ label, set, onChange, rir = true, tracking }: { label: string; set: DraftSet; onChange: (s: DraftSet) => void; rir?: boolean; tracking?: MeasurementMode | null }) {
  const put = (k: "kg" | "reps" | "rir") => (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...set, [k]: e.target.value });
  const measurement = tracking ? set.measurement ?? emptyMeasurement(tracking) : undefined;
  const putMeasured = (field: MeasurementField, value: string) => {
    if (measurement) onChange({ ...set, measurement: { ...measurement, values: { ...measurement.values, [field]: value } } });
  };
  return (
    <div className={`grid min-w-0 ${tracking ? measurementGrid(tracking) : strengthGrid} items-center gap-1.5 ${set.done ? "opacity-70" : ""}`}>
      <span className="text-sm font-bold text-soft">{label}</span>
      {tracking ? MEASUREMENT_FIELDS[tracking].map(field =>
        <input key={field} aria-label={`${label} · ${FIELD_LABELS[field]}`} inputMode={field === "attempts" || field === "successes" ? "numeric" : "decimal"} className={`${inputCls} text-center`} value={measurement?.values[field] ?? ""} onChange={e => putMeasured(field, e.target.value)} />
      ) : <>
        <input aria-label={`${label} · kg`} inputMode="decimal" className={`${inputCls} text-center`} value={set.kg} onChange={put("kg")} />
        <input aria-label={`${label} · repeticiones`} inputMode="numeric" className={`${inputCls} text-center`} value={set.reps} onChange={put("reps")} />
        {rir ? <input aria-label={`${label} · RIR (opcional)`} inputMode="numeric" placeholder="—" className={`${inputCls} text-center`} value={set.rir} onChange={put("rir")} /> : <span />}
      </>}
      <label className="relative flex min-h-11 min-w-0 cursor-pointer items-center justify-center">
        <input type="checkbox" aria-label={`${label} · hecha`} className="peer absolute inset-0 m-0 size-full cursor-pointer opacity-0 disabled:cursor-default" checked={set.done} onChange={(e) => onChange({ ...set, done: e.target.checked })} />
        <span aria-hidden className="pointer-events-none flex size-6 items-center justify-center rounded-md border-2 border-soft text-transparent peer-checked:border-accent peer-checked:bg-accent peer-checked:text-night peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-card">✓</span>
      </label>
    </div>
  );
}

function SetColumns({ rir = true, tracking }: { rir?: boolean; tracking?: MeasurementMode | null }) {
  return (
    <div aria-hidden className={`grid min-w-0 ${tracking ? measurementGrid(tracking) : strengthGrid} gap-1.5 text-center text-xs text-soft`}>
      <span />{tracking ? MEASUREMENT_FIELDS[tracking].map(field => <span key={field}>{FIELD_LABELS[field]}</span>) : <><span>kg</span><span>Reps</span><span>{rir ? "RIR" : ""}</span></>}<span>Hecha</span>
    </div>
  );
}

function SeriesCount({ label, singular, count, canAdd, canRemove, onAdd, onRemove }: {
  label: string; singular: string; count: number; canAdd: boolean; canRemove: boolean; onAdd: () => void; onRemove: () => void;
}) {
  const control = "flex size-11 shrink-0 items-center justify-center rounded-lg text-xl leading-none font-bold text-accent transition-colors hover:bg-line disabled:text-soft/40 disabled:hover:bg-transparent";
  return (
    <div className="flex min-w-0 items-center justify-between gap-2">
      <span className="min-w-0 text-sm font-bold">{label}</span>
      <div className="flex shrink-0 items-center rounded-xl border border-line bg-night">
        <button type="button" aria-label={`Quitar ${singular}`} className={control} disabled={!canRemove} onClick={onRemove}>−</button>
        <span className="min-w-6 text-center text-sm font-bold tabular-nums">{count}</span>
        <button type="button" aria-label={`Agregar ${singular}`} className={control} disabled={!canAdd} onClick={onAdd}>+</button>
      </div>
    </div>
  );
}

function LastWorkout({ last }: { last: Last }) {
  const summary = lastEffectiveSummary(last.sets);
  if (!summary) return null;
  const weight = summary.kgMin === summary.kgMax ? fmtKg(summary.kgMin) : `${fmtKg(summary.kgMin)}–${fmtKg(summary.kgMax)}`;
  const count = `${summary.count} ${summary.count === 1 ? "serie" : "series"}`;
  const reps = summary.reps === null ? "" : ` de ${summary.reps} ${summary.reps === 1 ? "rep" : "reps"}`;
  return (
    <details className="group mt-3 rounded-xl bg-night">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 py-2 [&::-webkit-details-marker]:hidden">
        <span className="grid min-w-0 flex-1 gap-1">
          <span className="flex flex-wrap items-baseline gap-x-2 text-xs">
            <span className="font-bold text-ink">Última vez</span>
            <span className="text-soft">{new Date(`${last.date}T12:00:00`).toLocaleDateString("es-UY", { day: "numeric", month: "short" })}</span>
          </span>
          <span className="text-sm font-bold text-ink">{count}{reps} · {weight} kg</span>
        </span>
        <span aria-hidden className="shrink-0 text-soft transition-transform group-open:rotate-180">▾</span>
      </summary>
      <ol className="grid gap-2 border-t border-line px-3 py-3 text-sm text-soft">
        {summary.rows.map((s, index) => <li key={index} className="flex items-baseline justify-between gap-2"><span>S{index + 1}</span><span className="text-right">{setText(s)}</span></li>)}
      </ol>
    </details>
  );
}

function LastMeasuredWorkout({last}:{last:MeasuredReferenceWorkout}) {
  const latest=last.measurements[0];
  if(!latest)return null;
  const content=<span className="grid min-w-0 flex-1 gap-1">
    <span className="flex flex-wrap items-baseline gap-x-2 text-xs">
      <span className="font-bold text-ink">Última vez</span>
      <span className="text-soft">{new Date(`${last.date}T12:00:00`).toLocaleDateString("es-UY",{day:"numeric",month:"short",year:"numeric"})}</span>
    </span>
    <span className="break-words text-sm font-bold text-ink">{measurementText(latest)}</span>
  </span>;
  if(last.measurements.length===1)return <div className="mt-3 rounded-xl bg-night px-3 py-2">{content}</div>;
  return <details className="group mt-3 rounded-xl bg-night">
    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 py-2 [&::-webkit-details-marker]:hidden">
      {content}
      <span aria-hidden className="shrink-0 text-soft transition-transform group-open:rotate-180">▾</span>
    </summary>
    <div className="border-t border-line px-3 py-3">
      {last.total>last.measurements.length&&<p className="mb-2 text-xs text-soft">Últimas {last.measurements.length} de {last.total} mediciones.</p>}
      <ol className="grid gap-2 text-sm text-soft">
        {last.measurements.toReversed().map((measurement,index)=><li key={index} className="break-words tabular-nums">{measurementText(measurement)}</li>)}
      </ol>
    </div>
  </details>;
}

const BAR_NAME = /barra/i;

export function ExerciseEditor({ ex, index, onChange, last, lastMeasured, showGuide = false, replacementMode, onReplace, onApplyWarmups, showSessionNote = false }: {
  ex: DraftExercise; index: number; onChange: (e: DraftExercise) => void; last?: Last | null; lastMeasured?: MeasuredReferenceWorkout | null; showGuide?: boolean; replacementMode?: DraftReplacementMode | null; onReplace?: (choice: { id: string; name: string }) => boolean; onApplyWarmups?: (suggestions: readonly WarmupSuggestion[]) => boolean; showSessionNote?: boolean;
}) {
  const setAt = (key: "sets" | "warmups", i: number) => (s: DraftSet) => {
    onChange({ ...ex, [key]: ex[key].map((x, j) => (j === i ? s : x)) });
  };
  const noteId = useId();
  const calculatorDetails = useRef<HTMLDetailsElement>(null);
  const calculatorSummary = useRef<HTMLElement>(null);
  const blocked = warmupApplyBlock(ex);
  const copy = ex.tracking ? null : nextCopy(ex.sets);
  const done = ex.sets.filter((s) => s.done).length;
  return (
    <Card>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="text-lg font-bold">{index + 1}. {ex.name}</h2>
        <span className="text-sm text-soft tabular-nums">{done}/{ex.sets.length} series</span>
      </div>
      <p className="text-sm text-soft">
        {[ex.reps && (ex.tracking ? ex.reps : `${ex.reps} reps`), ex.restSec !== null && `descanso ${fmtRest(ex.restSec)}`, ex.group && `superserie ${ex.group}`].filter(Boolean).join(" · ")}
      </p>
      {ex.note && <p className="mt-1 text-sm text-soft">{ex.note}</p>}
      {((showGuide && (ex.exerciseId || generalExerciseFor(ex.name))) || (onReplace && replacementMode)) && <div className="mt-2 flex min-w-0 flex-wrap items-start gap-2">
        {showGuide && (ex.exerciseId ? <ExerciseGuide exerciseId={ex.exerciseId} workoutName={ex.name} /> : <GeneralWorkoutGuide key={ex.name} name={ex.name} />)}
        {onReplace && replacementMode && <ExerciseSubstitution key={`${ex.exerciseId ?? ex.name}:${replacementMode.kind}:${replacementMode.kind === "remaining" ? replacementMode.count : 0}`} exerciseId={ex.exerciseId} remaining={replacementMode.kind === "remaining" ? replacementMode.count : undefined} onChoose={onReplace} />}
      </div>}
      {last && !ex.tracking && <LastWorkout last={last} />}
      {lastMeasured && ex.tracking && <LastMeasuredWorkout key={JSON.stringify([lastMeasured.sessionId,ex.exerciseId??ex.name,ex.tracking])} last={lastMeasured} />}

      <div className="mt-4 grid min-w-0 gap-2">
        <SeriesCount label={ex.tracking ? "Calentamiento" : "Aproximaciones"} singular={ex.tracking ? "calentamiento" : "aproximación"} count={ex.warmups.length}
          canAdd={ex.warmups.length < 3} canRemove={ex.warmups.length > 0 && !ex.warmups.at(-1)?.done}
          onAdd={() => { if (ex.warmups.length < 3) onChange({ ...ex, warmups: [...ex.warmups, emptySet(ex.tracking)] }); }}
          onRemove={() => { if (ex.warmups.length > 0 && !ex.warmups.at(-1)?.done) onChange({ ...ex, warmups: ex.warmups.slice(0, -1) }); }} />
        {!ex.tracking && BAR_NAME.test(ex.name) && (
          <details key={ex.exerciseId ? `id:${ex.exerciseId}` : `name:${ex.name}`} ref={calculatorDetails} className="rounded-xl border border-line bg-card px-3">
            <summary ref={calculatorSummary} className="min-h-11 cursor-pointer py-3 text-sm font-bold text-accent">Discos y aproximación</summary>
            <div className="pb-3">
              <PlateCalc id={`plates-${index}`} warmupAction={onApplyWarmups ? {
                blocked: blocked === "effective" ? "Ya hiciste una serie efectiva." : blocked === "warmup" ? "Ya anotaste aproximaciones." : null,
                onApply: (suggestions) => {
                  if (!onApplyWarmups(suggestions)) return;
                  if (calculatorDetails.current) calculatorDetails.current.open = false;
                  calculatorSummary.current?.focus({ preventScroll: true });
                  calculatorSummary.current?.scrollIntoView({ block: "nearest", behavior: "auto" });
                },
              } : undefined} />
            </div>
          </details>
        )}
        {ex.warmups.length > 0 && (
          <div className="metele-motion-enter grid min-w-0 gap-1.5">
            <SetColumns rir={false} tracking={ex.tracking} />
            {ex.warmups.map((s, i) => <SetRow key={`w${i}`} label={`A${i + 1}`} set={s} rir={false} tracking={ex.tracking} onChange={setAt("warmups", i)} />)}
          </div>
        )}
        <div className="mt-1 border-t border-line pt-2">
          <SeriesCount label="Series efectivas" singular="serie" count={ex.sets.length}
            canAdd={true} canRemove={ex.sets.length > 1 && !ex.sets.at(-1)?.done}
            onAdd={() => onChange({ ...ex, sets: [...ex.sets, emptySet(ex.tracking)] })}
            onRemove={() => { if (ex.sets.length > 1 && !ex.sets.at(-1)?.done) onChange({ ...ex, sets: ex.sets.slice(0, -1) }); }} />
        </div>
        <SetColumns tracking={ex.tracking} />
        {ex.sets.map((s, i) => <SetRow key={`s${i}`} label={`S${i + 1}`} set={s} tracking={ex.tracking} onChange={setAt("sets", i)} />)}
        {copy && (
          <button type="button" className="min-h-11 w-fit rounded-lg px-2 text-sm font-bold text-accent hover:bg-night" onClick={() => onChange({ ...ex, sets: ex.sets.map((s, j) => (j === copy.index ? { ...s, kg: copy.kg, reps: copy.reps } : s)) })}>
            Copiar S{copy.index} a S{copy.index + 1}
          </button>
        )}
      </div>
      {showSessionNote && <details key={`note:${ex.exerciseId ?? ex.name}`} className="mt-3 rounded-xl border border-line px-3">
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold text-accent">{ex.sessionNote?.trim() ? "Nota del ejercicio" : "+ Agregar nota"}</summary>
        <div className="grid gap-1.5 pb-3 text-sm text-soft">
          <label htmlFor={noteId}>Nota de esta sesión</label>
          <textarea id={noteId} rows={3} maxLength={MAX_SESSION_NOTE_LENGTH} className={`${inputCls} px-3 py-2`} placeholder="Ej.: ajusté la posición del banco" value={ex.sessionNote ?? ""} onChange={e => onChange({ ...ex, sessionNote: e.target.value })} />
        </div>
      </details>}
    </Card>
  );
}

function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  return [now, setNow] as const;
}

const PRESETS = [30, 60, 90, 120, 180];

// View-only state: a new or reopened draft starts at its first unfinished exercise.
// Switching exercise doesn't change the draft, receipts, timer, or session history.
const exerciseViewKey = (d: Draft | null) => d ? `${d.routineId}:${d.start}` : "";
function initialExerciseView(d: Draft | null) {
  return { key: exerciseViewKey(d), index: Math.max(0, d?.exercises.findIndex((e) => e.sets.some((s) => !s.done)) ?? 0), overview: false, ordering: false };
}

export function Train() {
  const navigate = useNavigate();
  const { requestConfirm, confirmation } = useConfirmDialog();
  const userId = useAccountId();
  const api = useAccountApi();
  const [draft, setDraft] = useState(() => loadDraft(userId));
  const draftRef = useRef(draft);
  const [view, setView] = useState(() => initialExerciseView(draft));
  const viewKey = exerciseViewKey(draft);
  const currentView = view.key === viewKey ? view : initialExerciseView(draft);
  const panel = useRef<HTMLElement>(null);
  const focusPanel = useRef(false);
  const orderList = useRef<HTMLUListElement>(null);
  const orderFocus = useRef<{ index: number; direction: -1 | 1 } | null>(null);
  const message = useRef<HTMLDivElement>(null);
  const lease = useRef<object | null>(null);
  const [lock, setLock] = useState<"checking" | "owned" | "busy" | "interrupted" | "unsupported">("checking");
  const [attempt, setAttempt] = useState(0);
  const [last, setLast] = useState<Record<string, Last | null> | null>(null);
  const [measuredLast,setMeasuredLast]=useState<{account:string;query:string;values:Map<string,MeasuredReferenceWorkout|null>}|null>(null);
  const [msg, setMsg] = useState<{ tone: "info" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  useArrowProtection(saving ? "busy" : null);
  const [saveConflict, setSaveConflict] = useState(false);
  const inFlight = useRef(false);
  const header = useRef<HTMLDivElement>(null);
  const hasDraft = Boolean(draft);
  const [now, setNow] = useNow();

  useEffect(() => {
    if (view.key !== viewKey) setView(initialExerciseView(draftRef.current));
  }, [view.key, viewKey]);
  useEffect(() => {
    const target = orderFocus.current;
    if (target) {
      orderFocus.current = null;
      const row = orderList.current?.children.item(target.index);
      const arrow = row?.querySelector<HTMLButtonElement>(`button[data-move="${target.direction}"]:not(:disabled)`);
      (arrow ?? row?.querySelector<HTMLButtonElement>("button[data-exercise]"))?.focus({ preventScroll: true });
    }
    if (!focusPanel.current) return;
    focusPanel.current = false;
    panel.current?.scrollIntoView({ block: "start", behavior: "auto" });
    panel.current?.focus({ preventScroll: true });
  }, [view]);
  useEffect(() => {
    if (msg?.tone === "error") message.current?.scrollIntoView({ block: "nearest", behavior: "auto" });
  }, [msg]);

  useEffect(() => {
    const element = header.current;
    if (!hasDraft || !element) return;
    const root = document.documentElement;
    const measure = () => root.style.setProperty("--gym-header-height", `${Math.ceil(element.getBoundingClientRect().height)}px`);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => { observer.disconnect(); root.style.removeProperty("--gym-header-height"); };
  }, [hasDraft]);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const token = {};
    let release: (() => void) | undefined;
    const refresh = () => {
      const current = loadDraft(userId);
      draftRef.current = current;
      setDraft(current);
    };
    const changed = (event: StorageEvent) => {
      if (!isDraftStorageKey(userId, event.key)) return;
      if (lease.current === token && !sameDraft(loadDraft(userId), draftRef.current)) {
        // An older client not participating in the lock may still write. Stop this editor.
        lease.current = null;
        setLock("interrupted");
        release?.();
      }
      refresh();
    };
    window.addEventListener("storage", changed);
    if (!hasDraft) {
      setLock("checking");
      refresh();
    } else if (!navigator.locks) {
      setLock("unsupported");
    } else {
      // Queue instead of ifAvailable: React's setup/cleanup cycle and a reload
      // may briefly leave the previous request in the lock manager.
      setLock("busy");
      void navigator.locks.request(draftLockName(userId), { signal: controller.signal }, async () => {
        if (cancelled) return;
        refresh();
        if (!draftRef.current) return;
        lease.current = token;
        setLock("owned");
        await new Promise<void>((resolve) => { release = resolve; });
      }).catch(() => { if (!cancelled) setLock("unsupported"); });
    }
    return () => {
      cancelled = true;
      controller.abort();
      window.removeEventListener("storage", changed);
      if (lease.current === token) lease.current = null;
      release?.();
    };
  }, [userId, attempt, hasDraft]);

  function persist(next: Draft | null) {
    if (!lease.current) return false;
    if (!sameDraft(loadDraft(userId), draftRef.current)) {
      setMsg({ tone: "error", text: "El entrenamiento cambió en otra pestaña. Volvé a abrirlo antes de editar." });
      return false;
    }
    if (!saveDraft(userId, next)) {
      setMsg({ tone: "error", text: "No pudimos guardar en este dispositivo. Revisá el espacio disponible." });
      return false;
    }
    draftRef.current = next;
    setDraft(next);
    return true;
  }

  const lastQuery = new URLSearchParams(draft?.exercises.filter(e => !e.tracking).map((e) => e.exerciseId?["exerciseId",e.exerciseId]:["exercise",e.name]) ?? []).toString();
  useEffect(() => {
    if (!lastQuery) return;
    const controller = new AbortController();
    api<{ last: Record<string, Last | null>; lastById?: Record<string, Last | null> }>(`/gym/last?${lastQuery}`, { signal: controller.signal }).then((r) => {
      if (!controller.signal.aborted) setLast(Object.fromEntries([
        ...Object.entries(r.last).map(([name,value])=>[`name:${name}`,value]),
        ...Object.entries(r.lastById??{}).map(([id,value])=>[`id:${id}`,value]),
      ]));
    }, () => { if (!controller.signal.aborted) setLast({}); });
    return () => controller.abort();
  }, [lastQuery, api]);

  const measuredReferences=distinctMeasuredReferences(draft?.exercises.flatMap(exercise=>{
    const reference=measuredReferenceFor(exercise);
    return reference?[reference]:[];
  })??[]);
  // Keep the request stable while editing values or reordering exercises.
  const measuredQuery=draft&&!draft.pending&&measuredReferences.length?JSON.stringify({day:draft.date,references:measuredReferences}):"";
  useEffect(()=>{
    if(!measuredQuery)return;
    const controller=new AbortController();
    api<MeasuredReferenceResponse>("/gym/last/measured",{method:"POST",body:measuredQuery,signal:controller.signal}).then(response=>{
      if(!controller.signal.aborted)setMeasuredLast({account:userId,query:measuredQuery,values:new Map(response.results.map(({reference,workout})=>[measuredReferenceKey(reference),workout]))});
    }).catch(()=>{
      if(!controller.signal.aborted)setMeasuredLast(null);
    });
    return ()=>controller.abort();
  },[api,userId,measuredQuery]);
  const previousMeasurement=(exercise:DraftExercise)=>{
    const reference=measuredReferenceFor(exercise);
    if(!reference||!measuredQuery||measuredLast?.account!==userId||measuredLast.query!==measuredQuery)return null;
    return measuredLast.values.get(measuredReferenceKey(reference))??null;
  };

  const rest = draft?.rest ?? null;
  const left = restSeconds(rest, now);
  useEffect(() => {
    if (lock === "owned" && !inFlight.current && draftRef.current && !draftRef.current.pending && rest && rest.paused === null && rest.end <= now) {
      if (!persist({ ...draftRef.current, rest: null })) return;
      setMsg({ tone: "info", text: "Descanso terminado." });
      try { navigator.vibrate?.(150); } catch { /* not supported */ }
    }
  }, [rest, now, draft?.pending, lock]);

  const lockNotice = hasDraft && lock !== "owned" && (
    <Card title={lock === "busy" ? "Entrenamiento abierto en otra pestaña" : lock === "interrupted" ? "El entrenamiento cambió en otra pestaña" : lock === "unsupported" ? "No se puede activar la edición segura" : "Preparando entrenamiento…"}>
      <p className="text-sm text-soft">{lock === "busy" ? "Cerrá el entrenamiento en la otra pestaña. Esta se habilitará automáticamente con los últimos datos guardados." : lock === "interrupted" ? "Detectamos un cambio externo. Tocá Continuar acá para volver a cargar los datos." : lock === "unsupported" ? "Abrí metele. en un navegador actualizado para editar el entrenamiento." : "Estamos verificando que no haya otra edición en curso."}</p>
      {lock === "interrupted" && <Button type="button" onClick={() => setAttempt((n) => n + 1)}>Continuar acá</Button>}
    </Card>
  );

  if (!draft)
    return (
      <>
      {lockNotice}
      <Card title="No hay entrenamiento en curso">
        <p className="text-soft">Elegí una <Link className="font-bold text-accent underline" to="/gym">rutina</Link> y tocá «Empezar entrenamiento».</p>
      </Card>
      </>
    );

  const update = (f: (d: Draft) => Draft) => {
    const current = draftRef.current;
    if (current && !current.pending && !inFlight.current && lease.current) persist(f(current));
  };
  const changeRest = (f: (r: Draft["rest"], stamp: number) => Draft["rest"]) => update((d) => {
    const stamp = Date.now();
    setNow(stamp);
    return { ...d, rest: f(d.rest, stamp) };
  });
  const setRest = (r: Draft["rest"]) => changeRest(() => r);
  const startRest = (sec: number) => { setMsg(null); changeRest((_, stamp) => ({ end: stamp + sec * 1000, paused: null })); };
  const shift = (sec: number) => changeRest((r, stamp) => r ? adjustRest(r, sec, stamp) : null);
  const togglePause = () => changeRest((r, stamp) => r ? toggleRestPause(r, stamp) : null);

  const exerciseIndex = Math.max(0, Math.min(currentView.index, draft.exercises.length - 1));
  const exercise = draft.exercises[exerciseIndex];
  const multiple = draft.exercises.length > 1;
  const selectExercise = (index: number, moveFocus = true) => {
    if (index < 0 || index >= draft.exercises.length) return;
    focusPanel.current = moveFocus;
    setView({ key: viewKey, index, overview: false, ordering: false });
  };
  const canOrder = lock === "owned" && !draft.pending && !saving;
  function moveExerciseBlock(index: number, direction: -1 | 1) {
    const current = draftRef.current;
    if (!canOrder || !current || current.pending || inFlight.current || !lease.current ||
      exerciseViewKey(current) !== viewKey || current.exercises !== draft?.exercises) return;
    const next = moveWorkoutBlock(current.exercises, index, direction);
    if (!next) return;
    const active = current.exercises[exerciseIndex]!;
    const moving = current.exercises[index]!;
    if (!persist({ ...current, exercises: next })) return;
    orderFocus.current = { index: next.indexOf(moving), direction };
    setView({ key: viewKey, index: next.indexOf(active), overview: true, ordering: true });
  }
  const total = draft.exercises.reduce((t, e) => t + e.sets.length, 0);
  const done = draft.exercises.reduce((t, e) => t + e.sets.filter((s) => s.done).length, 0);

  async function discardWorkout(pending: boolean) {
    const current = draftRef.current;
    const token = lease.current;
    if (!current || !token || inFlight.current || Boolean(current.pending) !== pending) return;
    const confirmed = await requestConfirm(pending
      ? { title: "¿Descartar el borrador?", description: "Los entrenamientos ya guardados no se borran.", confirmLabel: "Descartar", tone: "danger" }
      : { title: "¿Descartar entrenamiento?", description: "Vas a perder lo que registraste en esta sesión.", confirmLabel: "Descartar", tone: "danger" });
    if (!confirmed) return;
    const latest = draftRef.current;
    if (lease.current !== token || inFlight.current || !latest || latest.start !== current.start || latest.routineId !== current.routineId || Boolean(latest.pending) !== pending) return;
    if (persist(null)) navigate(pending ? "/gym/historial" : "/gym");
  }

  async function finish() {
    if (!draft || !lease.current || inFlight.current) return;
    const token = lease.current;
    const bad = invalid(draft.exercises);
    if (!draft.pending && bad) {
      selectExercise(draft.exercises.findIndex((ex) => invalid([ex]) !== null), false);
      return setMsg({ tone: "error", text: bad });
    }
    const exerciseNotes = toExerciseNotes(draft.exercises);
    const parsed = sessionSaveInput.safeParse(draft.pending ?? { ...(validRoutineOriginId(draft.routineId) ? { routineId: draft.routineId } : {}), ...(draft.planAssignment ? { planAssignment: draft.planAssignment } : {}), date: draft.date, name: draft.name, durationSec: Math.max(0, Math.min(86_400, Math.round((Date.now() - draft.start) / 1000))), cardio: draft.cardio.trim() || null, sets: toSets(draft.exercises), ...(exerciseNotes.length ? { exerciseNotes } : {}) });
    if (!parsed.success) return setMsg({ tone: "error", text: "Revisá los datos de la sesión: " + parsed.error.issues[0]?.message });
    const completionIssue = draft.pending ? null : workoutCompletionIssue(parsed.data);
    if (completionIssue) {
      const incomplete = parsed.data.sets[firstIncompleteMarkedSetIndex(parsed.data.sets)];
      if (incomplete) selectExercise(incomplete.exerciseOrder, false);
      return setMsg({ tone: "error", text: completionIssue });
    }
    if (!draft.pending) {
      if (!await requestConfirm({ title: "¿Finalizar entrenamiento?", description: "Se guardará la sesión en tu historial.", confirmLabel: "Guardar" })) return;
      const latest = draftRef.current;
      if (lease.current !== token || inFlight.current || !latest || latest.pending || latest.start !== draft.start || latest.routineId !== draft.routineId) return;
    }
    const pending = { ...draft, operationId: draft.operationId ?? crypto.randomUUID(), pending: parsed.data, rest: null };
    // Never send a new operation unless its exact request is recoverable after a reload.
    if (!persist(pending)) return;
    inFlight.current = true;
    setSaving(true);
    setSaveConflict(false);
    setMsg(null);
    try {
      const localDay = today();
      const wantsFeedback = !draft.pending && parsed.data.date === localDay && linkedLoadCandidates(parsed.data.sets).length > 0;
      const endpoint = wantsFeedback ? `/gym/sessions?recordDay=${encodeURIComponent(localDay)}` : "/gym/sessions";
      const result = await api<{ id: string; loadRecords?: unknown }>(endpoint, {
        method: "POST",
        body: JSON.stringify({ ...pending.pending, operationId: pending.operationId }),
      });
      if (typeof result?.id !== "string" || !result.id) throw new Error("No recibimos la confirmación del guardado.");
      // If the route/account changed, leave the durable receipt request for a safe retry.
      if (lease.current !== token) return;
      if (!persist(null)) return;
      const feedbackToken = wantsFeedback && today() === localDay
        ? queueRecordFeedback(userId, result.id, localDay, result.loadRecords, parsed.data.sets) : undefined;
      navigate(`/gym/resumen/${encodeURIComponent(result.id)}`, { replace: true, ...(feedbackToken ? { state: { recordFeedbackToken: feedbackToken } } : {}) });
    } catch (e) {
      if (lease.current !== token) return;
      if (e instanceof ApiError && e.status === 422 && e.code === "workout_plan_changed" && pending.pending.planAssignment !== undefined) {
        // The Worker checked the receipt and did not commit this operation.
        // Preserve the log; detach its scheduling authority only on consent.
        const withoutPlan = await requestConfirm({ title: "Cambió tu planificación", description: "Podés guardar este entrenamiento sin cambiar lo que te toca después.", confirmLabel: "Guardar aparte", tone: "normal" });
        if (lease.current !== token) return;
        if (withoutPlan) {
          const detached = { ...pending.pending };
          delete detached.planAssignment;
          if (persist({ ...pending, planAssignment: undefined, operationId: crypto.randomUUID(), pending: detached })) setMsg({ tone: "info", text: "Tocá Reintentar guardado para guardar el entrenamiento." });
        } else setMsg({ tone: "error", text: "No perdimos tu entrenamiento. Sigue pendiente." });
        return;
      }
      if (e instanceof ApiError && e.status === 422 && e.code === "workout_routine_invalid" && pending.pending.routineId !== undefined) {
        // Replay was checked before origin validation: this operation did not
        // create a workout. Only explicit consent may remove its association.
        const withoutLink = await requestConfirm({ title: "No encontramos la rutina", description: "Podés recuperar el entrenamiento sin asociarlo a una rutina.", confirmLabel: "Desvincular", tone: "normal" });
        if (lease.current !== token) return;
        if (withoutLink) {
          const unlinked = { ...pending.pending };
          delete unlinked.routineId;
          delete unlinked.planAssignment;
          if (persist({ ...pending, planAssignment: undefined, operationId: crypto.randomUUID(), pending: unlinked })) setMsg({ tone: "info", text: "Tocá Reintentar guardado para guardar el entrenamiento." });
        } else setMsg({ tone: "error", text: "Tu entrenamiento sigue guardado en este dispositivo. Podés volver a intentar." });
        return;
      }
      if (e instanceof ApiError && e.status === 422 && e.code === "workout_completion_required") {
        // The Worker checked the receipt first and confirmed it did not commit this operation.
        // An older pending request can now be corrected, while network errors still retain the exact payload.
        if (persist({ ...pending, pending: undefined, operationId: crypto.randomUUID() })) setMsg({ tone: "error", text: e.message });
        return;
      }
      const conflict = e instanceof ApiError && (e.code === "workout_save_conflict" || e.code === "workout_save_deleted");
      setSaveConflict(conflict);
      setMsg({ tone: "error", text: conflict
        ? e.message + " Podés revisar tu historial sin perder este borrador."
        : (e as Error).message + " Tu entrenamiento queda pendiente. Volvé a intentar cuando tengas conexión." });
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return (
    <>
      {confirmation}
      {lockNotice}
      <div ref={header} className="gym-train-header sticky top-0 z-10 -mx-4 grid min-w-0 gap-1.5 border-b border-line bg-night/95 px-4 py-2 backdrop-blur">
        <div className="flex min-w-0 items-center gap-2">
          <h1 className="min-w-0 flex-1 truncate text-base font-extrabold sm:text-lg">{draft.name}</h1>
          <p className="shrink-0 text-right leading-tight tabular-nums"><span className="block text-xs text-soft">Sesión</span><span className="text-sm font-bold">{clock((now - draft.start) / 1000)}</span></p>
          <button type="button" className="min-h-11 shrink-0 rounded-xl bg-accent px-3 text-sm font-bold text-night transition-colors hover:bg-accent-hi disabled:opacity-50"
            aria-label={saving ? "Guardando…" : draft.pending ? "Reintentar guardado" : "Finalizar y guardar"}
            disabled={saving || lock !== "owned"} onClick={finish}>
            {saving ? "Guardando…" : draft.pending ? "Reintentar" : "Finalizar"}
          </button>
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-label="Series hechas" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
          <div className="metele-motion-progress h-full bg-accent" style={{ width: `${total ? (100 * done) / total : 0}%` }} />
        </div>
        <fieldset disabled={lock !== "owned" || saving || Boolean(draft.pending)} aria-label="Descanso" className="min-w-0">
          {rest ? (
            <div className="grid min-w-0 grid-cols-4 items-center gap-1 min-[350px]:grid-cols-[minmax(4.25rem,1fr)_repeat(4,minmax(0,1fr))]">
              <div className="col-span-4 flex min-w-0 items-center justify-between gap-1 min-[350px]:col-span-1 min-[350px]:flex-col min-[350px]:items-start min-[350px]:gap-0">
                <span className="text-xs leading-tight text-soft">{rest.paused !== null ? "En pausa" : "Descanso"}</span>
                <span className="text-lg leading-tight font-extrabold text-accent tabular-nums" aria-live="off">{clock(left)}</span>
              </div>
              <button type="button" className="gym-rest-control" onClick={togglePause}>{rest.paused !== null ? "Seguir" : "Pausar"}</button>
              <button type="button" className="gym-rest-control" onClick={() => shift(-15)}>−15 s</button>
              <button type="button" className="gym-rest-control" onClick={() => shift(30)}>+30 s</button>
              <button type="button" className="gym-rest-control" onClick={() => setRest(null)}>Omitir</button>
            </div>
          ) : (
            <div className="grid min-w-0 grid-cols-5 items-center gap-1 min-[375px]:grid-cols-[auto_repeat(5,minmax(0,1fr))]">
              <span className="col-span-5 pr-1 text-xs font-bold text-soft min-[375px]:col-span-1">Descanso</span>
              {PRESETS.map((s) => <button key={s} type="button" className="gym-rest-control" aria-label={`Descanso de ${fmtRest(s)}`} onClick={() => startRest(s)}>{s < 60 ? `${s}s` : clock(s).replace(/^0/, "")}</button>)}
            </div>
          )}
        </fieldset>
      </div>
      {msg && <div ref={message}><Status tone={msg.tone}>{msg.text}</Status></div>}

      {draft.pending && <Status>El guardado está pendiente de confirmación. Reintentá para recuperar el resultado sin duplicar el entrenamiento.</Status>}
      {saveConflict && (
        <Card title="Revisá el guardado">
          <p className="mb-3 text-sm text-soft">El servidor confirmó un conflicto. Tu borrador sigue en este dispositivo. Revisá el historial antes de descartarlo.</p>
          <div className="grid gap-2">
            <Link to="/gym/historial" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-line px-4 font-bold">Ver historial</Link>
            <Button variant="ghost" type="button" disabled={lock !== "owned" || saving} onClick={() => void discardWorkout(true)}>Descartar borrador pendiente</Button>
          </div>
        </Card>
      )}
      {multiple && (
        <section aria-label="Rutina en curso" className="min-w-0 rounded-card border border-line bg-card px-4 py-3">
          <div className="flex min-w-0 items-center justify-between gap-2">
            <p className="text-sm font-bold text-soft tabular-nums">Ejercicio {exerciseIndex + 1} de {draft.exercises.length}</p>
            <Button variant="ghost" type="button" aria-expanded={currentView.overview} aria-controls="gym-exercise-list" onClick={() => setView({ ...currentView, key: viewKey, index: exerciseIndex, overview: !currentView.overview, ordering: false })}>
              {currentView.overview ? "Ocultar rutina" : "Ver rutina"}
            </Button>
          </div>
          <div id="gym-exercise-list" className="metele-motion-collapse min-w-0" data-open={currentView.overview} inert={!currentView.overview}>
            <div className="min-h-0 min-w-0 overflow-hidden">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 pt-2">
                <Button variant="ghost" type="button" disabled={!canOrder} aria-pressed={currentView.ordering}
                  onClick={() => setView({ ...currentView, ordering: !currentView.ordering })}>{currentView.ordering ? "Pronto" : "Ordenar ejercicios"}</Button>
              </div>
              {currentView.ordering && <p className="pb-2 text-xs text-soft">Mové los ejercicios que todavía no empezaste. Las superseries se mueven juntas.</p>}
              <ul ref={orderList} className="grid gap-2 pt-1">
                {draft.exercises.map((ex, i) => {
                  const completed = ex.sets.filter((s) => s.done).length;
                  const block = currentView.ordering ? workoutBlockAt(draft.exercises, i) : null;
                  const controls = currentView.ordering && block?.start === i;
                  const name = block && block.end > i ? `superserie ${ex.group?.trim()} (${ex.name})` : ex.name;
                  return <li key={i} className="flex min-w-0 items-center gap-1.5">
                    <button data-exercise type="button" aria-current={i === exerciseIndex ? "step" : undefined} onClick={() => selectExercise(i)} className={`flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${i === exerciseIndex ? "border-accent bg-night text-accent" : "border-line text-ink hover:bg-line"}`}>
                      <span className="grid min-w-0 gap-0.5"><span className="break-words font-bold">{ex.name}</span>{currentView.ordering && ex.group?.trim() && <span className="break-words text-xs text-soft">Superserie {ex.group.trim()}</span>}</span>
                      <span className="shrink-0 text-xs text-soft tabular-nums">{completed}/{ex.sets.length}</span>
                    </button>
                    {controls && <div className="flex shrink-0 rounded-lg border border-line bg-night">
                      {([-1, 1] as const).map(direction => <button type="button" key={direction} data-move={direction}
                        aria-label={`${direction === -1 ? "Subir" : "Bajar"} ${name}`} disabled={!canOrder || moveWorkoutBlock(draft.exercises, i, direction) === null}
                        className="flex size-11 items-center justify-center rounded-lg text-xl text-accent hover:bg-line disabled:text-soft/40 disabled:hover:bg-transparent"
                        onClick={() => moveExerciseBlock(i, direction)}>{direction === -1 ? "↑" : "↓"}</button>)}
                    </div>}
                  </li>;
                })}
              </ul>
            </div>
          </div>
        </section>
      )}
      {exercise && (
        <section key={`${viewKey}:${exerciseIndex}`} ref={panel} tabIndex={-1} aria-label={`Ejercicio activo: ${exercise.name}`} className="metele-motion-enter min-w-0 rounded-card">
          <fieldset disabled={Boolean(draft.pending) || saving || lock !== "owned"} className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)]">
            <ExerciseEditor
              ex={exercise}
              index={exerciseIndex}
              showGuide
              showSessionNote
              replacementMode={draftReplacementMode(draft.exercises, exerciseIndex)}
              onReplace={(choice) => {
                const current = draftRef.current;
                const previous = current?.exercises[exerciseIndex];
                if (!current || !previous || current.pending || inFlight.current || !lease.current ||
                    exerciseViewKey(current) !== viewKey || previous !== exercise) return false;
                const next = replaceWorkoutExercise(current.exercises, exerciseIndex, choice);
                if (!next || !persist({ ...current, exercises: next.exercises })) return false;
                if (next.activeIndex !== exerciseIndex) {
                  focusPanel.current = true;
                  setView({ key: viewKey, index: next.activeIndex, overview: false, ordering: false });
                }
                return true;
              }}
              onApplyWarmups={(suggestions) => {
                const current = draftRef.current;
                const previous = current?.exercises[exerciseIndex];
                if (!current || !previous || current.pending || inFlight.current || !lease.current ||
                    exerciseViewKey(current) !== viewKey || previous !== exercise) return false;
                const next = applyDraftWarmups(previous, suggestions);
                return next !== null && persist({ ...current, exercises: current.exercises.map((x, j) => j === exerciseIndex ? next : x) });
              }}
              last={last ? (last[exercise.exerciseId?`id:${exercise.exerciseId}`:`name:${exercise.name}`] ?? null) : undefined}
              lastMeasured={previousMeasurement(exercise)}
              onChange={(e) => update((d) => {
                const sec = restAfterExerciseChange(d.exercises, exerciseIndex, e);
                const stamp = Date.now();
                if (sec !== null) { setMsg(null); setNow(stamp); }
                return {
                  ...d,
                  exercises: d.exercises.map((x, j) => (j === exerciseIndex ? e : x)),
                  rest: sec === null ? d.rest : { end: stamp + sec * 1000, paused: null },
                };
              })}
            />
          </fieldset>
        </section>
      )}
      {multiple && (
        <nav aria-label="Cambiar ejercicio" className="grid min-w-0 grid-cols-2 gap-2">
          <Button variant="ghost" type="button" className="px-2" disabled={exerciseIndex === 0} onClick={() => selectExercise(exerciseIndex - 1)}>← Anterior</Button>
          <Button variant="ghost" type="button" className="px-2" disabled={exerciseIndex === draft.exercises.length - 1} onClick={() => selectExercise(exerciseIndex + 1)}>Siguiente →</Button>
        </nav>
      )}
      <fieldset disabled={Boolean(draft.pending) || saving || lock !== "owned"} className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      <Card title="Cardio y cierre">
        <p className="mb-3 text-sm text-soft">Pautado: {draft.cardioPlan ?? "sin cardio para esta rutina."}</p>
        <label htmlFor="gym-cardio" className="grid gap-1.5 text-sm text-soft">
          Cardio realizado (opcional)
          <textarea id="gym-cardio" rows={2} className={`${inputCls} px-3 py-2`} placeholder="Ej.: 25 min cinta, 5 km/h, pendiente 4 %" value={draft.cardio} onChange={(e) => update((d) => ({ ...d, cardio: e.target.value }))} />
        </label>
        <p className="mt-3 text-sm text-soft tabular-nums">{done}/{total} series hechas.</p>
      </Card>
      </fieldset>
      <Card>
        <div className="grid min-w-0 grid-cols-1 gap-2 sm:flex sm:flex-wrap">
          
          <Button className="w-full sm:w-auto" variant="ghost" type="button" disabled={saving || Boolean(draft.pending) || lock !== "owned"} onClick={() => void discardWorkout(false)}>Descartar</Button>
        </div>
      </Card>
    </>
  );
}
