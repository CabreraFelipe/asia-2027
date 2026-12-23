import { useId, useState } from "react";
import { generalExerciseFor, type GeneralExercise } from "../../../shared/gym-reference-library";
import atlas from "../../assets/exercise-library-v1.webp";
import { AppIcon } from "../../icons";

export function GeneralExerciseImage({ entry }: { entry: GeneralExercise }) {
  const [failed, setFailed] = useState(false);
  return <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-night">
    {failed ? <div className="absolute inset-0 grid place-items-center text-soft"><AppIcon name="dumbbell" /></div> :
      <img src={atlas} alt={`Imagen ilustrativa de ${entry.name}`} loading="lazy" className="absolute h-[200%] w-[200%] max-w-none" style={{ left: entry.tile % 2 ? "-100%" : "0", top: entry.tile >= 2 ? "-100%" : "0" }} onError={() => setFailed(true)} />}
  </div>;
}

export function GeneralReference({ entry, showTechnique = true }: { entry: GeneralExercise; showTechnique?: boolean }) {
  return <section aria-label="Guía visual Metele" className="grid min-w-0 gap-2">
    <div className="flex items-center justify-between gap-2"><h3 className="font-bold">Guía visual</h3><span className="text-xs text-soft">Ilustración Metele</span></div>
    <div className="mx-auto w-full max-w-72"><GeneralExerciseImage entry={entry} /></div>
    {showTechnique && <p className="text-sm">{entry.technique}</p>}
  </section>;
}

export function GeneralWorkoutGuide({ name }: { name: string }) {
  const entry = generalExerciseFor(name);
  const id = useId();
  const [open, setOpen] = useState(false);
  if (!entry) return null;
  return <>
    <button type="button" className="inline-flex min-h-11 w-fit items-center gap-2 rounded-lg border border-line px-3 text-sm font-bold text-accent hover:bg-night" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>
      <AppIcon name={open ? "close" : "image"} />{open ? "Cerrar guía" : "Guía visual"}
    </button>
    {open && <div id={id} data-testid="general-workout-guide" className="order-1 w-full rounded-xl border border-line bg-night p-3"><GeneralReference entry={entry} /></div>}
  </>;
}

export function ReferenceLibrary({ open, onToggle, entries, existing, busy, onAdd }: { open: boolean; onToggle: () => void; entries: readonly GeneralExercise[]; existing: ReadonlySet<string>; busy: string | null; onAdd: (key: string) => void }) {
  const id = useId();
  return <section aria-label="Biblioteca Metele" className="grid min-w-0 gap-3 rounded-xl border border-line bg-card p-3">
    <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={open ? id : undefined} className="flex min-h-11 w-full items-center gap-2 text-left font-bold">
      <AppIcon name="image" className="text-accent" /><span className="flex-1">Biblioteca Metele</span><AppIcon name={open ? "chevron-up" : "chevron-down"} className="text-soft" />
    </button>
    {open && <div id={id} className="grid min-w-0 gap-3">
      <p className="text-sm text-soft">Agregá ejercicios a tu catálogo.</p>
      {!entries.length && <p className="text-sm text-soft">No hay coincidencias en la biblioteca.</p>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {entries.map(entry => <article key={entry.key} className="flex min-w-0 flex-col gap-2 rounded-xl border border-line bg-night p-2">
          <GeneralExerciseImage entry={entry} />
          <h3 className="break-words text-sm font-bold">{entry.name}</h3>
          <p className="text-xs text-soft">{entry.muscles.join(" · ")}</p>
          <button type="button" disabled={existing.has(entry.key) || busy !== null} aria-label={existing.has(entry.key) ? `${entry.name} agregado` : `Agregar ${entry.name}`} onClick={() => onAdd(entry.key)} className="mt-auto min-h-11 rounded-lg border border-line px-1 text-sm font-bold text-accent disabled:text-soft">{existing.has(entry.key) ? "Agregado" : busy === entry.key ? "Agregando…" : "Agregar"}</button>
        </article>)}
      </div>
    </div>}
  </section>;
}
