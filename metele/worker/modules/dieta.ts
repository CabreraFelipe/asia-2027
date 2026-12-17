import { and, asc, desc, eq, max, sql } from "drizzle-orm";
import { Hono } from "hono";
import type { z } from "zod";
import {
  checkinInput, day, foodInput, pickTarget, planCarbs, planInput, recipePortion, savedInput, scale, toFood, totals, intakeSummary, intakeSourceInput, useSavedInput,
} from "../../shared/dieta";
import { baseTarget } from "../../shared/meta";
import { coachDay, intakeEvidence } from "../../shared/coach-context";
import { bodyMeasurements, dailyLogs, foodEntries, nutritionPlans, savedFoods, userSettings } from "../db/schema";
import { type AppEnv, db } from "../session";
import { withVerifiedDeclaration } from "../intake-history";

// Mounted at /api/dieta behind requireUser: c.get("userId") is always set. Every query must filter by it.
export const dieta = new Hono<AppEnv>();

const MAX_FOODS = 80; // V10.6 cap per day
const bad = (issues: z.core.$ZodIssue[]) => issues[0]?.message ?? "Datos inválidos.";

async function parse<T extends z.ZodType>(schema: T, req: Request): Promise<{ ok: true; data: z.output<T> } | { ok: false; error: string }> {
  const r = schema.safeParse(await req.json().catch(() => undefined));
  return r.success ? { ok: true, data: r.data } : { ok: false, error: bad(r.error.issues) };
}

const validDay = (d: string) => day.safeParse(d).success && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;

async function plansAndTarget(env: Env, userId: string) {
  const d = db(env);
  const plans = await d.select().from(nutritionPlans).where(eq(nutritionPlans.userId, userId)).orderBy(desc(nutritionPlans.created), desc(sql`rowid`));
  const settings = await d.select().from(userSettings).where(eq(userSettings.userId, userId)).get();
  const latest = await d.select({ weight: bodyMeasurements.weight }).from(bodyMeasurements).where(eq(bodyMeasurements.userId, userId)).orderBy(desc(bodyMeasurements.date)).get();
  return { plans, ...pickTarget(plans, settings, baseTarget(settings, latest?.weight)), settings };
}

const foodsOf = (env: Env, userId: string, date: string) =>
  db(env).select().from(foodEntries).where(and(eq(foodEntries.userId, userId), eq(foodEntries.date, date))).orderBy(asc(foodEntries.position));

async function addFood(env: Env, userId: string, date: string, food: z.output<typeof foodInput>) {
  const d = db(env);
  const where = and(eq(foodEntries.userId, userId), eq(foodEntries.date, date));
  const [{ n, top }] = (await d.select({ n: sql<number>`count(*)`, top: max(foodEntries.position) }).from(foodEntries).where(where)) as [{ n: number; top: number | null }];
  if (n >= MAX_FOODS) return null;
  const row = { ...food, id: crypto.randomUUID(), userId, date, position: (top ?? -1) + 1 };
  await d.insert(foodEntries).values(row);
  return row;
}

dieta.get("/day/:date", async (c) => {
  const date = c.req.param("date");
  if (!validDay(date)) return c.json({ error: "Fecha inválida." }, 400);
  const userId = c.get("userId");
  const log = await db(c.env).select().from(dailyLogs).where(and(eq(dailyLogs.userId, userId), eq(dailyLogs.date, date))).get();
  const foods = await foodsOf(c.env, userId, date);
  const { target } = await plansAndTarget(c.env, userId);
  const declared = await withVerifiedDeclaration(c.env, userId, date, log);
  const intake = intakeSummary(foods, declared);
  return c.json({ date, log: log ?? null, foods, totals: totals(foods), intake, target, coachEvidence: intakeEvidence(intake,log?.extra) });
});

