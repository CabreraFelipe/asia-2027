import { useEffect, useId, useState } from "react";
import { MEASUREMENT_LABELS } from "../../../shared/gym-measurements";
import { GENERAL_EXERCISES, generalExerciseFor, generalExerciseVideo, type GeneralExercise } from "../../../shared/gym-reference-library";
import atlas from "../../assets/exercise-library-v1.webp";
import { AppIcon } from "../../icons";

export function GeneralExerciseImage({ entry }: { entry: GeneralExercise }) {
  const [failed, setFailed] = useState(false);
  const tile = entry.tile;
  return <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-night">
    {failed || tile === undefined ? <div className="absolute inset-0 grid place-items-center text-soft"><AppIcon name="dumbbell" /></div> :
      <img src={atlas} alt={`Imagen ilustrativa de ${entry.name}`} loading="lazy" className="absolute h-[200%] w-[200%] max-w-none" style={{ left: tile % 2 ? "-100%" : "0", top: tile >= 2 ? "-100%" : "0" }} onError={() => setFailed(true)} />}
  </div>;
}

export function GeneralVideoLink({ entry }: { entry: GeneralExercise }) {
  const video = generalExerciseVideo(entry);
  return <a className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-line px-3 text-sm font-bold text-accent hover:bg-card" href={video.href} target="_blank" rel="noopener noreferrer"><AppIcon name="video" />{video.direct ? "Ver video" : "Buscar video en YouTube"}</a>;
}

export function GeneralReference({ entry, showTechnique = true, showVideo = true }: { entry: GeneralExercise; showTechnique?: boolean; showVideo?: boolean }) {
  return <section aria-label={entry.tile === undefined ? "Técnica Metele" : "Guía visual Metele"} className="grid min-w-0 gap-2">
    {entry.tile !== undefined && <>
      <div className="flex items-center justify-between gap-2"><h3 className="font-bold">Guía visual</h3><span className="text-xs text-soft">Ilustración Metele</span></div>
      <div className="mx-auto w-full max-w-72"><GeneralExerciseImage entry={entry} /></div>
    </>}
    {showTechnique && <p className="break-words text-sm">{entry.technique}</p>}
    {showVideo && <GeneralVideoLink entry={entry} />}
  </section>;
}

export function GeneralWorkoutGuide({ name }: { name: string }) {
  const entry = generalExerciseFor(name);
  const id = useId();
  const [open, setOpen] = useState(false);
  if (!entry) return null;
  return <>
    <button type="button" className="inline-flex min-h-11 w-fit items-center gap-2 rounded-lg border border-line px-3 text-sm font-bold text-accent hover:bg-night" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>
      <AppIcon name={open ? "close" : entry.tile === undefined ? "video" : "image"} />{open ? "Cerrar guía" : entry.tile === undefined ? "Técnica y video" : "Guía visual"}
    </button>
    {open && <div id={id} data-testid="general-workout-guide" className="order-1 w-full rounded-xl border border-line bg-night p-3"><GeneralReference entry={entry} /></div>}
  </>;
}

const pageSize = 8;
const filterOptions = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b, "es-UY"));
const kinds = filterOptions(GENERAL_EXERCISES.map(e => e.kind));
const equipment = filterOptions(GENERAL_EXERCISES.map(e => e.equipment));
const sports = filterOptions(GENERAL_EXERCISES.flatMap(e => e.sports ?? []));
const capabilities = filterOptions(GENERAL_EXERCISES.flatMap(e => e.capabilities ?? []));

function LibraryFilter({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: string[] }) {
  const id = useId();
  return <div className="grid min-w-0 gap-1 text-sm text-soft">
    <label htmlFor={id}>{label}</label>
    <select id={id} aria-label={label} value={value} onChange={e => onChange(e.target.value)} className="min-h-11 w-full min-w-0 rounded-lg border border-line bg-night px-2 text-sm text-ink">
      <option value="">Todos</option>{options.map(option => <option key={option} value={option}>{option}</option>)}
    </select>
  </div>;
}

