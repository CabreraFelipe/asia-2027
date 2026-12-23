import { useArrowProtection } from "../../account-navigation";
import { useState } from "react";
import { DEFAULT_BAR, MAX_PLATE_PAIRS, PLATES, plates, validPlateInventory, warmups, type PlateInventory, type WarmupSuggestion } from "../../../shared/gym";
import { useAccountId } from "../../account";
import { Button, Field, Status } from "../../ui";
import { fmtKg } from "./model";

const inventoryKey = (userId: string) => `metele-gym-plates:v1:${userId}`;
function loadInventory(userId: string): PlateInventory | null {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(inventoryKey(userId)) ?? "null");
    return validPlateInventory(saved) ? saved : null;
  } catch {
    return null;
  }
}
function saveInventory(userId: string, inventory: PlateInventory | null) {
  try {
    if (inventory === null) localStorage.removeItem(inventoryKey(userId));
    else localStorage.setItem(inventoryKey(userId), JSON.stringify(inventory));
    return true;
  } catch {
    return false;
  }
}
const countFields = (inventory: PlateInventory | null) => PLATES.map((_, i) => String(inventory?.[i] ?? 0));

// Illustrative side view: the exact calculation below remains the source of truth.
// Larger disks sit nearest the collars, and both sides always use the same load.
const diskAppearance: Record<number, { height: number; color: string }> = {
  25: { height: 76, color: "#a9473c" },
  20: { height: 70, color: "#477cae" },
  15: { height: 62, color: "#c69a38" },
  10: { height: 54, color: "#488b70" },
  5: { height: 42, color: "#9badc3" },
  2.5: { height: 34, color: "#75849b" },
  1.25: { height: 26, color: "#53657f" },
};

function BarbellPreview({ bar, perSide }: { bar: number | null; perSide: readonly number[] }) {
  // For very long loads, show one stack for each weight instead of tiny individual disks.
  // The exact count still appears in the per-side breakdown and screen reader description.
  const grouped = perSide.length > 8;
  const disks = grouped ? PLATES.flatMap(weight => {
    const count = perSide.filter(p => p === weight).length;
    return count ? [{ weight, count }] : [];
  }) : perSide.map(weight => ({ weight, count: 1 }));
  const label = perSide.length && bar !== null
    ? `Barra de ${fmtKg(bar)} kg con ${perSide.length} ${perSide.length === 1 ? "disco" : "discos"} por lado`
    : bar === null ? "Barra sin discos" : `Barra vacía de ${fmtKg(bar)} kg`;
  const stack = (side: "left" | "right") => (
    <div data-side={side} className={`relative z-10 flex h-full min-w-0 items-center gap-[2px] ${side === "left" ? "justify-end" : "justify-start"}`}>
      <span aria-hidden className="absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 rounded-sm border border-soft/30 bg-line" />
      {side === "right" && <span className="relative h-7 w-1.5 shrink-0 rounded-sm bg-soft" />}
      {(side === "left" ? [...disks].reverse() : disks).map(({ weight, count }, i) => {
        const appearance = diskAppearance[weight]!;
        return <span key={`${weight}-${i}`} data-weight={weight} data-count={count}
          title={`${count} × ${fmtKg(weight)} kg`}
          className="relative min-w-0 rounded-[3px] border border-night shadow-sm transition-[height] motion-reduce:transition-none"
          style={{ height: appearance.height, flex: `0 1 ${count > 1 ? 16 : 10}px`, background: count > 1
            ? `repeating-linear-gradient(90deg, ${appearance.color}, ${appearance.color} 4px, #0b1422 4px, #0b1422 5px)`
            : appearance.color }} />;
      })}
      {side === "left" && <span className="relative h-7 w-1.5 shrink-0 rounded-sm bg-soft" />}
    </div>
  );
  return <div className="grid min-w-0 gap-0.5">
    <div role="img" aria-label={label} data-testid="plate-bar" data-state={perSide.length ? "loaded" : "empty"}
      className="relative mx-auto grid h-24 w-full max-w-[30rem] grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)_minmax(0,1fr)] items-center px-1">
      <div aria-hidden className="absolute inset-x-1 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-soft" />
      {stack("left")}
      <span aria-hidden className="relative h-1.5 min-w-0 bg-soft" />
      {stack("right")}
    </div>
    {grouped && <p className="text-center text-xs text-soft">Vista resumida de los discos.</p>}
  </div>;
}

type WarmupAction = { blocked: string | null; onApply: (suggestions: readonly WarmupSuggestion[]) => void };
type PlateCalcProps = { id: string; warmupAction?: WarmupAction };

export function PlateCalc({ id, warmupAction }: PlateCalcProps) {
  const userId = useAccountId();
  return <AccountPlateCalc key={userId} id={id} userId={userId} warmupAction={warmupAction} />;
}

