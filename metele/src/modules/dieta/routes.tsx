import { useArrowProtection } from "../../account-navigation";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import { NavLink, type RouteObject, useSearchParams } from "react-router";
import { ADHERENCE, type FoodInput, type IntakeMetric, type IntakeSummary, intakeSummary, MEALS, targetLabel, type NutritionTarget } from "../../../shared/dieta";
import { useAccountApi } from "../../account";
import { useConfirmDialog } from "../../confirm-dialog";
import { Button, Card, Field, Status } from "../../ui";
import { Meta } from "./meta";
import { FoodForm, FoodLine, fmt, numOrNull, Select, TextArea } from "./parts";

type FoodRow = Omit<FoodInput, "kcal" | "protein" | "basis" | "meal"> & { id: string; kcal: number | null; protein: number | null; basis: string | null; carbs: number | null; fat: number | null; fiber: number | null; meal: string | null };
type Partial_ = { value: number | null; known: number };
type Target = NutritionTarget | null;
type Log = { intakeSource?: "foods" | null; adherence: keyof typeof ADHERENCE | null; steps: number | null; energy: number | null; sleep: number | null; recovery: number | null; notes: string | null };
type Day = { date: string; log: Log | null; foods: FoodRow[]; intake: IntakeSummary; totals: { n: number; kcal: number; protein: number; carbs: Partial_; fat: Partial_ }; target: Target };
type Saved = { id: string; kind: "favorite" | "recipe"; name: string; servings: number | null; data: Record<string, unknown> };
type Plan = { id: string; name: string; kind: string | null; created: string | null; review: string | null; calories: number | null; protein: number | null; fat: number | null; carbs: number | null };

const today = () => new Date().toLocaleDateString("en-CA");
const shift = (d: string, n: number) => {
  const x = new Date(`${d}T12:00:00`);
  x.setDate(x.getDate() + n);
  return x.toLocaleDateString("en-CA");
};
const fmtDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("es-UY", { weekday: "long", day: "numeric", month: "long" });
const post = (body: unknown, method = "POST") => ({ method, body: JSON.stringify(body) });
const partial = (p: Partial_, n: number) => (p.value == null ? "—" : `${fmt(p.value)} g${p.known < n ? " (incompleto)" : ""}`);