// Self-reported completion of the actual canonical totals, not an AI permission.
dieta.put("/day/:date/coach-confirmation", async (c) => {
  const date = c.req.param("date"), userId = c.get("userId");
  if (!validDay(date) || date > coachDay()) return c.json({ error: "Elegí un día válido, no futuro." }, 400);
  const body = await c.req.json().catch(()=>null) as { key?: unknown } | null;
  if (!body || (body.key !== false && (typeof body.key !== "string" || body.key.length > 500))) return c.json({ error: "Confirmación inválida." },400);
  const database = db(c.env);
  const log = await database.select().from(dailyLogs).where(and(eq(dailyLogs.userId,userId),eq(dailyLogs.date,date))).get();
  const intake = intakeSummary(await foodsOf(c.env,userId,date),await withVerifiedDeclaration(c.env,userId,date,log));
  const evidence = intakeEvidence(intake,log?.extra);
  if (body.key !== false && (evidence.key == null || body.key !== evidence.key)) return c.json({ error: "Los totales cambiaron o están incompletos. Revisalos antes de confirmar." },409);
  const value = JSON.stringify(body.key);
  await c.env.DB.prepare("INSERT INTO daily_logs (id,user_id,date,extra) VALUES (?,?,?,json_set('{}','$.coachIntakeConfirmation',json(?))) ON CONFLICT(user_id,date) DO UPDATE SET extra=json_set(CASE WHEN json_valid(daily_logs.extra) AND json_type(daily_logs.extra)='object' THEN daily_logs.extra ELSE '{}' END,'$.coachIntakeConfirmation',json(?))")
    .bind(crypto.randomUUID(),userId,date,value,value).run();
  return c.json({ok:true});
});

// A preference, not a rewrite of imported totals or historical adherence.
dieta.put("/day/:date/intake-source", async (c) => {
  const date = c.req.param("date");
  if (!validDay(date)) return c.json({ error: "Fecha inválida." }, 400);
  const p = await parse(intakeSourceInput, c.req.raw);
  if (!p.ok) return c.json({ error: p.error }, 400);
  const userId = c.get("userId");
  const useFoods = p.data.source === "foods";
  const d = db(c.env);
  // Check ownership, an existing declaration and food coverage in the same UPDATE.
  // Later food edits never silently restore the historical declaration.
  const [updated] = await d.update(dailyLogs).set({ intakeSource: useFoods ? "foods" : null }).where(and(
    eq(dailyLogs.userId, userId), eq(dailyLogs.date, date),
    sql`(intake_kcal is not null or protein_g is not null)`,
    useFoods ? sql`exists (select 1 from food_entries where user_id = ${userId} and date = ${date})
      and not exists (select 1 from food_entries where user_id = ${userId} and date = ${date}
        and (kcal is null or protein is null or kcal < 0 or protein < 0))` : undefined,
  )).returning({ intakeSource: dailyLogs.intakeSource });
  return updated ? c.json(updated) : c.json({ error: "No podés cambiar el total de este día. Revisá las comidas cargadas." }, 409);
});

dieta.put("/day/:date", async (c) => {
  const date = c.req.param("date");
  if (!validDay(date)) return c.json({ error: "Fecha inválida." }, 400);
  const p = await parse(checkinInput, c.req.raw);
  if (!p.ok) return c.json({ error: p.error }, 400);
  const userId = c.get("userId");
  const [log] = await db(c.env)
    .insert(dailyLogs)
    .values({ id: crypto.randomUUID(), userId, date, ...p.data })
    .onConflictDoUpdate({ target: [dailyLogs.userId, dailyLogs.date], set: p.data })
    .returning();
  return c.json({ log });
});

dieta.post("/day/:date/foods", async (c) => {
  const date = c.req.param("date");
  if (!validDay(date)) return c.json({ error: "Fecha inválida." }, 400);
  const p = await parse(foodInput, c.req.raw);
  if (!p.ok) return c.json({ error: p.error }, 400);
  const row = await addFood(c.env, c.get("userId"), date, p.data);
  return row ? c.json({ food: row }, 201) : c.json({ error: `Máximo ${MAX_FOODS} alimentos por día.` }, 409);
});

