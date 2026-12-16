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


test("installation icons render the approved mark, with correct dimensions and safe maskable area", async ({ page }) => {
  await page.goto("/entrar");
  for (const [path, size, mode] of [
    ["/icons/apple-touch-icon.png", 180, "apple"],
    ["/icons/icon-192.png", 192, "any"],
    ["/icons/icon-512.png", 512, "any"],
    ["/icons/maskable-512.png", 512, "mask"],
  ] as const) {
    const result = await page.evaluate(async ({ path, size, mode }) => {
      async function load(src: string) {
        const image = new Image();
        image.src = src;
        await image.decode();
        return image;
      }
      const actual = await load(path);
      const original = await load("/brand/metele_app_icon.svg");
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(actual, 0, 0, size, size);
      const got = ctx.getImageData(0, 0, size, size).data;
      ctx.clearRect(0, 0, size, size);
      if (mode !== "any") { ctx.fillStyle = "#f2f5fa"; ctx.fillRect(0, 0, size, size); }
      const scale = mode === "mask" ? .85 : 1;
      const inset = size * (1 - scale) / 2;
      ctx.drawImage(original, inset, inset, size * scale, size * scale);
      const expected = ctx.getImageData(0, 0, size, size).data;
      let error = 0, opaque = true, unsafe = 0, dark = 0, amber = 0;
      for (let i = 0; i < got.length; i += 4) {
        const a = got[i + 3]! / 255, b = expected[i + 3]! / 255;
        for (let c = 0; c < 3; c++) error += Math.abs(got[i+c]! * a - expected[i+c]! * b);
        error += Math.abs(got[i+3]! - expected[i+3]!);
        if (a !== 1) opaque = false;
        const isDark = a > .9 && got[i]! < 60 && got[i+1]! < 70 && got[i+2]! < 85;
        const isAmber = a > .9 && got[i]! > 220 && got[i+1]! > 130 && got[i+1]! < 195 && got[i+2]! < 90;
        if (isDark) dark++;
        if (isAmber) amber++;
        const x = (i/4) % size, y = Math.floor(i/4/size);
        if ((isDark || isAmber) && Math.hypot(x-size/2,y-size/2) > size*.4) unsafe++;
      }
      return { width: actual.naturalWidth, height: actual.naturalHeight, meanError: error/got.length, opaque, unsafe, dark, amber };
    }, { path, size, mode });
    expect(result.width).toBe(size);
    expect(result.height).toBe(size);
    expect(result.meanError).toBeLessThan(4);
    expect(result.dark).toBeGreaterThan(size * size * .04);
    expect(result.amber).toBeGreaterThan(size * size * .003);
    if (mode !== "any") expect(result.opaque).toBe(true);
    if (mode === "mask") expect(result.unsafe).toBe(0);
  }
});


test("the header wordmark returns to Inicio from every main section and profile", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByLabel("Email (solo desarrollo)").fill(`logo-home-${crypto.randomUUID()}@test.example`);
  await page.getByRole("button", { name: "Entrar en modo desarrollo" }).click();
  await expect(page.getByRole("heading", { name: "Hola", exact: true })).toBeVisible();
  const logo = page.getByRole("banner").getByRole("link", { name: "Ir a Inicio", exact: true });
  for (const path of ["/gym", "/dieta", "/salud", "/progreso", "/perfil", "/historial", "/importar"]) {
    await page.goto(path);
    await expect(logo).toBeVisible();
    await expect(logo).toHaveAttribute("href", "/");
    await expect(page.locator("body")).not.toContainText(/Asia\s*2027|V10\.6/i);
    await logo.getByRole("img", { name: "metele.", exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { name: "Hola", exact: true })).toBeVisible();
  }
});
