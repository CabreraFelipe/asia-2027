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
      <p className="text-sm text-soft">Indicá cuántos pares tenés de cada peso (un disco por lado).</p>
      <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3">
        {PLATES.map((weight, i) => <Field key={weight} id={`${id}-pair-${i}`} label={`Pares de ${fmtKg(weight)} kg`} inputMode="numeric" value={counts[i]} maxLength={2}
          aria-invalid={!/^\d+$/.test(counts[i]?.trim() ?? "") || Number(counts[i]) > MAX_PLATE_PAIRS}
          onChange={e => setCounts(current => current.map((x, j) => i === j ? e.target.value : x))} />)}
      </div>
      {!valid && <p className="text-xs text-danger">Poné una cantidad de 0 a {MAX_PLATE_PAIRS} pares por peso.</p>}
      <Button type="button" disabled={!valid} onClick={() => { if (valid) applyInventory(parsed); }}>Guardar discos</Button>
      {inventory !== null && <Button type="button" variant="ghost" onClick={() => applyInventory(null)}>Volver a discos estándar</Button>}
    </div>}
    {saveError && <Status tone="error">No pudimos guardar los discos en este dispositivo. El cambio se aplica solo acá.</Status>}
    <div role="status" className="grid min-w-0 gap-2 text-sm">
      {!target.trim() || !bar.trim() ? <p className="text-soft">Poné la carga total y el peso de la barra.</p>
        : !p ? <p className="text-danger">Revisá los pesos: usá múltiplos de 0,25 kg y una carga total igual o mayor a la barra.</p>
        : <div className="grid min-w-0 gap-3 rounded-xl bg-night p-3">
          <div>
            <p className="text-soft">{p.exact ? "Carga total" : "Carga más cercana por debajo"}</p>
            <p className="text-xl font-bold tabular-nums">{fmtKg(p.actual)} kg</p>
          </div>
          <p className="break-words"><span className="font-bold">Por lado:</span> {p.perSide.length ? PLATES.flatMap(weight => {
            const count = p.perSide.filter(x => x === weight).length;
            return count ? [`${count} × ${fmtKg(weight)} kg`] : [];
          }).join(" · ") : "sin discos"}</p>
          <div className="grid gap-1 border-t border-line pt-2">
            <p className="font-bold">Aproximaciones sugeridas</p>
            {w.length ? <ul className="grid gap-1">{w.map(x => <li key={x.kg} className="flex justify-between gap-2 text-soft"><span>{fmtKg(x.kg)} kg</span><span>{x.reps} reps</span></li>)}</ul> : <p className="text-soft">No hay cargas menores calculables.</p>}
          </div>
        </div>}
    </div>
    {warmupAction && w.length > 0 && <div className="grid gap-1">
      <Button type="button" disabled={editing || warmupAction.blocked !== null} onClick={() => {
        if (!editing && warmupAction.blocked === null) warmupAction.onApply(w);
      }}>Usar aproximaciones</Button>
      {(editing || warmupAction.blocked) && <p className="text-xs text-soft">{editing ? "Guardá o cerrá los discos primero." : warmupAction.blocked}</p>}
    </div>}
    <p className="text-xs text-soft">{inventory === null ? "Solo barra libre. El modo estándar supone pares sin límite de todos los pesos." : "Solo barra libre. Usa los pares que configuraste en este dispositivo."} Verificá el equipo antes de cargarlo.</p>
  </div>;
}