function DietaDay() {
  const api = useAccountApi();
  const [params, setParams] = useSearchParams();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.get("dia") ?? "") ? params.get("dia")! : today();
  const go = (d: string) => setParams(d === today() ? {} : { dia: d }, { replace: true });
  const [day, setDay] = useState<Day | null>(null);
  const [saved, setSaved] = useState<Saved[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [d, s] = await Promise.all([api<Day>(`/dieta/day/${date}`), api<{ saved: Saved[] }>("/dieta/saved")]);
      setDay(d);
      setSaved(s.saved);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [date, api]);
  useEffect(() => { load(); }, [load]);

  // Every mutation: run, reload, report.
  const act = async (fn: () => Promise<unknown>, done?: string) => {
    try {
      await fn();
      setMsg(done ?? null);
      await load();
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  return (
    <>
      <h1 className="text-3xl font-extrabold">Dieta</h1>
      <div className="flex items-end gap-2">
        <Button variant="ghost" aria-label="Día anterior" onClick={() => go(shift(date, -1))}>‹</Button>
        <div className="min-w-0 flex-1">
          <Field label="Fecha" id="dieta-date" type="date" value={date} onChange={(e) => e.target.value && go(e.target.value)} />
        </div>
        <Button variant="ghost" aria-label="Día siguiente" onClick={() => go(shift(date, 1))}>›</Button>
        {date !== today() && <Button variant="ghost" onClick={() => go(today())}>Hoy</Button>}
      </div>
      <p className="text-soft first-letter:uppercase">{fmtDay(date)}</p>
      {msg && <Status>{msg}</Status>}
      {error ? <Status tone="error">{error}</Status> : !day || day.date !== date ? <Status>Cargando el día…</Status> : (
        <>
          <Totals key={`totals-${date}`} day={day} act={act} />
          <Meals day={day} act={act} />
          <AddFood date={date} act={act} />
          <Library date={date} saved={saved} act={act} />
          <CheckinForm key={`checkin-${date}`} date={date} log={day.log} act={act} />
        </>
      )}
    </>
  );
}

type Act = (fn: () => Promise<unknown>, done?: string) => Promise<void>;

function Totals({ day, act }: { day: Day; act: Act }) {
  const api = useAccountApi();
  const { requestConfirm, confirmation } = useConfirmDialog();
  const [busy, setBusy] = useState(false);
  const { totals: t, target: g, intake } = day;
  const hasDeclared = intake.kcal.declared != null || intake.protein.declared != null;
  const useFoods = day.log?.intakeSource === "foods";
  const canUseFoods = intake.foods > 0 && intake.kcal.known === intake.foods && intake.protein.known === intake.foods;
  const changeSource = async () => {
    if (!await requestConfirm(useFoods
      ? { title: "¿Volver a los valores del respaldo?", description: "Los totales del día volverán a los valores importados.", confirmLabel: "Volver al respaldo" }
      : { title: "¿Usar el total de las comidas cargadas?", description: "Los totales del día se van a calcular con tus comidas registradas.", confirmLabel: "Usar comidas" })) return;
    setBusy(true);
    try {
      await act(() => api(`/dieta/day/${day.date}/intake-source`, post({ source: useFoods ? "declared" : "foods" }, "PUT")), "Total actualizado.");
    } finally { setBusy(false); }
  };
  const bothDeclared = intake.kcal.source === "declared" && intake.protein.source === "declared";
  const left = g && intake.kcal.source === "foods" && intake.kcal.known === intake.foods && intake.kcal.value != null ? g.calories - intake.kcal.value : null;
  const detail = (m: IntakeMetric) => m.source === "declared"
    ? bothDeclared ? null : "Del respaldo"
    : m.source === "foods" && m.known < intake.foods ? "Incompleto" : null;
  const kcalLabel = detail(intake.kcal), proteinLabel = detail(intake.protein);
  const src = !g ? "Todavía no tenés meta: completala en Mi meta" : targetLabel(g);
  return (
    <Card title="Totales del día">
      {confirmation}
      {bothDeclared && <p className="mb-2 text-xs text-soft">Del respaldo</p>}
      {useFoods && <p className="mb-2 text-xs text-soft">Comidas cargadas</p>}
      <dl className="grid grid-cols-2 gap-3">
        <div><dt className="text-sm text-soft">Calorías</dt><dd data-testid="intake-kcal" className="text-lg font-bold tabular-nums">{fmt(intake.kcal.value)}{g && ` / ${fmt(g.calories)}`}</dd>{kcalLabel && <dd className="text-xs text-soft">{kcalLabel}</dd>}</div>
        <div><dt className="text-sm text-soft">Proteína</dt><dd data-testid="intake-protein" className="text-lg font-bold tabular-nums">{fmt(intake.protein.value)}{g ? ` / ${fmt(g.protein)}` : ""} g</dd>{proteinLabel && <dd className="text-xs text-soft">{proteinLabel}</dd>}</div>
        <div><dt className="text-sm text-soft">Carbohidratos</dt><dd className="font-bold tabular-nums">{partial(t.carbs, t.n)}{g?.carbs != null && ` / ${fmt(g.carbs)} g`}</dd></div>
        <div><dt className="text-sm text-soft">Grasas</dt><dd className="font-bold tabular-nums">{partial(t.fat, t.n)}{g?.fat != null && ` / ${fmt(g.fat)} g`}</dd></div>
      </dl>
      {hasDeclared && (useFoods || intake.foods > 0) && <div className="mt-3 border-t border-line pt-3 text-sm">
        <p className="font-bold">{useFoods ? "Del respaldo" : "Comidas cargadas"}</p>
        <p data-testid="intake-detail" className="text-soft">{fmt(useFoods ? intake.kcal.declared : intake.kcal.subtotal)} kcal · {fmt(useFoods ? intake.protein.declared : intake.protein.subtotal)} g de proteína</p>
        {!useFoods && !canUseFoods && <p className="text-xs text-soft">Faltan datos de algunas comidas.</p>}
        {(useFoods || canUseFoods) && <Button variant="ghost" className="mt-2" disabled={busy} onClick={changeSource}>{useFoods ? "Volver al respaldo" : "Usar comidas cargadas"}</Button>}
      </div>}
      <p className="mt-3 text-sm text-soft">
        {left != null && (left >= 0 ? `Te quedan ${fmt(left)} kcal.` : `Te pasaste ${fmt(-left)} kcal.`)} {src}.
      </p>
    </Card>
  );
}

function Meals({ day, act }: { day: Day; act: Act }) {
  const api = useAccountApi();
  const { requestConfirm, confirmation } = useConfirmDialog();
  const [editing, setEditing] = useState<string | null>(null);
  const groups = [...MEALS, null].map((m) => ({ meal: m, rows: day.foods.filter((f) => (m === null ? !MEALS.includes(f.meal as never) : f.meal === m)) })).filter((g) => g.rows.length);
  return (
    <Card title="Comidas">
      {confirmation}
      {!groups.length && <p className="text-soft">No cargaste comidas este día.</p>}
      {groups.map(({ meal, rows }) => {
        const intake = intakeSummary(rows);
        const incomplete = intake.kcal.known < rows.length || intake.protein.known < rows.length;
        return (
          <section key={meal ?? "none"} className="mb-4">
            <h3 className="flex flex-wrap justify-between gap-2 font-bold"><span>{meal ?? "Sin clasificar"}</span><span data-testid="meal-total" className="text-sm text-soft tabular-nums">{fmt(intake.kcal.value)} kcal · {fmt(intake.protein.value)} g prot.</span></h3>
            {incomplete && <p className="text-xs text-soft">Incompleto</p>}
            <ul className="divide-y divide-line">
              {rows.map((f) =>
                editing === f.id ? (
                  <li key={f.id} className="py-3">
                    <FoodForm id={`edit-${f.id}`} initial={f} submit="Guardar cambios" onCancel={() => setEditing(null)}
                      onSubmit={async (x) => { await api(`/dieta/foods/${f.id}`, post(x, "PUT")); setEditing(null); await act(async () => {}, "Alimento actualizado."); }} />
                  </li>
                ) : (
                  <FoodLine key={f.id} f={f}>
                    <Button variant="ghost" onClick={() => setEditing(f.id)} aria-label={`Editar ${f.name}`}>Editar</Button>
                    <Button variant="ghost" aria-label={`Guardar ${f.name} en favoritos`}
                      onClick={() => act(() => api("/dieta/saved", post({ kind: "favorite", food: { ...f, meal: undefined } })), "Guardado en favoritos.")}>★</Button>
                    <Button variant="ghost" aria-label={`Quitar ${f.name}`}
                      onClick={async () => {
                        if (await requestConfirm({ title: "¿Quitar este alimento?", description: `«${f.name}» se va a quitar de este día.`, confirmLabel: "Quitar", tone: "danger" })) await act(() => api(`/dieta/foods/${f.id}`, { method: "DELETE" }), "Alimento quitado.");
                      }}>✕</Button>
                  </FoodLine>
                ),
              )}
            </ul>
          </section>
        );
      })}
    </Card>
  );
}

function AddFood({ date, act }: { date: string; act: Act }) {
  const api = useAccountApi();
  const [prefill, setPrefill] = useState<{ n: number; food?: Partial<FoodInput> }>({ n: 0 });
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  async function lookup(e: FormEvent) {
    e.preventDefault();
    setStatus("Buscando producto…");
    try {
      const { food } = await api<{ food: FoodInput }>(`/dieta/barcode/${code.trim()}`);
      setPrefill((p) => ({ n: p.n + 1, food }));
      setStatus("Producto encontrado (valores cada 100 g). Verificá la etiqueta y ajustá la base antes de sumar.");
    } catch (err) {
      setStatus((err as Error).message);
    }
  }
  return (
    <Card title="Añadir alimento">
      <form onSubmit={lookup} className="mb-4 flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Field label="Código de barras" id="dieta-barcode" inputMode="numeric" pattern="\d{1,14}" maxLength={14} required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
        </div>
        <Button type="submit" variant="ghost">Buscar</Button>
      </form>
      {status && <p role="status" className="mb-3 text-sm text-soft">{status}</p>}
      <FoodForm key={prefill.n} id="add" initial={prefill.food} submit="Sumar al día"
        onSubmit={async (f) => { await api(`/dieta/day/${date}/foods`, post(f)); setPrefill((p) => ({ n: p.n + 1 })); setStatus(null); await act(async () => {}, `${f.name} sumado al día.`); }} />
    </Card>
  );
}

function Library({ date, saved, act }: { date: string; saved: Saved[]; act: Act }) {
  const api = useAccountApi();
  const { requestConfirm, confirmation } = useConfirmDialog();
  const [meal, setMeal] = useState("");
  const [editing, setEditing] = useState<Saved | "new" | null>(null);
  const use = (s: Saved, servings: number) =>
    act(() => api(`/dieta/day/${date}/saved/${s.id}`, post({ servings, meal: meal || null })), `${s.name} sumado al día.`);
  const favs = saved.filter((s) => s.kind === "favorite");
  const recipes = saved.filter((s) => s.kind === "recipe");
  return (
    <Card title="Favoritos y recetas">
      {confirmation}
      <Select label="Sumar a la comida" id="lib-meal" value={meal} onChange={(e) => setMeal(e.target.value)}>
        <option value="">Sin clasificar</option>
        {MEALS.map((m) => <option key={m}>{m}</option>)}
      </Select>
      <h3 className="mt-4 font-bold">Favoritos</h3>
      {!favs.length && <p className="text-sm text-soft">Guardá un alimento con ★ para tenerlo a un toque.</p>}
      <ul className="divide-y divide-line">
        {favs.map((s) => (
          <FoodLine key={s.id} f={{ ...num(s.data), name: s.name }}>
            <Button onClick={() => use(s, 1)} aria-label={`Sumar ${s.name}`}>Sumar</Button>
            <Button variant="ghost" aria-label={`Quitar favorito ${s.name}`} onClick={async () => {
              if (await requestConfirm({ title: "¿Quitar este favorito?", description: `«${s.name}» se quita de tus favoritos. Tus registros se mantienen.`, confirmLabel: "Quitar", tone: "danger" })) await act(() => api(`/dieta/saved/${s.id}`, { method: "DELETE" }), "Favorito quitado.");
            }}>✕</Button>
          </FoodLine>
        ))}
      </ul>
      <h3 className="mt-4 font-bold">Recetas</h3>
      <ul className="divide-y divide-line">
        {recipes.map((s) => <RecipeLine key={s.id} s={s} onUse={(n) => use(s, n)} onEdit={() => setEditing(s)} onDelete={async () => {
          if (await requestConfirm({ title: "¿Quitar esta receta?", description: `«${s.name}» se quita de tus recetas. Tus registros se mantienen.`, confirmLabel: "Quitar", tone: "danger" })) await act(() => api(`/dieta/saved/${s.id}`, { method: "DELETE" }), "Receta quitada.");
        }} />)}
      </ul>
      {editing ? (
        <RecipeEditor key={editing === "new" ? "new" : editing.id} recipe={editing === "new" ? null : editing} onDone={() => setEditing(null)} act={act} />
      ) : (
        <Button variant="ghost" className="mt-3" onClick={() => setEditing("new")}>Crear receta</Button>
      )}
    </Card>
  );
}

const num = (d: Record<string, unknown>) => {
  const n = (v: unknown) => (typeof v === "number" ? v : null);
  return { basis: String(d.basis ?? "Porción"), kcal: n(d.kcal) ?? 0, protein: n(d.protein) ?? 0, carbs: n(d.carbs), fat: n(d.fat), fiber: n(d.fiber ?? d.fiber830) };
};

function RecipeLine({ s, onUse, onEdit, onDelete }: { s: Saved; onUse: (n: number) => void; onEdit: () => void; onDelete: () => void }) {
  const [n, setN] = useState("1");
  const ing = Array.isArray(s.data.ingredients) ? s.data.ingredients.length : 0;
  return (
    <li className="grid gap-2 py-3">
      <span><span className="block font-bold">{s.name}</span><span className="text-sm text-soft">Rinde {s.servings ?? s.data.servings as number} porciones · {ing} ingredientes</span></span>
      <div className="flex flex-wrap items-end gap-2">
        <div className="w-28"><Field label="Porciones" id={`portions-${s.id}`} type="number" min={0.01} max={50} step="any" inputMode="decimal" value={n} onChange={(e) => setN(e.target.value)} /></div>
        <Button onClick={() => { const q = numOrNull(n); if (q) onUse(q); }} aria-label={`Sumar ${s.name}`}>Sumar</Button>
        <Button variant="ghost" onClick={onEdit} aria-label={`Editar receta ${s.name}`}>Editar</Button>
        <Button variant="ghost" onClick={onDelete} aria-label={`Quitar receta ${s.name}`}>✕</Button>
      </div>
    </li>
  );
}

function RecipeEditor({ recipe, onDone, act }: { recipe: Saved | null; onDone: () => void; act: Act }) {
  const api = useAccountApi();
  const [ingredients, setIngredients] = useState<FoodInput[]>(() => (Array.isArray(recipe?.data.ingredients) ? (recipe.data.ingredients as Record<string, unknown>[]).map((x) => ({ ...num(x), name: String(x.name ?? "Ingrediente") })) : []));
  const [k, setK] = useState(0);
  const [error, setError] = useState<string | null>(null);
  useArrowProtection("dirty");
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body = { kind: "recipe", name: String(fd.get("name")), servings: Number(fd.get("servings")), ingredients };
    try {
      await api(recipe ? `/dieta/saved/${recipe.id}` : "/dieta/saved", post(body, recipe ? "PUT" : "POST"));
      onDone();
      await act(async () => {}, "Receta guardada.");
    } catch (err) {
      setError((err as Error).message);
    }
  }
  return (
    <div className="mt-4 grid gap-4 rounded-card border border-line p-4">
      <h3 className="font-bold">{recipe ? "Editar receta" : "Crear receta"}</h3>
      <p className="text-sm text-soft">Añadí los ingredientes con sus cantidades reales e indicá cuántas porciones rinde.</p>
      <ul className="divide-y divide-line">
        {ingredients.map((f, i) => (
          <FoodLine key={`${f.name}-${i}`} f={f}>
            <Button variant="ghost" aria-label={`Quitar ingrediente ${f.name}`} onClick={() => setIngredients((l) => l.filter((_, j) => j !== i))}>✕</Button>
          </FoodLine>
        ))}
      </ul>
      <FoodForm key={k} id="ingredient" withMeal={false} submit="Añadir ingrediente"
        onSubmit={async (f) => { setIngredients((l) => [...l, f]); setK((x) => x + 1); }} />
      <form onSubmit={save} className="grid gap-3">
        <Field label="Nombre de receta" id="recipe-name" name="name" required maxLength={100} defaultValue={recipe?.name ?? ""} />
        <Field label="Porciones" id="recipe-servings" name="servings" type="number" required min={1} max={50} step={1} defaultValue={recipe?.servings ?? 2} />
        {error && <p role="alert" className="text-danger">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit">Guardar receta</Button>
          <Button type="button" variant="ghost" onClick={onDone}>Cancelar</Button>
        </div>
      </form>
    </div>
  );
}

function CheckinForm({ date, log, act }: { date: string; log: Log | null; act: Act }) {
  const api = useAccountApi();
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body = {
      adherence: String(fd.get("adherence")) || null, steps: numOrNull(fd.get("steps")), energy: numOrNull(fd.get("energy")),
      sleep: numOrNull(fd.get("sleep")), recovery: numOrNull(fd.get("recovery")), notes: String(fd.get("notes") ?? ""),
    };
    act(() => api(`/dieta/day/${date}`, post(body, "PUT")), "Registro guardado.");
  }
  const five = <>{["", "1", "2", "3", "4", "5"].map((v) => <option key={v} value={v}>{v || "—"}</option>)}</>;
  return (
    <Card title="Registro diario">
      <form onSubmit={save} className="grid gap-3">
        <Select label="Cumplimiento del plan" id="ck-ad" name="adherence" defaultValue={log?.adherence ?? ""}>
          <option value="">Sin registrar</option>
          {Object.entries(ADHERENCE).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Pasos manuales" id="ck-steps" name="steps" type="number" min={0} max={200000} inputMode="numeric" defaultValue={log?.steps ?? ""} />
          <Select label="Energía / 5" id="ck-energy" name="energy" defaultValue={String(log?.energy ?? "")}>{five}</Select>
          <Field label="Sueño (horas)" id="ck-sleep" name="sleep" type="number" min={0} max={24} step={0.25} inputMode="decimal" defaultValue={log?.sleep ?? ""} />
          <Select label="Recuperación / 5" id="ck-recovery" name="recovery" defaultValue={String(log?.recovery ?? "")}>{five}</Select>
        </div>
        <TextArea label="Notas (opcional)" id="ck-notes" name="notes" maxLength={5000} rows={3} defaultValue={log?.notes ?? ""} />
        <Button type="submit">Guardar registro</Button>
      </form>
    </Card>
  );
}

function Plans() {
  const api = useAccountApi();
  const { requestConfirm, confirmation } = useConfirmDialog();
  const [data, setData] = useState<{ plans: Plan[]; activeId: string | null } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const load = useCallback(() => api<{ plans: Plan[]; activeId: string | null }>("/dieta/plans").then(setData, (e) => setMsg(e.message)), [api]);
  useEffect(() => { load(); }, [load]);
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    try {
      await api("/dieta/plans", post({
        name: String(fd.get("name")), kind: String(fd.get("kind")) || null, review: String(fd.get("review")) || null,
        calories: Number(fd.get("calories")), protein: Number(fd.get("protein")), fat: Number(fd.get("fat")),
        shares: [0, 1, 2, 3].map((i) => Number(fd.get(`share${i}`))),
      }));
      form.reset();
      setMsg("Plan creado y aplicado como meta vigente.");
      await load();
    } catch (err) {
      setMsg((err as Error).message);
    }
  }
  const activate = async (p: Plan) => {
    if (!await requestConfirm({ title: "¿Aplicar este plan?", description: `«${p.name}» pasa a ser tu meta diaria.`, confirmLabel: "Aplicar" })) return;
    try { await api(`/dieta/plans/${p.id}/activate`, { method: "POST" }); setMsg(`${p.name} aplicado.`); await load(); } catch (err) { setMsg((err as Error).message); }
  };
  return (
    <>
      {confirmation}
      <h1 className="text-3xl font-extrabold">Planes de nutrición</h1>
      {msg && <Status>{msg}</Status>}
      <Card title="Tus planes">
        {!data ? <Status>Cargando…</Status> : !data.plans.length ? <p className="text-soft">Todavía no tenés planes. Podés elegir tu meta en Mi meta.</p> : (
          <ul className="divide-y divide-line">
            {data.plans.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span className="min-w-0">
                  <span className="block font-bold">{p.name}{p.id === data.activeId && <span className="ml-2 text-sm text-accent">Vigente</span>}</span>
                  <span className="block text-sm text-soft">{[p.kind, `${fmt(p.calories)} kcal`, `${fmt(p.protein)} g prot.`, p.fat != null && `${p.fat} g grasas`, p.carbs != null && `${fmt(p.carbs)} g carb.`].filter(Boolean).join(" · ")}</span>
                  <span className="block text-sm text-soft">{p.created ? `Creado ${p.created}` : ""}{p.review ? ` · Revisión ${p.review}` : ""}</span>
                </span>
                {p.id !== data.activeId && p.calories != null && p.protein != null && <Button variant="ghost" onClick={() => activate(p)} aria-label={`Aplicar ${p.name}`}>Aplicar</Button>}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="Nuevo plan">
        <form onSubmit={create} className="grid gap-3">
          <Field label="Nombre" id="plan-name" name="name" required maxLength={100} />
          <Field label="Tipo (opcional)" id="plan-kind" name="kind" maxLength={100} placeholder="Ej. Déficit moderado" />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Energía diaria (kcal)" id="plan-kcal" name="calories" type="number" required min={1000} max={6000} step={1} />
            <Field label="Proteína (g)" id="plan-protein" name="protein" type="number" required min={30} max={400} step={1} />
            <Field label="Grasas (g)" id="plan-fat" name="fat" type="number" required min={20} max={150} step={1} />
            <Field label="Revisión (opcional)" id="plan-review" name="review" type="date" />
          </div>
          <p className="text-sm text-soft">Carbohidratos por diferencia. Reparto por comida (%), suma 100:</p>
          <div className="grid grid-cols-2 gap-3">
            {["Desayuno", "Almuerzo", "Merienda", "Cena"].map((m, i) => (
              <Field key={m} label={`${m} (%)`} id={`plan-share${i}`} name={`share${i}`} type="number" required min={5} max={85} step={1} defaultValue={[10, 35, 20, 35][i]} />
            ))}
          </div>
          <Button type="submit">Crear y aplicar</Button>
        </form>
      </Card>
    </>
  );
}

function Tabs() {
  const cls = ({ isActive }: { isActive: boolean }) => `min-h-11 rounded-xl px-4 py-2.5 font-bold ${isActive ? "bg-line text-ink" : "text-soft"}`;
  return (
    <nav aria-label="Dieta" className="flex gap-2">
      <NavLink to="/dieta" end className={cls}>Día</NavLink>
      <NavLink to="/dieta/meta" className={cls}>Mi meta</NavLink>
      <NavLink to="/dieta/planes" className={cls}>Planes</NavLink>
    </nav>
  );
}

// Owned by the dieta module. Paths are relative to "/dieta".
export const routes: RouteObject[] = [
  { index: true, element: <><Tabs /><DietaDay /></> },
  { path: "meta", element: <><Tabs /><Meta /></> },
  { path: "planes", element: <><Tabs /><Plans /></> },
];