dieta.put("/foods/:id", async (c) => {
  const p = await parse(foodInput, c.req.raw);
  if (!p.ok) return c.json({ error: p.error }, 400);
  const [food] = await db(c.env).update(foodEntries).set(p.data).where(and(eq(foodEntries.userId, c.get("userId")), eq(foodEntries.id, c.req.param("id")))).returning();
  return food ? c.json({ food }) : c.json({ error: "Ese alimento no existe." }, 404);
});

dieta.delete("/foods/:id", async (c) => {
  const [gone] = await db(c.env).delete(foodEntries).where(and(eq(foodEntries.userId, c.get("userId")), eq(foodEntries.id, c.req.param("id")))).returning({ id: foodEntries.id });
  return gone ? c.json({ ok: true }) : c.json({ error: "Ese alimento no existe." }, 404);
});

// ---- Favorites and recipes ----
dieta.get("/saved", async (c) => {
  const rows = await db(c.env).select().from(savedFoods).where(eq(savedFoods.userId, c.get("userId"))).orderBy(asc(savedFoods.kind), asc(savedFoods.name));
  return c.json({ saved: rows });
});

const savedRow = (s: z.output<typeof savedInput>) =>
  s.kind === "favorite"
    ? { kind: s.kind, name: s.food.name, servings: null, data: s.food }
    : { kind: s.kind, name: s.name, servings: s.servings, data: { name: s.name, servings: s.servings, ingredients: s.ingredients } };

dieta.post("/saved", async (c) => {
  const p = await parse(savedInput, c.req.raw);
  if (!p.ok) return c.json({ error: p.error }, 400);
  const [saved] = await db(c.env).insert(savedFoods).values({ id: crypto.randomUUID(), userId: c.get("userId"), ...savedRow(p.data) }).returning();
  return c.json({ saved }, 201);
});

dieta.put("/saved/:id", async (c) => {
  const p = await parse(savedInput, c.req.raw);
  if (!p.ok) return c.json({ error: p.error }, 400);
  const [saved] = await db(c.env).update(savedFoods).set(savedRow(p.data)).where(and(eq(savedFoods.userId, c.get("userId")), eq(savedFoods.id, c.req.param("id")))).returning();
  return saved ? c.json({ saved }) : c.json({ error: "No existe en tu biblioteca." }, 404);
});

dieta.delete("/saved/:id", async (c) => {
  const [gone] = await db(c.env).delete(savedFoods).where(and(eq(savedFoods.userId, c.get("userId")), eq(savedFoods.id, c.req.param("id")))).returning({ id: savedFoods.id });
  return gone ? c.json({ ok: true }) : c.json({ error: "No existe en tu biblioteca." }, 404);
});

// One tap: a favorite × servings, or `servings` portions of a recipe.
dieta.post("/day/:date/saved/:id", async (c) => {
  const date = c.req.param("date");
  if (!validDay(date)) return c.json({ error: "Fecha inválida." }, 400);
  const p = await parse(useSavedInput, c.req.raw);
  if (!p.ok) return c.json({ error: p.error }, 400);
  const userId = c.get("userId");
  const s = await db(c.env).select().from(savedFoods).where(and(eq(savedFoods.userId, userId), eq(savedFoods.id, c.req.param("id")))).get();
  if (!s) return c.json({ error: "No existe en tu biblioteca." }, 404);
  const ingredients = Array.isArray(s.data.ingredients) ? (s.data.ingredients as Record<string, unknown>[]) : [];
  const servings = s.servings ?? Number(s.data.servings);
  if (s.kind === "recipe" && (!ingredients.length || !(servings >= 1))) return c.json({ error: "La receta no tiene ingredientes o porciones válidas." }, 422);
  const raw =
    s.kind === "recipe"
      ? recipePortion({ name: s.name, servings, ingredients }, p.data.servings)
      : scale(toFood(s.data), p.data.servings);
  const food = foodInput.safeParse({ ...raw, meal: p.data.meal });
  if (!food.success) return c.json({ error: "La cantidad supera el límite de registro." }, 400);
  const row = await addFood(c.env, userId, date, food.data);
  return row ? c.json({ food: row }, 201) : c.json({ error: `Máximo ${MAX_FOODS} alimentos por día.` }, 409);
});

