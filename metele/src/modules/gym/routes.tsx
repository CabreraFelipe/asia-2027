import { MEASUREMENT_LABELS, MEASUREMENT_MODES, type MeasurementMode } from "../../../shared/gym-measurements";
import { useEffect, useRef, useState } from "react";
import { Link, type RouteObject, useNavigate, useParams, useSearchParams } from "react-router";
import type { PlanAssignment } from "../../../shared/gym-plan";
import { GENERAL_EXERCISES, generalExerciseFor, generalExerciseSearchText, matchesExerciseText, matchesGeneralExercise } from "../../../shared/gym-reference-library";
import { GeneralExerciseImage, ReferenceLibrary } from "./reference-library";
import { ExerciseGuide, type CatalogExercise as Exercise } from "./guide";
import { useAccountApi, useAccountId } from "../../account";
import { useConfirmDialog } from "../../confirm-dialog";
import { Button, Card, Field, Status } from "../../ui";
import { AppIcon } from "../../icons";
import { useArrowProtection } from "../../account-navigation";
import { EditSession, GymHistory } from "./history";
import { WorkoutSummary } from "./summary";
import { draftFromRoutine, draftLockName, fmtRest, type Item, isDraftStorageKey, loadDraft, type Routine, sameDraft, saveDraft, today } from "./model";
import { inputCls, Train } from "./train";
import { GymPerformance } from "./performance";
import { PlateCalc } from "./plate-calculator";
import { GymPlanning, PLAN_PATH, type PlanOverview, PlanWeek, planModeLabel, useLocalGymDay, usePlanToday } from "./planning";

const linkCls = "inline-flex min-h-11 items-center justify-center rounded-xl border border-line px-4 font-bold hover:bg-line";
const primaryCls = "inline-flex min-h-11 items-center justify-center rounded-xl bg-accent px-4 font-bold text-night hover:bg-accent-hi";

function useLoad<T>(path: string | null) {
  const api = useAccountApi();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    api<T>(path, { signal: controller.signal }).then((value) => { if (!controller.signal.aborted) setData(value); }, (e) => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [path, api]);
  return { data, error, setData };
}

