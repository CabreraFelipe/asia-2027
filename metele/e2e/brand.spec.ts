import { expect, test } from "@playwright/test";

test("brand name is metele. in the browser and installation metadata", async ({ page }) => {
  await page.goto("/entrar");
  await expect(page).toHaveTitle("metele.");
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute("content", "metele.");
  const response = await page.request.get("/manifest.webmanifest");
  expect(response.ok()).toBe(true);
  expect(await response.json()).toMatchObject({ name: "metele.", short_name: "metele." });
});