export function ReferenceLibrary({ open, onToggle, entries, existing, busy, onAdd }: { open: boolean; onToggle: () => void; entries: readonly GeneralExercise[]; existing: ReadonlySet<string>; busy: string | null; onAdd: (key: string) => void }) {
  const id = useId();
  const [showFilters, setShowFilters] = useState(false);
  const [kind, setKind] = useState("");
  const [gear, setGear] = useState("");
  const [sport, setSport] = useState("");
  const [capability, setCapability] = useState("");
  const [limit, setLimit] = useState(pageSize);
  const [expanded, setExpanded] = useState<string | null>(null);
  const entriesKey = entries.map(e => e.key).join(",");
  useEffect(() => { setLimit(pageSize); setExpanded(null); }, [entriesKey, kind, gear, sport, capability]);
  const filtered = entries.filter(entry => (!kind || entry.kind === kind) && (!gear || entry.equipment === gear) && (!sport || entry.sports?.includes(sport)) && (!capability || entry.capabilities?.includes(capability)));
  const active = [kind, gear, sport, capability].filter(Boolean).length;
  return <section aria-label="Biblioteca Metele" className="grid min-w-0 gap-3 rounded-xl border border-line bg-card p-3">
    <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={open ? id : undefined} className="flex min-h-11 w-full items-center gap-2 text-left font-bold">
      <AppIcon name="image" className="text-accent" /><span className="flex-1">Biblioteca Metele</span><AppIcon name={open ? "chevron-up" : "chevron-down"} className="text-soft" />
    </button>
    {open && <div id={id} className="grid min-w-0 gap-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-soft" aria-live="polite">{filtered.length} {filtered.length === 1 ? "ejercicio" : "ejercicios"}</p>
        <button type="button" aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line px-3 text-sm font-bold text-accent">Filtros{active ? ` (${active})` : ""}<AppIcon name={showFilters ? "chevron-up" : "chevron-down"} /></button>
      </div>
      {showFilters && <div className="grid grid-cols-2 gap-2">
        <LibraryFilter label="Tipo" value={kind} onChange={setKind} options={kinds} />
        <LibraryFilter label="Equipo" value={gear} onChange={setGear} options={equipment} />
        <LibraryFilter label="Deporte" value={sport} onChange={setSport} options={sports} />
        <LibraryFilter label="Capacidad" value={capability} onChange={setCapability} options={capabilities} />
        {active > 0 && <button type="button" className="col-span-2 min-h-11 text-sm font-bold text-accent" onClick={() => { setKind(""); setGear(""); setSport(""); setCapability(""); }}>Limpiar filtros</button>}
      </div>}
      {!filtered.length && <p className="text-sm text-soft">No hay ejercicios con esos filtros.</p>}
      <div className="grid gap-2">
        {filtered.slice(0, limit).map(entry => <article key={entry.key} className="grid min-w-0 gap-2 rounded-xl border border-line bg-night p-2">
          <div className="flex min-w-0 items-center gap-2">
            <button type="button" aria-label={`Ver técnica de ${entry.name}`} aria-expanded={expanded === entry.key} onClick={() => setExpanded(expanded === entry.key ? null : entry.key)} className="flex min-h-14 min-w-0 flex-1 items-center gap-2 text-left">
              <span className="size-12 shrink-0"><GeneralExerciseImage key={entry.key} entry={entry} /></span>
              <span className="grid min-w-0 flex-1 gap-0.5"><span className="break-words text-sm font-bold">{entry.name}</span><span className="break-words text-xs text-soft">{entry.muscles.join(" · ")} · {entry.equipment}{entry.tracking?` · ${MEASUREMENT_LABELS[entry.tracking]}`:""}</span></span>
              <AppIcon name={expanded === entry.key ? "chevron-up" : "chevron-down"} className="shrink-0 text-soft" />
            </button>
            <button type="button" disabled={existing.has(entry.key) || busy !== null} aria-label={existing.has(entry.key) ? `${entry.name} agregado` : `Agregar ${entry.name}`} onClick={() => onAdd(entry.key)} className="min-h-11 shrink-0 rounded-lg border border-line px-2 text-sm font-bold text-accent disabled:text-soft">{existing.has(entry.key) ? "Agregado" : busy === entry.key ? "Agregando…" : "Agregar"}</button>
          </div>
          {expanded === entry.key && <GeneralReference entry={entry} />}
        </article>)}
      </div>
      {filtered.length > limit && <button type="button" className="min-h-11 rounded-lg border border-line font-bold text-accent" onClick={() => setLimit(n => n + pageSize)}>Ver más</button>}
    </div>}
  </section>;
}
