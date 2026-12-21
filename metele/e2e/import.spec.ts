import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { ACCOUNT_HEADER } from "../shared/account";
import { encodeNativeBackup } from "../shared/native-backup-payload";
import { validateNativeSnapshot, NATIVE_SNAPSHOT_TABLES } from "../shared/native-backup-snapshot";
import { decodeNativeRestoreRequest } from "../shared/native-backup-restore-request";

const dir = new URL("../tools/backup-fixtures/out/", import.meta.url);
const { fixtures } = JSON.parse(readFileSync(new URL("manifest.json", dir), "utf8"));

test("first slice: sign in, import a V10.6 backup, see the same history", async ({ page }, info) => {
  const f = fixtures.full;
  await page.goto("/");
  await expect(page).toHaveURL(/\/entrar$/);
  await page.getByLabel("Email (solo desarrollo)").fill(`e2e-${info.project.name}-${Date.now()}@test.example`);
  await page.getByRole("button", { name: "Entrar en modo desarrollo" }).click();
  await page.getByRole("banner").getByRole("link", { name: "Historial" }).click();
  await expect(page.getByText("Todavía no hay registros")).toBeVisible();

  await page.getByRole("link", { name: "recuperá tus datos" }).click();
  await page.getByLabel("Archivo del respaldo (.json o .metele)").setInputFiles(new URL("full.json", dir).pathname);
  await page.getByLabel("Frase del respaldo").fill(f.passphrase);
  await page.getByRole("button", { name: "Revisar contenido" }).click();

  const preview = page.getByTestId("preview");
  await expect(preview.locator('[data-count="bodyDays"]')).toHaveText(String(f.counts.weights));
  await expect(preview.locator('[data-count="workoutSessions"]')).toHaveText(String(f.counts.workoutSessions));
  await expect(preview.locator('[data-count="gymSessions"]')).toHaveText(String(f.counts.gymSessions));
  await expect(preview.locator('[data-count="dietDays"]')).toHaveText(String(f.counts.dietDays));
  await expect(preview.locator('[data-count="foodEntries"]')).toHaveText(String(f.counts.foodEntries));

  await page.getByRole("button", { name: "Confirmar e importar" }).click();
  await expect(page.getByText("Listo, importado")).toBeVisible();
  const report = page.getByTestId("import-report");
  await expect(report.locator('[data-count="bodyDays"]')).toHaveText(String(f.counts.weights));
  await expect(report.locator('[data-count="skippedBodyDays"]')).toHaveText("0");
  await expect(report.locator('[data-count="foodEntries"]')).toHaveText(String(f.counts.foodEntries));
  await expect(report.locator('[data-count="routineItems"]')).not.toHaveText("—");
  await page.getByRole("button", { name: "Ver mi historial" }).click();

  await expect(page.getByTestId("weights").locator("li")).toHaveCount(f.counts.weights);
  await expect(page.getByTestId("workouts").locator("li")).toHaveCount(f.counts.workoutSessions + f.counts.gymSessions);

  // Same file again: nothing changes, even after reloading the route.
  await page.getByRole("banner").getByRole("link", { name: "Respaldos" }).click();
  await page.getByLabel("Archivo del respaldo (.json o .metele)").setInputFiles(new URL("full.json", dir).pathname);
  await page.getByLabel("Frase del respaldo").fill(f.passphrase);
  await page.reload();
  await page.getByLabel("Archivo del respaldo (.json o .metele)").setInputFiles(new URL("full.json", dir).pathname);
  await page.getByLabel("Frase del respaldo").fill(f.passphrase);
  await page.getByRole("button", { name: "Revisar contenido" }).click();
  await expect(page.getByTestId("prior-import-receipt")).toBeVisible();
  await page.getByRole("button", { name: "Confirmar e importar" }).click();
  await expect(page.getByText("Este respaldo ya estaba importado")).toBeVisible();
  await expect(page.getByText(/informe de la primera importación/)).toBeVisible();
  await expect(page.getByTestId("import-report").locator('[data-count="bodyDays"]')).toHaveText(String(f.counts.weights));
});

test("wrong passphrase shows a clear error and writes nothing", async ({ page }, info) => {
  await page.goto("/entrar");
  await page.getByLabel("Email (solo desarrollo)").fill(`e2e-bad-${info.project.name}-${Date.now()}@test.example`);
  await page.getByRole("button", { name: "Entrar en modo desarrollo" }).click();
  await page.getByRole("banner").getByRole("link", { name: "Respaldos" }).click();
  await page.getByLabel("Archivo del respaldo (.json o .metele)").setInputFiles(new URL("small.json", dir).pathname);
  await page.getByLabel("Frase del respaldo").fill("una-frase-equivocada");
  await page.getByRole("button", { name: "Revisar contenido" }).click();
  await expect(page.getByRole("alert")).toHaveText("La frase no coincide o el archivo está dañado.");
  await page.getByRole("banner").getByRole("link", { name: "Historial" }).click();
  await expect(page.getByText("Todavía no hay registros")).toBeVisible();
});


test("preflight rejects an invalid dated backup before any upload", async ({ page }, info) => {
  await page.goto("/entrar");
  await page.getByLabel("Email (solo desarrollo)").fill(`e2e-date-${info.project.name}-${Date.now()}@test.example`);
  await page.getByRole("button", { name: "Entrar en modo desarrollo" }).click();
  await page.getByRole("banner").getByRole("link", { name: "Respaldos" }).click();
  const writes: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && /\/api\/(photos|import)$/.test(request.url())) writes.push(request.url());
  });
  const backup = {
    body: { "2026-02-30": { weight: 80 } },
    diet: {}, work: {}, settings: {},
    photos: { first: { date: "2026-02-28", view: "Frente", img: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=" } },
  };
  await page.getByLabel("Archivo del respaldo (.json o .metele)").setInputFiles({
    name: "invalid-date.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)),
  });
  await page.getByRole("button", { name: "Revisar contenido" }).click();
  await expect(page.getByRole("alert")).toContainText("No se importó nada.");
  await expect(page.getByRole("button", { name: "Confirmar e importar" })).toHaveCount(0);
  expect(writes).toEqual([]);
});