function GymHome() {
  const userId = useAccountId();
  const api = useAccountApi();
  const navigate = useNavigate();
  const day = useLocalGymDay();
  const planState = usePlanToday(day);
  const data = planState.routines, error = planState.routineError;
  const plan = planState.data?.plan;
  const projection = planState.data?.today;
  const [draft, setDraft] = useState(() => loadDraft(userId));
  const [starting, setStarting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const startLock = useRef(false), live = useRef(true);
  useArrowProtection(starting ? "busy" : null);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  useEffect(() => {
    const refresh = (event: StorageEvent) => { if (isDraftStorageKey(userId, event.key)) setDraft(loadDraft(userId)); };
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [userId]);
  const total = draft?.exercises.reduce((n, ex) => n + ex.sets.length, 0) ?? 0;
  const done = draft?.exercises.reduce((n, ex) => n + ex.sets.filter(s => s.done).length, 0) ?? 0;
  const routines = data?.routines ?? [];
  const assignment = projection?.status === "ready" ? projection.assignment : null;
  const scheduled = assignment ? routines.find(r => r.id === assignment.routineId) : undefined;
  const next = plan?.mode === "order" ? routines.find(r => r.id === plan.routineIds[plan.cursor % plan.routineIds.length]) : undefined;
  const manual = <Link to="/gym/rutinas?elegir=1" className="flex min-h-11 items-center justify-center gap-1 rounded-xl text-sm font-bold text-soft hover:bg-line">Elegir otra rutina<AppIcon name="chevron-right" className="size-4" /></Link>;

  async function startPlanned(token: PlanAssignment) {
    if (startLock.current) return;
    if (!navigator.locks) { setMessage("Abrí metele. en un navegador actualizado para iniciar un entrenamiento seguro."); return; }
    startLock.current = true; setStarting(true); setMessage(null);
    try {
      const outcome = await navigator.locks.request(draftLockName(userId), { ifAvailable: true }, async held => {
        if (!held) return "busy";
        if (!live.current) return "cancel";
        // Never discard or replace a draft from the suggested workout.
        if (loadDraft(userId)) return "open";
        if (today() !== token.day) return "changed";
        const [fresh, routine] = await Promise.all([
          api<PlanOverview>("/gym/plan?day=" + token.day),
          api<Routine>("/gym/routines/" + encodeURIComponent(token.routineId)),
        ]);
        if (!live.current) return "cancel";
        const current = fresh.today;
        if (today() !== token.day || current.status !== "ready" || current.assignment.revision !== token.revision ||
            current.assignment.routineId !== token.routineId || current.assignment.cursor !== token.cursor ||
            routine.id !== token.routineId || routine.archived || !routine.items.length) return "changed";
        if (loadDraft(userId)) return "open";
        return saveDraft(userId, draftFromRoutine(routine, token)) ? "open" : "error";
      });
      if (!live.current) return;
      if (outcome === "open") navigate("/gym/entrenar");
      else if (outcome === "busy") setMessage("Hay un entrenamiento abierto en otra pestaña. Cerralo ahí antes de empezar otro.");
      else if (outcome === "changed") { setMessage("Cambió lo que te toca. Revisá tu planificación."); planState.reload(); }
      else if (outcome === "error") setMessage("No pudimos guardar el entrenamiento en este dispositivo.");
    } catch (e) {
      if (live.current) { setMessage((e as Error).message || "No pudimos empezar el entrenamiento."); planState.reload(); }
    } finally { startLock.current = false; if (live.current) setStarting(false); }
  }

  return (
    <>
      <h1 className="text-2xl font-extrabold sm:text-3xl">Gym</h1>
      <section aria-labelledby="gym-today" className="grid min-w-0 gap-3 rounded-card border border-accent bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="gym-today" className="text-base font-extrabold text-accent">Hoy</h2>
          <span className="text-xs text-soft capitalize">{new Date(day + "T12:00:00").toLocaleDateString("es-UY", { weekday: "long", day: "numeric", month: "short" })}</span>
        </div>
        {draft ? <>
          <p className="text-sm font-bold text-soft">{draft.pending ? "Guardado pendiente" : "Entrenamiento en curso"}</p>
          <p className="min-w-0 break-words text-xl font-extrabold">{draft.name}</p>
          {!draft.pending && total > 0 && <div className="grid gap-2">
            <p className="text-sm text-soft">{done} de {total} series marcadas</p>
            <div className="h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-label="Series marcadas" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
              <div className="metele-motion-progress h-full bg-accent" style={{ width: `${100 * done / total}%` }} />
            </div>
          </div>}
          <Link to="/gym/entrenar" className={`${primaryCls} w-full gap-2`}><AppIcon name="play" />{draft.pending ? "Revisar guardado" : "Seguir entrenando"}</Link>
        </> : planState.error ? <>
          <p className="text-xl font-extrabold">No pudimos cargar tu planificación</p>
          <Status tone="error">{planState.error}</Status>
          <Button variant="ghost" onClick={planState.reload}>Reintentar</Button>
          {manual}
        </> : !projection ? <Status>Cargando tu entrenamiento de hoy…</Status>
        : projection.status === "ready" && scheduled && assignment ? <>
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-night text-accent"><AppIcon name="dumbbell" className="size-7" /></span>
            <div className="grid min-w-0 flex-1 gap-1">
              <p className="text-xs font-bold text-soft">{plan?.mode === "order" ? `Rutina ${plan.cursor % plan.routineIds.length + 1} de ${plan.routineIds.length}` : "Te toca entrenar"}</p>
              <p className="min-w-0 break-words text-xl font-extrabold">{scheduled.name}</p>
              <p className="text-sm text-soft">{scheduled.items.length} {scheduled.items.length === 1 ? "ejercicio" : "ejercicios"}{scheduled.cardio ? " · Incluye cardio" : ""}</p>
            </div>
          </div>
          {plan?.mode === "days" && data && <PlanWeek plan={plan} day={day} routines={routines} completed={false} />}
          <Button onClick={() => void startPlanned(assignment)} disabled={starting || !scheduled.items.length} className="flex w-full items-center justify-center gap-2"><AppIcon name="play" />{starting ? "Preparando…" : "Empezar entrenamiento"}</Button>
          {manual}
        </> : projection.status === "review" || (projection.status === "ready" && data && !scheduled) ? <>
          <p className="text-xl font-extrabold">Revisá tu planificación</p>
          <p className="text-sm text-soft">La rutina que te toca ya no está disponible.</p>
          <Link to={PLAN_PATH} className={`${primaryCls} w-full gap-2`}><AppIcon name="calendar" />Editar planificación</Link>
          {manual}
        </> : projection.status === "done" || projection.status === "rest" ? <>
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-night text-accent"><AppIcon name={projection.status === "done" ? "check" : "rest"} className="size-7" /></span>
            <div className="min-w-0 flex-1"><p className="text-xl font-extrabold">{projection.status === "done" ? "¡Entrenamiento de hoy listo!" : "Hoy descansás"}</p>
              {projection.status === "done" && next && <p className="mt-1 break-words text-sm text-soft">La próxima vez: {next.name}</p>}</div>
          </div>
          {plan?.mode === "days" && data && <PlanWeek plan={plan} day={day} routines={routines} completed={projection.status === "done"} />}
          {manual}
        </> : projection.status === "setup" && data && routines.length > 0 ? <>
          <p className="text-xl font-extrabold">¿Qué entrenás hoy?</p>
          <Link to="/gym/rutinas?elegir=1" className={`${primaryCls} w-full gap-2`}><AppIcon name="play" />Elegir rutina</Link>
        </> : projection.status === "setup" && data ? <>
          <p className="text-xl font-extrabold">Todavía no tenés rutinas</p>
          <Link to="/gym/rutina/nueva" className={`${primaryCls} w-full gap-2`}><AppIcon name="plus" />Crear mi primera rutina</Link>
        </> : error ? <><Status tone="error">{error}</Status><Button variant="ghost" onClick={planState.reload}>Reintentar</Button></> : <Status>Cargando tus rutinas…</Status>}
        {message && <Status tone="error">{message}</Status>}
      </section>
      <nav aria-label="Mi entrenamiento" className="grid min-w-0 gap-2">
        <Link to={PLAN_PATH} className="flex min-h-16 min-w-0 items-center gap-3 rounded-card border border-line bg-card p-3 hover:border-accent">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-night text-accent"><AppIcon name="calendar" /></span>
          <span className="min-w-0 flex-1"><span className="block font-extrabold">Mi planificación</span><span className="block text-sm text-soft">{plan ? planModeLabel(plan.mode) : "Organizá tus entrenamientos"}</span></span>
          <AppIcon name="chevron-right" className="shrink-0 text-soft" />
        </Link>
        <Link to="/gym/rutinas" className="flex min-h-16 min-w-0 items-center gap-3 rounded-card border border-line bg-card p-3 hover:border-accent">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-night text-accent"><AppIcon name="list" /></span>
          <span className="min-w-0 flex-1"><span className="block font-extrabold">Mis rutinas</span>{data && <span className="block text-sm text-soft">{routines.length} {routines.length === 1 ? "rutina" : "rutinas"}</span>}</span>
          <AppIcon name="chevron-right" className="shrink-0 text-soft" />
        </Link>
        <Link to="/gym/rendimiento" className="flex min-h-16 min-w-0 items-center gap-3 rounded-card border border-line bg-card p-3 hover:border-accent">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-night text-accent"><AppIcon name="chart" /></span>
          <span className="min-w-0 flex-1 font-extrabold">Rendimiento</span>
          <AppIcon name="chevron-right" className="shrink-0 text-soft" />
        </Link>
        <Link to="/gym/historial" className="flex min-h-16 min-w-0 items-center gap-3 rounded-card border border-line bg-card p-3 hover:border-accent">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-night text-accent"><AppIcon name="history" /></span>
          <span className="min-w-0 flex-1 font-extrabold">Historial de entrenamientos</span>
          <AppIcon name="chevron-right" className="shrink-0 text-soft" />
        </Link>
      </nav>
      <section aria-labelledby="gym-tools" className="grid gap-2">
        <h2 id="gym-tools" className="text-base font-bold text-soft">Herramientas</h2>
        <nav aria-label="Herramientas de gym" className="grid grid-cols-2 gap-2">
          <Link to="/gym/ejercicios" className="flex min-h-14 min-w-0 items-center justify-center gap-2 rounded-xl border border-line bg-card px-2 text-sm font-bold hover:bg-line"><AppIcon name="dumbbell" className="shrink-0 text-accent" />Ejercicios</Link>
          <Link to="/gym/discos" className="flex min-h-14 min-w-0 items-center justify-center gap-2 rounded-xl border border-line bg-card px-2 text-sm font-bold hover:bg-line"><AppIcon name="plates" className="shrink-0 text-accent" />Discos</Link>
        </nav>
      </section>
    </>
  );
}

function RoutineList() {
  const { data, error } = useLoad<{ routines: Routine[] }>("/gym/routines");
  const [params] = useSearchParams();
  const choosing = params.get("elegir") === "1";
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold sm:text-3xl">{choosing ? "Elegí una rutina" : "Mis rutinas"}</h1>
        {data && data.routines.length > 0 && !choosing && <Link to="/gym/rutina/nueva" className={`${linkCls} gap-1 text-sm text-accent`}><AppIcon name="plus" />Nueva rutina</Link>}
      </div>
      {error && <Status tone="error">{error}</Status>}
      {!data && !error && <Status>Cargando tus rutinas…</Status>}
      {data && data.routines.length === 0 && <Card title="Todavía no tenés rutinas">
        <Link to="/gym/rutina/nueva" className={`${primaryCls} w-full sm:w-auto`}>Crear mi primera rutina</Link>
      </Card>}
      {data && data.routines.length > 0 && <ul className="grid min-w-0 gap-3 sm:grid-cols-2">
        {data.routines.map(r => <li key={r.id} className="grid min-w-0 rounded-card border border-line bg-card hover:border-accent">
          <Link to={`/gym/rutina/${r.id}`} className="grid min-w-0 gap-2 p-4">
            <span className="flex min-w-0 items-start justify-between gap-2">
              <span className="min-w-0 break-words font-extrabold">{r.name}</span><AppIcon name="chevron-right" className="shrink-0 text-accent" />
            </span>
            <span className="text-sm text-soft">{r.items.length} {r.items.length === 1 ? "ejercicio" : "ejercicios"}{r.cardio ? " · Incluye cardio" : ""}</span>
          </Link>
          {!choosing && r.source !== "original" && <Link to={`/gym/rutina/${r.id}/editar`} aria-label={`Editar ${r.name}`} className="flex min-h-11 items-center gap-2 border-t border-line px-4 text-sm font-bold text-accent hover:bg-night"><AppIcon name="edit" />Editar</Link>}
        </li>)}
      </ul>}
      {choosing && data && data.routines.length > 0 && <Link to="/gym/rutinas" className={linkCls}>Administrar mis rutinas</Link>}
    </>
  );
}

function RoutineDetail() {
  const { id } = useParams();
  return <RoutineDetailContent key={id} id={id!} />;
}

function RoutineDetailContent({ id }: { id: string }) {
  const userId = useAccountId();
  const api = useAccountApi();
  const { requestConfirm, confirmation } = useConfirmDialog();
  const navigate = useNavigate();
  const { data: r, error } = useLoad<Routine>(`/gym/routines/${id}`);
  const [msg, setMsg] = useState<string | null>(null);

  if (error) return <Status tone="error">{error}</Status>;
  if (!r) return <Status>Cargando la rutina…</Status>;
  const original = r.source === "original";

  async function start() {
    if (!r) return;
    if (!navigator.locks) { setMsg("Abrí metele. en un navegador actualizado para iniciar un entrenamiento seguro."); return; }
    try {
      const outcome = await navigator.locks.request(draftLockName(userId), { ifAvailable: true }, async (held) => {
        if (!held) return "busy";
        const current = loadDraft(userId);
        if (current?.pending) return "open";
        if (current && !await requestConfirm({ title: "¿Empezar otro entrenamiento?", description: `Vas a descartar «${current.name}» y empezar «${r.name}».`, confirmLabel: "Empezar otro", tone: "danger" })) return "cancel";
        if (!sameDraft(current, loadDraft(userId))) return "busy";
        return saveDraft(userId, draftFromRoutine(r)) ? "open" : "error";
      });
      if (outcome === "open") navigate("/gym/entrenar");
      else if (outcome === "busy") setMsg("Hay un entrenamiento abierto en otra pestaña. Cerralo ahí antes de empezar otro.");
      else if (outcome === "error") setMsg("No pudimos guardar el entrenamiento en este dispositivo. Liberá espacio e intentá de nuevo.");
    } catch { setMsg("No se pudo activar la edición segura. Volvé a intentar."); }
  }
  const act = (path: string, then: (x: { id?: string }) => void) => async () => {
    try { then(await api<{ id?: string }>(path, { method: "POST" })); } catch (e) { setMsg((e as Error).message); }
  };

  return (
    <>
      {confirmation}
      <h1 className="text-3xl font-extrabold">{r.name}</h1>
      <p className="text-soft">{r.cardio ? `Cardio: ${r.cardio}` : "Sin cardio pautado"}</p>
      <Button type="button" onClick={start} disabled={!r.items.length}>Empezar entrenamiento</Button>
      <Card title={`Ejercicios · ${r.items.length}`}>
        <ol className="divide-y divide-line">
          {r.items.map((it, i) => (
            <li key={i} className="py-2">
              <p className="font-bold">{i + 1}. {it.exerciseName}{it.group && <span className="ml-2 rounded-full bg-line px-2 py-0.5 text-xs">Superserie {it.group}</span>}</p>
              <p className="text-sm text-soft">{it.tracking ? `${it.sets} ${it.sets === 1 ? "serie" : "series"} · ${it.reps ? it.reps + " · " : ""}${MEASUREMENT_LABELS[it.tracking]}` : `${it.sets} × ${it.reps ?? "—"}`} · descanso {fmtRest(it.restSec)}</p>
              {it.note && <p className="text-sm text-soft">{it.note}</p>}
            </li>
          ))}
        </ol>
      </Card>
      {msg && <Status tone="error">{msg}</Status>}
      <div className="flex flex-wrap gap-2">
        {!original && <Link to={`/gym/rutina/${r.id}/editar`} className={linkCls}>Editar</Link>}
        <Button variant="ghost" type="button" onClick={act(`/gym/routines/${r.id}/duplicate`, (x) => navigate(`/gym/rutina/${x.id}/editar`))}>Duplicar</Button>
        {!original && (
          <Button variant="ghost" type="button" onClick={async () => {
            if (await requestConfirm({ title: "¿Archivar esta rutina?", description: `«${r.name}» deja de aparecer en la lista. Tus sesiones se mantienen.`, confirmLabel: "Archivar", tone: "danger" })) await act(`/gym/routines/${r.id}/archive`, () => navigate("/gym/rutinas"))();
          }}>
            Archivar
          </Button>
        )}
      </div>
      {original && <p className="text-sm text-soft">Es una rutina original: no se puede cambiar. Duplicala para armar tu versión.</p>}
    </>
  );
}

type ItemForm = { exerciseName: string; exerciseId: string | null; tracking: MeasurementMode | null; sets: string; reps: string; restSec: string; group: string; note: string };
const toForm = (it: Item): ItemForm => ({ exerciseName: it.exerciseName, exerciseId: it.exerciseId??null, tracking: it.tracking??null, sets: String(it.sets), reps: it.reps ?? "", restSec: it.restSec === null ? "" : String(it.restSec), group: it.group ?? "", note: it.note ?? "" });
const blankItem = (): ItemForm => ({ exerciseName: "", exerciseId: null, tracking: null, sets: "3", reps: "8–12", restSec: "90", group: "", note: "" });
const orNull = (s: string) => s.trim() || null;

// Personal choices keep catalog identity. General references and free text
// remain usable directly in a routine without creating a personal record.
function RoutineExerciseField({index,item,catalog,onChange}:{index:number;item:ItemForm;catalog:Exercise[];onChange:(patch:Partial<ItemForm>)=>void}) {
  const [open,setOpen]=useState(false);
  const [query,setQuery]=useState("");
  const matches=catalog.filter(x=>{
    const reference=generalExerciseFor(x.name);
    return matchesExerciseText([x.name,...(x.muscles??[]),reference?generalExerciseSearchText(reference):""].join(" "),query);
  });
  // A saved equivalent takes precedence; distinct personal records still remain selectable.
  const savedKeys=new Set(matches.flatMap(x=>{const ref=generalExerciseFor(x.name);return ref?[ref.key]:[];}));
  const general=GENERAL_EXERCISES.filter(x=>!savedKeys.has(x.key)&&matchesGeneralExercise(x,query));
  const linked=catalog.find(x=>x.id===item.exerciseId);
  const choose=(exerciseName:string,exerciseId:string|null,tracking:MeasurementMode|null)=>{
    const patch:Partial<ItemForm>={exerciseName,exerciseId,tracking};
    if(tracking!==item.tracking)patch.reps=tracking?"":"8–12";
    onChange(patch);setOpen(false);
  };
  return <div className="grid gap-2 min-w-0">
    <Field id={`it-${index}-name`} label="Ejercicio" placeholder="Buscá o escribí un nombre" required maxLength={200} autoComplete="off" value={item.exerciseName} onChange={e=>{
      onChange({exerciseName:e.target.value,exerciseId:null});setQuery(e.target.value);setOpen(true);
    }} />
    <div className="flex flex-wrap items-center justify-between gap-2">
      {item.exerciseId&&<span className="text-sm text-soft">De mis ejercicios{linked?.muscles?.length?` · ${linked.muscles.join(", ")}`:""}</span>}
      <Button type="button" variant="ghost" className="px-3 text-sm" aria-expanded={open} aria-controls={open?`exercise-options-${index}`:undefined} onClick={()=>{setOpen(!open);setQuery("");}}><AppIcon name={open?"chevron-up":"chevron-down"} />{open?"Cerrar lista":item.exerciseName?"Cambiar ejercicio":"Elegir ejercicio"}</Button>
      {item.exerciseId&&<Button type="button" variant="ghost" className="px-3 text-sm" onClick={()=>{onChange({exerciseId:null});setOpen(false);}}>Usar solo el nombre</Button>}
    </div>
    {open&&<div className="max-h-72 overflow-y-auto rounded-xl border border-line bg-night" id={`exercise-options-${index}`}>
      {!!general.length&&<section aria-label="Biblioteca Metele">
        <h3 className="px-3 py-2 text-xs font-bold text-soft">Biblioteca Metele</h3>
        {general.slice(0,12).map(entry=><button type="button" key={entry.key} aria-label={entry.name} className="flex w-full min-h-11 min-w-0 items-center gap-3 border-t border-line px-3 py-2 text-left hover:bg-line" onClick={()=>choose(entry.name,null,entry.tracking??null)}>
          <span className="size-12 shrink-0"><GeneralExerciseImage entry={entry} /></span>
          <span className="grid min-w-0 flex-1 gap-0.5"><span className="break-words font-bold">{entry.name}</span><span className="break-words text-xs text-soft">{entry.muscles.join(", ")}{entry.tracking?` · ${MEASUREMENT_LABELS[entry.tracking]}`:""}</span></span>
        </button>)}
        {general.length>12&&<p className="p-3 text-sm text-soft">Escribí para filtrar más ejercicios.</p>}
      </section>}
      {!!matches.length&&<section aria-label="Mis ejercicios">
        <h3 className="px-3 py-2 text-xs font-bold text-soft">Mis ejercicios</h3>
        {matches.slice(0,30).map(x=><button type="button" key={x.id} className="grid w-full min-h-11 gap-1 border-t border-line px-3 py-2 text-left hover:bg-line" onClick={()=>{const ref=generalExerciseFor(x.name);choose(x.name,x.id,ref?ref.tracking??null:item.tracking);}}>
          <span className="break-words font-bold">{x.name}</span>
          <span className="break-words text-xs text-soft">{[x.muscles?.join(", "),x.technique?.slice(0,100),x.own?"Personalizado":"Importado"].filter(Boolean).join(" · ")}</span>
        </button>)}
      </section>}
      {!matches.length&&!general.length&&<p className="p-3 text-sm text-soft">No encontramos ejercicios. Podés escribir el nombre.</p>}
      {matches.length>30&&<p className="p-3 text-sm text-soft">Escribí para filtrar más opciones.</p>}
    </div>}
  </div>;
}

function RoutineForm() {
  const api = useAccountApi();
  const { id } = useParams();
  const navigate = useNavigate();
  const existing = useLoad<Routine>(id ? `/gym/routines/${id}` : null);
  const catalog = useLoad<{ exercises: Exercise[] }>("/gym/exercises");
  const [form, setForm] = useState<{ name: string; cardio: string; items: ItemForm[] } | null>(id ? null : { name: "", cardio: "", items: [blankItem()] });
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const initial = id ? existing.data ? { name: existing.data.name, cardio: existing.data.cardio ?? "", items: existing.data.items.map(toForm) } : null : { name: "", cardio: "", items: [blankItem()] };
  useArrowProtection(saving ? "busy" : form && initial && JSON.stringify(form) !== JSON.stringify(initial) ? "dirty" : null);

  useEffect(() => {
    const r = existing.data;
    if (r) setForm({ name: r.name, cardio: r.cardio ?? "", items: r.items.map(toForm) });
  }, [existing.data]);

  if (existing.error) return <Status tone="error">{existing.error}</Status>;
  if (!form) return <Status>Cargando la rutina…</Status>;
  if (existing.data?.source === "original") return <Status tone="error">Las rutinas originales no se pueden cambiar. Duplicala y editá la copia.</Status>;

  const setItem = (i: number, patch: Partial<ItemForm>) => setForm({ ...form, items: form.items.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const move = (i: number, d: -1 | 1) => {
    const items = [...form.items];
    [items[i], items[i + d]] = [items[i + d]!, items[i]!];
    setForm({ ...form, items });
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    const body = {
      name: form.name, cardio: orNull(form.cardio),
      items: form.items.map((it) => ({
        exerciseName: it.exerciseName, exerciseId: it.exerciseId, tracking: it.tracking, sets: Number(it.sets), reps: orNull(it.reps),
        restSec: it.restSec.trim() === "" ? null : Number(it.restSec), group: orNull(it.group), note: orNull(it.note),
      })),
    };
    const bad = body.items.find((it) => !Number.isInteger(it.sets) || it.sets < 1 || it.sets > 30) ? "Las series van de 1 a 30."
      : body.items.find((it) => it.restSec !== null && !(Number.isInteger(it.restSec) && it.restSec >= 0 && it.restSec <= 3600)) ? "El descanso va de 0 a 3600 segundos." : null;
    if (bad) return setMsg(bad);
    setSaving(true);
    try {
      const r = await api<{ id: string }>(id ? `/gym/routines/${id}` : "/gym/routines", { method: id ? "PUT" : "POST", body: JSON.stringify(body) });
      navigate(`/gym/rutina/${r.id}`);
    } catch (err) {
      setMsg((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="grid gap-4">
      <h1 className="text-3xl font-extrabold">{id ? "Editar rutina" : "Nueva rutina"}</h1>
      <Card>
        <div className="grid gap-3">
          <Field id="r-name" label="Nombre" required maxLength={200} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Field id="r-cardio" label="Cardio pautado (opcional)" maxLength={300} placeholder="Ej.: 20 min · 5 km/h · pendiente 3 %" value={form.cardio} onChange={(e) => setForm({ ...form, cardio: e.target.value })} />
        </div>
      </Card>
      {form.items.map((it, i) => (
        <Card key={i}>
          <fieldset className="grid gap-3">
            <legend className="mb-2 flex w-full items-center justify-between gap-2">
              <span className="font-bold">Ejercicio {i + 1}</span>
              <span className="flex gap-1">
                <Button variant="ghost" type="button" className="px-3" aria-label={`Subir ejercicio ${i + 1}`} disabled={i === 0} onClick={() => move(i, -1)}>↑</Button>
                <Button variant="ghost" type="button" className="px-3" aria-label={`Bajar ejercicio ${i + 1}`} disabled={i === form.items.length - 1} onClick={() => move(i, 1)}>↓</Button>
                <Button variant="ghost" type="button" className="px-3 text-danger" aria-label={`Quitar ejercicio ${i + 1}`} disabled={form.items.length === 1} onClick={() => setForm({ ...form, items: form.items.filter((_, j) => j !== i) })}>✕</Button>
              </span>
            </legend>
            <RoutineExerciseField index={i} item={it} catalog={catalog.data?.exercises??[]} onChange={(patch)=>setItem(i,patch)} />
            <div className="grid gap-1.5 text-sm text-soft">
              <label htmlFor={`it-${i}-tracking`}>Cómo lo registrás</label>
              <select id={`it-${i}-tracking`} className="min-h-11 w-full min-w-0 rounded-xl border border-line bg-night px-3 text-base text-ink" value={it.tracking ?? ""} onChange={e => {
                const tracking = (e.target.value || null) as MeasurementMode | null;
                setItem(i, { tracking, ...(tracking && !it.tracking && it.reps === "8–12" ? { reps: "" } : {}) });
              }}>
                <option value="">Peso y repeticiones</option>
                {MEASUREMENT_MODES.map(mode => <option key={mode} value={mode}>{MEASUREMENT_LABELS[mode]}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Field id={`it-${i}-sets`} label="Series" inputMode="numeric" required value={it.sets} onChange={(e) => setItem(i, { sets: e.target.value })} />
              <Field id={`it-${i}-reps`} label={it.tracking ? "Objetivo" : "Reps"} placeholder={it.tracking ? "Opcional" : undefined} maxLength={40} value={it.reps} onChange={(e) => setItem(i, { reps: e.target.value })} />
              <Field id={`it-${i}-rest`} label="Descanso (s)" inputMode="numeric" value={it.restSec} onChange={(e) => setItem(i, { restSec: e.target.value })} />
            </div>
            <div className="grid grid-cols-[6rem_1fr] gap-2">
              <Field id={`it-${i}-group`} label="Superserie" placeholder="A" maxLength={40} value={it.group} onChange={(e) => setItem(i, { group: e.target.value })} />
              <Field id={`it-${i}-note`} label="Nota" maxLength={1000} value={it.note} onChange={(e) => setItem(i, { note: e.target.value })} />
            </div>
          </fieldset>
        </Card>
      ))}
      <Button variant="ghost" type="button" disabled={form.items.length >= 60} onClick={() => setForm({ ...form, items: [...form.items, blankItem()] })}>+ Agregar ejercicio</Button>
      {msg && <Status tone="error">{msg}</Status>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={saving}>{saving ? "Guardando…" : "Guardar rutina"}</Button>
        <Link to={id ? `/gym/rutina/${id}` : "/gym/rutinas"} className={linkCls}>Cancelar</Link>
      </div>
    </form>
  );
}

const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

function Catalog() {
  const api = useAccountApi();
  const { data, error, setData } = useLoad<{ exercises: Exercise[] }>("/gym/exercises");
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState<boolean | null>(null);
  const [libraryBusy, setLibraryBusy] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [add, setAdd] = useState({ name: "", technique: "", video: "", muscles: "" });
  useArrowProtection(saving || libraryBusy ? "busy" : Object.values(add).some(v => v.trim()) ? "dirty" : null);
  const [msg, setMsg] = useState<{ tone: "info" | "error"; text: string } | null>(null);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (saving || libraryBusy || !data) return;
    setSaving(true);
    const body = { name: add.name.trim(), technique: orNull(add.technique), video: orNull(add.video), muscles: add.muscles.trim() ? add.muscles.split(",").map((m) => m.trim()).filter(Boolean) : null };
    try {
      const { id } = await api<{ id: string }>("/gym/exercises", { method: "POST", body: JSON.stringify(body) });
      setData((d) => ({ exercises: [...(d?.exercises ?? []), { id, ...body, own: true }].toSorted((a, b) => a.name.localeCompare(b.name, "es-UY")) }));
      setAdd({ name: "", technique: "", video: "", muscles: "" });
      setQ("");
      setMuscle("");
      setExpanded(id);
      setShowAdd(false);
      setMsg({ tone: "info", text: "Ejercicio agregado." });
    } catch (err) {
      setMsg({ tone: "error", text: (err as Error).message });
    } finally {
      setSaving(false);
    }
  }

  async function addReference(key: string) {
    if (libraryBusy || saving || !data) return;
    setLibraryOpen(true);
    setLibraryBusy(key);
    setMsg(null);
    try {
      const exercise = await api<Exercise>(`/gym/exercises/library/${encodeURIComponent(key)}`, { method: "POST" });
      setData(d => ({ exercises: [...(d?.exercises ?? []).filter(x => x.id !== exercise.id), exercise].toSorted((a, b) => a.name.localeCompare(b.name, "es-UY")) }));
      setMsg({ tone: "info", text: "Ejercicio agregado." });
    } catch (err) {
      setMsg({ tone: "error", text: (err as Error).message });
    } finally {
      setLibraryBusy(null);
    }
  }

  const all = data?.exercises ?? [];
  const showLibrary = libraryOpen ?? (all.length === 0);
  const existing = new Set(all.flatMap(x => { const entry = generalExerciseFor(x.name); return entry ? [entry.key] : []; }));
  const referenceEntries = GENERAL_EXERCISES.filter(entry => (!muscle || entry.muscles.some(m => fold(m) === muscle)) && matchesGeneralExercise(entry, q));
  const muscles = [...new Map<string, string>([...all.flatMap(x => x.muscles ?? []), ...(showLibrary ? GENERAL_EXERCISES.flatMap(x => x.muscles) : [])].map(m => m.trim()).filter(Boolean).map(m => [fold(m), m] as const)).entries()].sort((a, b) => a[1].localeCompare(b[1], "es-UY"));
  const filters: [string, string][] = [["", "Todos"], ...muscles];
  const list = all.filter(x => (!muscle || x.muscles?.some(m => fold(m.trim()) === muscle)) && fold(`${x.name} ${x.muscles?.join(" ") ?? ""}`).includes(fold(q.trim())));
  return (
    <>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-extrabold">Ejercicios</h1>
        <button type="button" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line px-3 text-sm font-bold text-accent hover:bg-card disabled:opacity-50"
          aria-expanded={showAdd} aria-controls={showAdd ? "new-exercise" : undefined} disabled={!data || saving || libraryBusy !== null}
          onClick={() => { setShowAdd(!showAdd); setMsg(null); }}><AppIcon name={showAdd ? "close" : "plus"} />{showAdd ? "Ocultar" : "Nuevo ejercicio"}</button>
      </div>
      {showAdd && <div id="new-exercise" className="metele-motion-enter"><Card title="Nuevo ejercicio">
        <form onSubmit={create} className="grid gap-3">
          <fieldset disabled={saving} className="grid min-w-0 gap-3">
            <Field id="ex-name" label="Nombre" required maxLength={200} value={add.name} onChange={e => setAdd({ ...add, name: e.target.value })} />
            <Field id="ex-muscles" label="Músculos (separados por coma)" value={add.muscles} onChange={e => setAdd({ ...add, muscles: e.target.value })} />
            <Field id="ex-video" label="Video (enlace, opcional)" type="url" value={add.video} onChange={e => setAdd({ ...add, video: e.target.value })} />
            <label htmlFor="ex-tech" className="grid gap-1.5 text-sm text-soft">
              Técnica (opcional)
              <textarea id="ex-tech" rows={3} maxLength={2000} className={`${inputCls} px-3 py-2`} value={add.technique} onChange={e => setAdd({ ...add, technique: e.target.value })} />
            </label>
            <Button type="submit">{saving ? "Guardando…" : "Agregar"}</Button>
          </fieldset>
        </form>
      </Card></div>}
      {msg && <Status tone={msg.tone}>{msg.text}</Status>}
      <div className="grid min-w-0 gap-2">
        <Field id="ex-q" label="Buscar por nombre o músculo" type="search" value={q} onChange={e => { setQ(e.target.value); setExpanded(null); }} />
        {!!muscles.length && <fieldset aria-label="Filtrar por músculo" className="flex min-w-0 gap-2 overflow-x-auto pb-1">
          {filters.map(([key, label]) => <button type="button" key={key}
            aria-pressed={muscle === key} onClick={() => { setMuscle(key); setExpanded(null); }}
            className={`min-h-11 shrink-0 rounded-xl border px-3 text-sm font-bold transition-colors ${muscle === key ? "border-accent bg-accent text-night" : "border-line bg-card text-soft hover:bg-line"}`}>{label}</button>)}
        </fieldset>}
      </div>
      {error && <Status tone="error">{error}</Status>}
      {!data && !error && <Status>Cargando el catálogo…</Status>}
      {data && <ReferenceLibrary open={showLibrary} onToggle={() => { setLibraryOpen(!showLibrary); setMuscle(""); }} entries={referenceEntries} existing={existing} busy={libraryBusy ?? (saving ? "manual" : null)} onAdd={addReference} />}
      {data && !all.length && <Card><p className="text-soft">Todavía no tenés ejercicios. Agregá uno o <Link className="font-bold text-accent underline" to="/importar">recuperá tus datos</Link>.</p></Card>}
      {data && !!all.length && (
        <>
          <p className="text-sm font-bold text-soft">Mis ejercicios · {list.length}</p>
          {!list.length && <Card><p className="text-soft">No encontramos ejercicios con esos filtros.</p></Card>}
          <ul className="grid min-w-0 gap-2">
            {list.map(x => <li key={x.id} className="min-w-0 rounded-xl border border-line bg-card p-1">
              <ExerciseGuide exerciseId={x.id} workoutName={x.name} catalog={{ muscles: x.muscles, open: expanded === x.id, onToggle: () => setExpanded(expanded === x.id ? null : x.id) }} />
            </li>)}
          </ul>
        </>
      )}
    </>
  );
}

function Plates() {
  return (
    <>
      <h1 className="text-3xl font-extrabold">Discos</h1>
      <Card title="Calculadora de discos"><PlateCalc id="plates" /></Card>
    </>
  );
}

// Owned by the gym module. Paths are relative to "/gym".
export const routes: RouteObject[] = [
  { index: true, element: <GymHome /> },
  { path: "rutinas", element: <RoutineList /> },
  { path: "planificacion", element: <GymPlanning /> },
  { path: "rutina/nueva", element: <RoutineForm /> },
  { path: "rutina/:id", element: <RoutineDetail /> },
  { path: "rutina/:id/editar", element: <RoutineForm /> },
  { path: "entrenar", element: <Train /> },
  { path: "resumen/:id", element: <WorkoutSummary /> },
  { path: "rendimiento", element: <GymPerformance /> },
  { path: "historial", element: <GymHistory /> },
  { path: "historial/:id", element: <EditSession /> },
  { path: "ejercicios", element: <Catalog /> },
  { path: "discos", element: <Plates /> },
];
