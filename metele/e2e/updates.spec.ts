import { expect, test } from "@playwright/test";

test("real service worker waits for open windows and keeps unrelated caches and local data", async ({ page, context }) => {
  await page.goto("/entrar");
  await page.evaluate(async () => {
    await caches.open("other-app-cache");
    await caches.open("metele-v1");
    localStorage.setItem("metele-update-test", "synthetic draft");
    await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL ?? "")).toContain("/sw.js");
  expect(await page.evaluate(() => caches.keys())).toContain("other-app-cache");
  expect(await page.evaluate(() => caches.keys())).not.toContain("metele-v1");
  await page.evaluate(() => navigator.serviceWorker.register("/sw.js?next-version", { scope: "/", updateViaCache: "none" }).then(() => {}));
  await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.waiting?.scriptURL ?? "")).toContain("next-version");
  expect(await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).not.toContain("next-version");
  expect(await page.evaluate(() => localStorage.getItem("metele-update-test"))).toBe("synthetic draft");
  await expect(page.getByLabel("Email (solo desarrollo)")).toBeVisible();
  await page.close();
  const reopened = await context.newPage();
  await reopened.goto("/entrar");
  await expect.poll(() => reopened.evaluate(() => navigator.serviceWorker.controller?.scriptURL ?? "")).toContain("next-version");
  expect(await reopened.evaluate(() => localStorage.getItem("metele-update-test"))).toBe("synthetic draft");
  expect(await reopened.evaluate(() => caches.keys())).toContain("other-app-cache");
});

test("real service worker never caches private API responses and has a safe offline page", async ({ page, context }) => {
  await page.goto("/entrar");
  await page.evaluate(async () => {
    await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  expect(await page.evaluate(async () => (await fetch("/api/me")).status)).toBe(401);
  expect(await page.evaluate(async () => {
    const urls = await Promise.all((await caches.keys()).map(async (key) => (await (await caches.open(key)).keys()).map((request) => new URL(request.url).pathname)));
    return urls.flat().some((path) => path === "/api" || path.startsWith("/api/"));
  })).toBe(false);
  await context.setOffline(true);
  const response = await page.goto("/privacidad");
  expect(response?.status()).toBe(503);
  await expect(page.getByRole("heading", { name: "Estás sin conexión" })).toBeVisible();
  await expect(page).toHaveTitle("metele.");
  await context.setOffline(false);
  await page.getByRole("link", { name: "Volvé a intentar" }).click();
  await expect(page.getByLabel("Email (solo desarrollo)")).toBeVisible();
});
