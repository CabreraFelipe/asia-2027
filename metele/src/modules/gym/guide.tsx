import { useEffect, useId, useState } from "react";
import { exerciseVideoUrl } from "../../../shared/gym";
import { useAccountApi } from "../../account";
import { ApiError } from "../../api";
import { Button, Status } from "../../ui";

export type CatalogExercise = { id: string; name: string; technique: string | null; video: string | null; muscles: string[] | null; own: boolean };

type GuideState = { kind: "loading" } | { kind: "missing" } | { kind: "error" } | { kind: "ready"; exercise: CatalogExercise };

export function ExerciseGuide({ exerciseId, workoutName }: { exerciseId: string; workoutName: string }) {
  return <LinkedGuide key={exerciseId} exerciseId={exerciseId} workoutName={workoutName} />;
}

function LinkedGuide({ exerciseId, workoutName }: { exerciseId: string; workoutName: string }) {
  const api = useAccountApi();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<GuideState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  // Fetch only this linked exercise on demand. Closing/switching the exercise cancels the request.
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setState({ kind: "loading" });
    api<CatalogExercise>(`/gym/exercises/${encodeURIComponent(exerciseId)}`, { signal: controller.signal }).then(
      (exercise) => {
        if (!controller.signal.aborted) setState(exercise.id === exerciseId ? { kind: "ready", exercise } : { kind: "missing" });
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setState({ kind: error instanceof ApiError && error.status === 404 ? "missing" : "error" });
      },
    );
    return () => controller.abort();
  }, [api, exerciseId, open, attempt]);

  return <div className="mt-2 grid min-w-0 gap-2">
    <button type="button" className="min-h-11 w-fit rounded-lg border border-line px-3 text-sm font-bold text-accent hover:bg-night"
      aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => { setState({ kind: "loading" }); setOpen(!open); }}>
      {open ? "Ocultar técnica y video" : "Técnica y video"}
    </button>
    {open && <div id={id} data-testid="exercise-guide" className="grid min-w-0 gap-2 rounded-xl border border-line bg-night p-3 text-sm">
      {state.kind === "loading" && <Status>Cargando la guía…</Status>}
      {state.kind === "missing" && <Status>No encontramos la guía de este ejercicio.</Status>}
      {state.kind === "error" && <><Status tone="error">No pudimos cargar la guía.</Status><Button variant="ghost" type="button" onClick={() => setAttempt((n) => n + 1)}>Reintentar</Button></>}
      {state.kind === "ready" && <GuideContent exercise={state.exercise} workoutName={workoutName} />}
    </div>}
  </div>;
}

function GuideContent({ exercise, workoutName }: { exercise: CatalogExercise; workoutName: string }) {
  const video = exerciseVideoUrl(exercise.video);
  const tech = typeof exercise.technique === "string" ? exercise.technique.trim() : "";
  const muscles = Array.isArray(exercise.muscles) ? exercise.muscles.filter((m) => typeof m === "string" && m.trim()) : [];
  return <>
    {exercise.name !== workoutName && <p className="break-words font-bold">{exercise.name}</p>}
    {muscles.length > 0 && <p className="break-words text-soft">Músculos: {muscles.join(", ")}</p>}
    {tech && <p className="whitespace-pre-wrap break-words">{tech}</p>}
    {video && <a className="inline-flex min-h-11 w-fit items-center font-bold text-accent underline" href={video} target="_blank" rel="noopener noreferrer">Ver video</a>}
    {!tech && !video && <p className="break-words text-soft">Todavía no hay técnica ni video para este ejercicio.</p>}
  </>;
}
