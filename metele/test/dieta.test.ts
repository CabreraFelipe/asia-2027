import { afterEach, describe, expect, it, vi } from "vitest";
import { decryptBackup, sha256Hex } from "../shared/backup-crypto";
import { mapFullPayload } from "../shared/legacy-map";
import full from "../tools/backup-fixtures/out/full.json";
import manifest from "../tools/backup-fixtures/out/manifest.json";
import { login } from "./helpers";

type Food = { id: string; name: string; kcal: number; protein: number; carbs: number | null; meal: string | null; basis: string };
const DAY = "2026-12-01";
const egg = { name: "Huevo", basis: "1 unidad", kcal: 70, protein: 6, carbs: 0.5, fat: 5, fiber: null, meal: "Desayuno" };
const json = (body: unknown) => ({ body: JSON.stringify(body) });

describe("dieta", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("upserts the check-in by (user, date)", async () => {
    const { api } = await login("d");
    const put = (b: unknown) => api(`/api/dieta/day/${DAY}`, { method: "PUT", ...json(b) });
    const base = { adherence: "partial", steps: 8000, energy: 3, sleep: 7.5, recovery: 4, notes: "  bien  " };
    expect((await put(base)).status).toBe(200);
    expect((await put({ ...base, adherence: "vacation", energy: 5 })).status).toBe(200);
    expect((await put({ ...base, energy: 9 })).status).toBe(400);
    const day = await (await api(`/api/dieta/day/${DAY}`)).json<{ log: Record<string, unknown> }>();
    expect(day.log).toMatchObject({ adherence: "vacation", energy: 5, steps: 8000, sleep: 7.5, recovery: 4, notes: "bien" });
  });

  it("adds, edits and deletes foods and totals them", async () => {
    const { api } = await login("d");
    const add = await api(`/api/dieta/day/${DAY}/foods`, { method: "POST", ...json(egg) });
    expect(add.status).toBe(201);
    const { food } = await add.json<{ food: Food }>();
    await api(`/api/dieta/day/${DAY}/foods`, { method: "POST", ...json({ ...egg, name: "Pan", carbs: null, meal: "Merienda" }) });
    expect((await api(`/api/dieta/day/${DAY}/foods`, { method: "POST", ...json({ ...egg, kcal: -1 }) })).status).toBe(400);

    expect((await api(`/api/dieta/foods/${food.id}`, { method: "PUT", ...json({ ...egg, kcal: 140, protein: 12 }) })).status).toBe(200);
    let day = await (await api(`/api/dieta/day/${DAY}`)).json<{ foods: Food[]; totals: { kcal: number; protein: number; carbs: { value: number; known: number } } }>();
    expect(day.foods.map((f) => f.name)).toEqual(["Huevo", "Pan"]);
    expect(day.totals).toMatchObject({ kcal: 210, protein: 18, carbs: { value: 0.5, known: 1 } });

    expect((await api(`/api/dieta/foods/${food.id}`, { method: "DELETE" })).status).toBe(200);
    day = await (await api(`/api/dieta/day/${DAY}`)).json();
    expect(day.foods.map((f) => f.name)).toEqual(["Pan"]);
  });

  it("totals of an imported day equal the sum of its V10.6 foods52", async () => {
    const f = manifest.fixtures.full;
    const text = JSON.stringify(full);
    const payload = (await decryptBackup(text, f.passphrase)) as { legacy: { diet: Record<string, { foods52?: { kcal?: number; protein?: number }[] }> } };
    const mapped = mapFullPayload(payload);
    const { api } = await login("d");
    expect((await api("/api/import", { method: "POST", ...json({ format: "asia84-portable-v1", fileSha256: await sha256Hex(text), ...mapped.request }) })).status).toBe(200);

    const [date, legacyDay] = Object.entries(payload.legacy.diet).filter(([, v]) => (v.foods52?.length ?? 0) > 2).sort(([a], [b]) => a.localeCompare(b))[0]!;
    const want = (k: "kcal" | "protein") => Math.round(legacyDay.foods52!.reduce((a, x) => a + Number(x[k] ?? 0), 0) * 10) / 10;
    const day = await (await api(`/api/dieta/day/${date}`)).json<{ foods: Food[]; totals: { kcal: number; protein: number } }>();
    expect(day.foods).toHaveLength(legacyDay.foods52!.length);
    expect(day.totals.kcal).toBeCloseTo(want("kcal"), 5);
    expect(day.totals.protein).toBeCloseTo(want("protein"), 5);
  }, 60_000);

  it("adds a favorite in one tap and a recipe scaled by servings", async () => {
    const { api } = await login("d");
    const fav = await (await api("/api/dieta/saved", { method: "POST", ...json({ kind: "favorite", food: egg }) })).json<{ saved: { id: string } }>();
    const recipe = await (await api("/api/dieta/saved", { method: "POST", ...json({
      kind: "recipe", name: "Tortilla", servings: 3,
      ingredients: [{ ...egg, kcal: 140, protein: 12, carbs: 1, fat: 10 }, { name: "Papa", basis: "200 g", kcal: 154, protein: 4, carbs: 34, fat: 0.2 }],
    }) })).json<{ saved: { id: string } }>();

    expect((await api(`/api/dieta/day/${DAY}/saved/${fav.saved.id}`, { method: "POST", ...json({ meal: "Desayuno" }) })).status).toBe(201);
    const r = await api(`/api/dieta/day/${DAY}/saved/${recipe.saved.id}`, { method: "POST", ...json({ servings: 2, meal: "Cena" }) });
    expect(r.status).toBe(201);
    // 294 kcal / 3 = 98 per portion × 2; protein 16/3 = 5.3 × 2 = 10.6 (V10.6 rounds the portion, then the amount).
    expect((await r.json<{ food: Food }>()).food).toMatchObject({ name: "Tortilla", basis: "2 × 1 porción (de 3)", kcal: 196, protein: 10.6, carbs: 23.4, meal: "Cena", source: "recipe" });

    expect((await api("/api/dieta/saved", { method: "POST", ...json({ kind: "recipe", name: "X", servings: 0, ingredients: [egg] }) })).status).toBe(400);
    expect((await api(`/api/dieta/saved/${recipe.saved.id}`, { method: "PUT", ...json({ kind: "recipe", name: "Tortilla grande", servings: 4, ingredients: [egg] }) })).status).toBe(200);
    expect((await api(`/api/dieta/saved/${recipe.saved.id}`, { method: "DELETE" })).status).toBe(200);
    const { saved } = await (await api("/api/dieta/saved")).json<{ saved: { name: string }[] }>();
    expect(saved.map((s) => s.name)).toEqual(["Huevo"]);
  });

  it("looks up a barcode through Open Food Facts (stubbed)", async () => {
    const { api } = await login("d");
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      calls.push(String(url));
      return String(url).includes("7790000000001")
        ? Response.json({ status: 1, product: { product_name: "Yogur", nutriments: { "energy-kcal_100g": 60, proteins_100g: 3.5, carbohydrates_100g: 7, fat_100g: 1.5 } } })
        : Response.json({ status: 0 }, { status: 404 });
    });
    const ok = await api("/api/dieta/barcode/7790000000001");
    expect(ok.status).toBe(200);
    expect((await ok.json<{ food: unknown }>()).food).toMatchObject({ name: "Yogur", basis: "100 g", kcal: 60, protein: 3.5, carbs: 7, fat: 1.5, fiber: null, barcode: "7790000000001" });
    const missing = await api("/api/dieta/barcode/123");
    expect(missing.status).toBe(404);
    expect(await missing.json()).toMatchObject({ error: expect.stringMatching(/No encontramos/) });
    expect((await api("/api/dieta/barcode/12a")).status).toBe(400);
    expect(calls).toHaveLength(2);
    expect(calls[0]).toContain("world.openfoodfacts.org/api/v2/product/7790000000001.json");
  });

  it("uses the most recent plan as target, or the one picked", async () => {
    const { api } = await login("d");
    let day = await (await api(`/api/dieta/day/${DAY}`)).json<{ target: Record<string, unknown> }>();
    expect(day.target).toMatchObject({ calories: 2000, protein: 150, source: "default" });
    const mk = (name: string, calories: number) => api("/api/dieta/plans", { method: "POST", ...json({ name, calories, protein: 150, fat: 60 }) });
    expect((await mk("Mal", 500)).status).toBe(400);
    const a = await (await mk("Corte", 2000)).json<{ id: string }>();
    await mk("Mantenimiento", 2400);
    day = await (await api(`/api/dieta/day/${DAY}`)).json();
    expect(day.target).toMatchObject({ calories: 2400, carbs: 315, planName: "Mantenimiento" });
    expect((await api(`/api/dieta/plans/${a.id}/activate`, { method: "POST" })).status).toBe(200);
    const plans = await (await api("/api/dieta/plans")).json<{ activeId: string; plans: unknown[]; target: Record<string, unknown> }>();
    expect(plans.activeId).toBe(a.id);
    expect(plans.plans).toHaveLength(2);
    expect(plans.target).toMatchObject({ calories: 2000, carbs: 215 });
  });

  it("keeps each user's foods private", async () => {
    const a = await login("a");
    const b = await login("b");
    const { food } = await (await a.api(`/api/dieta/day/${DAY}/foods`, { method: "POST", ...json(egg) })).json<{ food: Food }>();
    const { saved } = await (await a.api("/api/dieta/saved", { method: "POST", ...json({ kind: "favorite", food: egg }) })).json<{ saved: { id: string } }>();
    expect((await (await b.api(`/api/dieta/day/${DAY}`)).json<{ foods: Food[] }>()).foods).toEqual([]);
    expect((await b.api(`/api/dieta/foods/${food.id}`, { method: "PUT", ...json({ ...egg, kcal: 1 }) })).status).toBe(404);
    expect((await b.api(`/api/dieta/foods/${food.id}`, { method: "DELETE" })).status).toBe(404);
    expect((await b.api(`/api/dieta/day/${DAY}/saved/${saved.id}`, { method: "POST", ...json({}) })).status).toBe(404);
    expect((await (await b.api("/api/dieta/saved")).json<{ saved: unknown[] }>()).saved).toEqual([]);
    expect((await (await a.api(`/api/dieta/day/${DAY}`)).json<{ foods: Food[] }>()).foods[0]).toMatchObject({ kcal: 70 });
  });
});