// ---- Barcode (Open Food Facts, per 100 g) ----
dieta.get("/barcode/:code", async (c) => {
  const code = c.req.param("code");
  if (!/^\d{1,14}$/.test(code)) return c.json({ error: "El código tiene que ser solo números (hasta 14)." }, 400);
  const notFound = () => c.json({ error: "No encontramos ese producto. Cargalo a mano con la etiqueta." }, 404);
  let payload: { status?: number; product?: { product_name?: string; nutriments?: Record<string, unknown> } };
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,nutriments,serving_size`, {
      signal: AbortSignal.timeout(5000),
      headers: { "user-agent": "Metele/12 (personal nutrition log)" },
    });
    if (res.status === 404) return notFound();
    if (!res.ok) throw new Error(String(res.status));
    payload = await res.json();
  } catch {
    return c.json({ error: "No se pudo consultar Open Food Facts. Probá de nuevo o cargalo a mano." }, 502);
  }
  const p = payload.product;
  const n = p?.nutriments ?? {};
  const v = (k: string, top: number) => { const x = n[k]; return typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= top ? x : null; };
  const name = String(p?.product_name ?? "").trim().slice(0, 100);
  const kcal = v("energy-kcal_100g", 1000);
  const protein = v("proteins_100g", 100);
  // V10.6 barcode93.parseProduct: needs name, kcal and protein per 100 g.
  if (payload.status !== 1 || !name || kcal === null || protein === null) return notFound();
  return c.json({
    food: { name, basis: "100 g", kcal, protein, carbs: v("carbohydrates_100g", 100), fat: v("fat_100g", 100), fiber: v("fiber_100g", 100), barcode: code, source: "label", origin: "Open Food Facts · ODbL · verificar etiqueta" },
  });
});

// ---- Nutrition plans ----
dieta.get("/plans", async (c) => {
  const { plans, activeId, target } = await plansAndTarget(c.env, c.get("userId"));
  return c.json({ plans: plans.map((p) => ({ ...p, carbs: p.calories != null && p.protein != null ? planCarbs({ calories: p.calories, protein: p.protein, fat: p.fat }) : null })), activeId, target });
});

dieta.post("/plans", async (c) => {
  const p = await parse(planInput, c.req.raw);
  if (!p.ok) return c.json({ error: p.error }, 400);
  const id = crypto.randomUUID();
  const userId = c.get("userId");
  await db(c.env).insert(nutritionPlans).values({ id, userId, ...p.data, created: new Date().toISOString().slice(0, 10) });
  await setActive(c.env, userId, id); // a new plan becomes the active one, like "most recent created wins"
  return c.json({ id }, 201);
});

// V10.6 applyPlan: the chosen plan becomes the current target until another one is applied.
dieta.post("/plans/:id/activate", async (c) => {
  const userId = c.get("userId");
  const plan = await db(c.env).select({ id: nutritionPlans.id }).from(nutritionPlans).where(and(eq(nutritionPlans.userId, userId), eq(nutritionPlans.id, c.req.param("id")))).get();
  if (!plan) return c.json({ error: "Ese plan no existe." }, 404);
  await setActive(c.env, userId, plan.id);
  return c.json({ ok: true });
});

async function setActive(env: Env, userId: string, planId: string) {
  const d = db(env);
  const s = await d.select({ prefs: userSettings.prefs }).from(userSettings).where(eq(userSettings.userId, userId)).get();
  const prefs = { ...(s?.prefs ?? {}), dietaPlanId: planId, targetSource: "plan" }; // a plan applied now wins over an earlier coach target
  await d.insert(userSettings).values({ userId, prefs }).onConflictDoUpdate({ target: userSettings.userId, set: { prefs } });
}
