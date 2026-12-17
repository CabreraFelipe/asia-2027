import { env } from "cloudflare:test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { decryptBackup, sha256Hex } from "../shared/backup-crypto";
import { mapFullPayload } from "../shared/legacy-map";
import full from "../tools/backup-fixtures/out/full.json";
import manifest from "../tools/backup-fixtures/out/manifest.json";
import { login } from "./helpers";
import { captureNativeSnapshot } from "../worker/native-backup-snapshot";
import { restoreInitialNativeRecords } from "../worker/native-backup-initial-restore";
import type { IntakeSummary } from "../shared/dieta";
import type { InicioToday } from "../shared/inicio";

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

  it("preserves declared intake independently of food detail, unknowns and account", async () => {
    const a = await login("declared"), b = await login("declared-other");
    const days = {
      "2026-12-01": { intakeKcal: 2100, proteinG: 150 },
      "2026-12-02": { intakeKcal: 2100, proteinG: 150, foods52: [{ name: "Arroz", kcal: 800, protein: 20 }] },
      "2026-12-03": { foods52: [{ name: "Arroz", kcal: 800 }, { name: "Otro", protein: 20 }] },
      "2026-12-04": { intakeKcal: 0, proteinG: 0 },
      "2026-12-05": { proteinG: 90, foods52: [{ name: "Arroz", kcal: 500 }] },
      "2026-12-06": { foods52: [{ name: "Sin valores" }] },
    };
    const mapped = mapFullPayload({ legacy: { diet: days, body: {}, work: {}, settings: {} } });
    expect((await a.api("/api/import", { method: "POST", ...json({ format: "asia84-portable-v1", fileSha256: "e".repeat(64), ...mapped.request }) })).status).toBe(200);
    const read = async (date: string, client = a.api) => {
      const res = await client(`/api/dieta/day/${date}`);
      expect(res.status).toBe(200);
      const day = await res.json<{ intake: IntakeSummary; foods: Food[]; log: { intakeKcal: number | null; proteinG: number | null } | null }>();
      const home = await client(`/api/inicio/today?date=${date}`);
      expect(home.status).toBe(200);
      expect((await home.json<InicioToday>()).nutrition.intake).toEqual(day.intake);
      return day;
    };
    expect((await read("2026-12-01")).intake).toEqual({ kcal: { value: 2100, declared: 2100, subtotal: null, source: "declared", known: 0 }, protein: { value: 150, declared: 150, subtotal: null, source: "declared", known: 0 }, foods: 0 });
    const mixed = await read("2026-12-02");
    expect(mixed.intake.kcal).toMatchObject({ value: 2100, subtotal: 800, source: "declared" });
    expect(mixed.intake.protein).toMatchObject({ value: 150, subtotal: 20, source: "declared" });
    const partial = (await read("2026-12-03")).intake;
    expect(partial.kcal).toMatchObject({ value: 800, source: "foods", known: 1 });
    expect(partial.protein).toMatchObject({ value: 20, source: "foods", known: 1 });
    expect(partial.foods).toBe(2);
    expect((await read("2026-12-04")).intake.kcal).toMatchObject({ value: 0, declared: 0, source: "declared" });
    expect((await read("2026-12-04")).intake.protein.value).toBe(0);
    expect((await read("2026-12-05")).intake).toMatchObject({ kcal: { value: 500, source: "foods" }, protein: { value: 90, source: "declared" } });
    expect((await read("2026-12-06")).intake.kcal).toMatchObject({ value: null, source: "none", known: 0 });
    expect((await read("2026-12-07")).intake.protein).toMatchObject({ value: null, source: "none" });
    expect((await read("2026-12-02", b.api)).intake.kcal).toMatchObject({ value: null, source: "none" });
    const id = mixed.foods[0]!.id;
    expect((await a.api(`/api/dieta/foods/${id}`, { method: "PUT", ...json({ ...egg, kcal: 200, protein: 10 }) })).status).toBe(200);
    expect((await read("2026-12-02")).intake.kcal).toMatchObject({ value: 2100, subtotal: 200 });
    expect((await a.api(`/api/dieta/foods/${id}`, { method: "DELETE" })).status).toBe(200);
    expect((await read("2026-12-02")).intake.kcal).toMatchObject({ value: 2100, subtotal: null });
    expect((await a.api("/api/dieta/day/2026-12-02/foods", { method: "POST", ...json(egg) })).status).toBe(201);
    expect((await a.api("/api/dieta/day/2026-12-02", { method: "PUT", ...json({ adherence: "yes", steps: null, energy: null, sleep: null, recovery: null, notes: null }) })).status).toBe(200);
    const end = await read("2026-12-02");
    expect(end.log).toMatchObject({ intakeKcal: 2100, proteinG: 150 });
    expect(end.intake.kcal).toMatchObject({ value: 2100, subtotal: 70 });
  });

  it("recovers verified declaration precision from the owning import without rewriting stored values", async () => {
    const a = await login("precision-a"), b = await login("precision-b"), c = await login("precision-c");
    type Api = typeof a.api;
    const send = async (api: Api, diet: Record<string, unknown>, tag: string, mutate?: (req: ReturnType<typeof mapFullPayload>["request"]) => void) => {
      const { request } = mapFullPayload({ legacy: { body: {}, work: {}, settings: {}, diet } });
      mutate?.(request);
      expect((await api("/api/import", { method: "POST", ...json({ format: "asia84-portable-v1", fileSha256: await sha256Hex(tag), ...request }) })).status).toBe(200);
    };
    const read = async (api: Api, date: string) => {
      const res = await api(`/api/dieta/day/${date}`);
      expect(res.status).toBe(200);
      const day = await res.json<{ log: { intakeKcal: number | null; proteinG: number | null; intakeSource: string | null }; intake: IntakeSummary }>();
      const h = await (await api(`/api/inicio/today?date=${date}`)).json<InicioToday>();
      expect(h.nutrition.intake).toEqual(day.intake);
      return day;
    };
    const date = "2026-12-01";
    await send(a.api, {
      [date]: { intakeKcal: 2100.2, proteinG: "150,4", ad: "yes", foods52: [{ name: "Arroz", kcal: 800, protein: 20 }] },
      "2026-12-02": { proteinG: 0.2 },
      "2026-12-03": { intakeKcal: 0, proteinG: true },
      "2026-12-04": { proteinG: 70.4 },
      "2026-12-05": { proteinG: 81.4 },
    }, "precision-a", (r) => {
      r.dailyLogs.find((d) => d.date === "2026-12-03")!.proteinG = 1;
      r.dailyLogs.find((d) => d.date === "2026-12-04")!.proteinG = 72;
      r.dailyLogs.find((d) => d.date === "2026-12-05")!.proteinG = null;
    });
    await send(b.api, { [date]: { intakeKcal: 1900, proteinG: 91.7 } }, "precision-b");
    await send(c.api, { [date]: { proteinG: 40.4 } }, "precision-c", (r) => {
      r.blobs.find((x) => x.key === "legacy")!.value = "{malformed";
    });
    const before = (await env.DB.prepare("SELECT * FROM daily_logs WHERE user_id=? ORDER BY date").bind(a.userId).all()).results;
    const original = await read(a.api, date);
    expect(original.log).toMatchObject({ intakeKcal: 2100, proteinG: 150 });
    expect(original.intake.kcal).toMatchObject({ value: 2100.2, declared: 2100.2, subtotal: 800 });
    expect(original.intake.protein).toMatchObject({ value: 150.4, declared: 150.4, subtotal: 20 });
    expect((await read(a.api, "2026-12-02")).intake.protein.value).toBe(0.2);
    expect((await read(a.api, "2026-12-03")).intake.protein.value).toBe(1);
    expect((await read(a.api, "2026-12-04")).intake.protein.value).toBe(72);
    expect((await read(a.api, "2026-12-05")).intake.protein.value).toBeNull();
    expect((await read(b.api, date)).intake.protein.value).toBe(91.7);
    expect((await read(c.api, date)).intake.protein.value).toBe(40);
    expect((await env.DB.prepare("SELECT * FROM daily_logs WHERE user_id=? ORDER BY date").bind(a.userId).all()).results).toEqual(before);
    await send(a.api, { [date]: { intakeKcal: 2100.3, proteinG: 150.1 } }, "precision-conflict");
    expect((await read(a.api, date)).intake.protein.value).toBe(150.4);
    for (const source of ["foods", "declared"]) {
      expect((await a.api(`/api/dieta/day/${date}/intake-source`, { method: "PUT", ...json({ source }) })).status).toBe(200);
      expect((await read(a.api, date)).intake.protein.value).toBe(source === "foods" ? 20 : 150.4);
    }
    expect((await env.DB.prepare("SELECT * FROM daily_logs WHERE user_id=? ORDER BY date").bind(a.userId).all()).results).toEqual(before);
  });

  it("counts only known nonnegative food values, preserving invalid imported rows", async () => {
    const { api } = await login("food-coverage");
    const date = "2026-12-01";
    const mapped = mapFullPayload({ legacy: { body: {}, work: {}, settings: {}, diet: {
      [date]: { foods52: [{ name: "Sin valores" }, { name: "Cero", kcal: 0, protein: 0 }, { name: "Parcial", kcal: 80 }, { name: "Valor inválido", kcal: -20, protein: -10 }] },
    } } });
    expect((await api("/api/import", { method: "POST", ...json({ format: "asia84-portable-v1", fileSha256: await sha256Hex("food-coverage"), ...mapped.request }) })).status).toBe(200);
    const day = await (await api(`/api/dieta/day/${date}`)).json<{ intake: IntakeSummary; foods: Food[] }>();
    expect(day.intake.kcal).toMatchObject({ value: 80, known: 2, source: "foods" });
    expect(day.intake.protein).toMatchObject({ value: 0, known: 1, source: "foods" });
    expect(day.intake.foods).toBe(4);
    expect(day.foods.find((f) => f.name === "Valor inválido")).toMatchObject({ kcal: -20, protein: -10 });
    expect(day.foods.find((f) => f.name === "Sin valores")).toMatchObject({ kcal: null, protein: null });
    const home = await (await api(`/api/inicio/today?date=${date}`)).json<InicioToday>();
    expect(home.nutrition.intake).toEqual(day.intake);
  });

  it("changes the source reversibly without rewriting historical declarations or evaluations", async () => {
    const a = await login("source-a"), b = await login("source-b");
    const date = "2026-12-01", incomplete = "2026-12-02";
    const mapped = mapFullPayload({ legacy: { diet: {
      [date]: { intakeKcal: 2100, proteinG: 150, ad: "yes", intakeComplete: true, nutritionGoal880: { calories: 2100, protein: 150 }, foods52: [{ name: "Arroz", basis: "1 plato", kcal: 800, protein: 20 }] },
      [incomplete]: { intakeKcal: 1900, proteinG: 140, foods52: [{ name: "Pan", kcal: 90 }] },
    }, body: {}, work: {}, settings: {} } });
    const importReq = { format: "asia84-portable-v1", fileSha256: "f".repeat(64), ...mapped.request };
    expect((await a.api("/api/import", { method: "POST", ...json(importReq) })).status).toBe(200);
    const read = async () => {
      const day = await (await a.api(`/api/dieta/day/${date}`)).json<{ intake: IntakeSummary; foods: Food[]; log: Record<string, unknown> }>();
      const home = await (await a.api(`/api/inicio/today?date=${date}`)).json<InicioToday>();
      expect(home.nutrition.intake).toEqual(day.intake);
      return day;
    };
    const change = (source: string, d = date, client = a.api) => client(`/api/dieta/day/${d}/intake-source`, { method: "PUT", ...json({ source }) });
    const before = await read();
    expect(before.log.intakeSource).toBeNull();
    expect((await change("foods", date, b.api)).status).toBe(409);
    expect((await change("foods", incomplete)).status).toBe(409);
    expect((await change("foods", "2026-02-30")).status).toBe(400);
    expect((await change("other")).status).toBe(400);
    expect((await a.api(`/api/dieta/day/${date}/intake-source`, { method: "PUT", ...json({ source: "foods", userId: b.userId }) })).status).toBe(400);
    expect((await change("foods")).status).toBe(200);
    expect((await change("foods")).status).toBe(200);
    const selected = await read();
    expect(selected.intake.kcal).toMatchObject({ value: 800, source: "foods", declared: 2100 });
    expect(selected.log).toEqual({ ...before.log, intakeSource: "foods" });
    expect((await a.api("/api/import", { method: "POST", ...json(importReq) })).status).toBe(200);
    expect((await read()).log).toEqual(selected.log);
    expect((await a.api(`/api/dieta/foods/${before.foods[0]!.id}`, { method: "DELETE" })).status).toBe(200);
    expect((await read()).intake.kcal).toMatchObject({ value: null, source: "none", declared: 2100 });
    expect((await change("declared")).status).toBe(200);
    expect((await read()).log).toEqual(before.log);
    expect((await read()).intake.kcal).toMatchObject({ value: 2100, source: "declared" });
  });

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
    expect(day.target).toBeNull(); // no made-up default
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

