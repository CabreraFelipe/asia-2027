import { type FormEvent, useCallback, useEffect, useState } from "react";
import { useAccountApi } from "../../account";
import { Button, Card, Field, Status } from "../../ui";
import { fmt, fmtDay } from "./charts";

const VIEWS = ["Frente", "Perfil", "Espalda", "Otra"] as const;
type Photo = { id: string; date: string | null; view: string | null; kind: string };
type Shot = { id: string; date: string; view: (typeof VIEWS)[number] };
const select = "min-h-11 w-full min-w-0 rounded-xl border border-line bg-night px-3 text-base text-ink";

// V10.6 ai.js: max edge 1900 px on a white background, JPEG 0.86, 0.65 if still over 3.5 MB of data URL.
async function resize(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const im = new Image();
    await new Promise((res, rej) => {
      im.onload = res;
      im.onerror = () => rej(new Error("No se pudo abrir esa imagen. Probá con PNG o JPEG."));
      im.src = url;
    });
    const scale = Math.min(1, 1900 / Math.max(im.width, im.height));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(im.width * scale));
    c.height = Math.max(1, Math.round(im.height * scale));
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(im, 0, 0, c.width, c.height);
    let out = c.toDataURL("image/jpeg", 0.86);
    if (out.length > 3_500_000) out = c.toDataURL("image/jpeg", 0.65);
    if (out.length > 3_500_000) throw new Error("La imagen sigue siendo demasiado grande.");
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function Photos({ today, weightOn }: { today: string; weightOn: (d: string) => number | null }) {
  const api = useAccountApi();
  const [shots, setShots] = useState<Shot[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(
    () =>
      api<{ photos: Photo[] }>("/photos").then(
        ({ photos }) =>
          setShots(
            photos
              .filter((p): p is Photo & { date: string } => p.kind === "progress" && p.date !== null)
              .map((p) => ({ id: p.id, date: p.date, view: VIEWS.find((v) => v === p.view) ?? "Otra" })),
          ),
        (e) => setError(e.message),
      ),
    [api],
  );
  useEffect(() => { load(); }, [load]);

  if (error) return <Card title="Fotos"><Status tone="error">{error}</Status></Card>;
  if (!shots) return <Card title="Fotos"><Status>Cargando fotos…</Status></Card>;
  const dates = [...new Set(shots.map((s) => s.date))].sort().reverse();

  return (
    <>
      <Card title="Fotos de progreso">
        {dates.length === 0 && <p className="text-soft">Todavía no subiste fotos de progreso.</p>}
        <ul className="grid gap-4">
          {dates.map((d) => (
            <li key={d}>
              <h3 className="mb-2 text-sm font-bold">{fmtDay(d, true)} <span className="font-normal text-soft">· {fmt(weightOn(d))} kg</span></h3>
              <ul className="grid grid-cols-3 gap-2">
                {shots.filter((s) => s.date === d).map((s) => (
                  <li key={s.id} className="min-w-0">
                    <img src={`/api/photos/${s.id}`} alt={`${s.view}, ${fmtDay(d, true)}`} loading="lazy" className="aspect-[3/4] w-full rounded-lg bg-night object-cover" />
                    <p className="mt-1 text-xs text-soft">{s.view}</p>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </Card>
      <Compare shots={shots} weightOn={weightOn} />
      <Upload today={today} onDone={load} />
    </>
  );
}

function Compare({ shots, weightOn }: { shots: Shot[]; weightOn: (d: string) => number | null }) {
  const [view, setView] = useState<Shot["view"]>("Frente");
  const dates = [...new Set(shots.filter((s) => s.view === view).map((s) => s.date))].sort();
  const [pick, setPick] = useState<[string, string]>(["", ""]);
  const before = dates.includes(pick[0]) ? pick[0] : (dates[0] ?? "");
  const after = dates.includes(pick[1]) ? pick[1] : (dates.at(-1) ?? "");
  const shot = (d: string) => shots.find((s) => s.view === view && s.date === d);
  const a = weightOn(before);
  const b = weightOn(after);

  return (
    <Card title="Comparar">
      <div className="grid gap-3 sm:grid-cols-3">
        <label htmlFor="cmp-view" className="grid gap-1.5 text-sm text-soft">Vista
          <select id="cmp-view" className={select} value={view} onChange={(e) => setView(e.target.value as Shot["view"])}>
            {VIEWS.map((v) => <option key={v}>{v}</option>)}
          </select>
        </label>
        {(["Antes", "Después"] as const).map((label, i) => (
          <label key={label} htmlFor={`cmp-${i}`} className="grid gap-1.5 text-sm text-soft">{label}
            <select id={`cmp-${i}`} className={select} value={i ? after : before} disabled={!dates.length}
              onChange={(e) => setPick(i ? [before, e.target.value] : [e.target.value, after])}>
              {dates.map((d) => <option key={d} value={d}>{fmtDay(d, true)}</option>)}
            </select>
          </label>
        ))}
      </div>
      {dates.length < 2 || before === after ? (
        <p className="mt-3 text-soft">{dates.length < 2 ? `Necesitás fotos de ${view} en dos fechas para comparar.` : "Elegí dos fechas distintas."}</p>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {[before, after].map((d) => (
              <figure key={d} className="m-0 min-w-0">
                <img src={`/api/photos/${shot(d)!.id}`} alt={`${view}, ${fmtDay(d, true)}`} className="aspect-[3/4] w-full rounded-lg bg-night object-cover" />
                <figcaption className="mt-1 text-sm">{fmtDay(d, true)} · <span className="text-soft">{fmt(weightOn(d))} kg</span></figcaption>
              </figure>
            ))}
          </div>
          <p className="mt-2 text-sm text-soft">
            {before > after ? "Las fechas están en orden inverso. " : ""}
            {a !== null && b !== null ? `Diferencia entre fotos: ${b - a > 0 ? "+" : ""}${fmt(b - a)} kg.` : "Falta el peso en una o ambas fechas."}
          </p>
        </>
      )}
    </Card>
  );
}

function Upload({ today, onDone }: { today: string; onDone: () => void }) {
  const api = useAccountApi();
  const [status, setStatus] = useState<{ tone: "info" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const file = data.get("file");
    if (!(file instanceof File) || !file.size) return setStatus({ tone: "error", text: "Elegí una foto." });
    setBusy(true);
    setStatus({ tone: "info", text: "Achicando y subiendo…" });
    try {
      const dataUrl = await resize(file);
      const r = await api<{ already: boolean }>("/photos", {
        method: "POST",
        body: JSON.stringify({ kind: "progress", date: data.get("date"), view: data.get("view"), exerciseName: null, dataUrl }),
      });
      setStatus({ tone: "info", text: r.already ? "Esa foto ya estaba guardada." : "Foto guardada." });
      form.reset();
      onDone();
    } catch (err) {
      setStatus({ tone: "error", text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Subir foto">
      <form onSubmit={submit} className="grid gap-3">
        <Field label="Foto" id="up-file" name="file" type="file" accept="image/*" required />
        <div className="grid grid-cols-2 gap-3">
          <label htmlFor="up-view" className="grid min-w-0 gap-1.5 text-sm text-soft">Vista
            <select id="up-view" name="view" className={select} defaultValue="Frente">{VIEWS.map((v) => <option key={v}>{v}</option>)}</select>
          </label>
          <Field label="Fecha" id="up-date" name="date" type="date" defaultValue={today} max={today} required />
        </div>
        <Button type="submit" disabled={busy}>Subir</Button>
        {status && <Status tone={status.tone}>{status.text}</Status>}
      </form>
    </Card>
  );
}
