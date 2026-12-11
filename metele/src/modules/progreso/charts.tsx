// Hand-rolled SVG charts. viewBox + width 100% so they scale to 360px; no animation (nothing to reduce).
import { diffDays } from "../../../shared/progreso";

export const fmt = (v: number | null | undefined, digits = 1) =>
  v === null || v === undefined ? "—" : v.toLocaleString("es-UY", { maximumFractionDigits: digits, minimumFractionDigits: digits });
export const fmtDay = (d: string, year = false) =>
  new Date(`${d}T12:00:00`).toLocaleDateString("es-UY", { day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}) });

const W = 340;
const H = 200;
const L = 40;
const R = 330;
const T = 14;
const B = 172;

type Weight = { date: string; weight: number; avg: number };
type Line = { from: string; fromKg: number; to: string; toKg: number };

export function WeightChart({ weights, targetKg, projection, label }: { weights: Weight[]; targetKg: number | null; projection: Line | null; label: string }) {
  const start = weights[0]!.date;
  const end = projection && projection.to > weights.at(-1)!.date ? projection.to : weights.at(-1)!.date;
  const ys = [...weights.flatMap((w) => [w.weight, w.avg]), ...(targetKg === null ? [] : [targetKg]), ...(projection ? [projection.fromKg, projection.toKg] : [])];
  const pad = Math.max((Math.max(...ys) - Math.min(...ys)) * 0.1, 0.5);
  const lo = Math.min(...ys) - pad;
  const hi = Math.max(...ys) + pad;
  const span = Math.max(1, diffDays(start, end));
  const x = (d: string) => L + ((R - L) * diffDays(start, d)) / span;
  const y = (v: number) => B - ((B - T) * (v - lo)) / (hi - lo);
  const path = (pts: [string, number][]) => pts.map(([d, v], i) => `${i ? "L" : "M"}${x(d).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const ticks = [0, 1, 2, 3].map((i) => lo + ((hi - lo) * i) / 3);

  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={label} className="block h-auto">
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={R} y1={y(v)} y2={y(v)} stroke="var(--color-line)" strokeDasharray="3 4" />
            <text x={L - 6} y={y(v) + 3} textAnchor="end" fill="var(--color-soft)" fontSize="10">{fmt(v)}</text>
          </g>
        ))}
        {targetKg !== null && <line x1={L} x2={R} y1={y(targetKg)} y2={y(targetKg)} stroke="var(--color-ink)" strokeWidth="1.2" strokeDasharray="6 4" />}
        {weights.map((w) => <circle key={w.date} cx={x(w.date)} cy={y(w.weight)} r={weights.length > 60 ? 1.6 : 2.6} fill="var(--color-soft)" />)}
        <path d={path(weights.map((w) => [w.date, w.avg]))} fill="none" stroke="var(--color-accent)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
        {projection && (
          <path d={path([[projection.from, projection.fromKg], [projection.to, projection.toKg]])} fill="none" stroke="var(--color-accent-hi)" strokeWidth="2" strokeDasharray="2 4" strokeLinecap="round" />
        )}
        <text x={L} y={H - 8} fill="var(--color-soft)" fontSize="10">{fmtDay(start)}</text>
        <text x={R} y={H - 8} textAnchor="end" fill="var(--color-soft)" fontSize="10">{fmtDay(end)}</text>
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-soft">
        <span><span aria-hidden className="mr-1 inline-block size-2 rounded-full bg-soft" />Pesajes</span>
        <span><span aria-hidden className="mr-1 inline-block h-0.5 w-4 bg-accent align-middle" />Media móvil 7 días</span>
        {targetKg !== null && <span><span aria-hidden className="mr-1 inline-block w-4 border-t border-dashed border-ink align-middle" />Meta {fmt(targetKg)} kg</span>}
        {projection && <span><span aria-hidden className="mr-1 inline-block w-4 border-t-2 border-dotted border-accent-hi align-middle" />Proyección</span>}
      </figcaption>
      <table className="sr-only">
        <caption>Pesajes y media móvil</caption>
        <thead><tr><th scope="col">Fecha</th><th scope="col">Peso (kg)</th><th scope="col">Media 7 días (kg)</th></tr></thead>
        <tbody>
          {weights.map((w) => <tr key={w.date}><td>{fmtDay(w.date, true)}</td><td>{fmt(w.weight)}</td><td>{fmt(w.avg, 2)}</td></tr>)}
        </tbody>
      </table>
    </figure>
  );
}

// Weekly bars. `max` fixes the scale (100 for %); otherwise the largest value.
export function WeekBars({ items, label, unit, max, caption }: { items: { week: string; value: number; text: string }[]; label: string; unit: string; max?: number; caption: string }) {
  const top = max ?? Math.max(1, ...items.map((i) => i.value));
  const slot = (R - L) / Math.max(items.length, 1);
  const y = (v: number) => B - ((B - T) * v) / top;
  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={label} className="block h-auto">
        {[0, top / 2, top].map((v) => (
          <g key={v}>
            <line x1={L} x2={R} y1={y(v)} y2={y(v)} stroke="var(--color-line)" strokeDasharray="3 4" />
            <text x={L - 6} y={y(v) + 3} textAnchor="end" fill="var(--color-soft)" fontSize="10">{Math.round(v).toLocaleString("es-UY")}</text>
          </g>
        ))}
        {items.map((it, i) => (
          <rect key={it.week} x={L + i * slot + slot * 0.15} width={slot * 0.7} y={y(it.value)} height={Math.max(0, B - y(it.value))} rx="2" fill="var(--color-accent)">
            <title>{`Semana del ${fmtDay(it.week)}: ${it.text}`}</title>
          </rect>
        ))}
        {items.length > 0 && <text x={L} y={H - 8} fill="var(--color-soft)" fontSize="10">{fmtDay(items[0]!.week)}</text>}
        {items.length > 1 && <text x={R} y={H - 8} textAnchor="end" fill="var(--color-soft)" fontSize="10">{fmtDay(items.at(-1)!.week)}</text>}
      </svg>
      <figcaption className="mt-2 text-xs text-soft">{caption}</figcaption>
      <table className="sr-only">
        <caption>{label}</caption>
        <thead><tr><th scope="col">Semana del lunes</th><th scope="col">{unit}</th></tr></thead>
        <tbody>{items.map((it) => <tr key={it.week}><td>{fmtDay(it.week, true)}</td><td>{it.text}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}