describe("origin of an imported nutritional target",()=>{
  it("preserves a real legacy import without attributing it to Coach and retains origin on restore",async()=>{
    const a=await login("legacy-target-origin");
    const mapped=mapFullPayload({legacy:{diet:{},body:{},work:{},settings:{coachKcal50:2350,coachProtein50:145}}});
    const response=await a.api("/api/import",{method:"POST",...json({format:"asia84-portable-v1",fileSha256:"c".repeat(64),...mapped.request})});
    expect(response.status).toBe(200);
    const read=async(client:typeof a.api)=> (await (await client("/api/coach")).json<{target:unknown;canUndo:boolean}>());
    expect((await read(a.api)).target).toMatchObject({origin:"legacy",source:"settings",calories:2350,protein:145});
    const daily=(await (await a.api(`/api/dieta/day/${DAY}`)).json<{target:unknown}>()).target;
    expect(daily).toEqual((await read(a.api)).target);
    const snapshot=await captureNativeSnapshot(env.DB,a.userId);
    const b=await login("legacy-target-restore");
    await restoreInitialNativeRecords(env.DB,b.userId,snapshot);
    expect((await read(b.api)).target).toEqual(daily);
    expect((await read(b.api)).canUndo).toBe(false);
    expect((await a.api("/api/coach/target",{method:"PUT",...json({origin:"manual",calories:2300,protein:150})})).status).toBe(200);
    const manual=await captureNativeSnapshot(env.DB,a.userId);
    const c=await login("manual-target-restore");
    await restoreInitialNativeRecords(env.DB,c.userId,manual);
    expect((await read(c.api)).target).toMatchObject({origin:"manual",calories:2300,protein:150});
    expect((await read(b.api)).target).toEqual(daily);
  });
});

