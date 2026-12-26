import { useEffect, useId, useState } from "react";
import { useAccountApi } from "../../account";
import { Button, Status } from "../../ui";
import type { CatalogExercise } from "./guide";
import { AppIcon } from "../../icons";
import { generalExerciseFor } from "../../../shared/gym-reference-library";
import { foldExerciseSearch, suggestExerciseAlternatives } from "../../../shared/gym-alternatives";

type Choice = Pick<CatalogExercise, "id" | "name">;
type CatalogState = { kind: "loading" | "error" } | { kind: "ready"; exercises: CatalogExercise[] };

export function ExerciseSubstitution({ exerciseId, remaining, onChoose }: { exerciseId?: string | null; remaining?: number; onChoose: (choice: Choice) => boolean }) {
  const api = useAccountApi();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<CatalogState>({ kind: "loading" });

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setState({ kind: "loading" });
    api<{ exercises: CatalogExercise[] }>("/gym/exercises", { signal: controller.signal }).then(
      ({ exercises }) => { if (!controller.signal.aborted) setState({ kind: "ready", exercises }); },
      () => { if (!controller.signal.aborted) setState({ kind: "error" }); },
    );
    return () => controller.abort();
  }, [api, open, attempt]);

  const strengthExercises = state.kind === "ready" ? state.exercises.filter(x => !generalExerciseFor(x.name)?.tracking) : [];
  const suggestions = suggestExerciseAlternatives(exerciseId, strengthExercises);
  const searching = Boolean(query.trim());
  const suggestedIds = new Set(suggestions.map(x => x.exercise.id));
  const choose = (exercise: CatalogExercise) => { if (onChoose({ id: exercise.id, name: exercise.name })) setOpen(false); };
  const matches = state.kind === "ready" ? strengthExercises.filter(x => x.id !== exerciseId && (searching || !suggestedIds.has(x.id)) &&
    foldExerciseSearch([x.name, x.muscles?.join(" "), x.technique].filter(Boolean).join(" ")).includes(foldExerciseSearch(query.trim()))) : [];

  return <>
    <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line px-3 text-sm font-bold text-accent hover:bg-night"
      aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => { setState({ kind: "loading" }); setQuery(""); setOpen(!open); }}>
      <AppIcon name={open ? "close" : "swap"} className="shrink-0" />
      {open ? "Cerrar catálogo" : "Máquina ocupada"}
    </button>
    {open && <div id={id} data-testid="exercise-substitution" className="order-2 grid w-full min-w-0 gap-2 rounded-xl border border-line bg-night p-3">
      <h3 className="font-bold">{remaining ? "Cambiá las series que faltan" : "Cambiá de ejercicio"}</h3>
      {remaining ? <p className="text-sm text-soft">{remaining} {remaining === 1 ? "serie pendiente" : "series pendientes"}. Las que hiciste quedan en el ejercicio original.</p> : <p className="text-xs text-soft">Solo cambia en este entrenamiento.</p>}
      {state.kind === "ready" && !searching && <section aria-label="Sugerencias" data-testid="exercise-alternatives" className="grid gap-2">
        <h4 className="text-sm font-bold text-accent">Alternativas sugeridas</h4>
        {suggestions.length ? <>
          <p className="text-xs text-soft">Movimiento parecido, músculos en común.</p>
          {suggestions.map(({ exercise, equipment, differentEquipment }) => <button type="button" key={exercise.id}
            className="flex min-h-12 w-full items-center justify-between gap-2 rounded-lg border border-line bg-card px-3 py-2 text-left hover:bg-line" onClick={() => choose(exercise)}>
            <span className="grid min-w-0 gap-1"><span className="break-words font-bold">{exercise.name}</span>
              <span className="break-words text-xs text-soft">{[equipment, differentEquipment ? "Otro equipamiento" : null, exercise.muscles?.join(", ")].filter(Boolean).join(" · ")}</span></span>
            <AppIcon name="chevron-right" className="shrink-0 text-accent" />
          </button>)}
        </> : <p className="text-sm text-soft">No encontramos alternativas claras. Buscá otro ejercicio.</p>}
      </section>}
      <label className="grid gap-1 text-sm font-bold" htmlFor={`${id}-search`}>Buscá otro ejercicio
        <input id={`${id}-search`} className="min-h-11 w-full min-w-0 rounded-xl border border-line bg-card px-3 text-base" type="search" placeholder="Buscar ejercicio" value={query} onChange={e => setQuery(e.target.value)} />
      </label>
      {state.kind === "loading" && <Status>Cargando ejercicios…</Status>}
      {state.kind === "error" && <><Status tone="error">No pudimos cargar los ejercicios.</Status><Button type="button" variant="ghost" onClick={() => setAttempt(n => n + 1)}>Reintentar</Button></>}
      {state.kind === "ready" && (searching || !suggestions.length) && <div className="max-h-60 overflow-y-auto rounded-lg border border-line">
        {matches.slice(0, 30).map(x => <button type="button" key={x.id} className="grid min-h-11 w-full gap-1 border-b border-line px-3 py-2 text-left last:border-b-0 hover:bg-line"
          onClick={() => choose(x)}>
          <span className="break-words font-bold">{x.name}</span>
          <span className="break-words text-xs text-soft">{[x.muscles?.join(", "), x.technique?.slice(0, 100), x.own ? "Personalizado" : "Importado"].filter(Boolean).join(" · ")}</span>
        </button>)}
        {!matches.length && <p className="p-3 text-sm text-soft">{query.trim() ? "No encontramos coincidencias." : "No hay más opciones en el catálogo."}</p>}
        {matches.length > 30 && <p className="p-3 text-sm text-soft">Escribí para filtrar más opciones.</p>}
      </div>}
    </div>}
  </>;
}