test("preflight rejects a photo with invalid binary content", async ({ page }, info) => {
  await page.goto("/entrar");
  await page.getByLabel("Email (solo desarrollo)").fill(`e2e-photo-${info.project.name}-${Date.now()}@test.example`);
  await page.getByRole("button", { name: "Entrar en modo desarrollo" }).click();
  await page.getByRole("banner").getByRole("link", { name: "Respaldos" }).click();
  const backup = { body: {}, diet: {}, work: {}, settings: {}, photos: { first: { date: "2026-02-28", view: "Frente", img: "data:image/png;base64,AAAA" } } };
  await page.getByLabel("Archivo del respaldo (.json o .metele)").setInputFiles({
    name: "invalid-photo.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)),
  });
  await page.getByRole("button", { name: "Revisar contenido" }).click();
  await expect(page.getByRole("alert")).toContainText("La foto 1 del respaldo no es válida.");
  await expect(page.getByRole("button", { name: "Confirmar e importar" })).toHaveCount(0);
});


test("incompatible legacy photo stops the import instead of being silently dropped", async ({ page }, info) => {
  await page.goto("/entrar");
  await page.getByLabel("Email (solo desarrollo)").fill(`e2e-omitted-${info.project.name}-${Date.now()}@test.example`);
  await page.getByRole("button", { name: "Entrar en modo desarrollo" }).click();
  await page.getByRole("banner").getByRole("link", { name: "Respaldos" }).click();
  const writes: string[] = [];
  page.on("request", (r) => { if (r.method() === "POST" && /\/api\/(photos|import)$/.test(r.url())) writes.push(r.url()); });
  const backup = { body: {}, diet: {}, work: {}, settings: {}, photos: { first: { img: "data:image/gif;base64,AAAA" } } };
  await page.getByLabel("Archivo del respaldo (.json o .metele)").setInputFiles({ name: "omitted.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)) });
  await page.getByRole("button", { name: "Revisar contenido" }).click();
  await expect(page.getByRole("alert")).toContainText("No se importó nada.");
  await expect(page.getByRole("button", { name: "Confirmar e importar" })).toHaveCount(0);
  expect(writes).toEqual([]);
});

test("retry after a lost photo response confirms both without duplication", async ({ page }, info) => {
  await page.goto("/entrar");
  await page.getByLabel("Email (solo desarrollo)").fill(`e2e-retry-${info.project.name}-${Date.now()}@test.example`);
  await page.getByRole("button", { name: "Entrar en modo desarrollo" }).click();
  await page.getByRole("banner").getByRole("link", { name: "Respaldos" }).click();
  const px = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
  const backup = { body: { "2026-12-01": { weight: 80 } }, diet: {}, work: {}, settings: {}, photos: {
    first: { date: "2026-12-01", view: "Frente", img: px }, second: { date: "2026-12-02", view: "Frente", img: px },
  } };
  let uploads = 0;
  let recordWrites = 0;
  page.on("request", (r) => { if (r.method() === "POST" && r.url().endsWith("/api/import")) recordWrites++; });
  await page.route("**/api/photos", async (route) => {
    if (route.request().method() === "POST" && ++uploads === 2) {
      const saved = await route.fetch();
      expect(saved.status()).toBe(200);
      await route.abort("failed");
    } else await route.continue();
  });
  await page.getByLabel("Archivo del respaldo (.json o .metele)").setInputFiles({ name: "retry.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)) });
  await page.getByRole("button", { name: "Revisar contenido" }).click();
  await page.getByRole("button", { name: "Confirmar e importar" }).click();
  await expect(page.getByText("Importación interrumpida")).toBeVisible();
  await expect(page.getByText("Fotos confirmadas: 1 de 2.")).toBeVisible();
  expect(recordWrites).toBe(0);
  await page.getByRole("button", { name: "Reintentar importación" }).click();
  await expect(page.getByText("Listo, importado")).toBeVisible();
  await expect(page.getByText(/Fotos confirmadas: 2 de 2/)).toBeVisible();
  const photos = await page.request.get("/api/photos");
  expect(photos.status()).toBe(200);
  expect((await photos.json()).photos).toHaveLength(2);
  expect(recordWrites).toBe(1);
});

test("historical nutrition shows declaration and separate food detail in Dieta and Inicio", async ({ page }, info) => {
  await page.goto("/entrar");
  await page.getByLabel("Email (solo desarrollo)").fill(`e2e-intake-${info.project.name}-${Date.now()}@test.example`);
  await page.getByRole("button", { name: "Entrar en modo desarrollo" }).click();
  await page.getByRole("banner").getByRole("link", { name: "Respaldos" }).click();
  const date = await page.evaluate(() => new Date().toLocaleDateString("en-CA"));
  const backup = { body: {}, work: {}, settings: {}, diet: {
    [date]: { intakeKcal: 2100, proteinG: "150,4", foods52: [{ name: "Arroz", basis: "1 plato", kcal: 800, protein: 20 }] },
  } };
  await page.getByLabel("Archivo del respaldo (.json o .metele)").setInputFiles({ name: "historical-intake.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)) });
  await page.getByRole("button", { name: "Revisar contenido" }).click();
  await page.getByRole("button", { name: "Confirmar e importar" }).click();
  await expect(page.getByText("Listo, importado")).toBeVisible();
  await page.goto(`/dieta?dia=${date}`);
  await expect(page.getByTestId("intake-kcal")).toHaveText(/2[.\s]?100/);
  await expect(page.getByTestId("intake-protein")).toContainText("150,4");
  await expect(page.getByTestId("intake-detail")).toHaveText("800 kcal · 20 g de proteína");
  await expect(page.getByText("Comidas cargadas", { exact: true })).toBeVisible();
  await expect(page.getByText("El total declarado se conserva", { exact: false })).toHaveCount(0);
  let nativeDialogs = 0;
  page.on("dialog", async (d) => { nativeDialogs++; await d.dismiss(); });
  const mealsDialog = page.getByRole("dialog", { name: "¿Usar el total de las comidas cargadas?", exact: true });
  await page.getByRole("button", { name: "Usar comidas cargadas" }).click();
  await expect(mealsDialog).toBeVisible();
  await mealsDialog.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(mealsDialog).toHaveCount(0);
  await expect(page.getByTestId("intake-kcal")).toHaveText(/2[.\s]?100/);
  await page.getByRole("button", { name: "Usar comidas cargadas" }).click();
  await mealsDialog.getByRole("button", { name: "Usar comidas", exact: true }).click();
  await expect(page.getByTestId("intake-kcal")).toContainText("800");
  await expect(page.getByTestId("intake-detail")).toContainText(/2[.\s]?100/);
  await page.goto("/");
  await expect(page.getByTestId("home-intake-kcal")).toContainText("800");
  await page.goto(`/dieta?dia=${date}`);
  await page.getByRole("button", { name: "Volver al respaldo" }).click();
  const restoreDialog = page.getByRole("dialog", { name: "¿Volver a los valores del respaldo?", exact: true });
  await expect(restoreDialog).toBeVisible();
  await restoreDialog.getByRole("button", { name: "Volver al respaldo", exact: true }).click();
  await expect(page.getByTestId("intake-kcal")).toHaveText(/2[.\s]?100/);
  await expect(page.getByText("Del respaldo", { exact: true })).toHaveCount(1);
  await page.goto("/");
  await expect(page.getByTestId("home-intake-kcal")).toContainText(/2[.\s]?100/);
  await expect(page.getByTestId("home-intake-protein")).toContainText("150,4");
  await expect(page.getByText("Del respaldo", { exact: true })).toHaveCount(1);
  expect(nativeDialogs).toBe(0);
});


test("import keeps the current primary goal and allows choosing another", async ({ page }, info) => {
  await page.goto("/entrar");
  await page.getByLabel("Email (solo desarrollo)").fill(`e2e-goals-${info.project.name}-${Date.now()}@test.example`);
  await page.getByRole("button", { name: "Entrar en modo desarrollo" }).click();
  const loadBackup = async (title: string) => {
    await page.getByRole("banner").getByRole("link", { name: "Respaldos" }).click();
    const backup = { body: {}, diet: {}, work: {}, settings: { goals101: { primary: title, items: [{ id: title, title, kind: "Otro", status: "Activa", start: "2026-12-01" }] } } };
    await page.getByLabel("Archivo del respaldo (.json o .metele)").setInputFiles({ name: `${title}.json`, mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)) });
    await page.getByRole("button", { name: "Revisar contenido" }).click();
    await page.getByRole("button", { name: "Confirmar e importar" }).click();
    await expect(page.getByText("Listo, importado")).toBeVisible();
    await page.goto("/");
  };
  await loadBackup("Primera");
  await expect(page.getByText("Primera", { exact: true })).toBeVisible();
  await loadBackup("Segunda");
  await expect(page.getByText("Primera", { exact: true })).toBeVisible();
  await page.goto("/progreso");
  const first = page.locator("li").filter({ has: page.getByRole("heading", { name: "Primera", exact: true }) });
  const second = page.locator("li").filter({ has: page.getByRole("heading", { name: "Segunda", exact: true }) });
  await expect(first).toContainText("Meta principal");
  await expect(second).not.toContainText("Meta principal");
  await second.getByRole("button", { name: "Editar Segunda" }).click();
  await page.getByLabel("Meta principal", { exact: true }).check();
  await page.getByRole("button", { name: "Guardar meta" }).click();
  await expect(second).toContainText("Meta principal");
  await expect(first).not.toContainText("Meta principal");
  await page.goto("/");
  await expect(page.getByText("Segunda", { exact: true })).toBeVisible();
});


test("meal subtotals distinguish missing values, explicit zero and partial detail", async ({ page }, info) => {
  await page.goto("/entrar");
  await page.getByLabel("Email (solo desarrollo)").fill(`e2e-meal-coverage-${info.project.name}-${Date.now()}@test.example`);
  await page.getByRole("button", { name: "Entrar en modo desarrollo" }).click();
  await page.getByRole("banner").getByRole("link", { name: "Respaldos" }).click();
  const date = "2026-12-01";
  const backup = { body: {}, work: {}, settings: {}, diet: { [date]: { foods52: [
    { name: "Sin valores", meal830: "Desayuno" },
    { name: "Cero", meal830: "Almuerzo", kcal: 0, protein: 0 },
    { name: "Parcial", meal830: "Cena", kcal: 80 },
    { name: "Valor inválido", meal830: "Cena", kcal: -20, protein: -10 },
  ] } } };
  await page.getByLabel("Archivo del respaldo (.json o .metele)").setInputFiles({ name: "coverage.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)) });
  await page.getByRole("button", { name: "Revisar contenido" }).click();
  await page.getByRole("button", { name: "Confirmar e importar" }).click();
  await expect(page.getByText("Listo, importado")).toBeVisible();
  await page.goto(`/dieta?dia=${date}`);
  // Locate each meal heading's own section, not the surrounding card.
  const breakfast = page.getByRole("heading", { name: /^Desayuno/ }).locator("..");
  const lunch = page.getByRole("heading", { name: /^Almuerzo/ }).locator("..");
  const dinner = page.getByRole("heading", { name: /^Cena/ }).locator("..");
  await expect(breakfast.getByTestId("meal-total")).toHaveText("— kcal · — g prot.");
  await expect(breakfast.getByText("Incompleto", { exact: true })).toBeVisible();
  await expect(lunch.getByTestId("meal-total")).toHaveText("0 kcal · 0 g prot.");
  await expect(lunch.getByText("Incompleto", { exact: true })).toHaveCount(0);
  await expect(dinner.getByTestId("meal-total")).toHaveText("80 kcal · — g prot.");
  await expect(dinner.getByText("Incompleto", { exact: true })).toBeVisible();
  await expect(page.getByTestId("intake-kcal")).toContainText("80");
  await breakfast.getByRole("button", { name: "Editar Sin valores" }).click();
  await expect(breakfast.getByLabel("Calorías (kcal)")).toHaveValue("");
  await expect(breakfast.getByLabel("Proteína (g)")).toHaveValue("");
  await breakfast.getByRole("button", { name: "Cancelar" }).click();
});

test("recover a lost records response from the durable receipt", async ({ page }, info) => {
  await page.goto("/entrar");
  await page.getByLabel("Email (solo desarrollo)").fill(`e2e-receipt-${info.project.name}-${Date.now()}@test.example`);
  await page.getByRole("button", { name: "Entrar en modo desarrollo" }).click();
  await page.getByRole("banner").getByRole("link", { name: "Respaldos" }).click();
  const backup = { body: { "2026-12-01": { weight: 80 } }, diet: {}, work: {}, settings: {} };
  let writes = 0;
  let boundHash: string | undefined;
  await page.route("**/api/import", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    writes++;
    boundHash = route.request().postDataJSON().manifestSha256;
    expect(boundHash).toMatch(/^[0-9a-f]{64}$/);
    const saved = await route.fetch();
    expect(saved.status()).toBe(200);
    await route.abort("failed");
  });
  await page.getByLabel("Archivo del respaldo (.json o .metele)").setInputFiles({ name: "receipt.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)) });
  await page.getByRole("button", { name: "Revisar contenido" }).click();
  await page.getByRole("button", { name: "Confirmar e importar" }).click();
  await expect(page.getByText("Este respaldo ya estaba importado")).toBeVisible();
  await expect(page.getByTestId("import-report").locator('[data-count="bodyDays"]')).toHaveText("1");
  expect(writes).toBe(1);
  expect(boundHash).toBeDefined();
  await page.getByRole("button", { name: "Ver mi historial" }).click();
  await expect(page.getByTestId("weights").locator("li")).toHaveCount(1);
});

test("resume photo progress after a lost response and page reload", async ({ page }, info) => {
  await page.goto("/entrar");
  await page.getByLabel("Email (solo desarrollo)").fill(`e2e-progress-${info.project.name}-${Date.now()}@test.example`);
  await page.getByRole("button", { name: "Entrar en modo desarrollo" }).click();
  await page.getByRole("banner").getByRole("link", { name: "Respaldos" }).click();
  const px = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
  const backup = { body: { "2026-12-01": { weight: 80 } }, diet: {}, work: {}, settings: {}, photos: {
    first: { date: "2026-12-01", view: "Frente", img: px }, second: { date: "2026-12-02", view: "Perfil", img: px },
  } };
  const file = { name: "progress.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)) };
  await page.route("**/api/photos", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    expect((await route.fetch()).status()).toBe(200);
    await route.abort("failed");
  });
  await page.getByLabel("Archivo del respaldo (.json o .metele)").setInputFiles(file);
  await page.getByRole("button", { name: "Revisar contenido" }).click();
  await page.getByRole("button", { name: "Confirmar e importar" }).click();
  await expect(page.getByText("Importación interrumpida")).toBeVisible();
  await expect(page.getByText("Fotos confirmadas: 0 de 2.")).toBeVisible();
  await page.unroute("**/api/photos");
  await page.reload();
  await page.getByLabel("Archivo del respaldo (.json o .metele)").setInputFiles(file);
  await page.getByRole("button", { name: "Revisar contenido" }).click();
  await expect(page.getByTestId("prior-photo-progress")).toContainText("Avance anterior: 1 de 2 fotos confirmadas.");
  await page.getByRole("button", { name: "Confirmar e importar" }).click();
  await expect(page.getByText("Listo, importado")).toBeVisible();
  await expect(page.getByText(/Fotos confirmadas: 2 de 2/)).toBeVisible();
  expect((await (await page.request.get("/api/photos")).json()).photos).toHaveLength(2);
});

test("report distinguishes differing mapped values without overwriting existing history", async ({ page }, info) => {
  await page.goto("/entrar");
  await page.getByLabel("Email (solo desarrollo)").fill(`e2e-compare-${info.project.name}-${Date.now()}@test.example`);
  await page.getByRole("button", { name: "Entrar en modo desarrollo" }).click();
  await page.getByRole("banner").getByRole("link", { name: "Respaldos" }).click();
  const submit = async (weight: number) => {
    const backup = { body: { "2026-12-01": { weight } }, diet: {}, work: {}, settings: {} };
    await page.getByLabel("Archivo del respaldo (.json o .metele)").setInputFiles({ name: "compare.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)) });
    await page.getByRole("button", { name: "Revisar contenido" }).click();
    await page.getByRole("button", { name: "Confirmar e importar" }).click();
    await expect(page.getByText("Listo, importado")).toBeVisible();
  };
  await submit(80);
  await submit(90);
  const comparison = page.getByTestId("import-comparison");
  await expect(comparison).toContainText("1 con diferencias, 0 sin verificar");
  await expect(comparison.locator('[data-count="conflictBodyDays"]')).toHaveText("1");
  await expect(comparison.locator('[data-count="matchedBodyDays"]')).toHaveText("0");
  expect((await (await page.request.get("/api/history")).json()).bodies).toEqual([{ date: "2026-12-01", weight: 80 }]);
});

test("preflight rejects duplicate mapped keys before uploading photos", async ({ page }, info) => {
  await page.goto("/entrar");
  await page.getByLabel("Email (solo desarrollo)").fill(`e2e-duplicate-${info.project.name}-${Date.now()}@test.example`);
  await page.getByRole("button", { name: "Entrar en modo desarrollo" }).click();
  await page.getByRole("banner").getByRole("link", { name: "Respaldos" }).click();
  const writes: string[] = [];
  page.on("request", (r) => { if (r.method() === "POST" && /\/api\/(photos|import)$/.test(r.url())) writes.push(r.url()); });
  const backup = { body: {}, diet: {}, work: {}, settings: {
    goals101: { items: [{ id: "same", title: "Primera" }, { id: "same", title: "Segunda" }] },
  }, photos: { first: { date: "2026-12-01", view: "Frente", img: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=" } } };
  await page.getByLabel("Archivo del respaldo (.json o .metele)").setInputFiles({ name: "duplicate.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)) });
  await page.getByRole("button", { name: "Revisar contenido" }).click();
  await expect(page.getByRole("alert")).toContainText("Hay claves repetidas.");
  await expect(page.getByRole("button", { name: "Confirmar e importar" })).toHaveCount(0);
  expect(writes).toEqual([]);
});

test("manifest reservation is explicit and a rejected write cannot become a successful receipt", async ({ page }, info) => {
  await page.goto("/entrar");
  await page.getByLabel("Email (solo desarrollo)").fill(`e2e-manifest-reject-${info.project.name}-${Date.now()}@test.example`);
  await page.getByRole("button", { name: "Entrar en modo desarrollo" }).click();
  await page.getByRole("banner").getByRole("link", { name: "Respaldos" }).click();
  const backup = { body: { "2026-12-01": { weight: 80 } }, diet: {}, work: {}, settings: {} };
  let reservations = 0;
  let receiptReadsAfterWrite = 0;
  let attempted = false;
  await page.route("**/api/import/*/manifest", async (route) => {
    reservations++;
    expect(route.request().postDataJSON().manifestSha256).toMatch(/^[0-9a-f]{64}$/);
    await route.continue();
  });
  await page.route("**/api/import/*", async (route) => {
    if (attempted && route.request().method() === "GET") receiptReadsAfterWrite++;
    await route.continue();
  });
  await page.route("**/api/import", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    attempted = true;
    await route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ error: "El contenido no coincide.", code: "manifest_conflict" }) });
  });
  await page.getByLabel("Archivo del respaldo (.json o .metele)").setInputFiles({ name: "manifest.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)) });
  await page.getByRole("button", { name: "Revisar contenido" }).click();
  await expect(page.getByTestId("preview")).toBeVisible();
  expect(reservations).toBe(0);
  await page.getByRole("button", { name: "Confirmar e importar" }).click();
  await expect(page.getByTestId("import-manifest-conflict")).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("El contenido no coincide.");
  await expect(page.getByRole("button", { name: "Confirmar e importar" })).toBeDisabled();
  expect(reservations).toBe(1);
  expect(receiptReadsAfterWrite).toBe(0);
  await expect(page.getByText("Listo, importado")).toHaveCount(0);
  expect((await (await page.request.get("/api/history")).json()).bodies).toEqual([]);
});

test("prepare and download a new encrypted backup without changing existing data", async ({ page }, info) => {
  await page.goto("/entrar");
  await page.getByLabel("Email (solo desarrollo)").fill(`native-export-${info.project.name}-${Date.now()}@test.example`);
  await page.getByRole("button", { name: "Entrar en modo desarrollo" }).click();
  await page.getByRole("banner").getByRole("link", { name: "Respaldos" }).click();
  await expect(page.getByRole("heading", { name: "Recuperar datos" })).toBeVisible();
  const writes: string[] = [], requests: string[] = [];
  page.on("request", request => {
    if (request.url().includes("/api/backup/native/")) requests.push(request.url());
    if (request.method() === "POST" && /\/api\/(photos|import|backup)/.test(request.url())) writes.push(request.url());
  });
  const phrase = "frase sintética para copia";
  await page.getByLabel("Frase para proteger la copia").fill(phrase);
  await page.getByLabel("Repetí la frase").fill("otra frase de prueba");
  await page.getByRole("button", { name: "Preparar copia" }).click();
  await expect(page.getByText("Las frases no coinciden.")).toBeVisible();
  expect(requests).toEqual([]);
  await page.getByLabel("Repetí la frase").fill(phrase);
  await page.getByRole("button", { name: "Preparar copia" }).click();
  await expect(page.getByRole("button", { name: "Descargar copia" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByLabel("Frase para proteger la copia")).toHaveValue("");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Descargar copia" }).click();
  const saved = await download;
  expect(saved.suggestedFilename()).toMatch(/^metele-respaldo-.*\.metele$/);
  const path = await saved.path();
  expect(readFileSync(path).subarray(0, 8).toString()).toBe("METELE01");
  expect(requests).toHaveLength(2);
  expect(requests.join(" ")).not.toContain(phrase);
  expect(writes).toEqual([]);
  // Reopen the exact downloaded bytes, not a separately constructed fixture.
  await page.getByLabel("Archivo del respaldo (.json o .metele)").setInputFiles(path);
  await page.getByLabel("Frase del respaldo").fill("frase incorrecta de prueba");
  await page.getByRole("button", { name: "Revisar contenido" }).click();
  await expect(page.getByRole("alert")).toContainText("la frase no coincide");
  await expect(page.getByTestId("native-backup-preview")).toHaveCount(0);
  await page.getByLabel("Archivo del respaldo (.json o .metele)").setInputFiles({ name: "copia.metele", mimeType: "application/octet-stream", buffer: readFileSync(path) });
  await page.getByLabel("Frase del respaldo").fill(phrase);
  await page.getByRole("button", { name: "Revisar contenido" }).click();
  await expect(page.getByTestId("native-backup-preview")).toBeVisible();
  await expect(page.getByText("Esta revisión no modificó tu cuenta.", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirmar e importar" })).toHaveCount(0);
  expect(requests).toHaveLength(2);
  expect(writes).toEqual([]);
  await page.getByRole("button",{name:"Comparar con mi cuenta"}).click();
  const comparison=page.getByTestId("native-merge-comparison");
  await expect(comparison).toBeVisible();
  await expect(comparison.getByText("Nuevos",{exact:true})).toBeVisible();
  await expect(comparison.getByText("Coinciden",{exact:true})).toBeVisible();
  await expect(comparison.getByText("Con diferencias",{exact:true})).toBeVisible();
  await expect(comparison.getByText("Requieren revisión",{exact:true})).toBeVisible();
  await expect(page.getByText("Elegí qué recuperar",{exact:true})).toBeVisible();
  await expect(page.getByRole("button",{name:"Revisar selección"})).toBeDisabled();
  await expect(page.getByText("No encontramos grupos nuevos para seleccionar.")).toBeVisible();
  expect(requests).toHaveLength(3);
  expect(requests.join(" ")).not.toContain(phrase);
  expect(writes).toEqual([]);
  await page.getByRole("button",{name:"Cerrar revisión"}).click();
  await expect(page.getByTestId("native-backup-preview")).toHaveCount(0);
  await expect(comparison).toHaveCount(0);
  await page.getByRole("banner").getByRole("link", { name: "Historial" }).click();
  await expect(page.getByText("Todavía no hay registros")).toBeVisible();
});


test("select only new native backup groups without changing a populated account",async({page},info)=>{
  await page.goto("/entrar");
  await page.getByLabel("Email (solo desarrollo)").fill(`native-selection-${info.project.name}-${crypto.randomUUID()}@test.example`);
  await page.getByRole("button",{name:"Entrar en modo desarrollo"}).click();
  await page.getByRole("banner").getByRole("link",{name:"Respaldos"}).click();
  const legacy={body:{"2026-12-01":{weight:80}},diet:{},work:{},settings:{}};
  await page.getByLabel("Archivo del respaldo (.json o .metele)").setInputFiles({name:"previous.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(legacy))});
  await page.getByRole("button",{name:"Revisar contenido"}).click();
  await page.getByRole("button",{name:"Confirmar e importar"}).click();
  await expect(page.getByText("Listo, importado")).toBeVisible();
  const account=await (await page.request.get("/api/me")).json();
  const headers={[ACCOUNT_HEADER]:String(account.userId)};
  const before=validateNativeSnapshot(await (await page.request.get("/api/backup/native/snapshot",{headers})).json());
  const incoming=structuredClone(before);
  incoming.tables.body_measurements[0]!.weight=99;
  incoming.tables.body_measurements.push({...incoming.tables.body_measurements[0]!,id:crypto.randomUUID(),date:"2026-12-02",weight:81});
  const phrase="frase sintética de selección";
  const parts:Buffer[]=[];
  for await(const part of encodeNativeBackup(incoming,[],phrase)) parts.push(Buffer.from(part));
  const writes:string[]=[];
  page.on("request",request=>{if(request.method()==="POST"&&/\/api\/(backup|import|photos)/.test(request.url()))writes.push(request.url());});
  await page.getByLabel("Archivo del respaldo (.json o .metele)").setInputFiles({name:"seleccion.metele",mimeType:"application/octet-stream",buffer:Buffer.concat(parts)});
  await page.getByLabel("Frase del respaldo").fill(phrase);
  await page.getByRole("button",{name:"Revisar contenido"}).click();
  await page.getByRole("button",{name:"Comparar con mi cuenta"}).click();
  const category=page.getByRole("checkbox",{name:"Pesajes y mediciones (1)",exact:true});
  await expect(category).not.toBeChecked();
  await expect(page.getByRole("button",{name:"Revisar selección"})).toBeDisabled();
  await category.check();
  await page.getByRole("button",{name:"Revisar selección"}).click();
  await expect(page.getByTestId("native-merge-selection")).toContainText("Grupos nuevos seleccionados: 1.");
  await category.uncheck();
  await expect(page.getByTestId("native-merge-selection")).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Revisar selección"})).toBeDisabled();
  expect(writes).toEqual([]);
  expect(validateNativeSnapshot(await (await page.request.get("/api/backup/native/snapshot",{headers})).json())).toEqual(before);
  await category.check();
  await page.getByRole("button",{name:"Revisar selección"}).click();
  // Simulate loss of the first response after the actual server committed.
  let sends=0;
  await page.route("**/api/backup/native/restore",async intercepted=>{
    sends++;
    if(sends===2)return intercepted.fulfill({status:409,contentType:"application/json",body:JSON.stringify({error:"La cuenta cambió. Volvé a revisar la copia.",code:"restore_review_stale"})});
    if(sends!==1)return intercepted.continue();
    const response=await intercepted.fetch();
    expect(response.status()).toBe(200);
    await intercepted.abort("failed");
  });
  await page.getByLabel("Frase para confirmar recuperación").fill(phrase);
  await page.getByRole("button",{name:"Confirmar recuperación"}).click();
  await expect(page.getByRole("button",{name:"Reintentar recuperación"})).toBeVisible();
  await expect(category).toBeDisabled();
  await expect(page.getByRole("button",{name:"Cerrar revisión"})).toBeDisabled();
  await page.getByRole("button",{name:"Reintentar recuperación"}).click();
  // A later rejection does not disprove the earlier uncertain commit.
  await expect(page.getByRole("button",{name:"Reintentar recuperación"})).toBeVisible();
  await expect(category).toBeDisabled();
  await page.getByRole("button",{name:"Reintentar recuperación"}).click();
  await expect(page.getByTestId("native-recovery-result")).toContainText("Recuperación confirmada.");
  expect(sends).toBe(3);
  const after=validateNativeSnapshot(await (await page.request.get("/api/backup/native/snapshot",{headers})).json());
  expect(after.tables.body_measurements.map(row=>[row.date,row.weight]).sort()).toEqual([["2026-12-01",80],["2026-12-02",81]]);
  await page.getByRole("button",{name:"Cerrar confirmación"}).click();
  await expect(page.getByTestId("native-backup-preview")).toHaveCount(0);
});


test("recover a verified photo without sending the phrase or changing other categories",async({page},info)=>{
  await page.goto("/entrar");
  await page.getByLabel("Email (solo desarrollo)").fill(`native-photo-${info.project.name}-${crypto.randomUUID()}@test.example`);
  await page.getByRole("button",{name:"Entrar en modo desarrollo"}).click();
  await page.getByRole("banner").getByRole("link",{name:"Respaldos"}).click();
  const account=await (await page.request.get("/api/me")).json();
  const headers={[ACCOUNT_HEADER]:String(account.userId)};
  const before=validateNativeSnapshot(await (await page.request.get("/api/backup/native/snapshot",{headers})).json());
  const incoming=structuredClone(before);
  const png=Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="),c=>c.charCodeAt(0));
  const sha256=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",png)),b=>b.toString(16).padStart(2,"0")).join("");
  const fields=NATIVE_SNAPSHOT_TABLES.find(spec=>spec.table==="photos")!.columns;
  const photoId=crypto.randomUUID();
  incoming.tables.photos.push({...Object.fromEntries(fields.map(key=>[key,null])),id:photoId,date:"2026-12-02",view:"Frente",kind:"progress",content_type:"image/png",bytes:png.length,sha256,created_at:1796083200123});
  const otherPhotoId=crypto.randomUUID();
  incoming.tables.photos.push({...incoming.tables.photos[0]!,id:otherPhotoId,date:"2026-12-03",view:"Perfil"});
  const measurementFields=NATIVE_SNAPSHOT_TABLES.find(spec=>spec.table==="body_measurements")!.columns;
  incoming.tables.body_measurements.push({...Object.fromEntries(measurementFields.map(key=>[key,null])),id:crypto.randomUUID(),date:"2026-12-02",weight:81,created_at:1796083200123});
  const phrase="frase sintética de fotografía";
  const parts:Buffer[]=[];
  for await(const part of encodeNativeBackup(incoming,[{id:photoId,bytes:png},{id:otherPhotoId,bytes:png}],phrase))parts.push(Buffer.from(part));
  let sends=0;
  await page.route("**/api/backup/native/restore",async route=>{
    sends++;
    const body=route.request().postDataBuffer();
    expect(body).not.toBeNull();
    expect(body!.includes(Buffer.from(phrase))).toBe(false);
    const decoded=await decodeNativeRestoreRequest(new Blob([new Uint8Array(body!)]));
    const expectedId=sends===1?photoId:otherPhotoId;
    expect(decoded.request.selection).toEqual([{table:"photos",sourceId:expectedId}]);
    expect(decoded.bytes.size).toBe(1);
    expect(decoded.bytes.get(expectedId)).toEqual(png);
    await route.continue();
  });
  await page.getByLabel("Archivo del respaldo (.json o .metele)").setInputFiles({name:"fotos.metele",mimeType:"application/octet-stream",buffer:Buffer.concat(parts)});
  await page.getByLabel("Frase del respaldo").fill(phrase);
  await page.getByRole("button",{name:"Revisar contenido"}).click();
  await page.getByRole("button",{name:"Comparar con mi cuenta"}).click();
  const category=page.getByRole("checkbox",{name:"Fotografías (2)",exact:true});
  await category.check();
  await page.getByText("Elegir registros de fotografías (2 de 2)",{exact:true}).click();
  await page.getByRole("checkbox",{name:"Registro 2 · 2026-12-03 · Perfil",exact:true}).uncheck();
  await expect(category).toHaveJSProperty("indeterminate",true);
  await expect(page.getByRole("checkbox",{name:"Registro 1 · 2026-12-02 · Frente",exact:true})).toBeChecked();
  await expect(page.getByRole("checkbox",{name:"Pesajes y mediciones (1)",exact:true})).not.toBeChecked();
  await page.getByRole("button",{name:"Revisar selección"}).click();
  await page.getByLabel("Frase para confirmar recuperación").fill("frase incorrecta de prueba");
  await page.getByRole("button",{name:"Confirmar recuperación"}).click();
  await expect(page.getByRole("alert")).toContainText("la frase no coincide");
  expect(sends).toBe(0);
  await page.getByLabel("Frase para confirmar recuperación").fill(phrase);
  await page.getByRole("button",{name:"Confirmar recuperación"}).click();
  await expect(page.getByTestId("native-recovery-result")).toContainText("Recuperación confirmada.");
  expect(sends).toBe(1);
  const after=validateNativeSnapshot(await (await page.request.get("/api/backup/native/snapshot",{headers})).json());
  expect(after.tables.body_measurements).toEqual(before.tables.body_measurements);
  expect(after.tables.photos).toHaveLength(1);
  expect(after.tables.photos[0]!.id).not.toBe(photoId);
  expect(after.tables.photos[0]!.sha256).toBe(sha256);
  const image=await page.request.get("/api/backup/native/photo/"+String(after.tables.photos[0]!.id),{headers});
  expect(image.status()).toBe(200);
  expect(await image.body()).toEqual(Buffer.from(png));
  await page.getByRole("button",{name:"Continuar con la misma copia"}).click();
  const remaining=page.getByRole("checkbox",{name:"Fotografías (1)",exact:true});
  await expect(remaining).not.toBeChecked();
  await remaining.check();
  await page.getByRole("button",{name:"Revisar selección"}).click();
  await page.getByLabel("Frase para confirmar recuperación").fill(phrase);
  await page.getByRole("button",{name:"Confirmar recuperación"}).click();
  await expect(page.getByTestId("native-recovery-result")).toContainText("Recuperación confirmada.");
  expect(sends).toBe(2);
  const final=validateNativeSnapshot(await (await page.request.get("/api/backup/native/snapshot",{headers})).json());
  expect(final.tables.body_measurements).toEqual(before.tables.body_measurements);
  expect(final.tables.photos.map(row=>[row.date,row.view]).sort()).toEqual([["2026-12-02","Frente"],["2026-12-03","Perfil"]]);
  expect(final.tables.photos).toContainEqual(after.tables.photos[0]);
});

test("reject a native recovery after the destination changes in another tab",async({page,context},info)=>{
  await page.goto("/entrar");
  await page.getByLabel("Email (solo desarrollo)").fill(`native-stale-${info.project.name}-${crypto.randomUUID()}@test.example`);
  await page.getByRole("button",{name:"Entrar en modo desarrollo"}).click();
  await page.getByRole("banner").getByRole("link",{name:"Respaldos"}).click();
  const account=await (await page.request.get("/api/me")).json();
  const headers={[ACCOUNT_HEADER]:String(account.userId)};
  const before=validateNativeSnapshot(await (await page.request.get("/api/backup/native/snapshot",{headers})).json());
  const incoming=structuredClone(before);
  const fields=NATIVE_SNAPSHOT_TABLES.find(spec=>spec.table==="body_measurements")!.columns;
  incoming.tables.body_measurements.push({...Object.fromEntries(fields.map(key=>[key,null])),id:crypto.randomUUID(),date:"2026-12-02",weight:81,created_at:1796083200123});
  const phrase="frase sintética de revisión obsoleta";
  const parts:Buffer[]=[];
  for await(const part of encodeNativeBackup(incoming,[],phrase))parts.push(Buffer.from(part));
  await page.getByLabel("Archivo del respaldo (.json o .metele)").setInputFiles({name:"revision.metele",mimeType:"application/octet-stream",buffer:Buffer.concat(parts)});
  await page.getByLabel("Frase del respaldo").fill(phrase);
  await page.getByRole("button",{name:"Revisar contenido"}).click();
  await page.getByRole("button",{name:"Comparar con mi cuenta"}).click();
  await page.getByRole("checkbox",{name:"Pesajes y mediciones (1)",exact:true}).check();
  await page.getByRole("button",{name:"Revisar selección"}).click();

  // Modify the same authenticated account through the existing importer,
  // rather than simulating a rejection or replacing the server response.
  const second=await context.newPage();
  try{
    await second.goto(page.url());
    const otherAccount=await (await second.request.get("/api/me")).json();
    expect(otherAccount.userId).toBe(account.userId);
    const legacy={body:{"2026-12-03":{weight:82}},diet:{},work:{},settings:{}};
    await second.getByLabel("Archivo del respaldo (.json o .metele)").setInputFiles({name:"cambio.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(legacy))});
    await second.getByRole("button",{name:"Revisar contenido"}).click();
    await second.getByRole("button",{name:"Confirmar e importar"}).click();
    await expect(second.getByText("Listo, importado")).toBeVisible();
  }finally{
    await second.close();
  }
  const changed=validateNativeSnapshot(await (await page.request.get("/api/backup/native/snapshot",{headers})).json());
  expect(changed.tables.body_measurements.map(row=>[row.date,row.weight])).toEqual([["2026-12-03",82]]);
  const response=page.waitForResponse(r=>r.url().endsWith("/api/backup/native/restore")&&r.request().method()==="POST");
  await page.getByLabel("Frase para confirmar recuperación").fill(phrase);
  await page.getByRole("button",{name:"Confirmar recuperación"}).click();
  const rejected=await response;
  expect(rejected.status()).toBe(409);
  expect(await rejected.json()).toMatchObject({code:"restore_review_stale"});
  await expect(page.getByTestId("native-recovery-result")).toHaveCount(0);
  await expect(page.getByRole("alert")).toContainText("No se aplicó esta recuperación.");
  await expect(page.getByRole("button",{name:"Reintentar recuperación"})).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Comparar con mi cuenta"})).toBeEnabled();
  const after=validateNativeSnapshot(await (await page.request.get("/api/backup/native/snapshot",{headers})).json());
  expect(after).toEqual(changed);
  await page.getByRole("button",{name:"Comparar con mi cuenta"}).click();
  await expect(page.getByRole("checkbox",{name:"Pesajes y mediciones (1)",exact:true})).not.toBeChecked();
  await page.getByRole("button",{name:"Cerrar revisión"}).click();
  await expect(page.getByTestId("native-backup-preview")).toHaveCount(0);
});

test("discard a prepared native recovery when another tab changes the account",async({page,context},info)=>{
  const suffix=info.project.name+"-"+crypto.randomUUID();
  await page.goto("/entrar");
  await page.getByLabel("Email (solo desarrollo)").fill("native-switch-a-"+suffix+"@test.example");
  await page.getByRole("button",{name:"Entrar en modo desarrollo"}).click();
  await page.getByRole("banner").getByRole("link",{name:"Respaldos"}).click();
  const a=await (await page.request.get("/api/me")).json();
  const headersA={[ACCOUNT_HEADER]:String(a.userId)};
  const before=validateNativeSnapshot(await (await page.request.get("/api/backup/native/snapshot",{headers:headersA})).json());
  const incoming=structuredClone(before);
  const fields=NATIVE_SNAPSHOT_TABLES.find(spec=>spec.table==="body_measurements")!.columns;
  incoming.tables.body_measurements.push({...Object.fromEntries(fields.map(key=>[key,null])),id:crypto.randomUUID(),date:"2026-12-02",weight:81,created_at:1796083200123});
  const phrase="frase sintética de cambio de cuenta";
  const parts:Buffer[]=[];
  for await(const part of encodeNativeBackup(incoming,[],phrase))parts.push(Buffer.from(part));
  let sends=0;
  await page.route("**/api/backup/native/restore",async route=>{sends++;await route.continue();});
  await page.getByLabel("Archivo del respaldo (.json o .metele)").setInputFiles({name:"cuenta-a.metele",mimeType:"application/octet-stream",buffer:Buffer.concat(parts)});
  await page.getByLabel("Frase del respaldo").fill(phrase);
  await page.getByRole("button",{name:"Revisar contenido"}).click();
  await page.getByRole("button",{name:"Comparar con mi cuenta"}).click();
  await page.getByRole("checkbox",{name:"Pesajes y mediciones (1)",exact:true}).check();
  await page.getByRole("button",{name:"Revisar selección"}).click();
  await page.getByLabel("Frase para confirmar recuperación").fill(phrase);
  await expect(page.getByRole("button",{name:"Confirmar recuperación"})).toBeEnabled();

  const other=await context.newPage();
  try{
    await other.goto("/entrar");
    await other.getByLabel("Email (solo desarrollo)").fill("native-switch-b-"+suffix+"@test.example");
    await other.getByRole("button",{name:"Entrar en modo desarrollo"}).click();
    await expect(other.getByRole("navigation",{name:"Secciones"})).toBeVisible();
    const b=await (await other.request.get("/api/me")).json();
    expect(b.userId).not.toBe(a.userId);
    await page.bringToFront();
    await expect(page.getByTestId("native-backup-preview")).toHaveCount(0);
    await expect(page.getByRole("button",{name:"Confirmar recuperación"})).toHaveCount(0);
    await expect(page.getByLabel("Frase para confirmar recuperación")).toHaveCount(0);
    expect(sends).toBe(0);
    const snapshotB=validateNativeSnapshot(await (await other.request.get("/api/backup/native/snapshot",{headers:{[ACCOUNT_HEADER]:String(b.userId)}})).json());
    expect(snapshotB.tables.body_measurements).toEqual([]);
    await other.goto("/entrar");
    await other.getByLabel("Email (solo desarrollo)").fill("native-switch-a-"+suffix+"@test.example");
    await other.getByRole("button",{name:"Entrar en modo desarrollo"}).click();
    await expect(other.getByRole("navigation",{name:"Secciones"})).toBeVisible();
    const after=validateNativeSnapshot(await (await other.request.get("/api/backup/native/snapshot",{headers:headersA})).json());
    expect(after.tables.body_measurements).toEqual(before.tables.body_measurements);
  }finally{await other.close();}
});