it("restores the selected older nutrition plan instead of silently choosing the newest one",async()=>{
  const a=await login("restore-active-plan");
  const create=async(name:string,calories:number)=>{
    const response=await a.api("/api/dieta/plans",{method:"POST",...json({name,calories,protein:150,fat:60})});
    expect(response.status).toBe(201);
    return (await response.json<{id:string}>()).id;
  };
  const first=await create("Plan elegido",2200);
  const second=await create("Plan nuevo",2500);
  await env.DB.prepare("UPDATE nutrition_plans SET created='2026-12-01' WHERE id=? AND user_id=?").bind(first,a.userId).run();
  await env.DB.prepare("UPDATE nutrition_plans SET created='2026-12-02' WHERE id=? AND user_id=?").bind(second,a.userId).run();
  expect((await a.api(`/api/dieta/plans/${first}/activate`,{method:"POST"})).status).toBe(200);
  const snap=await captureNativeSnapshot(env.DB,a.userId);
  const b=await login("restore-active-plan-dest");
  await restoreInitialNativeRecords(env.DB,b.userId,snap);
  const result=await (await b.api("/api/dieta/plans")).json<{activeId:string;target:unknown;plans:{id:string;name:string}[]}>();
  expect(result.target).toMatchObject({origin:"plan",calories:2200,planName:"Plan elegido"});
  expect(result.activeId).toBe(result.plans.find(p=>p.name==="Plan elegido")?.id);
  expect(result.activeId).not.toBe(first);
  expect(result.plans).toHaveLength(2);
  expect(await captureNativeSnapshot(env.DB,a.userId)).toEqual(snap);
});
