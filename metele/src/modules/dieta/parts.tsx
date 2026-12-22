import { useArrowProtection } from "../../account-navigation";
import { type FormEvent, type ReactNode, type SelectHTMLAttributes, useState } from "react";
import { type Food, type FoodInput, MEALS } from "../../../shared/dieta";
import { Button, Field } from "../../ui";

export const fmt = (v: number | null | undefined) => (v == null ? "—" : v.toLocaleString("es-UY", { maximumFractionDigits: 1 }));
const input = "min-h-11 w-full min-w-0 rounded-xl border border-line bg-night px-3 text-base text-ink";

export function Select({ label, id, children, ...p }: { label: string; id: string; children: ReactNode } & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label htmlFor={id} className="grid min-w-0 gap-1.5 text-sm text-soft">
      {label}
      <select id={id} {...p} className={input}>{children}</select>
    </label>
  );
}

export function TextArea({ label, id, ...p }: { label: string; id: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <label htmlFor={id} className="grid min-w-0 gap-1.5 text-sm text-soft">
      {label}
      <textarea id={id} {...p} className={`${input} py-2`} />
    </label>
  );
}

export const numOrNull = (v: FormDataEntryValue | null) => (v === null || String(v).trim() === "" ? null : Number(String(v).replace(",", ".")));

type Line = { name: string; basis: string | null; kcal: number | null; protein: number | null; carbs?: number | null; fat?: number | null; fiber?: number | null };
export function FoodLine({ f, children }: { f: Line; children?: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2">
      <span className="min-w-0 flex-1">
        <span className="block break-words font-bold">{f.name}</span>
        <span className="block break-words text-sm text-soft">
          {f.basis ? `${f.basis} · ` : ""}{fmt(f.kcal)} kcal · {fmt(f.protein)} g prot. · {fmt(f.carbs)} g carb. · {fmt(f.fat)} g grasas{f.fiber != null && ` · ${fmt(f.fiber)} g fibra`}
        </span>
      </span>
      {children && <span className="flex flex-wrap gap-2">{children}</span>}
    </li>
  );
}

// Imported rows may lack mandatory values for a new entry. Leave those inputs blank instead of inventing zero.
type FoodInitial = Omit<Partial<FoodInput>, "basis" | "kcal" | "protein" | "meal"> & { basis?: string | null; kcal?: number | null; protein?: number | null; meal?: string | null };
// Same fields as V10.6's editor: name, base, kcal, protein, optional carbs/fat/fiber, meal.
export function FoodForm({ id, initial, withMeal = true, submit, onSubmit, onCancel }: {
  id: string; initial?: FoodInitial; withMeal?: boolean; submit: string; onSubmit: (f: FoodInput) => Promise<void>; onCancel?: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useArrowProtection(busy ? "busy" : null);
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const meal = String(fd.get("meal") ?? "");
    setBusy(true);
    setError(null);
    try {
      await onSubmit({
        name: String(fd.get("name")), basis: String(fd.get("basis")),
        kcal: numOrNull(fd.get("kcal")) as number, protein: numOrNull(fd.get("protein")) as number,
        carbs: numOrNull(fd.get("carbs")), fat: numOrNull(fd.get("fat")), fiber: numOrNull(fd.get("fiber")),
        meal: withMeal && meal ? (meal as Food["meal"]) : null,
        barcode: initial?.barcode ?? null, source: initial?.source ?? "manual", origin: initial?.origin ?? null,
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const n = (k: keyof FoodInput) => (initial?.[k] ?? "") as string | number;
  return (
    <form onSubmit={send} className="grid gap-3">
      <Field label="Alimento o plato" id={`${id}-name`} name="name" required maxLength={200} defaultValue={n("name")} placeholder="Ej. pollo con arroz" />
      <Field label="Base nutricional" id={`${id}-basis`} name="basis" required maxLength={100} defaultValue={n("basis")} placeholder="Ej. 100 g, 1 plato o 1 porción" />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Calorías (kcal)" id={`${id}-kcal`} name="kcal" type="number" required min={0} max={15000} step="any" inputMode="decimal" defaultValue={n("kcal")} />
        <Field label="Proteína (g)" id={`${id}-protein`} name="protein" type="number" required min={0} max={1000} step="any" inputMode="decimal" defaultValue={n("protein")} />
        <Field label="Carbohidratos (g, opcional)" id={`${id}-carbs`} name="carbs" type="number" min={0} max={2000} step="any" inputMode="decimal" defaultValue={n("carbs")} />
        <Field label="Grasas (g, opcional)" id={`${id}-fat`} name="fat" type="number" min={0} max={1000} step="any" inputMode="decimal" defaultValue={n("fat")} />
        <Field label="Fibra (g, opcional)" id={`${id}-fiber`} name="fiber" type="number" min={0} max={300} step="any" inputMode="decimal" defaultValue={n("fiber")} />
        {withMeal && (
          <Select label="Comida" id={`${id}-meal`} name="meal" defaultValue={n("meal")}>
            <option value="">Sin clasificar</option>
            {MEALS.map((m) => <option key={m}>{m}</option>)}
          </Select>
        )}
      </div>
      {initial?.origin && <p className="text-sm text-soft">{initial.origin}</p>}
      {error && <p role="alert" className="text-danger">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>{submit}</Button>
        {onCancel && <Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button>}
      </div>
    </form>
  );
}
