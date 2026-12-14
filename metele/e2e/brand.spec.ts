import { expect, test } from "@playwright/test";

test("brand name is metele. in the browser and installation metadata", async ({ page }) => {
  await page.goto("/entrar");
  await expect(page).toHaveTitle("metele.");
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute("content", "metele.");
  const response = await page.request.get("/manifest.webmanifest");
  expect(response.ok()).toBe(true);
  expect(await response.json()).toMatchObject({ name: "metele.", short_name: "metele." });
});


test("the approved original wordmark is loaded on login and home", async ({ page }) => {
  await page.goto("/entrar");
  const logo = page.getByRole("img", { name: "metele.", exact: true });
  await expect(logo).toHaveAttribute("src", "/brand/metele_wordmark_claro.svg");
  await expect.poll(() => logo.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth === 602)).toBe(true);
  await page.getByLabel("Email (solo desarrollo)").fill(`brand-${crypto.randomUUID()}@test.example`);
  await page.getByRole("button", { name: "Entrar en modo desarrollo" }).click();
  await expect(page.getByRole("navigation", { name: "Secciones" })).toBeVisible();
  await expect(page.getByRole("banner").getByRole("img", { name: "metele.", exact: true })).toBeVisible();
  for (const width of [320, 375, 390, 412]) {
    await page.setViewportSize({ width, height: 700 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page.getByRole("banner").getByRole("img", { name: "metele.", exact: true })).toBeVisible();
  }
});
