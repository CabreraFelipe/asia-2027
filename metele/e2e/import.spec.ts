import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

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

  await page.getByRole("link", { name: "importá tu respaldo" }).click();
  await page.getByLabel("Archivo del respaldo (.json)").setInputFiles(new URL("full.json", dir).pathname);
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
  await page.getByRole("button", { name: "Ver mi historial" }).click();

  await expect(page.getByTestId("weights").locator("li")).toHaveCount(f.counts.weights);
  await expect(page.getByTestId("workouts").locator("li")).toHaveCount(f.counts.workoutSessions + f.counts.gymSessions);

  // Same file again: nothing changes.
  await page.getByRole("banner").getByRole("link", { name: "Importar" }).click();
  await page.getByLabel("Archivo del respaldo (.json)").setInputFiles(new URL("full.json", dir).pathname);
  await page.getByLabel("Frase del respaldo").fill(f.passphrase);
  await page.getByRole("button", { name: "Revisar contenido" }).click();
  await page.getByRole("button", { name: "Confirmar e importar" }).click();
  await expect(page.getByText("Este respaldo ya estaba importado")).toBeVisible();
});

test("wrong passphrase shows a clear error and writes nothing", async ({ page }, info) => {
  await page.goto("/entrar");
  await page.getByLabel("Email (solo desarrollo)").fill(`e2e-bad-${info.project.name}-${Date.now()}@test.example`);
  await page.getByRole("button", { name: "Entrar en modo desarrollo" }).click();
  await page.getByRole("banner").getByRole("link", { name: "Importar" }).click();
  await page.getByLabel("Archivo del respaldo (.json)").setInputFiles(new URL("small.json", dir).pathname);
  await page.getByLabel("Frase del respaldo").fill("una-frase-equivocada");
  await page.getByRole("button", { name: "Revisar contenido" }).click();
  await expect(page.getByRole("alert")).toHaveText("La frase no coincide o el archivo está dañado.");
  await page.getByRole("banner").getByRole("link", { name: "Historial" }).click();
  await expect(page.getByText("Todavía no hay registros")).toBeVisible();
});