function AccountPlateCalc({ id, userId, warmupAction }: PlateCalcProps & { userId: string }) {
  const [target, setTarget] = useState("");
  const [bar, setBar] = useState(String(DEFAULT_BAR));
  const [inventory, setInventory] = useState<PlateInventory | null>(() => loadInventory(userId));
  const [editing, setEditing] = useState(false);
  const [counts, setCounts] = useState(() => countFields(inventory));
  const [saveError, setSaveError] = useState(false);
  useArrowProtection(editing && counts.some((v, i) => v !== countFields(inventory)[i]) ? "dirty" : null);
  const parsed = counts.map(x => /^\d+$/.test(x.trim()) ? Number(x) : NaN);
  const valid = validPlateInventory(parsed);
  const t = Number(target.replace(",", ".")), b = Number(bar.replace(",", "."));
  const equipment = inventory ?? undefined;
  const barValid = bar.trim() !== "" && Number.isInteger(b * 4) && b >= 0.25 && b <= 100;
  const p = target.trim() && bar.trim() ? plates(t, b, equipment) : null;
  const w = p ? warmups(p.actual, b, equipment) : [];
  function applyInventory(next: PlateInventory | null) {
    setInventory(next);
    setSaveError(!saveInventory(userId, next));
    setEditing(false);
  }

  return <div className="grid min-w-0 gap-3">
    <div className="grid min-w-0 grid-cols-2 gap-3">
      <Field id={`${id}-target`} label="Carga total (kg)" inputMode="decimal" value={target} onChange={e => setTarget(e.target.value)} />
      <Field id={`${id}-bar`} label="Barra (kg)" inputMode="decimal" value={bar} onChange={e => setBar(e.target.value)} />
    </div>
    <button type="button" className="flex min-h-11 min-w-0 items-center justify-between gap-2 rounded-xl border border-line bg-night px-3 py-2 text-left text-sm"
      aria-expanded={editing} aria-controls={editing ? `${id}-inventory` : undefined}
      onClick={() => { setCounts(countFields(inventory)); setEditing(!editing); }}>
      <span className="font-bold text-ink">Discos disponibles</span>
      <span className="text-right text-soft">{inventory !== null ? "Personalizados" : "Estándar"} <span aria-hidden>{editing ? "▴" : "▾"}</span></span>
    </button>
    {editing && <div id={`${id}-inventory`} className="grid min-w-0 gap-3 rounded-xl border border-line bg-night p-3">
      <p className="text-sm text-soft">Un par son 2 discos iguales. Poné cuántos pares tenés de cada peso.</p>
      <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3">
        {PLATES.map((weight, i) => <Field key={weight} id={`${id}-pair-${i}`} label={`Pares de ${fmtKg(weight)} kg`} inputMode="numeric" value={counts[i]} maxLength={2}
          aria-invalid={!/^\d+$/.test(counts[i]?.trim() ?? "") || Number(counts[i]) > MAX_PLATE_PAIRS}
          onChange={e => setCounts(current => current.map((x, j) => i === j ? e.target.value : x))} />)}
      </div>
      {!valid && <p className="text-xs text-danger">Poné una cantidad de 0 a {MAX_PLATE_PAIRS} pares por peso.</p>}
      <Button type="button" disabled={!valid} onClick={() => { if (valid) applyInventory(parsed); }}>Guardar discos</Button>
      {inventory !== null && <Button type="button" variant="ghost" onClick={() => applyInventory(null)}>Volver a discos estándar</Button>}
    </div>}
    {saveError && <Status tone="error">No pudimos guardar tus discos. Se usan solo en esta pantalla.</Status>}
    <div role="status" className="grid min-w-0 gap-2 rounded-xl bg-night p-3 text-sm">
      <BarbellPreview bar={barValid ? b : null} perSide={p?.perSide ?? []} />
      {!p && <p className="text-center font-bold tabular-nums">{barValid ? `Barra vacía · ${fmtKg(b)} kg` : "Barra vacía"}</p>}
      {!barValid ? <p className="text-danger">El peso de la barra tiene que ir de 0,25 en 0,25 kg (hasta 100 kg).</p>
        : !target.trim() ? <p className="text-center text-soft">Ingresá la carga total para ver los discos.</p>
        : !p ? <p className="text-danger">{t < b ? "La carga total no puede ser menor al peso de la barra." : "Ingresá una carga válida, en múltiplos de 0,25 kg y hasta 1000 kg."}</p>
        : <div className="grid min-w-0 gap-3">
          <div className="text-center">
            <p className="text-soft">{p.exact ? "Carga total" : "Carga posible con tus discos"}</p>
            <p className="text-2xl font-extrabold tabular-nums">{fmtKg(p.actual)} kg</p>
            {!p.exact && <p className="text-xs text-accent">No llegás a {fmtKg(t)} kg con estos discos.</p>}
          </div>
          <p className="break-words text-center"><span className="font-bold">Por lado:</span> {p.perSide.length ? PLATES.flatMap(weight => {
            const count = p.perSide.filter(x => x === weight).length;
            return count ? [`${count} × ${fmtKg(weight)} kg`] : [];
          }).join(" · ") : "sin discos"}</p>
          <div className="grid gap-1 border-t border-line pt-2">
            <p className="font-bold">Aproximaciones sugeridas</p>
            {w.length ? <ul className="grid gap-1">{w.map(x => <li key={x.kg} className="flex justify-between gap-2 text-soft"><span>{fmtKg(x.kg)} kg</span><span>{x.reps} reps</span></li>)}</ul> : <p className="text-soft">No hay cargas menores disponibles.</p>}
          </div>
        </div>}
    </div>
    {warmupAction && w.length > 0 && <div className="grid gap-1">
      <Button type="button" disabled={editing || warmupAction.blocked !== null} onClick={() => {
        if (!editing && warmupAction.blocked === null) warmupAction.onApply(w);
      }}>Usar aproximaciones</Button>
      {(editing || warmupAction.blocked) && <p className="text-xs text-soft">{editing ? "Guardá o cerrá los discos primero." : warmupAction.blocked}</p>}
    </div>}
    <p className="text-xs text-soft">{inventory === null ? "Modo estándar: suponemos que tenés todos los discos que necesitás. Si te falta alguno, ajustá los disponibles." : "Calculamos con los discos que guardaste."} Solo para barra libre. Comprobá el peso de la barra y los discos.</p>
  </div>;
}
