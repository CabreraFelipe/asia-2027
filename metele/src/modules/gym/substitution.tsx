import { useEffect, useId, useState } from "react";
import { useAccountApi } from "../../account";
import { Button, Status } from "../../ui";
import type { CatalogExercise } from "./guide";

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es-UY");

type Choice = Pick<CatalogExercise, "id" | "name">;
type CatalogState = { kind: "loading" | "error" } | { kind: "ready"; exercises: CatalogExercise[] };

export function ExerciseSubstitution({ exerciseId, onChoose }: { exerciseId?: string | null; onChoose: (choice: Choice) => boolean }) {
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

  const matches = state.kind === "ready" ? state.exercises.filter(x => x.id !== exerciseId &&
    fold([x.name, x.muscles?.join(" "), x.technique].filter(Boolean).join(" ")).includes(fold(query.trim()))) : [];

  return <>
    <button type="button" className="min-h-11 rounded-lg border border-line px-3 text-sm font-bold text-accent hover:bg-night"
      aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => { setState({ kind: "loading" }); setQuery(""); setOpen(!open); }}>
      {open ? "Cerrar catálogo" : "Cambiar ejercicio"}
    </button>
    {open && <div id={id} data-testid="exercise-substitution" className="order-2 grid w-full min-w-0 gap-2 rounded-xl border border-line bg-night p-3">
      <label className="grid gap-1 text-sm font-bold" htmlFor={`${id}-search`}>Elegí otro ejercicio
        <input id={`${id}-search`} className="min-h-11 w-full min-w-0 rounded-xl border border-line bg-card px-3 text-base" type="search" placeholder="Buscar ejercicio" value={query} onChange={e => setQuery(e.target.value)} />
      </label>
      <p className="text-xs text-soft">Solo cambia en este entrenamiento.</p>
      {state.kind === "loading" && <Status>Cargando ejercicios…</Status>}
      {state.kind === "error" && <><Status tone="error">No pudimos cargar los ejercicios.</Status><Button type="button" variant="ghost" onClick={() => setAttempt(n => n + 1)}>Reintentar</Button></>}
      {state.kind === "ready" && <div className="max-h-60 overflow-y-auto rounded-lg border border-line">
        {matches.slice(0, 30).map(x => <button type="button" key={x.id} className="grid min-h-11 w-full gap-1 border-b border-line px-3 py-2 text-left last:border-b-0 hover:bg-line"
          onClick={() => { if (onChoose({ id: x.id, name: x.name })) setOpen(false); }}>
          <span className="break-words font-bold">{x.name}</span>
          <span className="break-words text-xs text-soft">{[x.muscles?.join(", "), x.technique?.slice(0, 100), x.own ? "Personalizado" : "Importado"].filter(Boolean).join(" · ")}</span>
        </button>)}
        {!matches.length && <p className="p-3 text-sm text-soft">{query.trim() ? "No encontramos coincidencias." : "No hay otros ejercicios en el catálogo."}</p>}
        {matches.length > 30 && <p className="p-3 text-sm text-soft">Escribí para filtrar más opciones.</p>}
      </div>}
    </div>}
  </>;
}
