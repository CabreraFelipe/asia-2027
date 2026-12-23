import { useEffect, useId, useState } from "react";
import { generalExerciseFor } from "../../../shared/gym-reference-library";
import { GeneralExerciseImage, GeneralReference, GeneralVideoLink } from "./reference-library";
import { exerciseVideoUrl } from "../../../shared/gym";
import { useAccountApi } from "../../account";
import { ApiError } from "../../api";
import { AppIcon } from "../../icons";
import { Button, Status } from "../../ui";

export type CatalogExercise = { id: string; name: string; technique: string | null; video: string | null; muscles: string[] | null; own: boolean };
type GuideExercise = CatalogExercise & { photoIds?: string[] };
type CatalogRow = { muscles: string[] | null; open: boolean; onToggle: () => void };
type GuideState = { kind: "loading" } | { kind: "missing" } | { kind: "error" } | { kind: "ready"; exercise: GuideExercise };

export function ExerciseGuide({ exerciseId, workoutName, catalog }: { exerciseId: string; workoutName: string; catalog?: CatalogRow }) {
  return <LinkedGuide key={exerciseId} exerciseId={exerciseId} workoutName={workoutName} catalog={catalog} />;
}

function LinkedGuide({ exerciseId, workoutName, catalog }: { exerciseId: string; workoutName: string; catalog?: CatalogRow }) {
  const api = useAccountApi();
  const general = generalExerciseFor(workoutName);
  const id = useId();
  const [localOpen, setLocalOpen] = useState(false);
  const open = catalog?.open ?? localOpen;
  const [state, setState] = useState<GuideState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  // Fetch only this linked exercise on demand. Closing/switching it cancels the request.
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setState({ kind: "loading" });
    api<GuideExercise>(`/gym/exercises/${encodeURIComponent(exerciseId)}`, { signal: controller.signal }).then(
      (exercise) => {
        if (!controller.signal.aborted) setState(exercise.id === exerciseId ? { kind: "ready", exercise } : { kind: "missing" });
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setState({ kind: error instanceof ApiError && error.status === 404 ? "missing" : "error" });
      },
    );
    return () => controller.abort();
  }, [api, exerciseId, open, attempt]);

  const toggle = () => {
    setState({ kind: "loading" });
    if (catalog) catalog.onToggle();
    else setLocalOpen(!open);
  };

  return <>
    {catalog ? (
      <button type="button" className="flex min-h-16 w-full min-w-0 items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-line" aria-label={workoutName}
        aria-expanded={open} aria-controls={open ? id : undefined} onClick={toggle}>
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-night text-accent">{general ? <GeneralExerciseImage key={general.key} entry={general} /> : <AppIcon name="dumbbell" />}</span>
        <span className="grid min-w-0 flex-1 gap-0.5"><span className="break-words font-bold">{workoutName}</span>
          {catalog.muscles?.length ? <span className="break-words text-xs text-soft">{catalog.muscles.join(", ")}</span> : null}</span>
        <AppIcon name={open ? "chevron-up" : "chevron-down"} className="shrink-0 text-soft" />
      </button>
    ) : (
      <button type="button" className="inline-flex min-h-11 w-fit items-center gap-2 rounded-lg border border-line px-3 text-sm font-bold text-accent hover:bg-night"
        aria-expanded={open} aria-controls={open ? id : undefined} onClick={toggle}>
        <AppIcon name={open ? "close" : "image"} className="shrink-0" />{open ? "Cerrar guía" : "Fotos y video"}
      </button>
    )}
    {open && <div id={id} data-testid="exercise-guide" className="metele-motion-enter order-1 grid w-full min-w-0 gap-3 rounded-xl border border-line bg-night p-3 text-sm">
      {state.kind === "loading" && <Status>Cargando la guía…</Status>}
      {state.kind === "missing" && <Status>No encontramos la guía de este ejercicio.</Status>}
      {state.kind === "error" && <><Status tone="error">No pudimos cargar la guía.</Status><Button variant="ghost" type="button" onClick={() => setAttempt(n => n + 1)}>Reintentar</Button></>}
      {state.kind === "ready" && <GuideContent exercise={state.exercise} workoutName={workoutName} showMuscles={!catalog} />}
    </div>}
  </>;
}

function ReferencePhoto({ id, name }: { id: string; name: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? <div className="grid aspect-[4/3] place-items-center rounded-lg bg-card p-3 text-center text-soft">No pudimos cargar esta foto.</div>
    : <img src={`/api/photos/${encodeURIComponent(id)}`} alt={`Foto de referencia importada de ${name}`} loading="lazy" className="aspect-[4/3] w-full rounded-lg bg-card object-contain" onError={() => setFailed(true)} />;
}

function ExercisePhotos({ ids, name }: { ids: string[]; name: string }) {
  const [index, setIndex] = useState(0);
  const active = Math.min(index, ids.length - 1);
  if (!ids.length) return null;
  return <section aria-label="Fotos del ejercicio" className="grid min-w-0 gap-2">
    <div className="flex items-center justify-between gap-2"><h3 className="font-bold">Fotos</h3><span className="text-xs text-soft">De tu respaldo</span></div>
    <ReferencePhoto key={ids[active]} id={ids[active]!} name={name} />
    {ids.length > 1 && <div className="flex items-center justify-between">
      <button type="button" aria-label="Foto anterior" disabled={active === 0} className="flex size-11 items-center justify-center rounded-lg border border-line text-accent disabled:opacity-40" onClick={() => setIndex(active - 1)}><AppIcon name="chevron-left" /></button>
      <span className="text-xs text-soft tabular-nums" aria-live="polite">{active + 1} de {ids.length}</span>
      <button type="button" aria-label="Foto siguiente" disabled={active === ids.length - 1} className="flex size-11 items-center justify-center rounded-lg border border-line text-accent disabled:opacity-40" onClick={() => setIndex(active + 1)}><AppIcon name="chevron-right" /></button>
    </div>}
  </section>;
}

function GuideContent({ exercise, workoutName, showMuscles }: { exercise: GuideExercise; workoutName: string; showMuscles: boolean }) {
  const video = exerciseVideoUrl(exercise.video);
  const tech = typeof exercise.technique === "string" ? exercise.technique.trim() : "";
  const muscles = Array.isArray(exercise.muscles) ? exercise.muscles.filter((m) => typeof m === "string" && m.trim()) : [];
  const ids = exercise.photoIds ?? [];
  const general = generalExerciseFor(exercise.name);
  return <>
    {exercise.name !== workoutName && <p className="break-words font-bold">{exercise.name}</p>}
    {showMuscles && muscles.length > 0 && <p className="break-words text-soft">{muscles.join(", ")}</p>}
    {ids.length > 0 ? <ExercisePhotos ids={ids} name={exercise.name} /> : general ? <GeneralReference entry={general} showTechnique={!tech} showVideo={!video} /> : <p className="flex items-center gap-2 text-xs text-soft"><AppIcon name="image" className="shrink-0" />Sin fotos por ahora.</p>}
    {ids.length > 0 && general && !tech && <p className="break-words">{general.technique}</p>}
    {ids.length > 0 && general && !video && <GeneralVideoLink entry={general} />}
    {tech && <p className="whitespace-pre-wrap break-words">{tech}</p>}
    {video && <a className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-line px-3 font-bold text-accent hover:bg-card" href={video} target="_blank" rel="noopener noreferrer"><AppIcon name="video" />Ver video</a>}
    {!tech && !video && !general && <p className="break-words text-soft">Todavía no hay técnica ni video.</p>}
  </>;
}

