import { expect, type Locator, type Page, test } from "@playwright/test";
import { mapFullPayload } from "../shared/legacy-map";

async function signIn(page: Page, email: string) {
  await page.goto("/entrar");
  await page.getByLabel("Email (solo desarrollo)").fill(email);
  await page.getByRole("button", { name: "Entrar en modo desarrollo" }).click();
  await expect(page.getByRole("navigation", { name: "Secciones" })).toBeVisible();
}

// Scroll as a user would, then use the normal actionability checks. No forced click.
async function visibleAction(target: Locator) {
  await target.evaluate((element) => element.scrollIntoView({ block: "center", inline: "nearest" }));
  await expect(target).toBeInViewport();
  await expect(target).toBeEnabled();
  await target.click();
}

async function confirmFinish(page: Page) {
  const modal = page.getByRole("dialog", { name: "¿Finalizar entrenamiento?", exact: true });
  await expect(modal).toBeVisible();
  await modal.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(modal).toHaveCount(0);
}

async function startDraft(page: Page, name: string) {
  await page.goto("/gym");
  await page.getByRole("link", { name: "Crear mi primera rutina" }).click();
  await page.getByLabel("Nombre", { exact: true }).fill(name);
  await page.getByLabel("Ejercicio", { exact: true }).fill("Sentadilla");
  await page.getByLabel("Series", { exact: true }).fill("3");
  await page.getByRole("button", { name: "Guardar rutina" }).click();
  await page.getByRole("button", { name: "Empezar entrenamiento" }).click();
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  await page.getByLabel("S1 · kg", { exact: true }).fill("42");
  await page.getByLabel("S1 · repeticiones", { exact: true }).fill("8");
  const check = page.getByLabel("S1 · hecha", { exact: true });
  await check.check();
  await expect(check).toBeChecked();
  await page.reload();
  await expect(page.getByLabel("S1 · kg", { exact: true })).toHaveValue("42");
  await expect(page.getByLabel("S1 · kg", { exact: true })).toBeEnabled();
}

test("a new account in the same browser never sees the previous account's active workout", async ({ page, context }, info) => {
  const suffix = `${info.project.name}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const name = "Rutina sintética A";
  await signIn(page, `isolation-a-${suffix}@test.example`);
  await startDraft(page, name);
  const other = await context.newPage();
  await signIn(other, `isolation-b-${suffix}@test.example`);
  await other.goto("/gym/entrenar");
  await expect(other.getByRole("heading", { name: "No hay entrenamiento en curso" })).toBeVisible();
  await expect(other.getByText(name, { exact: true })).toHaveCount(0);
  await signIn(other, `isolation-a-${suffix}@test.example`);
  await other.goto("/gym/entrenar");
  await expect(other.getByLabel("S1 · kg", { exact: true })).toHaveValue("42");
});

test("a stale tab cannot save an active workout into a different account", async ({ page, context }, info) => {
  const suffix = `${info.project.name}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  await signIn(page, `stale-a-${suffix}@test.example`);
  await startDraft(page, "Rutina sintética de pestaña anterior");
  const other = await context.newPage();
  await signIn(other, `stale-b-${suffix}@test.example`);
  const before = await other.request.get("/api/gym/sessions");
  expect(before.ok()).toBe(true);
  expect((await before.json()).sessions).toEqual([]);
  await page.bringToFront();
  const finish = page.getByRole("button", { name: "Finalizar y guardar" });
  if (await finish.isVisible() && await finish.isEnabled()) {
    // If the stale UI can still present a confirmation, try to save; it must not write into the other account.
    await finish.click();
    const modal = page.getByRole("dialog", { name: "¿Finalizar entrenamiento?", exact: true });
    await expect.poll(async () => await modal.isVisible() || !await finish.isVisible() || !await finish.isEnabled()).toBe(true);
    if (await modal.isVisible()) await modal.getByRole("button", { name: "Guardar", exact: true }).click();
    await expect(page.getByRole("button", { name: "Guardando…" })).toHaveCount(0);
  }
  const after = await other.request.get("/api/gym/sessions");
  expect(after.ok()).toBe(true);
  expect((await after.json()).sessions).toEqual([]);
});


test("an old draft without an owner stays untouched and hidden", async ({ page }, info) => {
  await signIn(page, `legacy-${info.project.name}-${Date.now()}@test.example`);
  await page.evaluate(() => localStorage.setItem("metele-gym-draft", JSON.stringify({ start: 123, name: "Borrador legado", exercises: [] })));
  await page.goto("/gym/entrenar");
  await expect(page.getByRole("heading", { name: "No hay entrenamiento en curso" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("metele-gym-draft"))).toContain("Borrador legado");
});


test("lost save response is recoverable after reload without a duplicate", async ({ page }, info) => {
  page.setDefaultTimeout(15_000);
  await test.step("Sign in", () => signIn(page, `retry-${info.project.name}-${Date.now()}@test.example`));
  await test.step("Prepare draft", () => startDraft(page, "Entrenamiento con conexión interrumpida"));
  let lost = false;
  let committedStatus: number | undefined;
  let interceptionError: string | undefined;
  await page.route("**/api/gym/sessions", async (route) => {
    if (route.request().method() !== "POST" || lost) return route.continue();
    try {
      const response = await route.fetch({ timeout: 10_000, maxRetries: 0 });
      committedStatus = response.status();
    } catch (e) {
      interceptionError = String(e);
    } finally {
      lost = true;
      await route.abort();
    }
  });
  await test.step("Send workout and lose response", async () => {
    await visibleAction(page.getByRole("button", { name: "Finalizar y guardar" }));
    await confirmFinish(page);
  });
  await expect(page.getByRole("button", { name: "Reintentar guardado" })).toBeEnabled();
  expect(lost).toBe(true);
  expect(interceptionError).toBeUndefined();
  expect(committedStatus).toBe(201);
  await expect(page.getByLabel("S1 · kg", { exact: true })).toBeDisabled();
  await page.reload({ waitUntil: "domcontentloaded", timeout: 15_000 });
  await expect(page.getByRole("button", { name: "Reintentar guardado" })).toBeEnabled();
  await expect(page.getByLabel("S1 · kg", { exact: true })).toHaveValue("42");
  await test.step("Retry exact saved request", () => visibleAction(page.getByRole("button", { name: "Reintentar guardado" })));
  await expect(page).toHaveURL(/\/gym\/resumen\/[^/]+$/);
  const data = await (await page.request.get("/api/gym/sessions")).json();
  expect(data.sessions).toHaveLength(1);
  await expect(page).toHaveURL(new RegExp(`/gym/resumen/${data.sessions[0].id}$`));
  await expect(page.getByRole("heading", { name: "Entrenamiento guardado", exact: true })).toBeVisible();
  expect(data.sessions[0].sets[0]).toMatchObject({ kg: 42, reps: 8, done: true });
  const routines = (await (await page.request.get("/api/gym/routines")).json()).routines;
  expect(data.sessions[0].routineId).toBe(routines[0].id);
});


test("two open history editors cannot silently overwrite each other", async ({ page, context }, info) => {
  page.setDefaultTimeout(15_000);
  await signIn(page, `revision-${info.project.name}-${Date.now()}@test.example`);
  const response = await page.request.post("/api/gym/sessions", {
    headers: { Origin: "http://localhost:5287" },
    data: { date: "2026-12-10", name: "Sesión original", durationSec: 91, cardio: null, sets: [{ exerciseName: "Sentadilla", exerciseOrder: 0, setOrder: 0, kg: 20, reps: 8, rir: null, done: true, kind: "effective" }] },
  });
  expect(response.status()).toBe(201);
  const { id } = await response.json();
  const path = `/gym/historial/${id}`;
  await page.goto(path);
  const other = await context.newPage();
  await other.goto(path);
  await expect(page.getByLabel("Nombre", { exact: true })).toHaveValue("Sesión original");
  await expect(other.getByLabel("Nombre", { exact: true })).toHaveValue("Sesión original");
  await page.getByLabel("Nombre", { exact: true }).fill("Guardado primero");
  await other.getByLabel("Nombre", { exact: true }).fill("Edición antigua");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page).toHaveURL(/\/gym\/historial$/);
  await other.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(other.getByRole("alert")).toContainText("cambió en otro dispositivo");
  await expect(other.getByLabel("Nombre", { exact: true })).toHaveValue("Edición antigua");
  const saved = await (await page.request.get(`/api/gym/sessions/${id}`)).json();
  expect(saved).toMatchObject({ name: "Guardado primero", durationSec: 91, sets: [{ exerciseName: "Sentadilla", kg: 20, reps: 8, done: true }] });
});


test("the workout controls fit narrow screens and remain tappable without forced clicks", async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await signIn(page, `narrow-${info.project.name}-${Date.now()}@test.example`);
  await startDraft(page, "Rutina pantalla angosta");
  for (const width of [320, 375, 390, 412]) {
    await page.setViewportSize({ width, height: 700 });
    const check = page.getByLabel("S1 · hecha", { exact: true });
    const bounds = await check.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.width).toBeGreaterThanOrEqual(43);
    expect(bounds!.height).toBeGreaterThanOrEqual(43);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await check.uncheck();
    await expect(check).not.toBeChecked();
    await check.check();
    await expect(check).toBeChecked();
  }
  // Simulate a shorter visible viewport (e.g. landscape or an open keyboard).
  await page.setViewportSize({ width: 390, height: 480 });
  await page.getByLabel("S2 · kg", { exact: true }).fill("42");
  await page.getByLabel("S2 · repeticiones", { exact: true }).fill("8");
  await page.getByLabel("S2 · hecha", { exact: true }).check();
  await expect(page.getByLabel("S2 · hecha", { exact: true })).toBeChecked();
  const finish = page.getByRole("button", { name: "Finalizar y guardar" });
  await visibleAction(finish);
  const modal = page.getByRole("dialog", { name: "¿Finalizar entrenamiento?", exact: true });
  await expect(modal).toBeVisible();
  await modal.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(modal).toHaveCount(0);
  // Dismissing the confirmation leaves the active workout intact.
  await expect(page.getByLabel("S2 · hecha", { exact: true })).toBeChecked();
  await expect(finish).toBeEnabled();
});


test("a signed-in browser can reopen metele. and logout invalidates its session", async ({ page, context }, info) => {
  await signIn(page, `persistent-${info.project.name}-${Date.now()}@test.example`);
  const other = await context.newPage();
  await other.goto("/");
  await expect(other.getByRole("navigation", { name: "Secciones" })).toBeVisible();
  await other.reload();
  await expect(other.getByRole("navigation", { name: "Secciones" })).toBeVisible();
  await other.getByRole("button", { name: "Salir", exact: true }).click();
  await expect(other).toHaveURL(/\/entrar$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/entrar$/);
});


test("only one tab can edit a workout and a second tab resumes the latest data", async ({ page, context }, info) => {
  await signIn(page, `draft-lock-${info.project.name}-${Date.now()}@test.example`);
  await startDraft(page, "Rutina compartida");
  const other = await context.newPage();
  await other.goto("/gym/entrenar");
  await expect(other.getByRole("heading", { name: "Entrenamiento abierto en otra pestaña" })).toBeVisible();
  await expect(other.getByLabel("S1 · kg", { exact: true })).toBeDisabled();
  await expect(other.getByRole("button", { name: "Finalizar y guardar" })).toBeDisabled();
  await expect(other.getByRole("button", { name: "Descartar", exact: true })).toBeDisabled();
  await page.bringToFront();
  await page.getByLabel("S1 · kg", { exact: true }).fill("67");
  await expect(other.getByLabel("S1 · kg", { exact: true })).toHaveValue("67");
  await page.close();
  await other.bringToFront();
  // A queued editor takes over automatically after the first tab closes.
  await expect(other.getByLabel("S1 · kg", { exact: true })).toBeEnabled();
  await expect(other.getByLabel("S1 · kg", { exact: true })).toHaveValue("67");
  await other.getByLabel("S1 · kg", { exact: true }).fill("71");
  await other.reload();
  await expect(other.getByLabel("S1 · kg", { exact: true })).toHaveValue("71");
});


test("a waiting tab cannot resurrect a discarded workout", async ({ page, context }, info) => {
  await signIn(page, `draft-discard-${info.project.name}-${Date.now()}@test.example`);
  await startDraft(page, "Rutina para descartar");
  const other = await context.newPage();
  await other.goto("/gym/entrenar");
  await expect(other.getByRole("button", { name: "Descartar", exact: true })).toBeDisabled();
  await page.bringToFront();
  await visibleAction(page.getByRole("button", { name: "Descartar", exact: true }));
  const modal = page.getByRole("dialog", { name: "¿Descartar entrenamiento?", exact: true });
  await expect(modal).toBeVisible();
  await modal.getByRole("button", { name: "Descartar", exact: true }).click();
  await expect(page).toHaveURL(/\/gym$/);
  await expect(other.getByRole("heading", { name: "No hay entrenamiento en curso" })).toBeVisible();
  await other.reload();
  await expect(other.getByRole("heading", { name: "No hay entrenamiento en curso" })).toBeVisible();
  expect(await other.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("metele-gym-draft:v2:")))).toEqual([]);
});


test("an empty training screen does not block starting a workout in another tab", async ({ page, context }, info) => {
  await signIn(page, `draft-empty-${info.project.name}-${Date.now()}@test.example`);
  await page.goto("/gym/entrenar");
  await expect(page.getByRole("heading", { name: "No hay entrenamiento en curso" })).toBeVisible();
  const other = await context.newPage();
  // Close the empty route only after the new draft has been created: it must not own a lock while empty.
  await other.goto("/gym");
  await other.getByRole("link", { name: "Crear mi primera rutina" }).click();
  await other.getByLabel("Nombre", { exact: true }).fill("Rutina desde otra pestaña");
  await other.getByLabel("Ejercicio", { exact: true }).fill("Sentadilla");
  await other.getByRole("button", { name: "Guardar rutina" }).click();
  await other.getByRole("button", { name: "Empezar entrenamiento" }).click();
  await expect(other.getByRole("heading", { name: "Rutina desde otra pestaña", exact: true })).toBeVisible();
  await page.close();
  await expect(other.getByLabel("S1 · kg", { exact: true })).toBeEnabled();
});


test("profile name persists and belongs to the signed-in account", async ({ page, context }, info) => {
  const suffix = `${info.project.name}-${Date.now()}`;
  await signIn(page, `profile-a-${suffix}@test.example`);
  await page.getByRole("link", { name: "Mi perfil", exact: true }).click();
  await page.getByLabel("Nombre visible").fill("Mi nombre");
  await page.getByRole("button", { name: "Guardar perfil" }).click();
  await expect(page.getByRole("status")).toContainText("Perfil guardado");
  await page.reload();
  await expect(page.getByLabel("Nombre visible")).toHaveValue("Mi nombre");
  await page.getByRole("link", { name: "Volver a Inicio" }).click();
  await expect(page.getByRole("heading", { name: "Hola, Mi nombre" })).toBeVisible();
  const other = await context.newPage();
  await signIn(other, `profile-b-${suffix}@test.example`);
  await other.getByRole("link", { name: "Mi perfil", exact: true }).click();
  await expect(other.getByLabel("Nombre visible")).toHaveValue("");
  await signIn(other, `profile-a-${suffix}@test.example`);
  await other.getByRole("link", { name: "Mi perfil", exact: true }).click();
  await expect(other.getByLabel("Nombre visible")).toHaveValue("Mi nombre");
  await other.getByLabel("Nombre visible").fill("");
  await other.getByRole("button", { name: "Guardar perfil" }).click();
  await expect(other.getByRole("status")).toContainText("Perfil guardado");
  await other.getByRole("link", { name: "Volver a Inicio" }).click();
  await expect(other.getByRole("heading", { name: "Hola", exact: true })).toBeVisible();
});


test("edit step goal in Salud, persist it across screens and reset without a profile setting", async ({ page }, info) => {
  await signIn(page, `steps-${info.project.name}-${Date.now()}@test.example`);
  await page.getByRole("link", { name: "Mi perfil", exact: true }).click();
  await expect(page.getByLabel("Pasos por día")).toHaveCount(0);
  await page.getByRole("navigation", { name: "Secciones" }).getByRole("link", { name: "Inicio" }).click();
  await page.getByText("Ver actividad y editar meta →").click();
  await expect(page).toHaveURL(/\/salud$/);
  await page.getByRole("button", { name: "Editar meta" }).click();
  await page.getByLabel("Pasos por día").fill("12345");
  await page.getByRole("button", { name: "Guardar meta de pasos" }).click();
  await expect(page.getByText("Meta de pasos guardada.")).toBeVisible();
  await expect(page.getByText(/Meta actual: 12\.345 pasos/)).toBeVisible();
  await expect(page.getByText(/meta 12\.345/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Meta actual: 12\.345 pasos/)).toBeVisible();
  await page.getByRole("navigation", { name: "Secciones" }).getByRole("link", { name: "Inicio" }).click();
  await expect(page.getByText(/Sin pasos hoy/)).toContainText("12.345");
  await page.getByRole("navigation", { name: "Secciones" }).getByRole("link", { name: "Salud" }).click();
  await page.getByRole("button", { name: "Editar meta" }).click();
  await page.getByLabel("Pasos por día").fill("");
  await page.getByRole("button", { name: "Guardar meta de pasos" }).click();
  await expect(page.getByText("Meta de pasos guardada.")).toBeVisible();
  await expect(page.getByText(/Meta actual: 8\.000 pasos/)).toBeVisible();
});


test("avatar gallery persists per account and opens the profile from Inicio", async ({ page, context }, info) => {
  const suffix = `${info.project.name}-${Date.now()}`;
  await signIn(page, `avatar-a-${suffix}@test.example`);
  const avatar = page.getByRole("link", { name: "Cambiar avatar" });
  await expect(avatar.locator("[data-avatar-id]")).toHaveAttribute("data-avatar-id", "initials");
  await avatar.click();
  await expect(page.getByRole("heading", { name: "Mi perfil" })).toBeVisible();
  await page.getByRole("button", { name: "Personajes", exact: true }).click();
  await expect(page.getByRole("group", { name: "Galería de avatares" }).getByRole("button")).toHaveCount(48);
  const gym = page.getByRole("button", { name: "Avatar: Musculación", exact: true });
  await gym.click();
  await expect(gym).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Guardar avatar" }).click();
  await expect(page.getByText("Avatar guardado.")).toBeVisible();
  const size = await page.evaluate(async () => {
    const image = new Image(); image.src = "/brand/avatars-uy-v2.webp"; await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  });
  expect(size).toEqual([896, 896]);
  await expect(gym.locator('[data-avatar-id]')).toHaveCSS('background-image', /avatars-uy-v2\.webp/);
  await page.reload();
  await expect(gym).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Volver a Inicio" }).click();
  await expect(avatar.locator("[data-avatar-id]")).toHaveAttribute("data-avatar-id", "uy-03");
  const other = await context.newPage();
  await signIn(other, `avatar-b-${suffix}@test.example`);
  await expect(other.getByRole("link", { name: "Cambiar avatar" }).locator("[data-avatar-id]")).toHaveAttribute("data-avatar-id", "initials");
  await signIn(other, `avatar-a-${suffix}@test.example`);
  await other.getByRole("link", { name: "Cambiar avatar" }).click();
  await expect(other.getByRole("button", { name: "Avatar: Musculación", exact: true })).toHaveAttribute("aria-pressed", "true");
  await other.getByRole("button", { name: "Iniciales", exact: true }).click();
  await other.getByRole("button", { name: "Guardar avatar" }).click();
  await expect(other.getByText("Avatar guardado.")).toBeVisible();
  await other.getByRole("link", { name: "Volver a Inicio" }).click();
  await expect(other.getByRole("link", { name: "Cambiar avatar" }).locator("[data-avatar-id]")).toHaveAttribute("data-avatar-id", "initials");
});


test("crop a personal photo, persist it privately, then remove it", async ({ page, context }, info) => {
  const suffix = `${info.project.name}-${Date.now()}`;
  await signIn(page, `photo-a-${suffix}@test.example`);
  const homeAvatar = page.getByRole("link", { name: "Cambiar avatar" });
  await homeAvatar.click();
  await page.getByRole("button", { name: "Foto propia", exact: true }).click();
  const png = await page.evaluate(() => {
    const c = document.createElement("canvas"); c.width = 640; c.height = 480;
    const ctx = c.getContext("2d")!; ctx.fillStyle = "#ffb037"; ctx.fillRect(0, 0, 320, 480); ctx.fillStyle = "#162234"; ctx.fillRect(320, 0, 320, 480);
    return c.toDataURL("image/png").split(",")[1]!;
  });
  const chooserPromise = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Elegir de mi galería", exact: true }).click();
  const chooser = await chooserPromise;
  await chooser.setFiles({ name: "prueba.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await expect(page.getByLabel("Vista previa del recorte")).toBeVisible();
  await page.getByLabel("Zoom", { exact: true }).fill("1.5");
  await page.getByRole("button", { name: "Usar este recorte" }).click();
  await page.getByRole("button", { name: "Guardar avatar" }).click();
  await expect(page.getByText("Avatar guardado.")).toBeVisible();
  await page.getByRole("link", { name: "Volver a Inicio" }).click();
  await expect(homeAvatar.locator("[data-avatar-id]")).toHaveAttribute("data-avatar-id", "photo");
  await expect.poll(() => homeAvatar.locator("img").evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth === 256)).toBe(true);
  const other = await context.newPage();
  await signIn(other, `photo-b-${suffix}@test.example`);
  await expect(other.getByRole("link", { name: "Cambiar avatar" }).locator("[data-avatar-id]")).toHaveAttribute("data-avatar-id", "initials");
  await signIn(other, `photo-a-${suffix}@test.example`);
  await expect(other.getByRole("link", { name: "Cambiar avatar" }).locator("[data-avatar-id]")).toHaveAttribute("data-avatar-id", "photo");
  await other.getByRole("link", { name: "Cambiar avatar" }).click();
  await other.getByRole("button", { name: "Iniciales", exact: true }).click();
  await other.getByRole("button", { name: "Guardar avatar" }).click();
  await expect(other.getByText("Avatar guardado.")).toBeVisible();
  await other.getByRole("link", { name: "Volver a Inicio" }).click();
  await expect(other.getByRole("link", { name: "Cambiar avatar" }).locator("[data-avatar-id]")).toHaveAttribute("data-avatar-id", "initials");
});


test("choose a hair variant directly from the single gallery", async ({ page }, info) => {
  await signIn(page, `variant-${info.project.name}-${Date.now()}@test.example`);
  const homeAvatar = page.getByRole("link", { name: "Cambiar avatar" });
  await homeAvatar.click();
  await page.getByRole("button", { name: "Personajes", exact: true }).click();
  await expect(page.getByRole("group", { name: "Galería de avatares" }).getByRole("button")).toHaveCount(48);
  const gallery = page.getByRole("group", { name: "Galería de avatares" });
  await expect(page.getByRole("button", { name: /^Variantes:/ })).toHaveCount(0);
  const blonde = gallery.getByRole("button", { name: "Avatar: Running · Rubio" });
  await blonde.click();
  await expect(blonde).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Guardar avatar" }).click();
  await expect(page.getByText("Avatar guardado.")).toBeVisible();
  const size = await page.evaluate(async () => {
    const image = new Image(); image.src = "/brand/avatars-uy-variantes-v1.webp"; await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  });
  expect(size).toEqual([1024, 1024]);
  await page.reload();
  await expect(blonde).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Volver a Inicio" }).click();
  await expect(homeAvatar.locator("[data-avatar-id]")).toHaveAttribute("data-avatar-id", "uy-running-rubio");
  await expect(homeAvatar.locator("[data-avatar-id]")).toHaveCSS("background-image", /avatars-uy-variantes-v1\.webp/);
});


test("choose a diverse portrait directly and retain its selection on reload", async ({ page }, info) => {
  await signIn(page, `diversity-${info.project.name}-${Date.now()}@test.example`);
  const home = page.getByRole("link", { name: "Cambiar avatar" });
  await home.click();
  await page.getByRole("button", { name: "Personajes", exact: true }).click();
  await expect(page.getByRole("group", { name: "Galería de avatares" }).getByRole("button")).toHaveCount(48);
  const gallery = page.getByRole("group", { name: "Galería de avatares" });
  const beard = gallery.getByRole("button", { name: "Avatar: Rugby · Barba larga" });
  await beard.click();
  await page.getByRole("button", { name: "Guardar avatar" }).click();
  await expect(page.getByText("Avatar guardado.")).toBeVisible();
  const size = await page.evaluate(async () => {
    const image = new Image();
    image.src = "/brand/avatars-uy-diversidad-v1.webp";
    await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  });
  expect(size).toEqual([1024, 1024]);
  await page.reload();
  await expect(beard).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Volver a Inicio" }).click();
  await expect(home.locator("[data-avatar-id]")).toHaveAttribute("data-avatar-id", "uy-rugby-barba-larga");
  await expect(home.locator("[data-avatar-id]")).toHaveCSS("background-image", /avatars-uy-diversidad-v1\.webp/);
});


test("all 48 portraits form twelve rows of four without horizontal overflow", async ({ page }, info) => {
  await signIn(page, `avatar-grid-${info.project.name}-${Date.now()}@test.example`);
  await page.getByRole("link", { name: "Cambiar avatar" }).click();
  await page.getByRole("button", { name: "Personajes", exact: true }).click();
  const gallery = page.getByRole("group", { name: "Galería de avatares" });
  const buttons = gallery.getByRole("button");
  await expect(buttons).toHaveCount(48);
  await expect(page.getByRole("button", { name: /^Variantes:/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Foto propia", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Iniciales", exact: true })).toBeVisible();
  await expect(page.locator('input[type="file"]')).toHaveCount(0);
  for (const width of [320, 375, 390, 412, 1024]) {
    await page.setViewportSize({ width, height: 700 });
    const layout = await buttons.evaluateAll((elements) => {
      const rows = new Map<number, number>();
      for (const el of elements) {
        const top = Math.round(el.getBoundingClientRect().top);
        rows.set(top, (rows.get(top) ?? 0) + 1);
      }
      return {
        rows: [...rows.values()],
        ids: new Set(elements.map((el) => el.querySelector("[data-avatar-id]")?.getAttribute("data-avatar-id"))).size,
        minHeight: Math.min(...elements.map((el) => el.getBoundingClientRect().height)),
        overflow: document.documentElement.scrollWidth > window.innerWidth,
      };
    });
    expect(layout.rows).toEqual(Array(12).fill(4));
    expect(layout.ids).toBe(48);
    expect(layout.minHeight).toBeGreaterThanOrEqual(43);
    expect(layout.overflow).toBe(false);
  }
});


test("avatar modes are clear, photo inputs hidden, and browsing does not save changes", async ({ page }, info) => {
  await signIn(page, `avatar-modes-${info.project.name}-${Date.now()}@test.example`);
  await page.getByRole("link", { name: "Cambiar avatar" }).click();
  const modes = page.getByRole("group", { name: "Tipo de avatar" });
  await expect(modes.getByRole("button")).toHaveCount(3);
  const initials = modes.getByRole("button", { name: "Iniciales", exact: true });
  await expect(initials).toHaveAttribute("aria-pressed", "true");
  await modes.getByRole("button", { name: "Foto propia", exact: true }).click();
  await expect(page.getByRole("button", { name: "Elegir de mi galería" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sacar una foto" })).toBeVisible();
  await expect(page.locator("#avatar-file")).toBeHidden();
  await expect(page.locator("#avatar-camera")).toBeHidden();
  await expect(page.getByRole("button", { name: "Guardar avatar" })).toBeDisabled();
  for (const width of [320, 375, 390, 412]) {
    await page.setViewportSize({ width, height: 700 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  await modes.getByRole("button", { name: "Personajes", exact: true }).click();
  await page.getByRole("button", { name: "Avatar: Musculación", exact: true }).click();
  await modes.getByRole("button", { name: "Foto propia", exact: true }).click();
  await expect(page.getByRole("button", { name: "Guardar avatar" })).toBeDisabled();
  await modes.getByRole("button", { name: "Personajes", exact: true }).click();
  await expect(page.getByRole("button", { name: "Avatar: Musculación", exact: true })).toHaveAttribute("aria-pressed", "true");
  await initials.click();
  await expect(page.getByRole("button", { name: "Guardar avatar" })).toBeDisabled();
});


test("large detailed PNG is automatically cropped and browser-added metadata is removed before saving", async ({ page }, info) => {
  await signIn(page, `avatar-rescale-${info.project.name}-${Date.now()}@test.example`);
  await page.getByRole("link", { name: "Cambiar avatar" }).click();
  await page.getByRole("button", { name: "Foto propia", exact: true }).click();
  const png = await page.evaluate(() => {
    const c = document.createElement("canvas"); c.width = 1200; c.height = 900;
    const ctx = c.getContext("2d")!;
    const pixels = ctx.createImageData(c.width, c.height);
    let seed = 12345;
    for (let i = 0; i < pixels.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      pixels.data[i] = seed >>> 24;
      pixels.data[i+1] = seed >>> 16;
      pixels.data[i+2] = seed >>> 8;
      pixels.data[i+3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
    return c.toDataURL("image/png").split(",")[1]!;
  });
  await page.evaluate(() => {
    const original = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function(type?: string, quality?: number) {
      const value = original.call(this, type, quality);
      if (type !== "image/jpeg") return value;
      const data = atob(value.split(",")[1]!);
      const marker = String.fromCharCode(255, 225, 0, 8) + "Exif\0\0";
      return "data:image/jpeg;base64," + btoa(data.slice(0, 2) + marker + data.slice(2));
    };
  });
  await page.locator("#avatar-file").setInputFiles({ name: "large.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await expect(page.getByLabel("Vista previa del recorte")).toBeVisible();
  await page.getByRole("button", { name: "Usar este recorte" }).click();
  await page.getByRole("button", { name: "Guardar avatar" }).click();
  await expect(page.getByText("Avatar guardado.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Cambiar foto" })).toBeVisible();
  const stored = await (await page.request.get("/api/perfil/avatar")).json();
  expect(stored.avatarPhoto).toMatch(/^data:image\/jpeg;base64,/);
  const dimensions = await page.evaluate(async (src: string) => {
    const img = new Image(); img.src = src; await img.decode();
    return [img.naturalWidth, img.naturalHeight];
  }, stored.avatarPhoto);
  expect(dimensions).toEqual([256, 256]);
  expect(Buffer.from(stored.avatarPhoto.split(",")[1], "base64").length).toBeLessThanOrEqual(64 * 1024);
});

test("a completed warmup survives reload and cannot be removed without unchecking it", async ({ page }, info) => {
  await signIn(page, `warmup-${info.project.name}-${Date.now()}@test.example`);
  await startDraft(page, "Rutina de aproximaciones");
  const add = page.getByRole("button", { name: "Agregar aproximación", exact: true });
  const remove = page.getByRole("button", { name: "Quitar aproximación", exact: true });
  await visibleAction(add);
  await page.getByLabel("A1 · kg", { exact: true }).fill("20");
  await page.getByLabel("A1 · repeticiones", { exact: true }).fill("10");
  await page.getByLabel("A1 · hecha", { exact: true }).check();
  await expect(remove).toBeDisabled();
  await visibleAction(add);
  await expect(remove).toBeEnabled();
  await visibleAction(remove);
  await expect(remove).toBeDisabled();
  await page.reload();
  await expect(page.getByLabel("A1 · kg", { exact: true })).toHaveValue("20");
  await expect(page.getByLabel("A1 · repeticiones", { exact: true })).toHaveValue("10");
  await expect(page.getByLabel("A1 · hecha", { exact: true })).toBeChecked();
  await expect(page.getByLabel("A1 · hecha", { exact: true })).toBeEnabled();
  await expect(remove).toBeDisabled();
  await page.getByLabel("A1 · hecha", { exact: true }).uncheck();
  await visibleAction(remove);
  await expect(page.getByLabel("A1 · hecha", { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("S1 · kg", { exact: true })).toHaveValue("42");
  await expect(page.getByLabel("S1 · hecha", { exact: true })).toBeChecked();
});

test("an empty or warmups-only workout stays editable; explicit cardio can be saved", async ({ page }, info) => {
  await signIn(page, `activity-${info.project.name}-${Date.now()}@test.example`);
  await startDraft(page, "Rutina sin series realizadas");
  await page.getByLabel("S1 · hecha", { exact: true }).uncheck();
  const finish = page.getByRole("button", { name: "Finalizar y guardar" });
  await visibleAction(finish);
  await expect(page.getByRole("alert")).toContainText("Completá al menos una serie efectiva");
  await expect(page.getByLabel("S1 · kg", { exact: true })).toBeEnabled();
  await visibleAction(page.getByRole("button", { name: "Agregar aproximación", exact: true }));
  await page.getByLabel("A1 · kg", { exact: true }).fill("20");
  await page.getByLabel("A1 · repeticiones", { exact: true }).fill("8");
  await page.getByLabel("A1 · hecha", { exact: true }).check();
  await visibleAction(finish);
  await expect(page.getByRole("alert")).toContainText("Completá al menos una serie efectiva");
  expect((await (await page.request.get("/api/gym/sessions")).json()).sessions).toEqual([]);
  await page.getByLabel("Cardio realizado (opcional)").fill("15 min caminata");
  await visibleAction(finish);
  await confirmFinish(page);
  await expect(page).toHaveURL(/\/gym\/resumen\/[^/]+$/);
  const { sessions } = await (await page.request.get("/api/gym/sessions")).json();
  expect(sessions).toHaveLength(1);
  await expect(page).toHaveURL(new RegExp(`/gym/resumen/${sessions[0].id}$`));
  await expect(page.getByRole("heading", { name: "Entrenamiento guardado", exact: true })).toBeVisible();
  await expect(page.getByTestId("summary-sets")).toHaveText("0");
  await expect(page.getByTestId("summary-exercises")).toHaveText("0");
  await expect(page.getByText("15 min caminata", { exact: true })).toBeVisible();
  expect(sessions[0].cardio).toBe("15 min caminata");
  expect(sessions[0].sets.some((s: { kind: string; done: boolean }) => s.kind === "effective" && s.done)).toBe(false);
});

test("a rejected legacy pending request unlocks the saved draft without losing its sets", async ({ page }, info) => {
  await signIn(page, `pending-empty-${info.project.name}-${Date.now()}@test.example`);
  await startDraft(page, "Rutina con guardado anterior");
  await page.evaluate(() => {
    const keys = Object.keys(localStorage).filter((key) => key.startsWith("metele-gym-draft:v2:"));
    if (keys.length !== 1) throw new Error("Expected one isolated draft");
    const key = keys[0]!;
    const entry = JSON.parse(localStorage.getItem(key)!);
    entry.draft.pending = { date: entry.draft.date, name: entry.draft.name, durationSec: 60, cardio: null, sets: [] };
    localStorage.setItem(key, JSON.stringify(entry));
  });
  await page.reload();
  const retry = page.getByRole("button", { name: "Reintentar guardado" });
  await expect(retry).toBeEnabled();
  await expect(page.getByLabel("S1 · kg", { exact: true })).toBeDisabled();
  await visibleAction(retry);
  await expect(page.getByRole("alert")).toContainText("Completá al menos una serie efectiva");
  await expect(page.getByLabel("S1 · kg", { exact: true })).toBeEnabled();
  await expect(page.getByLabel("S1 · kg", { exact: true })).toHaveValue("42");
  await expect(page.getByLabel("S1 · hecha", { exact: true })).toBeChecked();
  expect((await (await page.request.get("/api/gym/sessions")).json()).sessions).toEqual([]);
  await page.reload();
  await expect(page.getByLabel("S1 · kg", { exact: true })).toBeEnabled();
  await visibleAction(page.getByRole("button", { name: "Finalizar y guardar" }));
  await confirmFinish(page);
  await expect(page).toHaveURL(/\/gym\/resumen\/[^/]+$/);
  const { sessions } = await (await page.request.get("/api/gym/sessions")).json();
  expect(sessions).toHaveLength(1);
  await expect(page).toHaveURL(new RegExp(`/gym/resumen/${sessions[0].id}$`));
  await expect(page.getByRole("heading", { name: "Entrenamiento guardado", exact: true })).toBeVisible();
  expect(sessions[0].sets[0]).toMatchObject({ kg: 42, reps: 8, done: true });
});

test("an active workout rejects fractional repetitions and RIR without rounding decimal load", async ({ page }, info) => {
  await signIn(page, `precision-${info.project.name}-${Date.now()}@test.example`);
  await startDraft(page, "Rutina con carga decimal");
  const finish = page.getByRole("button", { name: "Finalizar y guardar" });
  const reps = page.getByLabel("S1 · repeticiones", { exact: true });
  const rir = page.getByLabel("S1 · RIR (opcional)", { exact: true });
  await reps.fill("8,5");
  await visibleAction(finish);
  await expect(page.getByRole("alert")).toContainText("las repeticiones tienen que ser un número entero");
  expect((await (await page.request.get("/api/gym/sessions")).json()).sessions).toEqual([]);
  await page.reload();
  await expect(reps).toHaveValue("8,5");
  await expect(reps).toBeEnabled();
  await reps.fill("8");
  await rir.fill("2.5");
  await visibleAction(finish);
  await expect(page.getByRole("alert")).toContainText("el RIR tiene que ser un número entero");
  expect((await (await page.request.get("/api/gym/sessions")).json()).sessions).toEqual([]);
  await rir.fill("2");
  await page.getByLabel("S1 · kg", { exact: true }).fill("42,5");
  await visibleAction(finish);
  await confirmFinish(page);
  await expect(page).toHaveURL(/\/gym\/resumen\/[^/]+$/);
  const { sessions } = await (await page.request.get("/api/gym/sessions")).json();
  expect(sessions).toHaveLength(1);
  await expect(page).toHaveURL(new RegExp(`/gym/resumen/${sessions[0].id}$`));
  await expect(page.getByRole("heading", { name: "Entrenamiento guardado", exact: true })).toBeVisible();
  expect(sessions[0].sets[0]).toMatchObject({ kg: 42.5, reps: 8, rir: 2, done: true });
});

test("history edits reject fractional repetitions and RIR without changing the previous revision", async ({ page }, info) => {
  await signIn(page, `history-precision-${info.project.name}-${Date.now()}@test.example`);
  const response = await page.request.post("/api/gym/sessions", {
    headers: { Origin: "http://localhost:5287" },
    data: { date: "2026-12-10", name: "Sesión con carga decimal", durationSec: 91, cardio: null, sets: [{ exerciseName: "Sentadilla", exerciseOrder: 0, setOrder: 0, kg: 42.5, reps: 8, rir: 2, done: true, kind: "effective" }] },
  });
  expect(response.status()).toBe(201);
  const { id } = await response.json();
  const read = async () => (await page.request.get(`/api/gym/sessions/${id}`)).json();
  const previous = await read();
  await page.goto(`/gym/historial/${id}`);
  const save = page.getByRole("button", { name: "Guardar cambios" });
  const reps = page.getByLabel("S1 · repeticiones", { exact: true });
  const rir = page.getByLabel("S1 · RIR (opcional)", { exact: true });
  await reps.fill("7.5");
  await visibleAction(save);
  await expect(page.getByRole("alert")).toContainText("las repeticiones tienen que ser un número entero");
  expect(await read()).toEqual(previous);
  await reps.fill("7");
  await rir.fill("1,5");
  await visibleAction(save);
  await expect(page.getByRole("alert")).toContainText("el RIR tiene que ser un número entero");
  expect(await read()).toEqual(previous);
  await rir.fill("1");
  await page.getByLabel("S1 · kg", { exact: true }).fill("40,25");
  await visibleAction(save);
  await expect(page).toHaveURL(/\/gym\/historial$/);
  const saved = await read();
  expect(saved.revision).not.toBe(previous.revision);
  expect(saved).toMatchObject({ durationSec: 91, sets: [{ kg: 40.25, reps: 7, rir: 1, done: true }] });
});

test("the workout identifies every incomplete marked row before allowing a save", async ({ page }, info) => {
  await signIn(page, `complete-rows-${info.project.name}-${Date.now()}@test.example`);
  await startDraft(page, "Rutina con series incompletas");
  const finish = page.getByRole("button", { name: "Finalizar y guardar" });
  await page.getByLabel("S2 · hecha", { exact: true }).check();
  await visibleAction(finish);
  await expect(page.getByRole("alert")).toContainText("Sentadilla · S2");
  await expect(page.getByLabel("S2 · hecha", { exact: true })).toBeEnabled();
  await page.getByLabel("Cardio realizado (opcional)").fill("10 min caminata");
  await page.getByLabel("S2 · kg", { exact: true }).fill("0");
  await page.getByLabel("S2 · repeticiones", { exact: true }).fill("0");
  await visibleAction(finish);
  await expect(page.getByRole("alert")).toContainText("Sentadilla · S2");
  await page.getByLabel("S2 · hecha", { exact: true }).uncheck();
  await visibleAction(page.getByRole("button", { name: "Agregar aproximación", exact: true }));
  await page.getByLabel("A1 · hecha", { exact: true }).check();
  await visibleAction(finish);
  await expect(page.getByRole("alert")).toContainText("Sentadilla · A1");
  expect((await (await page.request.get("/api/gym/sessions")).json()).sessions).toEqual([]);
  await page.getByLabel("A1 · kg", { exact: true }).fill("20");
  await page.getByLabel("A1 · repeticiones", { exact: true }).fill("8");
  await visibleAction(finish);
  await confirmFinish(page);
  await expect(page).toHaveURL(/\/gym\/resumen\/[^/]+$/);
  const { sessions } = await (await page.request.get("/api/gym/sessions")).json();
  expect(sessions).toHaveLength(1);
  await expect(page).toHaveURL(new RegExp(`/gym/resumen/${sessions[0].id}$`));
  await expect(page.getByRole("heading", { name: "Entrenamiento guardado", exact: true })).toBeVisible();
  expect(sessions[0].cardio).toBe("10 min caminata");
  expect(sessions[0].sets.slice(0, 3)).toMatchObject([
    { kind: "warmup", kg: 20, reps: 8, done: true },
    { kind: "effective", kg: 42, reps: 8, done: true },
    { kind: "effective", kg: 0, reps: 0, done: false },
  ]);
});

test("focused workout navigation retains every exercise and reveals an error on a hidden exercise", async ({ page }, info) => {
  await signIn(page, `focus-${info.project.name}-${Date.now()}@test.example`);
  const routine = { name: "Rutina con foco", cardio: null, items: ["Sentadilla", "Remo", "Fondos"].map((exerciseName) => ({ exerciseName, sets: 1, reps: "8", restSec: 120, group: null, note: null })) };
  const result = await page.request.post("/api/gym/routines", { headers: { Origin: "http://localhost:5287" }, data: routine });
  expect(result.status()).toBe(201);
  const { id } = await result.json();
  await page.goto(`/gym/rutina/${id}`);
  await page.getByRole("button", { name: "Empezar entrenamiento" }).click();
  const active = (name: string) => page.getByRole("region", { name: `Ejercicio activo: ${name}`, exact: true });
  const kg = page.getByLabel("S1 · kg", { exact: true });
  const reps = page.getByLabel("S1 · repeticiones", { exact: true });
  const done = page.getByLabel("S1 · hecha", { exact: true });
  const next = page.getByRole("button", { name: "Siguiente →", exact: true });
  const prev = page.getByRole("button", { name: "← Anterior", exact: true });
  await expect(active("Sentadilla")).toBeVisible();
  await expect(active("Remo")).toHaveCount(0);
  await expect(kg).toBeEnabled();
  await expect(prev).toBeDisabled();
  await kg.fill("42,5");
  await reps.fill("8");
  await done.check();
  const progress = page.getByRole("progressbar", { name: "Series hechas" });
  await expect(progress).toHaveAttribute("aria-valuenow", "1");
  await visibleAction(next);
  await expect(active("Remo")).toBeVisible();
  await expect(kg).toHaveValue("");
  await kg.fill("25");
  await reps.fill("8");
  await done.check();
  const rir = page.getByLabel("S1 · RIR (opcional)", { exact: true });
  await rir.fill("2,5");
  await visibleAction(next);
  await expect(active("Fondos")).toBeVisible();
  await expect(next).toBeDisabled();
  await expect(progress).toHaveAttribute("aria-valuenow", "2");
  await visibleAction(prev);
  await expect(active("Remo")).toBeVisible();
  await expect(rir).toHaveValue("2,5");
  await visibleAction(next);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visibleAction(page.getByRole("button", { name: "Ver rutina", exact: true }));
  await expect(page.getByRole("button", { name: "Ocultar rutina" })).toHaveAttribute("aria-expanded", "true");
  const list = page.locator("#gym-exercise-list");
  expect(await list.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0s");
  await visibleAction(list.getByRole("button", { name: /Sentadilla/ }));
  await expect(active("Sentadilla")).toBeVisible();
  await expect(kg).toHaveValue("42,5");
  await expect(page.getByRole("button", { name: "Ver rutina" })).toHaveAttribute("aria-expanded", "false");
  await expect(list).toHaveAttribute("inert", "");
  expect(await active("Sentadilla").evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
  await page.reload();
  await expect(active("Fondos")).toBeVisible();
  await expect(kg).toBeEnabled();
  const finish = page.getByRole("button", { name: "Finalizar y guardar" });
  await visibleAction(finish);
  await expect(page.getByRole("alert")).toContainText("Remo: el RIR tiene que ser un número entero");
  await expect(active("Remo")).toBeVisible();
  await expect(kg).toHaveValue("25");
  await rir.fill("2");
  await visibleAction(next);
  await expect(active("Fondos")).toBeVisible();
  await kg.fill("0");
  await reps.fill("8");
  await done.check();
  await expect(progress).toHaveAttribute("aria-valuenow", "3");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await visibleAction(finish);
  await confirmFinish(page);
  await expect(page).toHaveURL(/\/gym\/resumen\/[^/]+$/);
  const { sessions } = await (await page.request.get("/api/gym/sessions")).json();
  expect(sessions).toHaveLength(1);
  await expect(page).toHaveURL(new RegExp(`/gym/resumen/${sessions[0].id}$`));
  await expect(page.getByRole("heading", { name: "Entrenamiento guardado", exact: true })).toBeVisible();
  expect(sessions[0].sets).toMatchObject([
    { exerciseName: "Sentadilla", kg: 42.5, reps: 8, done: true },
    { exerciseName: "Remo", kg: 25, reps: 8, rir: 2, done: true },
    { exerciseName: "Fondos", kg: 0, reps: 8, done: true },
  ]);
});


test("section navigation is fluid, optional and keeps an active workout", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await signIn(page, `section-motion-${info.project.name}-${Date.now()}@test.example`);
  await startDraft(page, "Rutina sintética para navegación");
  const main = page.getByRole("main");
  await main.evaluate((element) => {
    const animate = element.animate.bind(element);
    element.setAttribute("data-test-motion-count", "0");
    element.animate = (...args: Parameters<Element["animate"]>) => {
      const count = Number(element.getAttribute("data-test-motion-count"));
      element.setAttribute("data-test-motion-count", String(count + 1));
      return animate(...args);
    };
  });
  const nav = page.getByRole("navigation", { name: "Secciones" });
  const diet = nav.getByRole("link", { name: "Dieta", exact: true });
  const gym = nav.getByRole("link", { name: "Gym", exact: true });
  const home = nav.getByRole("link", { name: "Inicio", exact: true });
  await diet.click();
  await expect(page).toHaveURL(/\/dieta$/);
  await expect(diet).toHaveAttribute("aria-current", "page");
  await expect(main).toHaveAttribute("data-test-motion-count", "1");
  await expect(gym).not.toHaveAttribute("aria-current", "page");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await gym.click();
  await expect(page).toHaveURL(/\/gym$/);
  await expect(gym).toHaveAttribute("aria-current", "page");
  await expect(main).toHaveAttribute("data-test-motion-count", "1");
  expect(await gym.evaluate((element) => getComputedStyle(element, "::after").transitionDuration)).toBe("0s");
  await page.getByRole("link", { name: "Seguir entrenando" }).click();
  await expect(page.getByLabel("S1 · kg", { exact: true })).toHaveValue("42");
  await expect(page.getByLabel("S1 · repeticiones", { exact: true })).toHaveValue("8");
  await expect(page.getByLabel("S1 · hecha", { exact: true })).toBeChecked();
  await expect(main).toHaveAttribute("data-test-motion-count", "1");

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await home.click();
  await expect(home).toHaveAttribute("aria-current", "page");
  await expect(main).toHaveAttribute("data-test-motion-count", "2");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});


test("repeat a series only copies valid completed values into the next empty effective row", async ({ page }, info) => {
  await signIn(page, `copy-set-${info.project.name}-${Date.now()}@test.example`);
  await startDraft(page, "Rutina sintética de copia");
  const copy = page.getByRole("button", { name: /Copiar S\d+ a S\d+/ });
  const sourceKg = page.getByLabel("S1 · kg", { exact: true });
  const sourceReps = page.getByLabel("S1 · repeticiones", { exact: true });
  const targetKg = page.getByLabel("S2 · kg", { exact: true });
  const targetReps = page.getByLabel("S2 · repeticiones", { exact: true });
  const targetRir = page.getByLabel("S2 · RIR (opcional)", { exact: true });
  await expect(copy).toBeVisible();
  await sourceReps.fill("0");
  await expect(copy).toHaveCount(0);
  await sourceReps.fill("7,5");
  await expect(copy).toHaveCount(0);
  await sourceReps.fill("8");
  await sourceKg.fill("-1");
  await expect(copy).toHaveCount(0);
  await sourceKg.fill("42,5");
  await expect(copy).toBeVisible();
  await targetKg.fill("35");
  await expect(copy).toHaveCount(0);
  await targetKg.fill("");
  await page.getByLabel("S1 · RIR (opcional)", { exact: true }).fill("3");
  await targetRir.fill("2");
  await expect(copy).toHaveText("Copiar S1 a S2");
  await visibleAction(copy);
  await expect(targetKg).toHaveValue("42,5");
  await expect(targetReps).toHaveValue("8");
  await expect(targetRir).toHaveValue("2");
  await expect(page.getByLabel("S2 · hecha", { exact: true })).not.toBeChecked();

  await targetKg.fill("0");
  await page.getByLabel("S2 · hecha", { exact: true }).check();
  await expect(copy).toHaveText("Copiar S2 a S3");
  await visibleAction(copy);
  await expect(page.getByLabel("S3 · kg", { exact: true })).toHaveValue("0");
  await expect(page.getByLabel("S3 · repeticiones", { exact: true })).toHaveValue("8");
  await expect(page.getByLabel("S3 · RIR (opcional)", { exact: true })).toHaveValue("");
  await expect(page.getByLabel("S3 · hecha", { exact: true })).not.toBeChecked();
  await page.reload();
  await expect(page.getByLabel("S3 · kg", { exact: true })).toHaveValue("0");
  await expect(page.getByLabel("S2 · RIR (opcional)", { exact: true })).toHaveValue("2");
});

test("training uses compact section controls and an expandable past workout summary", async ({ page }, info) => {
  await signIn(page, `compact-editor-${info.project.name}-${Date.now()}@test.example`);
  const base = { exerciseName: "Sentadilla", exerciseOrder: 0, kg: 64, reps: 8, rir: 3, done: true, kind: "effective" };
  const response = await page.request.post("/api/gym/sessions", {
    headers: { Origin: "http://localhost:5287" },
    data: { date: "2026-12-14", name: "Sesión sintética previa", durationSec: 120, cardio: null,
      sets: [...Array.from({ length: 4 }, (_, setOrder) => ({ ...base, setOrder })), { ...base, setOrder: 4, done: false, kg: 100 }] },
  });
  expect(response.status()).toBe(201);
  await startDraft(page, "Rutina sintética de interfaz");
  const history = page.locator("details").filter({ has: page.getByText("Última vez", { exact: true }) });
  await expect(history.getByText("4 series de 8 reps · 64 kg", { exact: true })).toBeVisible();
  await expect(history.getByText("64 kg × 8 · RIR 3", { exact: true }).first()).toBeHidden();
  await visibleAction(history.locator("summary"));
  await expect(history.getByRole("listitem")).toHaveCount(4);
  await expect(history.getByText("64 kg × 8 · RIR 3", { exact: true }).first()).toBeVisible();
  await expect(history.getByText(/100 kg/)).toHaveCount(0);
  await visibleAction(history.locator("summary"));

  const addWarmup = page.getByRole("button", { name: "Agregar aproximación", exact: true });
  const removeWarmup = page.getByRole("button", { name: "Quitar aproximación", exact: true });
  const addSeries = page.getByRole("button", { name: "Agregar serie", exact: true });
  const removeSeries = page.getByRole("button", { name: "Quitar serie", exact: true });
  for (const [minus, plus] of [[removeWarmup, addWarmup], [removeSeries, addSeries]]) {
    const left = await minus!.boundingBox(), right = await plus!.boundingBox();
    expect(left).not.toBeNull();
    expect(right).not.toBeNull();
    expect(left!.width).toBeGreaterThanOrEqual(44);
    expect(right!.height).toBeGreaterThanOrEqual(44);
    expect(Math.abs(left!.y - right!.y)).toBeLessThan(1);
    expect(right!.x).toBeGreaterThan(left!.x);
  }
  await expect(removeWarmup).toBeDisabled();
  await visibleAction(addWarmup);
  await expect(page.getByLabel("A1 · kg", { exact: true })).toBeVisible();
  await visibleAction(removeWarmup);
  await expect(page.getByLabel("A1 · kg", { exact: true })).toHaveCount(0);
  await visibleAction(addSeries);
  await expect(page.getByLabel("S4 · kg", { exact: true })).toBeVisible();
  await visibleAction(removeSeries);
  await expect(page.getByLabel("S4 · kg", { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("S1 · kg", { exact: true })).toHaveValue("42");
  await expect(page.getByLabel("S1 · hecha", { exact: true })).toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("superseries start one rest only after a valid effective round and restore the paused timer", async ({ page }, info) => {
  await signIn(page, `superseries-${info.project.name}-${Date.now()}@test.example`);
  const routine = { name: "Rutina sintética en superserie", cardio: null, items: [
    { exerciseName: "Sentadilla", sets: 2, reps: "8", restSec: 60, group: "A", note: null },
    { exerciseName: "Remo", sets: 1, reps: "8", restSec: 120, group: "A", note: null },
    { exerciseName: "Fondos", sets: 1, reps: "8", restSec: 90, group: null, note: null },
  ] };
  const created = await page.request.post("/api/gym/routines", { headers: { Origin: "http://localhost:5287" }, data: routine });
  expect(created.status()).toBe(201);
  const { id } = await created.json();
  await page.goto(`/gym/rutina/${id}`);
  await page.getByRole("button", { name: "Empezar entrenamiento" }).click();
  const next = page.getByRole("button", { name: "Siguiente →", exact: true });
  const pause = page.getByRole("button", { name: "Pausar", exact: true });
  const omit = page.getByRole("button", { name: "Omitir", exact: true });
  const set = async (n: number, kg: string, reps: string) => {
    await page.getByLabel(`S${n} · kg`, { exact: true }).fill(kg);
    await page.getByLabel(`S${n} · repeticiones`, { exact: true }).fill(reps);
    await page.getByLabel(`S${n} · hecha`, { exact: true }).check();
  };
  const pauseAndCheck = async (expected: number) => {
    await visibleAction(pause);
    const remaining = await page.evaluate(() => {
      const account = localStorage.getItem("metele-active-account");
      const raw = localStorage.getItem(`metele-gym-draft:v2:${account}`);
      return raw ? JSON.parse(raw).draft.rest?.paused : null;
    });
    expect(remaining).toBeGreaterThanOrEqual(expected - 10);
    expect(remaining).toBeLessThanOrEqual(expected);
    return remaining;
  };

  await set(1, "42", "8");
  await expect(pause).toHaveCount(0);
  await visibleAction(next);
  await expect(page.getByRole("region", { name: "Ejercicio activo: Remo" })).toBeVisible();
  await set(1, "30", "0");
  await expect(pause).toHaveCount(0);
  await page.getByLabel("S1 · repeticiones", { exact: true }).fill("8");
  await expect(pause).toBeVisible();
  const paused = await pauseAndCheck(120);
  await page.reload();
  await expect(page.getByRole("button", { name: "Seguir", exact: true })).toBeVisible();
  expect(await page.evaluate(() => {
    const account = localStorage.getItem("metele-active-account");
    return JSON.parse(localStorage.getItem(`metele-gym-draft:v2:${account}`) ?? "{}").draft?.rest?.paused;
  })).toBe(paused);
  await visibleAction(omit);
  // On reopening, focus returns to the first exercise with a pending series.
  await expect(page.getByRole("region", { name: "Ejercicio activo: Sentadilla" })).toBeVisible();
  await set(2, "42", "8");
  await pauseAndCheck(120);
  await visibleAction(omit);
  await visibleAction(next);
  await visibleAction(next);
  await expect(page.getByRole("region", { name: "Ejercicio activo: Fondos" })).toBeVisible();
  await set(1, "0", "8");
  await pauseAndCheck(90);
});

test("compact training header keeps every rest control reachable and can exhaust a paused rest", async ({ page }, info) => {
  await signIn(page, `compact-rest-${info.project.name}-${Date.now()}@test.example`);
  await startDraft(page, "Rutina sintética de descanso compacto");
  const header = page.locator(".gym-train-header");
  const finish = header.getByRole("button", { name: "Finalizar y guardar", exact: true });
  const omit = header.getByRole("button", { name: "Omitir", exact: true });
  const pause = header.getByRole("button", { name: "Pausar", exact: true });
  const minus = header.getByRole("button", { name: "−15 s", exact: true });
  const plus = header.getByRole("button", { name: "+30 s", exact: true });
  const preset = header.getByRole("button", { name: "Descanso de 30 s", exact: true });
  const checkHeader = async (maxHeight: number) => {
    const box = await header.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.height).toBeLessThanOrEqual(maxHeight);
    const controls = await header.getByRole("button").all();
    const rects: { x: number; y: number; width: number; height: number }[] = [];
    for (const control of controls) {
      const bounds = await control.boundingBox();
      expect(bounds).not.toBeNull();
      expect(bounds!.width).toBeGreaterThanOrEqual(44);
      expect(bounds!.height).toBeGreaterThanOrEqual(44);
      expect(bounds!.x).toBeGreaterThanOrEqual(box!.x - 1);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(box!.x + box!.width + 1);
      rects.push(bounds!);
    }
    for (const [i, a] of rects.entries()) {
      for (const b of rects.slice(i + 1)) {
        const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
        const overlapY = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
        expect(overlapX > 1 && overlapY > 1).toBe(false);
      }
    }
  };
  await expect(finish).toBeVisible();
  await expect(pause).toBeVisible();
  await expect(plus).toBeVisible();
  await checkHeader(150);
  await visibleAction(omit);
  await expect(preset).toBeVisible();
  await expect(header.getByRole("button", { name: /^Descanso de / })).toHaveCount(5);
  await checkHeader(150);
  if (info.project.name === "phone") {
    await page.setViewportSize({ width: 320, height: 720 });
    await checkHeader(170);
  }
  await visibleAction(preset);
  await visibleAction(pause);
  await expect(header.getByRole("button", { name: "Seguir", exact: true })).toBeVisible();
  await visibleAction(minus);
  await visibleAction(minus);
  await expect(preset).toBeVisible();
  await expect(pause).toHaveCount(0);
  await expect(page.getByLabel("S1 · kg", { exact: true })).toHaveValue("42");
  await expect(page.getByLabel("S1 · hecha", { exact: true })).toBeChecked();
});

test("Metele confirmation uses its palette, safe focus and cancellation without a native browser dialog", async ({ page }, info) => {
  await signIn(page, `metele-confirm-${info.project.name}-${Date.now()}@test.example`);
  await startDraft(page, "Rutina sintética de confirmaciones");
  let native = 0;
  page.on("dialog", async (d) => { native++; await d.dismiss(); });
  const discard = page.getByRole("button", { name: "Descartar", exact: true });
  await visibleAction(discard);
  const modal = page.getByRole("dialog", { name: "¿Descartar entrenamiento?", exact: true });
  const cancel = modal.getByRole("button", { name: "Cancelar", exact: true });
  const destroy = modal.getByRole("button", { name: "Descartar", exact: true });
  await expect(modal).toBeVisible();
  await expect(cancel).toBeFocused();
  await expect(modal).toHaveCSS("background-color", "rgb(21, 34, 53)");
  await expect(modal).toHaveCSS("color", "rgb(242, 245, 250)");
  await expect(destroy).toHaveCSS("background-color", "rgb(255, 138, 122)");
  await expect(destroy).toHaveCSS("color", "rgb(11, 20, 34)");
  await page.keyboard.press("Escape");
  await expect(modal).toHaveCount(0);
  await expect(page.getByLabel("S1 · kg", { exact: true })).toHaveValue("42");
  await expect(page.getByLabel("S1 · hecha", { exact: true })).toBeChecked();
  await expect(discard).toBeFocused();

  await visibleAction(page.getByRole("button", { name: "Finalizar y guardar", exact: true }));
  const save = page.getByRole("dialog", { name: "¿Finalizar entrenamiento?", exact: true });
  const saveButton = save.getByRole("button", { name: "Guardar", exact: true });
  await expect(save).toBeVisible();
  await expect(saveButton).toHaveCSS("background-color", "rgb(255, 176, 55)");
  await expect(saveButton).toHaveCSS("color", "rgb(11, 20, 34)");
  await save.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(save).toHaveCount(0);
  expect((await (await page.request.get("/api/gym/sessions")).json()).sessions).toEqual([]);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await visibleAction(discard);
  await expect(modal).toBeVisible();
  expect(await modal.evaluate((element) => getComputedStyle(element).animationName)).toBe("none");
  await destroy.click();
  await expect(page).toHaveURL(/\/gym$/);
  expect((await (await page.request.get("/api/gym/sessions")).json()).sessions).toEqual([]);
  expect(native).toBe(0);
});

test("canceling or confirming a conflicted draft never deletes a saved session", async ({ page }, info) => {
  await signIn(page, `confirm-conflict-${info.project.name}-${Date.now()}@test.example`);
  const existing = await page.request.post("/api/gym/sessions", {
    headers: { Origin: "http://localhost:5287" },
    data: { date: "2026-12-10", name: "Sesión sintética guardada", durationSec: 90, cardio: null, sets: [{ exerciseName: "Sentadilla", exerciseOrder: 0, setOrder: 0, kg: 20, reps: 8, rir: null, done: true, kind: "effective" }] },
  });
  expect(existing.status()).toBe(201);
  const { id } = await existing.json();
  await startDraft(page, "Rutina sintética con conflicto");
  await page.route("**/api/gym/sessions", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    await route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ error: "Conflicto sintético", code: "workout_save_conflict" }) });
  });
  await visibleAction(page.getByRole("button", { name: "Finalizar y guardar", exact: true }));
  await confirmFinish(page);
  await expect(page.getByRole("button", { name: "Reintentar guardado", exact: true })).toBeEnabled();
  const discard = page.getByRole("button", { name: "Descartar borrador pendiente", exact: true });
  await visibleAction(discard);
  const modal = page.getByRole("dialog", { name: "¿Descartar el borrador?", exact: true });
  await expect(modal).toBeVisible();
  await modal.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(modal).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Reintentar guardado", exact: true })).toBeEnabled();
  await visibleAction(discard);
  await expect(modal).toBeVisible();
  await modal.getByRole("button", { name: "Descartar", exact: true }).click();
  await expect(page).toHaveURL(/\/gym\/historial$/);
  const { sessions } = await (await page.request.get("/api/gym/sessions")).json();
  expect(sessions.map((s: { id: string }) => s.id)).toEqual([id]);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("metele-gym-draft:v2:")))).toEqual([]);
});


test("replacing a workout uses a Metele confirmation and keeps the draft locked until the choice", async ({ page, context }, info) => {
  await signIn(page, `gym-replace-dialog-${info.project.name}-${Date.now()}@test.example`);
  await startDraft(page, "Rutina original en curso");
  const result = await page.request.post("/api/gym/routines", {
    headers: { Origin: "http://localhost:5287" },
    data: { name: "Rutina nueva", cardio: null, items: [{ exerciseName: "Remo", sets: 1, reps: "8", restSec: 90, group: null, note: null }] },
  });
  expect(result.status()).toBe(201);
  const { id } = await result.json();
  await page.goto(`/gym/rutina/${id}`);
  let native = 0;
  page.on("dialog", async (d) => { native++; await d.dismiss(); });
  const start = page.getByRole("button", { name: "Empezar entrenamiento", exact: true });
  await visibleAction(start);
  const modal = page.getByRole("dialog", { name: "¿Empezar otro entrenamiento?", exact: true });
  await expect(modal).toBeVisible();
  await expect(modal).toContainText("Rutina original en curso");
  await expect(modal).toContainText("Rutina nueva");
  await expect(modal.getByRole("button", { name: "Cancelar", exact: true })).toBeFocused();
  const other = await context.newPage();
  await other.goto("/gym/entrenar");
  await expect(other.getByLabel("S1 · kg", { exact: true })).toHaveValue("42");
  await expect(other.getByLabel("S1 · kg", { exact: true })).toBeDisabled();
  await page.bringToFront();
  await modal.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(modal).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/gym/rutina/${id}$`));
  await expect(other.getByLabel("S1 · kg", { exact: true })).toBeEnabled();
  await expect(other.getByLabel("S1 · kg", { exact: true })).toHaveValue("42");
  await other.close();
  await page.bringToFront();
  await visibleAction(start);
  await expect(modal).toBeVisible();
  await modal.getByRole("button", { name: "Empezar otro", exact: true }).click();
  await expect(page).toHaveURL(/\/gym\/entrenar$/);
  await expect(page.getByRole("heading", { name: "Rutina nueva", exact: true })).toBeVisible();
  await expect(page.getByLabel("S1 · kg", { exact: true })).toHaveValue("");
  expect(native).toBe(0);
});

test("session deletion and routine archive use Metele dialogs and cancellation preserves saved data", async ({ page }, info) => {
  await signIn(page, `gym-history-dialog-${info.project.name}-${Date.now()}@test.example`);
  const routine = await page.request.post("/api/gym/routines", {
    headers: { Origin: "http://localhost:5287" },
    data: { name: "Rutina para archivar", cardio: null, items: [{ exerciseName: "Sentadilla", sets: 1, reps: "8", restSec: 90, group: null, note: null }] },
  });
  expect(routine.status()).toBe(201);
  const { id: routineId } = await routine.json();
  const saved = await page.request.post("/api/gym/sessions", {
    headers: { Origin: "http://localhost:5287" },
    data: { date: "2026-12-10", name: "Sesión para borrar", durationSec: 90, cardio: null, sets: [{ exerciseName: "Sentadilla", exerciseOrder: 0, setOrder: 0, kg: 42, reps: 8, rir: null, done: true, kind: "effective" }] },
  });
  expect(saved.status()).toBe(201);
  const { id: sessionId } = await saved.json();
  let native = 0;
  page.on("dialog", async (d) => { native++; await d.dismiss(); });
  await page.goto(`/gym/rutina/${routineId}`);
  const archive = page.getByRole("button", { name: "Archivar", exact: true });
  await visibleAction(archive);
  const archiveDialog = page.getByRole("dialog", { name: "¿Archivar esta rutina?", exact: true });
  await expect(archiveDialog).toBeVisible();
  await archiveDialog.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(archiveDialog).toHaveCount(0);
  await expect(archive).toBeVisible();
  expect((await (await page.request.get("/api/gym/routines")).json()).routines.some((r: { id: string }) => r.id === routineId)).toBe(true);
  await visibleAction(archive);
  await archiveDialog.getByRole("button", { name: "Archivar", exact: true }).click();
  await expect(page).toHaveURL(/\/gym\/rutinas$/);
  expect((await (await page.request.get("/api/gym/routines")).json()).routines.some((r: { id: string }) => r.id === routineId)).toBe(false);
  expect((await (await page.request.get("/api/gym/sessions")).json()).sessions.map((s: { id: string }) => s.id)).toEqual([sessionId]);
  await page.goto("/gym/historial");
  await page.getByText("Sesión para borrar", { exact: true }).click();
  const deleteButton = page.getByRole("button", { name: "Borrar", exact: true });
  await visibleAction(deleteButton);
  const deleteDialog = page.getByRole("dialog", { name: "¿Borrar esta sesión?", exact: true });
  await expect(deleteDialog).toBeVisible();
  await deleteDialog.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(deleteDialog).toHaveCount(0);
  expect((await (await page.request.get("/api/gym/sessions")).json()).sessions.map((s: { id: string }) => s.id)).toEqual([sessionId]);
  await visibleAction(deleteButton);
  await deleteDialog.getByRole("button", { name: "Borrar", exact: true }).click();
  await expect(page.getByText("Sesión para borrar", { exact: true })).toHaveCount(0);
  expect((await (await page.request.get("/api/gym/sessions")).json()).sessions).toEqual([]);
  expect(native).toBe(0);
});


test("Dieta confirmations preserve records when cancelled and remove only the selected entry", async ({ page }, info) => {
  await signIn(page, `diet-dialog-${info.project.name}-${Date.now()}@test.example`);
  const date = "2026-12-10";
  const dayPath = `/api/dieta/day/${date}`;
  const headers = { Origin: "http://localhost:5287" };
  const food = { name: "Alimento de prueba", basis: "1 porción", kcal: 120, protein: 8 };
  const entry = await page.request.post(`${dayPath}/foods`, { headers, data: food });
  expect(entry.status()).toBe(201);
  const { food: logged } = await entry.json();
  const fav = await page.request.post("/api/dieta/saved", { headers, data: { kind: "favorite", food: { ...food, name: "Favorito de prueba" } } });
  expect(fav.status()).toBe(201);
  const { saved: favorite } = await fav.json();
  const rec = await page.request.post("/api/dieta/saved", { headers, data: { kind: "recipe", name: "Receta de prueba", servings: 2, ingredients: [food] } });
  expect(rec.status()).toBe(201);
  const { saved: recipe } = await rec.json();
  for (const item of [favorite, recipe]) {
    const added = await page.request.post(`${dayPath}/saved/${item.id}`, { headers, data: { servings: 1 } });
    expect(added.ok()).toBe(true);
  }
  const getFoodIds = async () => ((await (await page.request.get(dayPath)).json()).foods as { id: string }[]).map(f => f.id).sort();
  const getSavedIds = async () => ((await (await page.request.get("/api/dieta/saved")).json()).saved as { id: string }[]).map(f => f.id).sort();
  const before = await getFoodIds();
  expect(before).toHaveLength(3);
  let native = 0;
  page.on("dialog", async d => { native++; await d.dismiss(); });
  await page.goto(`/dieta?dia=${date}`);
  const rows = [
    { button: "Quitar favorito Favorito de prueba", title: "¿Quitar este favorito?", id: favorite.id },
    { button: "Quitar receta Receta de prueba", title: "¿Quitar esta receta?", id: recipe.id },
    { button: "Quitar Alimento de prueba", title: "¿Quitar este alimento?", id: logged.id },
  ];
  for (const target of rows) {
    const action = page.getByRole("button", { name: target.button, exact: true });
    const modal = page.getByRole("dialog", { name: target.title, exact: true });
    const priorFoods = await getFoodIds();
    const priorSaved = await getSavedIds();
    await visibleAction(action);
    await expect(modal).toBeVisible();
    const cancel = modal.getByRole("button", { name: "Cancelar", exact: true });
    const remove = modal.getByRole("button", { name: "Quitar", exact: true });
    await expect(cancel).toBeFocused();
    await expect(remove).toHaveCSS("background-color", "rgb(255, 138, 122)");
    await cancel.click();
    await expect(modal).toHaveCount(0);
    expect(await getFoodIds()).toEqual(priorFoods);
    expect(await getSavedIds()).toEqual(priorSaved);
    await visibleAction(action);
    await expect(modal).toBeVisible();
    await remove.click();
    await expect(action).toHaveCount(0);
    expect(await getFoodIds()).toEqual(priorFoods.filter(id => id !== target.id));
    expect(await getSavedIds()).toEqual(priorSaved.filter(id => id !== target.id));
  }
  expect(await getFoodIds()).toEqual(before.filter(id => id !== logged.id));
  expect(await getSavedIds()).toEqual([]);
  expect(native).toBe(0);
});


test("Salud confirmations cancel safely and protect unrelated weigh-ins and key rotation", async ({ page }, info) => {
  await signIn(page, `health-dialog-${info.project.name}-${Date.now()}@test.example`);
  const headers = { Origin: "http://localhost:5287" };
  for (const [date, weight] of [["2026-12-09", 79.2], ["2026-12-10", 80.4]] as const) {
    const r = await page.request.put(`/api/salud/body/${date}`, { headers, data: { weight } });
    expect(r.ok()).toBe(true);
  }
  const getDates = async () => ((await (await page.request.get("/api/salud/body")).json()).bodies as { date: string }[]).map(b => b.date).sort();
  let native = 0;
  let rotations = 0;
  page.on("dialog", async d => { native++; await d.dismiss(); });
  page.on("request", request => {
    if (request.method() === "POST" && new URL(request.url()).pathname === "/api/salud/token") rotations++;
  });
  await page.goto("/salud");
  const remove = page.getByRole("listitem").filter({ hasText: "80,4 kg" }).getByRole("button", { name: /Borrar pesaje del/ });
  const deleteDialog = page.getByRole("dialog", { name: "¿Borrar este pesaje?", exact: true });
  await visibleAction(remove);
  await expect(deleteDialog).toBeVisible();
  await expect(deleteDialog.getByRole("button", { name: "Cancelar", exact: true })).toBeFocused();
  await deleteDialog.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(deleteDialog).toHaveCount(0);
  expect(await getDates()).toEqual(["2026-12-09", "2026-12-10"]);
  await visibleAction(remove);
  await deleteDialog.getByRole("button", { name: "Borrar", exact: true }).click();
  await expect(remove).toHaveCount(0);
  expect(await getDates()).toEqual(["2026-12-09"]);

  await visibleAction(page.getByRole("button", { name: "Generar clave", exact: true }));
  const key = page.getByRole("button", { name: "Copiar la clave", exact: true }).locator("..").locator("code");
  // Never print or compare the plaintext synthetic token in an assertion.
  const fingerprint = () => key.evaluate(async el => {
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(el.textContent ?? ""));
    return Array.from(new Uint8Array(hash)).join(",");
  });
  await expect(key).toBeVisible();
  const before = await fingerprint();
  expect(rotations).toBe(1);
  const rotate = page.getByRole("button", { name: "Generar clave nueva", exact: true });
  const rotateDialog = page.getByRole("dialog", { name: "¿Generar una clave nueva?", exact: true });
  await visibleAction(rotate);
  await expect(rotateDialog).toBeVisible();
  await expect(rotateDialog).toContainText("Health Auto Export");
  await rotateDialog.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(rotateDialog).toHaveCount(0);
  expect(rotations).toBe(1);
  expect(await fingerprint()).toBe(before);
  await visibleAction(rotate);
  await rotateDialog.getByRole("button", { name: "Generar clave", exact: true }).click();
  await expect.poll(fingerprint).not.toBe(before);
  expect(rotations).toBe(2);
  expect(native).toBe(0);
});

test("closing a goal uses a Metele confirmation without losing the form on cancellation", async ({ page }, info) => {
  await signIn(page, `goal-close-dialog-${info.project.name}-${Date.now()}@test.example`);
  const response = await page.request.post("/api/progreso/goals", {
    headers: { Origin: "http://localhost:5287" },
    data: { title: "Meta sintética de cierre", kind: "Otro", startDate: "2026-12-09", status: "Activa", isPrimary: true },
  });
  expect(response.status()).toBe(201);
  const { id } = await response.json();
  const state = async () => ((await (await page.request.get("/api/progreso/goals")).json()).goals as { id: string; status: string; result: string | null; isPrimary: boolean }[]).find(g => g.id === id);
  let native = 0;
  page.on("dialog", async d => { native++; await d.dismiss(); });
  await page.goto("/progreso");
  const edit = page.getByRole("button", { name: "Editar Meta sintética de cierre", exact: true });
  await visibleAction(edit);
  await expect(page.getByRole("heading", { name: "Editar meta", exact: true })).toBeVisible();
  const stateSelect = page.locator("#g-status");
  await expect(stateSelect).toBeVisible();
  await stateSelect.selectOption("Cerrada");
  await page.getByLabel("Fecha de cierre").fill("2026-12-10");
  await page.getByLabel("Resultado o reflexión (opcional)").fill("Resultado sintético");
  const save = page.getByRole("button", { name: "Guardar meta", exact: true });
  const modal = page.getByRole("dialog", { name: "¿Cerrar esta meta?", exact: true });
  await visibleAction(save);
  await expect(modal).toBeVisible();
  await expect(modal.getByRole("button", { name: "Cerrar meta", exact: true })).toHaveCSS("background-color", "rgb(255, 138, 122)");
  await modal.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(modal).toHaveCount(0);
  expect(await state()).toMatchObject({ status: "Activa", result: null, isPrimary: true });
  await expect(page.getByLabel("Resultado o reflexión (opcional)")).toHaveValue("Resultado sintético");
  await expect(stateSelect).toHaveValue("Cerrada");
  await visibleAction(save);
  await modal.getByRole("button", { name: "Cerrar meta", exact: true }).click();
  await expect(page.getByText("Resultado: Resultado sintético", { exact: true })).toBeVisible();
  await expect(edit).toHaveCount(0);
  expect(await state()).toMatchObject({ status: "Cerrada", result: "Resultado sintético", isPrimary: false });
  expect(native).toBe(0);
});

test("the saved recap uses the exact receipt id, excludes unmade and warmup sets, and stays account-scoped", async ({ page, context }, info) => {
  const suffix = `${info.project.name}-${Date.now()}`;
  await signIn(page, `recap-a-${suffix}@test.example`);
  const name = "Rutina de resumen";
  // A distinct session with the same name and a later date must never substitute for the saved receipt.
  const decoy = await page.request.post("/api/gym/sessions", {
    headers: { Origin: "http://localhost:5287" },
    data: { name, date: "2099-01-01", durationSec: 91, cardio: null, sets: [{ exerciseName: "Sentadilla", exerciseOrder: 0, setOrder: 0, kg: 99, reps: 2, rir: null, done: true, kind: "effective" }] },
  });
  expect(decoy.status()).toBe(201);
  const { id: decoyId } = await decoy.json();
  await startDraft(page, name);
  await visibleAction(page.getByRole("button", { name: "Agregar aproximación", exact: true }));
  await page.getByLabel("A1 · kg", { exact: true }).fill("20");
  await page.getByLabel("A1 · repeticiones", { exact: true }).fill("5");
  await page.getByLabel("A1 · hecha", { exact: true }).check();
  await page.getByLabel("S2 · kg", { exact: true }).fill("500");
  await page.getByLabel("S2 · repeticiones", { exact: true }).fill("8");
  await page.getByLabel("Cardio realizado (opcional)").fill("5 min caminata");
  let failRecap = true;
  await page.route("**/api/gym/sessions/*", async route => {
    if (route.request().method() === "GET" && failRecap) {
      await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "Error sintético de lectura" }) });
    } else await route.continue();
  });
  await visibleAction(page.getByRole("button", { name: "Finalizar y guardar", exact: true }));
  await confirmFinish(page);
  await expect(page).toHaveURL(/\/gym\/resumen\/[^/]+$/);
  const { sessions } = await (await page.request.get("/api/gym/sessions")).json();
  expect(sessions).toHaveLength(2);
  const saved = sessions.find((s: { id: string }) => s.id !== decoyId);
  expect(saved).toBeDefined();
  const url = `/gym/resumen/${saved.id}`;
  await expect(page).toHaveURL(new RegExp(`${url}$`));
  await expect(page.getByRole("alert")).toContainText("No pudimos cargar este resumen.");
  await expect(page.getByRole("button", { name: "Reintentar guardado", exact: true })).toHaveCount(0);
  failRecap = false;
  await page.getByRole("button", { name: "Reintentar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Entrenamiento guardado", exact: true })).toBeVisible();
  await expect(page.getByTestId("summary-sets")).toHaveText("1");
  await expect(page.getByTestId("summary-exercises")).toHaveText("1");
  await expect(page.getByTestId("summary-exercise-list")).toContainText("42 kg × 8 reps");
  await expect(page.getByTestId("summary-exercise-list")).not.toContainText(/99 kg|500 kg|20 kg/);
  await expect(page.getByText("5 min caminata", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await page.reload();
  await expect(page.getByTestId("summary-sets")).toHaveText("1");
  expect((await (await page.request.get("/api/gym/sessions")).json()).sessions).toHaveLength(2);
  await page.getByRole("link", { name: "Ver historial", exact: true }).click();
  await expect(page).toHaveURL(/\/gym\/historial$/);
  const savedCard = page.locator("details").filter({ has: page.locator(`a[href="${url}"]`) });
  await savedCard.locator("summary").click();
  await visibleAction(savedCard.getByRole("link", { name: "Ver resumen", exact: true }));
  await expect(page).toHaveURL(new RegExp(`${url}$`));
  await expect(page.getByTestId("summary-sets")).toHaveText("1");
  const other = await context.newPage();
  await signIn(other, `recap-b-${suffix}@test.example`);
  await other.goto(url);
  await expect(other.getByRole("alert")).toContainText("No encontramos ese entrenamiento.");
  await expect(other.getByText(name, { exact: true })).toHaveCount(0);
  await expect(other.getByTestId("summary-sets")).toHaveCount(0);
  expect((await (await other.request.get("/api/gym/sessions")).json()).sessions).toEqual([]);
});


test("Progreso separates actual maximum load from estimated strength", async ({ page }, info) => {
  await signIn(page, `strength-marks-${info.project.name}-${Date.now()}@test.example`);
  const set = (kg: number, reps: number, setOrder: number, kind: "effective" | "warmup" = "effective", done = true) => ({ exerciseName: "Sentadilla", exerciseOrder: 0, setOrder, kg, reps, rir: null, kind, done });
  const saved = await page.request.post("/api/gym/sessions", {
    headers: { Origin: "http://localhost:5287" },
    data: { date: "2026-12-10", name: "Marcas sintéticas", durationSec: 90, cardio: null, sets: [set(200, 5, 0, "warmup"), set(120, 12, 1), set(100, 5, 2), set(140, 3, 3, "effective", false), { ...set(82.25, 12, 0), exerciseName: "Remo", exerciseOrder: 1 }] },
  });
  expect(saved.status()).toBe(201);
  await page.goto("/progreso");
  const loads = page.getByTestId("load-marks");
  await expect(page.getByRole("heading", { name: "Mayor peso registrado", exact: true })).toBeVisible();
  await expect(loads).toContainText("120 kg");
  await expect(loads).toContainText("82,25 kg");
  await expect(loads).toContainText("12 reps");
  await expect(loads).not.toContainText(/200 kg|140 kg/);
  const estimate = page.getByTestId("estimated-marks");
  await expect(estimate).not.toBeVisible();
  await visibleAction(page.getByText("1RM estimado", { exact: true }));
  await expect(estimate).toBeVisible();
  await expect(estimate).toContainText("100 kg × 5");
  await expect(estimate).toContainText("116,7 kg");
  await expect(estimate).not.toContainText(/120 kg|200 kg|140 kg/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test("chooses the exact catalog exercise, keeps it after reload and saves the linked series",async({page},info)=>{
  await signIn(page,`catalog-choice-${info.project.name}-${Date.now()}@test.example`);
  const add=async(technique:string)=>{
    const r=await page.request.post("/api/gym/exercises",{headers:{Origin:"http://localhost:5287"},data:{name:"Remo",technique,video:null,muscles:["Espalda"]}});
    expect(r.status()).toBe(201);return (await r.json()).id;
  };
  const chosen=await add("Polea baja"),other=await add("Mancuerna");
  await page.goto("/gym");
  await page.getByRole("link",{name:"Crear mi primera rutina"}).click();
  await page.getByLabel("Nombre",{exact:true}).fill("Rutina vinculada");
  await page.getByLabel("Ejercicio", { exact: true }).fill("Remo");
  const pick=page.getByRole("button",{name:/Remo.*Polea baja/});
  await expect(pick).toBeVisible();
  await visibleAction(pick);
  await expect(page.getByText(/De mis ejercicios/)).toBeVisible();
  await page.getByLabel("Series",{exact:true}).fill("1");
  await visibleAction(page.getByRole("button",{name:"Guardar rutina"}));
  // Clicking Save starts the async mutation; the detail's Start button appears only after success.
  await expect(page.getByRole("button",{name:"Empezar entrenamiento"})).toBeVisible();
  const response=await page.request.get("/api/gym/routines");
  expect(response.ok()).toBe(true);
  const routines=(await response.json()).routines;
  expect(routines).toHaveLength(1);
  expect(routines[0].items[0].exerciseId).toBe(chosen);
  await visibleAction(page.getByRole("button",{name:"Empezar entrenamiento"}));
  await page.getByLabel("S1 · kg",{exact:true}).fill("42");
  await page.getByLabel("S1 · repeticiones",{exact:true}).fill("8");
  await page.getByLabel("S1 · hecha",{exact:true}).check();
  await page.reload();
  await expect(page.getByLabel("S1 · kg",{exact:true})).toHaveValue("42");
  await visibleAction(page.getByRole("button",{name:"Finalizar y guardar",exact:true}));
  await confirmFinish(page);
  await expect(page.getByTestId("summary-sets")).toHaveText("1");
  const sessions=(await (await page.request.get("/api/gym/sessions")).json()).sessions;
  expect(sessions[0].sets[0].exerciseId).toBe(chosen);expect(sessions[0].sets[0].exerciseId).not.toBe(other);
  await page.goto("/progreso");
  await expect(page.getByTestId("load-marks")).toContainText("Polea baja");
  await expect(page.getByTestId("load-marks")).toContainText("42 kg");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
});


for (const reducedMotion of [false, true]) {
test(`new linked load record appears once in the fresh summary, but not after navigation or a tie (${reducedMotion ? "reduced motion" : "standard motion"})`, async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: reducedMotion ? "reduce" : "no-preference" });
  await signIn(page, `record-feedback-${info.project.name}-${Date.now()}@test.example`);
  const headers = { Origin: "http://localhost:5287" };
  const exercise = await page.request.post("/api/gym/exercises", { headers, data: { name: "Remo sintético", technique: "Polea", muscles: ["Espalda"], video: null } });
  expect(exercise.status()).toBe(201);
  const exerciseId = (await exercise.json()).id;
  const routine = await page.request.post("/api/gym/routines", { headers, data: { name: "Rutina de récord", cardio: null, items: [{ exerciseId, exerciseName: "Remo sintético", sets: 1, reps: "8", restSec: 60, group: null, note: null }] } });
  expect(routine.status()).toBe(201);
  const routineId = (await routine.json()).id;
  const complete = async (kg: string) => {
    await page.goto(`/gym/rutina/${routineId}`);
    await visibleAction(page.getByRole("button", { name: "Empezar entrenamiento" }));
    await page.getByLabel("S1 · kg", { exact: true }).fill(kg);
    await page.getByLabel("S1 · repeticiones", { exact: true }).fill("8");
    await page.getByLabel("S1 · hecha", { exact: true }).check();
    await visibleAction(page.getByRole("button", { name: "Finalizar y guardar", exact: true }));
    await confirmFinish(page);
    await expect(page.getByTestId("summary-sets")).toHaveText("1");
  };
  const notice = page.getByTestId("summary-load-records");
  const celebration = page.getByTestId("record-celebration");
  await complete("42");
  await expect(notice).toHaveCount(0);
  await complete("45");
  await expect(notice).toBeVisible();
  await expect(notice).toContainText("¡Nuevo récord!");
  await expect(notice).toContainText("Remo sintético");
  await expect(notice).toContainText("45 kg");
  await expect(notice).toContainText("Antes: 42 kg");
  await expect(celebration).toHaveAttribute("aria-hidden", "true");
  await expect(celebration).toHaveCSS("pointer-events", "none");
  const particles = celebration.locator(".metele-record-particle");
  await expect(particles).toHaveCount(8);
  for (const particle of await particles.all()) {
    await expect(particle).toHaveCSS("animation-name", reducedMotion ? "none" : "metele-record-burst");
    if (!reducedMotion) await expect(particle).toHaveCSS("animation-iteration-count", "1");
    await expect(particle).toHaveCSS("opacity", "0");
  }
  await expect(celebration.locator(".metele-record-star")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  const savedSummaryUrl = page.url();
  await visibleAction(page.getByRole("link", { name: "Volver a Gym", exact: true }));
  await expect(page).toHaveURL(/\/gym$/);
  await expect(page.getByRole("heading", { name: "Gym", exact: true })).toBeVisible();
  await expect(notice).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(savedSummaryUrl);
  await expect(page.getByTestId("summary-sets")).toHaveText("1");
  await expect(notice).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("summary-sets")).toHaveText("1");
  await expect(notice).toHaveCount(0);
  await complete("45");
  await expect(notice).toHaveCount(0);
  await expect(celebration).toHaveCount(0);
});
}

test("the active exercise opens only its linked guide and keeps the workout and rest running", async ({ page }, info) => {
  await signIn(page, `exercise-guide-${info.project.name}-${Date.now()}@test.example`);
  const headers = { Origin: "http://localhost:5287" };
  const add = async (technique: string, video: string | null) => {
    const r = await page.request.post("/api/gym/exercises", { headers, data: { name: "Remo", technique, muscles: ["Espalda"], video } });
    expect(r.status()).toBe(201); return (await r.json()).id;
  };
  const first = await add("Guía sintética de polea", "https://example.invalid/polea"), second = await add("Guía sintética de mancuerna", null);
  const item = (exerciseId: string | null) => ({ exerciseId, exerciseName: "Remo", sets: 1, reps: "8", restSec: 180, group: null, note: null });
  const routine = await page.request.post("/api/gym/routines", { headers, data: { name: "Rutina guía", cardio: null, items: [item(first), item(second), item(null)] } });
  expect(routine.status()).toBe(201);
  const routineId = (await routine.json()).id;
  await page.goto(`/gym/rutina/${routineId}`);
  await visibleAction(page.getByRole("button", { name: "Empezar entrenamiento" }));
  await page.getByLabel("S1 · kg", { exact: true }).fill("42");
  await page.getByLabel("S1 · repeticiones", { exact: true }).fill("8");
  await visibleAction(page.getByRole("button", { name: "Descanso de 3 min", exact: true }));
  const pause = page.getByRole("button", { name: "Pausar", exact: true });
  await expect(pause).toBeVisible();
  const guide = page.getByTestId("exercise-guide");
  await expect(guide).toHaveCount(0);
  await visibleAction(page.getByRole("button", { name: "Fotos y video", exact: true }));
  await expect(guide).toContainText("Guía sintética de polea");
  await expect(guide).not.toContainText("Guía sintética de mancuerna");
  const video = guide.getByRole("link", { name: "Ver video", exact: true });
  await expect(video).toHaveAttribute("href", "https://example.invalid/polea");
  await expect(video).toHaveAttribute("target", "_blank");
  await expect(video).toHaveAttribute("rel", /noopener/);
  await expect(pause).toBeVisible();
  await expect(page.getByLabel("S1 · kg", { exact: true })).toHaveValue("42");
  await visibleAction(page.getByRole("button", { name: "Cerrar guía", exact: true }));
  await expect(guide).toHaveCount(0);
  await visibleAction(page.getByRole("button", { name: "Fotos y video", exact: true }));
  await expect(guide).toContainText("Guía sintética de polea");
  await visibleAction(page.getByRole("button", { name: /Siguiente/ }));
  await expect(guide).toHaveCount(0);
  await visibleAction(page.getByRole("button", { name: "Fotos y video", exact: true }));
  await expect(guide).toContainText("Guía sintética de mancuerna");
  await expect(guide).not.toContainText("Guía sintética de polea");
  await expect(guide.getByRole("link", { name: "Ver video" })).toHaveCount(0);
  await visibleAction(page.getByRole("button", { name: /Siguiente/ }));
  await expect(guide).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Fotos y video", exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test("shows private reference photos, technique and video in the catalog and the workout, with muscle filters", async ({ page }, info) => {
  await signIn(page, `catalog-photos-${info.project.name}-${Date.now()}@test.example`);
  const headers = { Origin: "http://localhost:5287" };
  const name = "Press banca con barra", px = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
  const mapped = mapFullPayload({ legacy: {}, gym: { library: [
    { id: "test-press", name, technique: "Guía de prueba", video: "https://example.invalid/press", muscles: ["Pecho"] },
    { id: "test-row", name: "Remo sentado", muscles: ["Espalda"] },
  ] } });
  const imported = await page.request.post("/api/import", { headers, data: { format: "asia84-portable-v1", fileSha256: crypto.randomUUID().replaceAll("-", "").repeat(2), ...mapped.request } });
  expect(imported.status()).toBe(200);
  const id = ((await (await page.request.get("/api/gym/exercises")).json()).exercises as { id: string; name: string }[]).find(x => x.name === name)!.id;
  const photoIds: string[] = [];
  for (const view of [null, "Otra"]) {
    const res = await page.request.post("/api/photos", { headers, data: { kind: "exercise", exerciseName: name, date: null, view, dataUrl: px } });
    expect(res.status()).toBe(200); photoIds.push((await res.json()).id);
  }
  await page.goto("/gym/ejercicios");
  const row = page.getByRole("button", { name: name, exact: true });
  await expect(row).toBeVisible();
  await expect(page.getByLabel("Nombre", { exact: true })).toHaveCount(0);
  await visibleAction(page.getByRole("button", { name: "Pecho", exact: true }));
  await expect(page.getByRole("button", { name: "Remo sentado", exact: true })).toHaveCount(0);
  await visibleAction(row);
  const guide = page.getByTestId("exercise-guide");
  await expect(guide).toContainText("De tu respaldo");
  await expect(guide.getByRole("region", { name: "Guía visual Metele" })).toHaveCount(0);
  await expect(guide).toContainText("Guía de prueba");
  const image = guide.getByRole("img", { name: /Foto de referencia importada/ });
  await expect(image).toBeVisible();
  await expect.poll(async () => image.evaluate(el => el instanceof HTMLImageElement && el.complete && el.naturalWidth > 0)).toBe(true);
  const src = await image.getAttribute("src");
  expect(photoIds.some(photo => src === `/api/photos/${photo}`)).toBe(true);
  await visibleAction(guide.getByRole("button", { name: "Foto siguiente" }));
  await expect(image).not.toHaveAttribute("src", src!);
  await expect(guide.getByText("2 de 2", { exact: true })).toBeVisible();
  await expect(guide.getByRole("link", { name: "Ver video", exact: true })).toHaveAttribute("href", "https://example.invalid/press");
  await visibleAction(page.getByRole("button", { name: "Todos", exact: true }));
  await expect(page.getByRole("button", { name: "Remo sentado", exact: true })).toBeVisible();
  await visibleAction(page.getByRole("button", { name: "Remo sentado", exact: true }));
  await expect(guide).toContainText("Sin fotos por ahora.");
  await expect(guide.getByRole("img")).toHaveCount(0);
  await visibleAction(page.getByRole("button", { name: "Nuevo ejercicio", exact: true }));
  await page.getByLabel("Nombre", { exact: true }).fill("Ejercicio propio");
  await page.getByLabel("Músculos (separados por coma)").fill("Hombros");
  await visibleAction(page.getByRole("button", { name: "Agregar", exact: true }));
  await expect(page.getByRole("button", { name: "Ejercicio propio", exact: true })).toBeVisible();
  await expect(page.getByLabel("Nombre", { exact: true })).toHaveCount(0);
  await expect(guide).toContainText("Sin fotos por ahora.");
  const routine = await page.request.post("/api/gym/routines", { headers, data: { name: "Rutina con fotos", cardio: null, items: [
    { exerciseId: id, exerciseName: name, sets: 1, reps: "8", restSec: 90, group: null, note: null },
  ] } });
  expect(routine.status()).toBe(201);
  await page.goto(`/gym/rutina/${(await routine.json()).id}`);
  await visibleAction(page.getByRole("button", { name: "Empezar entrenamiento" }));
  await visibleAction(page.getByRole("button", { name: "Fotos y video", exact: true }));
  await expect(guide.getByRole("img")).toBeVisible();
  await expect(guide).toContainText("Guía de prueba");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test("changes an untouched exercise only for this workout, without moving recorded values or altering the routine", async ({ page }, info) => {
  await signIn(page, `workout-replacement-${info.project.name}-${Date.now()}@test.example`);
  const headers = { Origin: "http://localhost:5287" };
  const add = async (technique: string) => {
    const r = await page.request.post("/api/gym/exercises", { headers, data: { name: "Remo", technique, muscles: ["Espalda"], video: null } });
    expect(r.status()).toBe(201); return (await r.json()).id;
  };
  const original = await add("Polea baja"), alternative = await add("Mancuerna");
  const measured = await page.request.post("/api/gym/exercises/library/measured-9", { headers });
  expect([200, 201]).toContain(measured.status());
  const item = { exerciseId: original, exerciseName: "Remo", sets: 1, reps: "8", restSec: 180, group: null, note: "Usá la polea" };
  const routine = await page.request.post("/api/gym/routines", { headers, data: { name: "Rutina de cambio", cardio: null, items: [item] } });
  expect(routine.status()).toBe(201);
  const routineId = (await routine.json()).id;
  await page.goto(`/gym/rutina/${routineId}`);
  await visibleAction(page.getByRole("button", { name: "Empezar entrenamiento" }));
  const change = page.getByRole("button", { name: "Máquina ocupada", exact: true });
  await expect(change).toBeEnabled();
  await page.getByLabel("S1 · kg", { exact: true }).fill("0");
  await expect(change).toHaveCount(0);
  await page.getByLabel("S1 · kg", { exact: true }).fill("");
  await visibleAction(page.getByRole("button", { name: "Agregar aproximación", exact: true }));
  await page.getByLabel("A1 · kg", { exact: true }).fill("10");
  await expect(change).toHaveCount(0);
  await page.getByLabel("A1 · kg", { exact: true }).fill("");
  await visibleAction(page.getByRole("button", { name: "Descanso de 3 min", exact: true }));
  const pause = page.getByRole("button", { name: "Pausar", exact: true });
  await expect(pause).toBeVisible();
  await visibleAction(change);
  const picker = page.getByTestId("exercise-substitution");
  await expect(picker.getByText("Solo cambia en este entrenamiento.")).toBeVisible();
  await expect(picker.getByTestId("exercise-alternatives")).toContainText("No encontramos alternativas claras.");
  await picker.getByLabel("Buscá otro ejercicio").fill("ergómetro");
  await expect(picker.getByText("No encontramos coincidencias.", { exact: true })).toBeVisible();
  await expect(picker.getByRole("button", { name: /Remo ergómetro/ })).toHaveCount(0);
  await picker.getByLabel("Buscá otro ejercicio").fill("mancuerna");
  const choice = picker.getByRole("button", { name: /Remo.*Mancuerna/ });
  await expect(choice).toBeVisible();
  await expect(picker.getByRole("button", { name: /Remo.*Polea baja/ })).toHaveCount(0);
  await visibleAction(choice);
  await expect(picker).toHaveCount(0);
  await expect(page.getByText("Usá la polea", { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("A1 · kg", { exact: true })).toHaveValue("");
  await expect(page.getByLabel("S1 · kg", { exact: true })).toHaveValue("");
  await expect(pause).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("A1 · kg", { exact: true })).toHaveValue("");
  await visibleAction(page.getByRole("button", { name: "Fotos y video", exact: true }));
  await expect(page.getByTestId("exercise-guide")).toContainText("Mancuerna");
  await expect(page.getByTestId("exercise-guide")).not.toContainText("Polea baja");
  await page.getByLabel("S1 · kg", { exact: true }).fill("42");
  await page.getByLabel("S1 · repeticiones", { exact: true }).fill("8");
  await page.getByLabel("S1 · hecha", { exact: true }).check();
  await expect(change).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await visibleAction(page.getByRole("button", { name: "Finalizar y guardar", exact: true }));
  await confirmFinish(page);
  await expect(page.getByTestId("summary-sets")).toHaveText("1");
  const sessions = (await (await page.request.get("/api/gym/sessions")).json()).sessions;
  expect(sessions[0].sets.every((s: { exerciseId: string }) => s.exerciseId === alternative)).toBe(true);
  const routines = (await (await page.request.get("/api/gym/routines")).json()).routines;
  expect(routines[0].items[0]).toMatchObject({ exerciseId: original, note: "Usá la polea", sets: 1, restSec: 180 });
});

test("suggests compatible alternatives for an occupied machine and keeps manual search separate", async ({ page }, info) => {
  await signIn(page, `machine-occupied-${info.project.name}-${Date.now()}@test.example`);
  const headers = { Origin: "http://localhost:5287" };
  const add = async (name: string, muscles: string[]) => {
    const r = await page.request.post("/api/gym/exercises", { headers, data: { name, technique: null, muscles, video: null } });
    expect(r.status()).toBe(201);
    return (await r.json()).id;
  };
  const original = await add("Press de pecho en máquina", ["Pecho"]);
  await add("Press banca con barra", ["Pecho"]);
  await add("Press banca con mancuernas", ["Pecho"]);
  await add("Press horizontal de pecho en máquina", ["Pecho"]);
  await add("Aperturas con mancuernas", ["Pecho"]);
  await add("Press inclinado con mancuernas", ["Pecho"]);
  await add("Press de pecho en polea", ["Hombros"]);
  const r = await page.request.post("/api/gym/routines", { headers, data: { name: "Rutina con máquina", cardio: null, items: [{ exerciseId: original, exerciseName: "Press de pecho en máquina", sets: 1, reps: "10", restSec: 60, group: null, note: null }] } });
  expect(r.status()).toBe(201);
  await page.goto(`/gym/rutina/${(await r.json()).id}`);
  await visibleAction(page.getByRole("button", { name: "Empezar entrenamiento" }));
  await visibleAction(page.getByRole("button", { name: "Máquina ocupada", exact: true }));
  const picker = page.getByTestId("exercise-substitution");
  const suggestions = picker.getByTestId("exercise-alternatives");
  await expect(suggestions.getByRole("button")).toHaveCount(2);
  await expect(suggestions.getByRole("button", { name: /Press banca con barra/ })).toContainText("Otro equipamiento");
  await expect(suggestions.getByRole("button", { name: /Press banca con mancuernas/ })).toContainText("Pecho");
  const search = picker.getByLabel("Buscá otro ejercicio");
  await search.fill("aperturas");
  await expect(suggestions).toHaveCount(0);
  await expect(picker.getByRole("button", { name: /Aperturas con mancuernas/ })).toBeVisible();
  await search.fill("");
  await visibleAction(suggestions.getByRole("button", { name: /Press banca con barra/ }));
  await expect(picker).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /Press banca con barra/ })).toBeVisible();
  await expect(page.getByLabel("S1 · kg", { exact: true })).toHaveValue("");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test("finishes the remaining series with a different exercise without moving recorded sets or notes", async ({ page }, info) => {
  await signIn(page, `machine-remaining-${info.project.name}-${Date.now()}@test.example`);
  const headers = { Origin: "http://localhost:5287" };
  const add = async (name: string) => {
    const r = await page.request.post("/api/gym/exercises", { headers, data: { name, technique: null, muscles: ["Pecho"], video: null } });
    expect(r.status()).toBe(201); return (await r.json()).id;
  };
  const originalName = "Press de pecho en máquina", alternativeName = "Press banca con mancuernas";
  const original = await add(originalName), alternative = await add(alternativeName);
  const r = await page.request.post("/api/gym/routines", { headers, data: { name: "Rutina con cambio parcial", cardio: null, items: [
    { exerciseId: original, exerciseName: originalName, sets: 3, reps: "8", restSec: 180, group: null, note: "Ajustá el asiento" },
    { exerciseName: "Elevaciones laterales", sets: 1, reps: "10", restSec: 90, group: null, note: null },
  ] } });
  expect(r.status()).toBe(201);
  await page.goto(`/gym/rutina/${(await r.json()).id}`);
  await visibleAction(page.getByRole("button", { name: "Empezar entrenamiento" }));
  await visibleAction(page.getByRole("button", { name: "Agregar aproximación", exact: true }));
  await page.getByLabel("A1 · kg", { exact: true }).fill("10");
  await page.getByLabel("A1 · repeticiones", { exact: true }).fill("8");
  await page.getByLabel("A1 · hecha", { exact: true }).check();
  await visibleAction(page.getByText("+ Agregar nota", { exact: true }));
  await page.getByLabel("Nota de esta sesión", { exact: true }).fill("Asiento alto");
  const change = page.getByRole("button", { name: "Máquina ocupada", exact: true });
  await expect(change).toHaveCount(0);
  await page.getByLabel("S1 · kg", { exact: true }).fill("42");
  await page.getByLabel("S1 · repeticiones", { exact: true }).fill("8");
  await page.getByLabel("S1 · RIR (opcional)", { exact: true }).fill("2");
  await page.getByLabel("S1 · hecha", { exact: true }).check();
  await expect(change).toBeVisible();
  await page.getByLabel("S2 · kg", { exact: true }).fill("0");
  await expect(change).toHaveCount(0);
  await page.getByLabel("S2 · kg", { exact: true }).fill("");
  await visibleAction(page.getByRole("button", { name: "Pausar", exact: true }));
  await visibleAction(change);
  const picker = page.getByTestId("exercise-substitution");
  await expect(picker.getByText("2 series pendientes.", { exact: false })).toBeVisible();
  await visibleAction(picker.getByTestId("exercise-alternatives").getByRole("button", { name: /Press banca con mancuernas/ }));
  await expect(page.getByRole("heading", { name: `2. ${alternativeName}`, exact: true })).toBeVisible();
  await expect(page.getByLabel("S1 · kg", { exact: true })).toHaveValue("");
  await expect(page.getByLabel("S2 · kg", { exact: true })).toHaveValue("");
  await expect(page.getByLabel("S3 · kg", { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("A1 · kg", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Ajustá el asiento", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Seguir", exact: true })).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Series hechas" })).toHaveAttribute("aria-valuemax", "4");
  await expect(page.getByRole("progressbar", { name: "Series hechas" })).toHaveAttribute("aria-valuenow", "1");
  await page.reload();
  await expect(page.getByRole("heading", { name: `2. ${alternativeName}`, exact: true })).toBeVisible();
  await visibleAction(page.getByRole("button", { name: "← Anterior", exact: true }));
  await expect(page.getByLabel("S1 · kg", { exact: true })).toHaveValue("42");
  await expect(page.getByLabel("S1 · hecha", { exact: true })).toBeChecked();
  await expect(page.getByLabel("A1 · kg", { exact: true })).toHaveValue("10");
  await expect(page.getByLabel("S2 · kg", { exact: true })).toHaveCount(0);
  await visibleAction(page.getByText("Nota del ejercicio", { exact: true }));
  await expect(page.getByLabel("Nota de esta sesión", { exact: true })).toHaveValue("Asiento alto");
  await visibleAction(page.getByRole("button", { name: "Siguiente →", exact: true }));
  for (const series of [1, 2]) {
    await page.getByLabel(`S${series} · kg`, { exact: true }).fill("18");
    await page.getByLabel(`S${series} · repeticiones`, { exact: true }).fill("8");
    await page.getByLabel(`S${series} · hecha`, { exact: true }).check();
  }
  await visibleAction(page.getByRole("button", { name: "Siguiente →", exact: true }));
  await visibleAction(page.getByText("+ Agregar nota", { exact: true }));
  await page.getByLabel("Nota de esta sesión", { exact: true }).fill("Nota del último ejercicio");
  await page.getByLabel("S1 · kg", { exact: true }).fill("6");
  await page.getByLabel("S1 · repeticiones", { exact: true }).fill("10");
  await page.getByLabel("S1 · hecha", { exact: true }).check();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await visibleAction(page.getByRole("button", { name: "Finalizar y guardar", exact: true }));
  await confirmFinish(page);
  await expect(page.getByTestId("summary-sets")).toHaveText("4");
  const sessions = (await (await page.request.get("/api/gym/sessions")).json()).sessions;
  expect(sessions[0].sets).toMatchObject([
    { exerciseId: original, exerciseOrder: 0, kind: "warmup", kg: 10, reps: 8, done: true },
    { exerciseId: original, exerciseOrder: 0, kind: "effective", kg: 42, reps: 8, rir: 2, done: true },
    { exerciseId: alternative, exerciseOrder: 1, kind: "effective", kg: 18, done: true },
    { exerciseId: alternative, exerciseOrder: 1, kind: "effective", kg: 18, done: true },
    { exerciseName: "Elevaciones laterales", exerciseOrder: 2, kind: "effective", kg: 6, done: true },
  ]);
  expect(sessions[0].exerciseNotes).toEqual([{ exerciseOrder: 0, text: "Asiento alto" }, { exerciseOrder: 2, text: "Nota del último ejercicio" }]);
  const routines = (await (await page.request.get("/api/gym/routines")).json()).routines;
  expect(routines[0].items).toHaveLength(2);
  expect(routines[0].items[0]).toMatchObject({ exerciseId: original, sets: 3, note: "Ajustá el asiento" });
});

test("reorders untouched exercises and superseries, keeps the active exercise and recorded work intact", async ({ page }, info) => {
  await signIn(page, `order-workout-${info.project.name}-${Date.now()}@test.example`);
  const headers = { Origin: "http://localhost:5287" };
  const names = ["Sentadilla", "Remo", "Press", "Fondos"];
  const items = names.map((exerciseName, i) => ({ exerciseName, sets: 1, reps: "8", restSec: 180, group: i === 1 || i === 2 ? "A" : null, note: null }));
  const r = await page.request.post("/api/gym/routines", { headers, data: { name: "Rutina a ordenar", cardio: null, items } });
  expect(r.status()).toBe(201);
  await page.goto(`/gym/rutina/${(await r.json()).id}`);
  await visibleAction(page.getByRole("button", { name: "Empezar entrenamiento" }));
  const kg = page.getByLabel("S1 · kg", { exact: true });
  const reps = page.getByLabel("S1 · repeticiones", { exact: true });
  const made = page.getByLabel("S1 · hecha", { exact: true });
  await kg.fill("42");
  await reps.fill("8");
  await made.check();
  const pause = page.getByRole("button", { name: "Pausar", exact: true });
  await expect(pause).toBeVisible();
  await visibleAction(page.getByRole("button", { name: "Siguiente →", exact: true }));
  await expect(page.getByRole("region", { name: "Ejercicio activo: Remo" })).toBeVisible();
  await visibleAction(page.getByRole("button", { name: "Ver rutina", exact: true }));
  const list = page.locator("#gym-exercise-list");
  await expect(list.getByRole("button", { name: "Bajar superserie A (Remo)" })).toHaveCount(0);
  await visibleAction(list.getByRole("button", { name: "Ordenar ejercicios", exact: true }));
  await expect(list.getByRole("button", { name: "Bajar Sentadilla", exact: true })).toBeDisabled();
  await expect(list.getByRole("button", { name: "Subir superserie A (Remo)", exact: true })).toBeDisabled();
  await expect(list.getByRole("button", { name: "Subir Press", exact: true })).toHaveCount(0);
  await visibleAction(list.getByRole("button", { name: "Bajar superserie A (Remo)", exact: true }));
  await expect(list.locator("button[data-exercise]")).toHaveText([/Sentadilla/, /Fondos/, /Remo/, /Press/]);
  await expect(page.getByRole("region", { name: "Ejercicio activo: Remo" })).toBeVisible();
  await expect(list.locator("button[data-exercise][aria-current=step]")).toContainText("Remo");
  await expect(kg).toHaveValue("");
  await expect(pause).toBeVisible();
  await expect(list.getByRole("button", { name: "Subir Fondos", exact: true })).toBeDisabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await visibleAction(list.getByRole("button", { name: "Pronto", exact: true }));
  await expect(list.getByRole("button", { name: "Bajar superserie A (Remo)" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("region", { name: "Ejercicio activo: Fondos" })).toBeVisible();
  await visibleAction(page.getByRole("button", { name: "Ver rutina", exact: true }));
  await expect(list.locator("button[data-exercise]")).toHaveText([/Sentadilla/, /Fondos/, /Remo/, /Press/]);
  await visibleAction(list.locator("button[data-exercise]").filter({ hasText: "Sentadilla" }));
  await expect(kg).toHaveValue("42");
  await expect(made).toBeChecked();
  await visibleAction(page.getByRole("button", { name: "Siguiente →", exact: true }));
  await expect(page.getByRole("region", { name: "Ejercicio activo: Fondos" })).toBeVisible();
  await kg.fill("0");
  await visibleAction(page.getByRole("button", { name: "Ver rutina", exact: true }));
  await visibleAction(list.getByRole("button", { name: "Ordenar ejercicios", exact: true }));
  await expect(list.getByRole("button", { name: "Bajar Fondos", exact: true })).toBeDisabled();
  await expect(list.getByRole("button", { name: "Subir superserie A (Remo)", exact: true })).toBeDisabled();
  await reps.fill("8");
  await made.check();
  await visibleAction(page.getByRole("button", { name: "Finalizar y guardar", exact: true }));
  await confirmFinish(page);
  const sessions = (await (await page.request.get("/api/gym/sessions")).json()).sessions;
  expect(sessions[0].sets).toMatchObject([
    { exerciseName: "Sentadilla", exerciseOrder: 0, kg: 42, reps: 8, done: true },
    { exerciseName: "Fondos", exerciseOrder: 1, kg: 0, reps: 8, done: true },
    { exerciseName: "Remo", exerciseOrder: 2, done: false },
    { exerciseName: "Press", exerciseOrder: 3, done: false },
  ]);
  const routines = (await (await page.request.get("/api/gym/routines")).json()).routines;
  expect(routines[0].items.map((it: { exerciseName: string }) => it.exerciseName)).toEqual(names);
});

test("draws an empty bar and updates both sides with the exact achievable load", async ({ page }, info) => {
  await signIn(page, `barbell-preview-${info.project.name}-${Date.now()}@test.example`);
  await page.goto("/gym/discos");
  const target = page.getByLabel("Carga total (kg)", { exact: true });
  const bar = page.getByLabel("Barra (kg)", { exact: true });
  const image = page.getByTestId("plate-bar");
  const left = image.locator('[data-side="left"] [data-weight]');
  const right = image.locator('[data-side="right"] [data-weight]');
  await expect(image).toBeVisible();
  await expect(image).toHaveAttribute("data-state", "empty");
  await expect(image).toHaveAccessibleName("Barra vacía de 20 kg");
  await expect(page.getByText("Barra vacía · 20 kg", { exact: true })).toBeVisible();
  await expect(left).toHaveCount(0);
  await expect(right).toHaveCount(0);
  await target.fill("100");
  await expect(image).toHaveAttribute("data-state", "loaded");
  await expect(image).toHaveAccessibleName("Barra de 20 kg con 2 discos por lado");
  await expect(left).toHaveCount(2);
  await expect(right).toHaveCount(2);
  expect(await left.evaluateAll(items => items.map(el => el.getAttribute("data-weight")))).toEqual(["15", "25"]);
  expect(await right.evaluateAll(items => items.map(el => el.getAttribute("data-weight")))).toEqual(["25", "15"]);
  await expect(page.getByRole("status").filter({ hasText: "Carga total" })).toContainText("100 kg");
  await expect(page.getByText("1 × 25 kg · 1 × 15 kg", { exact: false })).toBeVisible();
  for (const disks of [left, right]) {
    for (const disk of await disks.all()) {
      await expect(disk).toBeVisible();
      const box = await disk.boundingBox();
      expect(box?.width).toBeGreaterThan(0);
      expect(box?.height).toBeGreaterThan(20);
    }
  }
  await target.fill("60");
  await expect(left).toHaveCount(1);
  await expect(right).toHaveCount(1);
  await expect(left.first()).toHaveAttribute("data-weight", "20");
  await expect(right.first()).toHaveAttribute("data-weight", "20");
  await target.fill("20");
  await expect(image).toHaveAttribute("data-state", "empty");
  await expect(left).toHaveCount(0);
  await target.fill("10");
  await expect(image).toHaveAttribute("data-state", "empty");
  await expect(page.getByText("La carga total no puede ser menor al peso de la barra.")).toBeVisible();
  await target.fill("");
  await bar.fill("15");
  await expect(image).toHaveAccessibleName("Barra vacía de 15 kg");
  await target.fill("95");
  await expect(image).toHaveAccessibleName("Barra de 15 kg con 2 discos por lado");
  await target.fill("1000");
  await expect(page.getByText("Vista resumida de los discos.", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test("custom plate counts determine attainable loads and warmups, persist only for the account, and work inside a session", async ({ page, context }, info) => {
  const suffix = `${info.project.name}-${Date.now()}`;
  const address = `plate-stock-a-${suffix}@test.example`;
  await signIn(page, address);
  await page.goto("/gym/discos");
  const target = page.getByLabel("Carga total (kg)", { exact: true });
  const bar = page.getByLabel("Barra (kg)", { exact: true });
  const mode = page.getByRole("button", { name: /Discos disponibles/ });
  await expect(mode).toContainText("Estándar");
  await expect(bar).toHaveValue("20");
  await target.fill("100");
  await expect(page.getByRole("status").filter({ hasText: "Carga total" })).toContainText("100 kg");
  await visibleAction(mode);
  await page.getByLabel("Pares de 20 kg", { exact: true }).fill("51");
  const save = page.getByRole("button", { name: "Guardar discos", exact: true });
  await expect(save).toBeDisabled();
  await page.getByLabel("Pares de 20 kg", { exact: true }).fill("1");
  await page.getByLabel("Pares de 10 kg", { exact: true }).fill("1");
  await visibleAction(save);
  await expect(mode).toContainText("Personalizados");
  const result = page.getByRole("status").filter({ hasText: "Carga posible con tus discos" });
  await expect(result).toContainText("80 kg");
  await expect(result).toContainText("1 × 20 kg · 1 × 10 kg");
  await expect(result).toContainText("No llegás a 100 kg con estos discos.");
  expect(await page.getByTestId("plate-bar").locator('[data-side="left"] [data-weight]').evaluateAll(items => items.map(el => el.getAttribute("data-weight")))).toEqual(["10", "20"]);
  expect(await page.getByTestId("plate-bar").locator('[data-side="right"] [data-weight]').evaluateAll(items => items.map(el => el.getAttribute("data-weight")))).toEqual(["20", "10"]);
  await expect(page.getByRole("button", { name: "Usar aproximaciones", exact: true })).toHaveCount(0);
  await expect(result.getByRole("listitem")).toHaveText([/20 kg.*8 reps/, /40 kg.*5 reps/, /60 kg.*3 reps/]);
  await page.reload();
  await expect(mode).toContainText("Personalizados");
  await target.fill("100");
  await expect(result).toContainText("80 kg");
  await visibleAction(mode);
  await expect(page.getByLabel("Pares de 20 kg", { exact: true })).toHaveValue("1");
  await expect(page.getByLabel("Pares de 25 kg", { exact: true })).toHaveValue("0");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);

  const routine = await page.request.post("/api/gym/routines", {
    headers: { Origin: "http://localhost:5287" },
    data: { name: "Rutina de discos", cardio: null, items: [{ exerciseName: "Press con barra", sets: 2, reps: "8", restSec: 90, group: null, note: null }] },
  });
  expect(routine.status()).toBe(201);
  await page.goto(`/gym/rutina/${(await routine.json()).id}`);
  await visibleAction(page.getByRole("button", { name: "Empezar entrenamiento" }));
  await visibleAction(page.getByText("Discos y aproximación", { exact: true }));
  await expect(mode).toContainText("Personalizados");
  await target.fill("100");
  await expect(result).toContainText("80 kg");
  await expect(page.getByTestId("plate-bar")).toHaveAccessibleName("Barra de 20 kg con 2 discos por lado");
  await expect(page.getByLabel("S1 · kg", { exact: true })).toHaveValue("");
  await expect(page.getByLabel("S1 · hecha", { exact: true })).not.toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);

  const other = await context.newPage();
  await signIn(other, `plate-stock-b-${suffix}@test.example`);
  await other.goto("/gym/discos");
  await expect(other.getByRole("button", { name: /Discos disponibles/ })).toContainText("Estándar");
  await other.getByLabel("Carga total (kg)", { exact: true }).fill("100");
  await expect(other.getByRole("status").filter({ hasText: "Carga total" })).toContainText("100 kg");
  await signIn(other, address);
  await other.goto("/gym/discos");
  const originalMode = other.getByRole("button", { name: /Discos disponibles/ });
  await expect(originalMode).toContainText("Personalizados");
  await other.getByLabel("Carga total (kg)", { exact: true }).fill("100");
  await expect(other.getByRole("status").filter({ hasText: "Carga posible con tus discos" })).toContainText("80 kg");
  await visibleAction(originalMode);
  await visibleAction(other.getByRole("button", { name: "Volver a discos estándar", exact: true }));
  await expect(originalMode).toContainText("Estándar");
  await expect(other.getByRole("status").filter({ hasText: "Carga total" })).toContainText("100 kg");
  await other.reload();
  await expect(originalMode).toContainText("Estándar");
});

test("explicitly applies attainable warmups to blank rows only, without changing effective sets or rest", async ({ page }, info) => {
  await signIn(page, `warmup-apply-${info.project.name}-${Date.now()}@test.example`);
  const headers = { Origin: "http://localhost:5287" };
  const routine = await page.request.post("/api/gym/routines", { headers, data: { name: "Rutina de aproximaciones", cardio: null, items: [{ exerciseName: "Press con barra", sets: 1, reps: "8", restSec: 90, group: null, note: null }] } });
  expect(routine.status()).toBe(201);
  await page.goto(`/gym/rutina/${(await routine.json()).id}`);
  await visibleAction(page.getByRole("button", { name: "Empezar entrenamiento" }));
  const kg = page.getByLabel("S1 · kg", { exact: true });
  const reps = page.getByLabel("S1 · repeticiones", { exact: true });
  const done = page.getByLabel("S1 · hecha", { exact: true });
  await kg.fill("80");
  await reps.fill("8");
  const add = page.getByRole("button", { name: "Agregar aproximación", exact: true });
  await visibleAction(add);
  await visibleAction(add);
  await page.getByLabel("A1 · kg", { exact: true }).fill("0");
  await visibleAction(page.getByRole("button", { name: "Descanso de 3 min", exact: true }));
  await visibleAction(page.getByRole("button", { name: "Pausar", exact: true }));
  await expect(page.getByRole("button", { name: "Seguir", exact: true })).toBeVisible();
  const readRest = () => page.evaluate(() => {
    const account = localStorage.getItem("metele-active-account");
    return JSON.parse(localStorage.getItem(`metele-gym-draft:v2:${account}`) ?? "{}").draft?.rest;
  });
  const before = await readRest();
  expect(before.paused).toBeGreaterThan(0);

  const calculator = page.getByText("Discos y aproximación", { exact: true });
  const target = page.getByLabel("Carga total (kg)", { exact: true });
  const apply = page.getByRole("button", { name: "Usar aproximaciones", exact: true });
  await visibleAction(calculator);
  await target.fill("100");
  await expect(apply).toBeDisabled();
  await expect(page.getByText("Ya anotaste aproximaciones.", { exact: true })).toBeVisible();
  await page.getByLabel("A1 · kg", { exact: true }).fill("");
  await expect(apply).toBeEnabled();
  await visibleAction(page.getByRole("button", { name: /Discos disponibles/ }));
  await expect(apply).toBeDisabled();
  await page.getByLabel("Pares de 20 kg", { exact: true }).fill("1");
  await page.getByLabel("Pares de 10 kg", { exact: true }).fill("1");
  await visibleAction(page.getByRole("button", { name: "Guardar discos", exact: true }));
  await expect(page.getByRole("status").filter({ hasText: "Carga posible con tus discos" })).toContainText("80 kg");
  await visibleAction(apply);
  await expect(apply).not.toBeVisible();
  for (const [i, weight, count] of [[1, "20", "8"], [2, "40", "5"], [3, "60", "3"]] as const) {
    await expect(page.getByLabel(`A${i} · kg`, { exact: true })).toHaveValue(weight);
    await expect(page.getByLabel(`A${i} · repeticiones`, { exact: true })).toHaveValue(count);
    await expect(page.getByLabel(`A${i} · hecha`, { exact: true })).not.toBeChecked();
  }
  await expect(kg).toHaveValue("80");
  await expect(reps).toHaveValue("8");
  await expect(done).not.toBeChecked();
  expect(await readRest()).toEqual(before);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);

  await page.reload();
  await expect(kg).toBeEnabled();
  await expect(page.getByLabel("A3 · kg", { exact: true })).toHaveValue("60");
  expect(await readRest()).toEqual(before);
  await visibleAction(calculator);
  await target.fill("90");
  await expect(apply).toBeDisabled();
  await expect(page.getByText("Ya anotaste aproximaciones.", { exact: true })).toBeVisible();
  await expect(page.getByLabel("A1 · kg", { exact: true })).toHaveValue("20");
  await visibleAction(calculator);
  await page.getByLabel("A1 · hecha", { exact: true }).check();
  await done.check();
  await visibleAction(calculator);
  await expect(apply).toBeDisabled();
  await expect(page.getByText("Ya hiciste una serie efectiva.", { exact: true })).toBeVisible();
  await visibleAction(calculator);
  await visibleAction(page.getByRole("button", { name: "Finalizar y guardar", exact: true }));
  await confirmFinish(page);
  // The dialog closes before the asynchronous save commits. Wait for its confirmed summary.
  await expect(page.getByTestId("summary-sets")).toHaveText("1");
  const sessions = (await (await page.request.get("/api/gym/sessions")).json()).sessions;
  expect(sessions[0].sets).toMatchObject([
    { kind: "warmup", kg: 20, reps: 8, done: true },
    { kind: "warmup", kg: 40, reps: 5, done: false },
    { kind: "warmup", kg: 60, reps: 3, done: false },
    { kind: "effective", kg: 80, reps: 8, done: true },
  ]);
});

test("exercise notes persist with the correct workout position without changing routine cues, and can be edited in history", async ({ page }, info) => {
  await signIn(page, `session-notes-${info.project.name}-${Date.now()}@test.example`);
  const headers = { Origin: "http://localhost:5287" };
  const item = (exerciseName: string, note: string | null) => ({ exerciseName, sets: 1, reps: "8", restSec: 90, group: null, note });
  const routine = await page.request.post("/api/gym/routines", { headers, data: { name: "Rutina con notas", cardio: null, items: [item("Press con barra", "Controlá la bajada"), item("Remo", null)] } });
  expect(routine.status()).toBe(201);
  await page.goto(`/gym/rutina/${(await routine.json()).id}`);
  await visibleAction(page.getByRole("button", { name: "Empezar entrenamiento" }));
  const note = page.getByLabel("Nota de esta sesión", { exact: true });
  const add = page.getByText("+ Agregar nota", { exact: true });
  const existing = page.getByText("Nota del ejercicio", { exact: true });
  await expect(page.getByText("Controlá la bajada", { exact: true })).toBeVisible();
  await visibleAction(add);
  await note.fill("Ajusté el banco");
  await expect(note).toHaveValue("Ajusté el banco");
  await expect(page.getByRole("button", { name: "Máquina ocupada", exact: true })).toHaveCount(0);
  await visibleAction(existing);
  await expect(note).toBeHidden();
  await page.reload();
  await expect(page.getByLabel("S1 · kg", { exact: true })).toBeEnabled();
  await expect(existing).toBeVisible();
  if (!(await note.isVisible())) await visibleAction(existing);
  await expect(note).toBeVisible();
  await expect(note).toHaveValue("Ajusté el banco");
  await expect(page.getByText("Controlá la bajada", { exact: true })).toBeVisible();
  await page.getByLabel("S1 · kg", { exact: true }).fill("42");
  await page.getByLabel("S1 · repeticiones", { exact: true }).fill("8");
  await page.getByLabel("S1 · hecha", { exact: true }).check();
  await visibleAction(page.getByRole("button", { name: "Siguiente →", exact: true }));
  await visibleAction(add);
  await note.fill("Máquina ocupada");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await visibleAction(page.getByRole("button", { name: "Finalizar y guardar", exact: true }));
  await confirmFinish(page);
  await expect(page.getByRole("heading", { name: "Notas del entrenamiento", exact: true })).toBeVisible();
  await expect(page.getByText("Ajusté el banco", { exact: true })).toBeVisible();
  await expect(page.getByText("Máquina ocupada", { exact: true })).toBeVisible();
  await expect(page.getByTestId("summary-exercises")).toHaveText("1");
  const sessions = (await (await page.request.get("/api/gym/sessions")).json()).sessions;
  expect(sessions[0].exerciseNotes).toEqual([{ exerciseOrder: 0, text: "Ajusté el banco" }, { exerciseOrder: 1, text: "Máquina ocupada" }]);
  const routines = (await (await page.request.get("/api/gym/routines")).json()).routines;
  expect(routines[0].items[0].note).toBe("Controlá la bajada");
  expect(routines[0].items[1].note).toBeNull();

  await visibleAction(page.getByRole("link", { name: "Ver historial", exact: true }));
  await visibleAction(page.getByText("Rutina con notas", { exact: true }));
  await expect(page.getByText(/Nota:.*Ajusté el banco/)).toBeVisible();
  await expect(page.getByText(/Nota:.*Máquina ocupada/)).toBeVisible();
  await visibleAction(page.getByRole("link", { name: "Editar", exact: true }));
  const first = page.locator("section").filter({ has: page.getByRole("heading", { name: "1. Press con barra", exact: true }) });
  await visibleAction(first.getByText("Nota del ejercicio", { exact: true }));
  const edit = first.getByLabel("Nota de esta sesión", { exact: true });
  await expect(edit).toBeVisible();
  await expect(edit).toHaveValue("Ajusté el banco");
  await edit.fill("Banco ajustado");
  await visibleAction(page.getByRole("button", { name: "Guardar cambios", exact: true }));
  await expect(page.getByRole("heading", { name: "Sesiones", exact: true })).toBeVisible();
  const after = (await (await page.request.get("/api/gym/sessions")).json()).sessions;
  expect(after[0].exerciseNotes).toEqual([{ exerciseOrder: 0, text: "Banco ajustado" }, { exerciseOrder: 1, text: "Máquina ocupada" }]);
  expect(after[0].sets).toEqual(sessions[0].sets);
});


test("gym home shows today's training and keeps routine management on its own screen", async ({ page }, info) => {
  await signIn(page, `gym-home-${info.project.name}-${Date.now()}@test.example`);
  await page.goto("/gym");
  const today = page.getByRole("region", { name: "Hoy", exact: true });
  await expect(today.getByRole("link", { name: "Crear mi primera rutina", exact: true })).toBeVisible();
  const headers = { Origin: "http://localhost:5287" };
  const item = (exerciseName: string) => ({ exerciseName, sets: 2, reps: "8", restSec: 90, group: null, note: null });
  const response = await page.request.post("/api/gym/routines", { headers, data: { name: "Tren superior", cardio: null, items: [item("Remo"), item("Press")] } });
  expect(response.status()).toBe(201);
  await page.reload();
  await expect(today.getByRole("link", { name: "Elegir rutina", exact: true })).toBeVisible();
  await expect(page.getByText("Tren superior", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Herramientas de gym" }).getByRole("link", { name: "Discos" })).toBeVisible();
  await visibleAction(page.getByRole("link", { name: /Mis rutinas/ }));
  await expect(page.getByRole("heading", { name: "Mis rutinas", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Editar Tren superior", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /Tren superior.*2 ejercicios/ })).toBeVisible();
  await visibleAction(page.getByRole("navigation", { name: "Navegación interna" }).getByRole("button", { name: "Atrás", exact: true }));
  await visibleAction(today.getByRole("link", { name: "Elegir rutina", exact: true }));
  await expect(page.getByRole("heading", { name: "Elegí una rutina", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Editar Tren superior", exact: true })).toHaveCount(0);
  await visibleAction(page.getByRole("link", { name: /Tren superior.*2 ejercicios/ }));
  await visibleAction(page.getByRole("button", { name: "Empezar entrenamiento", exact: true }));
  await page.getByLabel("S1 · kg", { exact: true }).fill("30");
  await page.getByLabel("S1 · repeticiones", { exact: true }).fill("8");
  await page.getByLabel("S1 · hecha", { exact: true }).check();
  await page.goto("/gym");
  await expect(today).toContainText("Tren superior");
  await expect(today).toContainText("1 de 4 series marcadas");
  await expect(today.getByRole("progressbar", { name: "Series marcadas" })).toHaveAttribute("aria-valuenow", "1");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await visibleAction(today.getByRole("link", { name: "Seguir entrenando", exact: true }));
  await expect(page.getByLabel("S1 · kg", { exact: true })).toHaveValue("30");
});


test("internal arrows move through committed pages, protect edits and preserve a gym draft", async ({ page }, info) => {
  await signIn(page, `navigation-${info.project.name}-${Date.now()}@test.example`);
  await page.goto("/gym/rutinas");
  const nav = page.getByRole("navigation", { name: "Navegación interna" });
  const back = nav.getByRole("button", { name: "Atrás", exact: true });
  const forward = nav.getByRole("button", { name: "Adelante", exact: true });
  await expect(forward).toBeDisabled();
  await visibleAction(back);
  await expect(page).toHaveURL(/\/gym$/);
  const tabs = page.getByRole("navigation", { name: "Secciones" });
  await visibleAction(tabs.getByRole("link", { name: "Dieta", exact: true }));
  await expect(page).toHaveURL(/\/dieta$/);
  await visibleAction(tabs.getByRole("link", { name: "Salud", exact: true }));
  await expect(page).toHaveURL(/\/salud$/);
  await visibleAction(back);
  await expect(page).toHaveURL(/\/dieta$/);
  await visibleAction(forward);
  await expect(page).toHaveURL(/\/salud$/);
  await visibleAction(back);
  await expect(page).toHaveURL(/\/dieta$/);
  await visibleAction(tabs.getByRole("link", { name: "Gym", exact: true }));
  await expect(page).toHaveURL(/\/gym$/);
  await expect(forward).toBeDisabled();
  await visibleAction(page.getByRole("link", { name: "Crear mi primera rutina" }));
  const name = page.getByLabel("Nombre", { exact: true });
  await name.fill("Rutina para conservar");
  await visibleAction(back);
  const modal = page.getByRole("dialog", { name: "¿Salir sin guardar?", exact: true });
  await expect(modal).toBeVisible();
  await modal.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(name).toHaveValue("Rutina para conservar");
  await page.getByLabel("Ejercicio", { exact: true }).fill("Sentadilla");
  await visibleAction(page.getByRole("button", { name: "Guardar rutina" }));
  await visibleAction(page.getByRole("button", { name: "Empezar entrenamiento" }));
  await page.getByLabel("S1 · kg", { exact: true }).fill("42");
  await page.getByLabel("S1 · repeticiones", { exact: true }).fill("8");
  await page.getByLabel("S1 · hecha", { exact: true }).check();
  await visibleAction(back);
  await expect(page).toHaveURL(/\/gym\/rutina\//);
  await visibleAction(forward);
  await expect(page.getByLabel("S1 · kg", { exact: true })).toHaveValue("42");
  await expect(page.getByLabel("S1 · hecha", { exact: true })).toBeChecked();
  await page.reload();
  await expect(forward).toBeDisabled();
  await visibleAction(back);
  await expect(page).toHaveURL(/\/gym$/);
  await expect(page.getByRole("link", { name: "Seguir entrenando", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});


test("a stale routine link can be explicitly removed without losing the workout", async ({ page }, info) => {
  await signIn(page, `origin-missing-${info.project.name}-${Date.now()}@test.example`);
  await startDraft(page, "Rutina que ya no está disponible");
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find(k => k.startsWith("metele-gym-draft:v2:"))!;
    const stored = JSON.parse(localStorage.getItem(key)!);
    stored.draft.routineId = crypto.randomUUID();
    localStorage.setItem(key, JSON.stringify(stored));
  });
  await page.reload();
  await expect(page.getByLabel("S1 · kg", { exact: true })).toHaveValue("42");
  await visibleAction(page.getByRole("button", { name: "Finalizar y guardar", exact: true }));
  await confirmFinish(page);
  const recover = page.getByRole("dialog", { name: "No encontramos la rutina", exact: true });
  await expect(recover).toBeVisible();
  await recover.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(page.getByRole("button", { name: "Reintentar guardado", exact: true })).toBeEnabled();
  expect((await (await page.request.get("/api/gym/sessions")).json()).sessions).toEqual([]);
  await visibleAction(page.getByRole("button", { name: "Reintentar guardado", exact: true }));
  await expect(recover).toBeVisible();
  await recover.getByRole("button", { name: "Desvincular", exact: true }).click();
  await visibleAction(page.getByRole("button", { name: "Reintentar guardado", exact: true }));
  await expect(page).toHaveURL(/\/gym\/resumen\/[^/]+$/);
  const sessions = (await (await page.request.get("/api/gym/sessions")).json()).sessions;
  expect(sessions).toHaveLength(1);
  expect(sessions[0]).not.toHaveProperty("routineId");
  expect(sessions[0].sets[0]).toMatchObject({ kg: 42, reps: 8, done: true });
});

async function seedPlannedDraft(page: Page, name: string) {
  await startDraft(page, name);
  const draft = await page.evaluate(() => {
    const key=Object.keys(localStorage).find(k=>k.startsWith("metele-gym-draft:v2:"))!;
    return JSON.parse(localStorage.getItem(key)!).draft as { routineId:string; date:string };
  });
  const headers={Origin:"http://localhost:5287"};
  const configured=await page.request.put("/api/gym/plan",{headers,data:{expectedRevision:null,config:{mode:"order",routineIds:[draft.routineId],startIndex:0}}});
  expect(configured.status()).toBe(200);
  const state=await (await page.request.get("/api/gym/plan?day="+draft.date)).json();
  expect(state.today.status).toBe("ready");
  await page.evaluate(assignment=>{
    const key=Object.keys(localStorage).find(k=>k.startsWith("metele-gym-draft:v2:"))!;
    const stored=JSON.parse(localStorage.getItem(key)!);
    stored.draft.planAssignment=assignment;
    localStorage.setItem(key,JSON.stringify(stored));
  },state.today.assignment);
  await page.reload();
  await expect(page.getByLabel("S1 · kg",{exact:true})).toHaveValue("42");
  await expect(page.getByRole("button",{name:"Finalizar y guardar",exact:true})).toBeEnabled();
  return {draft,revision:state.plan.revision};
}

test("a planned draft survives reloading and advances only when the save is confirmed",async({page},info)=>{
  await signIn(page,`planned-draft-${info.project.name}-${Date.now()}@test.example`);
  const {draft,revision}=await seedPlannedDraft(page,"Entrenamiento planificado");
  const before=await (await page.request.get("/api/gym/plan?day="+draft.date)).json();
  expect(before.plan).toMatchObject({cursor:0,revision});
  await visibleAction(page.getByRole("button",{name:"Finalizar y guardar",exact:true}));
  await confirmFinish(page);
  await expect(page).toHaveURL(/\/gym\/resumen\/[^/]+$/);
  const after=await (await page.request.get("/api/gym/plan?day="+draft.date)).json();
  expect(after.today).toEqual({status:"done"});
  expect(after.plan).toMatchObject({cursor:1,lastDoneDay:draft.date});
  expect(after.plan.revision).not.toBe(revision);
  const sessions=(await (await page.request.get("/api/gym/sessions")).json()).sessions;
  expect(sessions).toHaveLength(1);
  expect(sessions[0]).toMatchObject({routineId:draft.routineId});
});

test("a stale planned draft can be kept apart without advancing the changed plan",async({page},info)=>{
  await signIn(page,`planned-stale-${info.project.name}-${Date.now()}@test.example`);
  const {draft,revision}=await seedPlannedDraft(page,"Plan que cambió");
  const changed=await page.request.put("/api/gym/plan",{headers:{Origin:"http://localhost:5287"},data:{expectedRevision:revision,config:{mode:"order",routineIds:[draft.routineId],startIndex:0}}});
  expect(changed.status()).toBe(200);
  const {plan}=await changed.json();
  await visibleAction(page.getByRole("button",{name:"Finalizar y guardar",exact:true}));
  await confirmFinish(page);
  const dialog=page.getByRole("dialog",{name:"Cambió tu planificación",exact:true});
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button",{name:"Cancelar",exact:true}).click();
  expect((await (await page.request.get("/api/gym/sessions")).json()).sessions).toEqual([]);
  await visibleAction(page.getByRole("button",{name:"Reintentar guardado",exact:true}));
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button",{name:"Guardar aparte",exact:true}).click();
  await visibleAction(page.getByRole("button",{name:"Reintentar guardado",exact:true}));
  await expect(page).toHaveURL(/\/gym\/resumen\/[^/]+$/);
  const after=await (await page.request.get("/api/gym/plan?day="+draft.date)).json();
  expect(after.plan).toEqual(plan);
  expect(after.today.status).toBe("ready");
  const sessions=(await (await page.request.get("/api/gym/sessions")).json()).sessions;
  expect(sessions).toHaveLength(1);
  expect(sessions[0]).toMatchObject({routineId:draft.routineId});
  expect(sessions[0].sets[0]).toMatchObject({kg:42,reps:8,done:true});
});

async function planningRoutine(page: Page, name: string) {
  const response=await page.request.post("/api/gym/routines",{headers:{Origin:"http://localhost:5287"},data:{name,cardio:null,items:[{exerciseName:"Sentadilla",sets:2,reps:"8",restSec:90,group:null,note:null}]}});
  expect(response.status()).toBe(201);
  return (await response.json()).id as string;
}
const planningToday = (page: Page) => page.evaluate(() => {
  const d=new Date();
  return {date:d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"),weekday:(d.getDay()+6)%7};
});
async function goPlanning(page: Page) {
  await visibleAction(page.getByRole("link",{name:/Mi planificación/}));
  await expect(page.getByRole("heading",{name:"Mi planificación",exact:true})).toBeVisible();
  await expect(page.getByRole("button",{name:"Por días",exact:true})).toBeVisible();
}
const fit = async (page: Page) => expect(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth+1)).toBe(true);

test("Gym planning by order is configured, reordered and completed entirely from the interface",async({page},info)=>{
  await signIn(page,`planning-order-${info.project.name}-${Date.now()}@test.example`);
  const a=await planningRoutine(page,"Tren superior"), b=await planningRoutine(page,"Tren inferior");
  const local=await planningToday(page);
  await page.goto("/gym");
  await goPlanning(page);
  await visibleAction(page.getByRole("button",{name:"Por orden",exact:true}));
  await visibleAction(page.getByRole("button",{name:"Agregar rutina",exact:true}));
  await visibleAction(page.getByRole("group",{name:"Rutinas disponibles"}).getByRole("button",{name:"Tren superior",exact:true}));
  await visibleAction(page.getByRole("button",{name:"Agregar rutina",exact:true}));
  await visibleAction(page.getByRole("group",{name:"Rutinas disponibles"}).getByRole("button",{name:"Tren inferior",exact:true}));
  await visibleAction(page.getByRole("button",{name:"Subir Tren inferior",exact:true}));
  await visibleAction(page.getByRole("button",{name:"Próxima rutina Tren superior",exact:true}));
  await visibleAction(page.getByRole("group",{name:"Elegir próxima rutina"}).getByRole("button",{name:"Tren inferior",exact:true}));
  await fit(page);
  await visibleAction(page.getByRole("button",{name:"Guardar planificación",exact:true}));
  await expect(page).toHaveURL(/\/gym$/);
  const hero=page.getByRole("region",{name:"Hoy",exact:true});
  await expect(hero).toContainText("Tren inferior");
  await expect(hero).toContainText("Rutina 1 de 2");
  await expect(hero).not.toContainText("Tren superior");
  await visibleAction(hero.getByRole("link",{name:"Elegir otra rutina",exact:true}));
  await expect(page.getByRole("heading",{name:"Elegí una rutina",exact:true})).toBeVisible();
  await visibleAction(page.getByRole("link",{name:/Tren superior.*ejercicio/}));
  await visibleAction(page.getByRole("button",{name:"Empezar entrenamiento",exact:true}));
  await expect(page).toHaveURL(/\/gym\/entrenar$/);
  await expect(page.getByLabel("S1 · kg",{exact:true})).toBeVisible();
  await expect(page.getByRole("heading",{name:"Tren superior",exact:true})).toBeVisible();
  const manual=await page.evaluate(()=>{const key=Object.keys(localStorage).find(k=>k.startsWith("metele-gym-draft:v2:"))!;return JSON.parse(localStorage.getItem(key)!).draft;});
  expect(manual).not.toHaveProperty("planAssignment");
  // Finish the manual session; it must not consume the planned one.
  await page.getByLabel("S1 · kg",{exact:true}).fill("30");
  await page.getByLabel("S1 · repeticiones",{exact:true}).fill("8");
  await page.getByLabel("S1 · hecha",{exact:true}).check();
  await visibleAction(page.getByRole("button",{name:"Finalizar y guardar",exact:true}));
  await confirmFinish(page);
  await expect(page).toHaveURL(/\/gym\/resumen\/[^/]+$/);
  await page.goto("/gym");
  await expect(hero).toContainText("Tren inferior");
  await visibleAction(hero.getByRole("button",{name:"Empezar entrenamiento",exact:true}));
  await expect(page).toHaveURL(/\/gym\/entrenar$/);
  await expect(page.getByRole("heading",{name:"Tren inferior",exact:true})).toBeVisible();
  await page.getByLabel("S1 · kg",{exact:true}).fill("42");
  await page.getByLabel("S1 · repeticiones",{exact:true}).fill("8");
  await page.getByLabel("S1 · hecha",{exact:true}).check();
  await page.goto("/gym");
  await expect(hero).toContainText("Entrenamiento en curso");
  await visibleAction(hero.getByRole("link",{name:"Seguir entrenando",exact:true}));
  await expect(page.getByLabel("S1 · kg",{exact:true})).toHaveValue("42");
  await visibleAction(page.getByRole("button",{name:"Finalizar y guardar",exact:true}));
  await confirmFinish(page);
  await expect(page).toHaveURL(/\/gym\/resumen\/[^/]+$/);
  await page.goto("/gym");
  await expect(hero).toContainText("¡Entrenamiento de hoy listo!");
  await expect(hero).toContainText("La próxima vez: Tren superior");
  const state=await (await page.request.get("/api/gym/plan?day="+local.date)).json();
  expect(state.plan).toMatchObject({routineIds:[b,a],cursor:1,lastDoneDay:local.date});
  await fit(page);
});

test("Gym planning by weekday shows rest, training and custom disable confirmation",async({page},info)=>{
  await signIn(page,`planning-days-${info.project.name}-${Date.now()}@test.example`);
  await planningRoutine(page,"Rutina semanal A"); await planningRoutine(page,"Rutina semanal B");
  const local=await planningToday(page);
  const days=["Lunes","Martes","Miércoles","Jueves","Viernes","Sábado","Domingo"];
  const weekday=days[local.weekday]!, following=days[(local.weekday+1)%7]!;
  await page.goto("/gym");
  await goPlanning(page);
  await visibleAction(page.getByRole("button",{name:following+": Descanso",exact:true}));
  await visibleAction(page.getByRole("group",{name:"Elegir rutina del "+following.toLowerCase()}).getByRole("button",{name:"Rutina semanal B",exact:true}));
  await visibleAction(page.getByRole("button",{name:"Guardar planificación",exact:true}));
  await expect(page).toHaveURL(/\/gym$/);
  const hero=page.getByRole("region",{name:"Hoy",exact:true});
  await expect(hero).toContainText("Hoy descansás");
  await expect(hero.getByRole("list",{name:"Tu semana",exact:true})).toBeVisible();
  await goPlanning(page);
  await visibleAction(page.getByRole("button",{name:weekday+": Descanso",exact:true}));
  await visibleAction(page.getByRole("group",{name:"Elegir rutina del "+weekday.toLowerCase()}).getByRole("button",{name:"Rutina semanal A",exact:true}));
  await fit(page);
  await visibleAction(page.getByRole("button",{name:"Guardar planificación",exact:true}));
  await expect(hero).toContainText("Rutina semanal A");
  await expect(hero.getByRole("button",{name:"Empezar entrenamiento",exact:true})).toBeEnabled();
  await goPlanning(page);
  await visibleAction(page.getByRole("button",{name:"Desactivar planificación",exact:true}));
  const disable=page.getByRole("dialog",{name:"¿Desactivar la planificación?",exact:true});
  await expect(disable).toBeVisible();
  await disable.getByRole("button",{name:"Cancelar",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Mi planificación",exact:true})).toBeVisible();
  await visibleAction(page.getByRole("button",{name:"Desactivar planificación",exact:true}));
  await disable.getByRole("button",{name:"Desactivar",exact:true}).click();
  await expect(page).toHaveURL(/\/gym$/);
  await expect(hero.getByRole("link",{name:"Elegir rutina",exact:true})).toBeVisible();
  await fit(page);
});

test("a planned routine archived elsewhere requires review; planner protects unsaved edits",async({page},info)=>{
  await signIn(page,`planning-review-${info.project.name}-${Date.now()}@test.example`);
  const id=await planningRoutine(page,"Rutina archivada"); await planningRoutine(page,"Rutina activa");
  const headers={Origin:"http://localhost:5287"};
  expect((await page.request.put("/api/gym/plan",{headers,data:{expectedRevision:null,config:{mode:"order",routineIds:[id],startIndex:0}}})).status()).toBe(200);
  expect((await page.request.post("/api/gym/routines/"+id+"/archive",{headers})).status()).toBe(200);
  await page.goto("/gym");
  const hero=page.getByRole("region",{name:"Hoy",exact:true});
  await expect(hero).toContainText("Revisá tu planificación");
  await expect(hero.getByRole("button",{name:"Empezar entrenamiento",exact:true})).toHaveCount(0);
  await visibleAction(hero.getByRole("link",{name:"Editar planificación",exact:true}));
  await expect(page.getByText("Hay rutinas que ya no están disponibles.",{exact:false})).toBeVisible();
  await expect(page.getByRole("button",{name:"Guardar planificación",exact:true})).toBeDisabled();
  await visibleAction(page.getByRole("button",{name:"Quitar Rutina no disponible",exact:true}));
  await visibleAction(page.getByRole("button",{name:"Agregar rutina",exact:true}));
  await visibleAction(page.getByRole("group",{name:"Rutinas disponibles"}).getByRole("button",{name:"Rutina activa",exact:true}));
  const back=page.getByRole("navigation",{name:"Navegación interna"}).getByRole("button",{name:"Atrás",exact:true});
  await visibleAction(back);
  const confirm=page.getByRole("dialog",{name:"¿Salir sin guardar?",exact:true});
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button",{name:"Cancelar",exact:true}).click();
  await visibleAction(page.getByRole("button",{name:"Guardar planificación",exact:true}));
  await expect(page).toHaveURL(/\/gym$/);
  await expect(hero).toContainText("Rutina activa");
  await fit(page);
});

test("Metele exercise library has opt-in visual references in catalog and workout", async ({ page }, info) => {
  await signIn(page, `visual-library-${info.project.name}-${Date.now()}@test.example`);
  const headers = { Origin: "http://localhost:5287" };
  await page.goto("/gym/ejercicios");
  const library = page.getByRole("region", { name: "Biblioteca Metele" });
  await expect(library.getByRole("img")).toHaveCount(4);
  const press = library.getByRole("img", { name: "Imagen ilustrativa de Press banca con barra" });
  await press.scrollIntoViewIfNeeded();
  await expect.poll(() => press.evaluate(el => el instanceof HTMLImageElement && el.complete && el.naturalWidth > 0)).toBe(true);
  await page.getByLabel("Buscar por nombre o músculo").fill("banca");
  await expect(library.getByRole("img")).toHaveCount(1);
  await visibleAction(library.getByRole("button", { name: "Agregar Press banca con barra", exact: true }));
  await expect(library.getByRole("button", { name: "Press banca con barra agregado" })).toBeDisabled();
  const row = page.getByRole("button", { name: "Press banca con barra", exact: true });
  await visibleAction(row);
  await expect(page.getByTestId("exercise-guide").getByRole("region", { name: "Guía visual Metele" })).toBeVisible();
  await expect(page.getByTestId("exercise-guide").getByRole("link", { name: "Ver video", exact: true })).toHaveAttribute("href", "https://www.youtube.com/watch?v=uRyOpJkStSI");
  const saved = (await (await page.request.get("/api/gym/exercises")).json()).exercises as { id: string; name: string }[];
  expect(saved).toHaveLength(1);
  const item = (exerciseName: string, exerciseId: string | null) => ({ exerciseId, exerciseName, sets: 1, reps: "8", restSec: 90, group: null, note: null });
  const routine = await page.request.post("/api/gym/routines", { headers, data: { name: "Rutina biblioteca", cardio: null, items: [item(saved[0]!.name, saved[0]!.id), item("Sentadilla con barra", null)] } });
  expect(routine.status()).toBe(201);
  await page.goto(`/gym/rutina/${(await routine.json()).id}`);
  await visibleAction(page.getByRole("button", { name: "Empezar entrenamiento" }));
  await visibleAction(page.getByRole("button", { name: "Fotos y video", exact: true }));
  await expect(page.getByTestId("exercise-guide").getByRole("img")).toBeVisible();
  await visibleAction(page.getByRole("button", { name: /Siguiente/ }));
  await visibleAction(page.getByRole("button", { name: "Guía visual", exact: true }));
  await expect(page.getByTestId("general-workout-guide").getByRole("img", { name: "Imagen ilustrativa de Sentadilla con barra" })).toBeVisible();
  expect((await (await page.request.get("/api/gym/exercises")).json()).exercises).toHaveLength(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test("expanded library filters sports and previews technique without creating exercises", async ({ page }, info) => {
  await signIn(page, `expanded-library-${info.project.name}-${Date.now()}@test.example`);
  await page.goto("/gym/ejercicios");
  const lib = page.getByRole("region", { name: "Biblioteca Metele" });
  await expect(lib.getByText("321 ejercicios", { exact: true })).toBeVisible();
  await visibleAction(lib.getByRole("button", { name: "Ver más", exact: true }));
  await expect(lib.getByRole("article")).toHaveCount(16);
  await visibleAction(lib.getByRole("button", { name: "Filtros", exact: true }));
  await lib.getByLabel("Deporte", { exact: true }).selectOption("Vóleibol");
  await lib.getByLabel("Capacidad", { exact: true }).selectOption("Salto vertical");
  const name = "Desplazamiento de bloqueo sin pelota";
  await visibleAction(lib.getByRole("button", { name: `Ver técnica de ${name}`, exact: true }));
  const guide = lib.getByRole("region", { name: "Técnica Metele" });
  await expect(guide).toContainText("Desplazate hacia un lado");
  const video = guide.getByRole("link", { name: "Ver video", exact: true });
  await expect(video).toHaveAttribute("href", "https://www.youtube.com/watch?v=5wXfxnoHSvw");
  await expect(video).toHaveAttribute("target", "_blank");
  await expect(guide.getByRole("img")).toHaveCount(0);
  expect((await (await page.request.get("/api/gym/exercises")).json()).exercises).toEqual([]);
  await visibleAction(lib.getByRole("button", { name: "Limpiar filtros" }));
  await page.getByLabel("Buscar por nombre o músculo").fill("Desplazamiento en estrella");
  await visibleAction(lib.getByRole("button", { name: "Ver técnica de Desplazamiento en estrella", exact: true }));
  await expect(lib.getByRole("link", { name: "Buscar video en YouTube", exact: true })).toHaveAttribute("href", /youtube\.com\/results\?search_query=/);
  await page.getByLabel("Buscar por nombre o músculo").fill("sprint 20");
  await lib.getByLabel("Tipo", { exact: true }).selectOption("Velocidad");
  await expect(lib.getByRole("button", { name: "Ver técnica de Sprint de 20 metros", exact: true })).toBeVisible();
  await visibleAction(lib.getByRole("button", { name: "Ver técnica de Sprint de 20 metros", exact: true }));
  await expect(lib.getByRole("link", { name: "Ver video", exact: true })).toHaveAttribute("href", "https://www.youtube.com/watch?v=6PtM5m9uE_M");
  await visibleAction(lib.getByRole("button", { name: "Limpiar filtros" }));
  await page.getByLabel("Buscar por nombre o músculo").fill("futbol pase");
  await expect(lib.getByRole("button", { name: "Ver técnica de Control orientado y pase", exact: true })).toBeVisible();
  await page.getByLabel("Buscar por nombre o músculo").fill("CMJ");
  await expect(lib.getByText("Altura de salto", { exact: false })).toBeVisible();
  await visibleAction(lib.getByRole("button", { name: "Ver técnica de Salto vertical medido con contramovimiento (CMJ)", exact: true }));
  await expect(lib.getByRole("link", { name: "Ver video", exact: true })).toHaveAttribute("href", "https://www.youtube.com/watch?v=Z3c4QscD1UY");
  await fit(page);
});

test("can use the visual library directly in a routine without populating personal exercises", async ({ page }, info) => {
  await signIn(page, `routine-library-${info.project.name}-${Date.now()}@test.example`);
  const headers = { Origin: "http://localhost:5287" };
  await page.goto("/gym/rutina/nueva");
  await page.getByLabel("Nombre", { exact: true }).fill("Rutina desde biblioteca");
  await visibleAction(page.getByRole("button", { name: "Elegir ejercicio", exact: true }));
  const library = page.getByRole("region", { name: "Biblioteca Metele" });
  await expect(library.getByRole("button")).toHaveCount(12);
  await expect(library.getByRole("img")).toHaveCount(4);
  await page.getByLabel("Ejercicio", { exact: true }).fill("banca");
  await expect(library.getByRole("button", { name: "Press banca con barra", exact: true })).toBeVisible();
  await visibleAction(library.getByRole("button", { name: "Press banca con barra", exact: true }));
  await expect(page.getByLabel("Ejercicio", { exact: true })).toHaveValue("Press banca con barra");
  await visibleAction(page.getByRole("button", { name: "Guardar rutina", exact: true }));
  await expect(page.getByRole("button", { name: "Empezar entrenamiento" })).toBeVisible();
  const id = page.url().split("/").at(-1)!;
  const current = await (await page.request.get(`/api/gym/routines/${id}`)).json();
  expect(current.items[0]).toMatchObject({ exerciseName: "Press banca con barra" });
  expect(current.items[0]).not.toHaveProperty("exerciseId");
  expect((await (await page.request.get("/api/gym/exercises")).json()).exercises).toEqual([]);

  const personal = await page.request.post("/api/gym/exercises", { headers, data: { name: "Press de banca con barra", technique: "Mi técnica de prueba", video: null, muscles: ["Pecho"] } });
  expect(personal.status()).toBe(201);
  const exerciseId = (await personal.json()).id;
  await page.goto(`/gym/rutina/${id}/editar`);
  await page.getByLabel("Ejercicio", { exact: true }).fill("press banca");
  await expect(library.getByRole("button", {name: "Press banca con barra", exact: true})).toHaveCount(0);
  const mine = page.getByRole("region", { name: "Mis ejercicios" });
  await visibleAction(mine.getByRole("button", { name: /Press de banca con barra.*Mi técnica de prueba/ }));
  await expect(page.getByText(/De mis ejercicios/)).toBeVisible();
  await visibleAction(page.getByRole("button", { name: "Guardar rutina", exact: true }));
  await expect(page.getByRole("button", { name: "Empezar entrenamiento" })).toBeVisible();
  const edited = await (await page.request.get(`/api/gym/routines/${id}`)).json();
  expect(edited.items[0]).toMatchObject({ exerciseName: "Press de banca con barra", exerciseId });
  expect((await (await page.request.get("/api/gym/exercises")).json()).exercises).toHaveLength(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test("gym performance shows only recorded effective exercise loads and reps", async ({page},info)=>{
  await signIn(page,`performance-${info.project.name}-${Date.now()}@test.example`);
  const headers={Origin:"http://localhost:5287"};
  const exerciseName="Curl de bíceps con mancuernas";
  await page.goto("/gym");
  await visibleAction(page.getByRole("link",{name:"Rendimiento",exact:true}));
  await expect(page.getByText("Todavía no tenés series registradas.")).toBeVisible();
  for(const [date,weight,reps] of [["2026-12-14",12,8],["2026-12-15",15,6]] as const){
    const set={exerciseName,exerciseId:null,exerciseOrder:0,setOrder:0,kg:weight,reps,rir:null,done:true,kind:"effective"};
    const r=await page.request.post("/api/gym/sessions",{headers,data:{date,name:"Sesión prueba",durationSec:60,cardio:null,sets:[set,{...set,kg:50,setOrder:1,kind:"warmup"}]}});
    expect(r.status()).toBe(201);
  }
  await page.reload();
  await page.getByLabel("Buscar ejercicio").fill("biceps");
  await visibleAction(page.getByRole("button",{name:"Buscar",exact:true}));
  await visibleAction(page.getByRole("link",{name:/Curl de bíceps con mancuernas/}));
  await expect(page.getByRole("heading",{name:exerciseName,exact:true})).toBeVisible();
  await expect(page.getByText("Mayor carga registrada", {exact:true})).toBeVisible();
  await expect(page.getByRole("img",{name:/12 kg.*15 kg/})).toBeVisible();
  await expect(page.getByText("1 serie · 6 reps",{exact:true})).toBeVisible();
  await expect(page.getByText("1 serie · 8 reps",{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
});

test("catalog suggests measurement only on explicit selection; historic items and manual overrides are preserved", async ({ page }, info) => {
  await signIn(page, `measured-library-${info.project.name}-${Date.now()}@test.example`);
  const headers = { Origin: "http://localhost:5287" };
  const old = await page.request.post("/api/gym/routines", { headers, data: {
    name: "Rutina anterior", cardio: null, items: [{ exerciseName: "Sprint de 20 metros", sets: 2, reps: "8", restSec: 90, group: null, note: null }]
  } });
  expect(old.status()).toBe(201);
  const { id } = await old.json();
  await page.goto(`/gym/rutina/${id}/editar`);
  const name = page.getByLabel("Ejercicio", { exact: true });
  const tracking = page.getByLabel("Cómo lo registrás", { exact: true });
  const lib = page.getByRole("region", { name: "Biblioteca Metele" });
  await expect(tracking).toHaveValue("");
  await expect(page.getByLabel("Reps", { exact: true })).toHaveValue("8");
  await name.fill("Sprint 20 m");
  await expect(tracking).toHaveValue("");
  await visibleAction(lib.getByRole("button", { name: "Sprint de 20 metros", exact: true }));
  await expect(tracking).toHaveValue("time-distance");
  await expect(page.getByLabel("Objetivo", { exact: true })).toHaveValue("");
  await page.getByLabel("Objetivo", { exact: true }).fill("20 m");
  await tracking.selectOption("seconds");
  await name.fill("Sprint personalizado");
  await expect(tracking).toHaveValue("seconds");

  const personal = await page.request.post("/api/gym/exercises/library/measured-16", { headers });
  expect([200, 201]).toContain(personal.status());
  const personalName = (await personal.json()).name;
  expect(personalName).toBe("Plancha frontal");
  await name.fill("Plancha frontal");
  // Personal exercises are loaded once when the editor opens; reload via navigation after the save.
  await visibleAction(page.getByRole("button", { name: "Guardar rutina", exact: true }));
  await expect(page.getByRole("button", { name: "Empezar entrenamiento" })).toBeVisible();
  const saved = await (await page.request.get(`/api/gym/routines/${id}`)).json();
  expect(saved.items[0]).toMatchObject({ exerciseName: "Plancha frontal", tracking: "seconds" });
  await page.goto(`/gym/rutina/${id}/editar`);
  await expect(tracking).toHaveValue("seconds");
  await tracking.selectOption("");
  await name.fill("Plancha");
  await expect(lib.getByRole("button", { name: "Plancha frontal", exact: true })).toHaveCount(0);
  await visibleAction(page.getByRole("region", { name: "Mis ejercicios" }).getByRole("button", { name: /Plancha frontal/ }));
  await expect(tracking).toHaveValue("seconds");
  await expect(page.getByLabel("Objetivo", { exact: true })).toHaveValue("");
  await name.fill("Press banca con barra");
  await visibleAction(lib.getByRole("button", { name: "Press banca con barra", exact: true }));
  await expect(tracking).toHaveValue("");
  await expect(page.getByLabel("Reps", { exact: true })).toHaveValue("8–12");
  await visibleAction(page.getByRole("button", { name: "Guardar rutina", exact: true }));
  await expect(page.getByRole("button", { name: "Empezar entrenamiento" })).toBeVisible();
  await fit(page);
});

test("measured performance shows sport records separately, preserves search and pairs, and fits the screen",async({page},info)=>{
  await signIn(page,`measured-performance-${info.project.name}-${Date.now()}@test.example`);
  const headers={Origin:"http://localhost:5287"};
  await page.goto("/gym/rendimiento");
  await visibleAction(page.getByRole("link",{name:"Otras mediciones",exact:true}));
  await expect(page.getByText("Todavía no tenés mediciones registradas.")).toBeVisible();
  const row=(exerciseName:string,measurement:object,exerciseOrder:number,setOrder=0)=>({exerciseName,exerciseId:null,exerciseOrder,setOrder,kg:null,reps:null,rir:null,done:true,kind:"effective",measurement});
  const save=async(date:string,sets:object[])=>{
    expect((await page.request.post("/api/gym/sessions",{headers,data:{date,name:"Mediciones",durationSec:90,cardio:null,sets}})).status()).toBe(201);
  };
  await save("2026-12-14",[
    ...Array.from({length:9},(_,i)=>row("Sprint 20 m",{mode:"time-distance",meters:20,seconds:4+i/10},0,i)),
    row("Sprint 20 m",{mode:"seconds",seconds:45},1),
    row("Tiros libres",{mode:"attempts-successes",attempts:5,successes:0},2),
    {...row("Press banca",{},3),measurement:null,kg:50,reps:8},
  ]);
  await save("2026-12-15",[row("Sprint 20 m",{mode:"time-distance",meters:20,seconds:3.2},0)]);
  await page.reload();
  await page.getByLabel("Buscar ejercicio").fill("sprint");
  await visibleAction(page.getByRole("button",{name:"Buscar",exact:true}));
  const sprint=page.getByRole("link",{name:/Sprint 20 m.*Tiempo y distancia/});
  await expect(sprint).toBeVisible();
  await expect(page.getByRole("link",{name:/Sprint 20 m.*Tiempo.*1 registro/})).toBeVisible();
  await expect(page.getByRole("link",{name:/Tiros libres/})).toHaveCount(0);
  await visibleAction(sprint);
  await expect(page.getByRole("heading",{name:"Sprint 20 m",exact:true})).toBeVisible();
  await expect(page.getByText("20 m · 3,2 s",{exact:true})).toHaveCount(2);
  await expect(page.getByText("10 registros",{exact:true})).toBeVisible();
  await expect(page.getByText("20 m · 4 s",{exact:true})).toHaveCount(0);
  await visibleAction(page.getByRole("button",{name:"Ver más registros",exact:true}));
  await expect(page.getByText("20 m · 4 s",{exact:true})).toBeVisible();
  await expect(page.getByText("45 s",{exact:true})).toHaveCount(0);
  await expect(page.getByText(/Mayor carga|récord/i)).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
  await visibleAction(page.getByRole("link",{name:"Volver a ejercicios",exact:true}));
  await expect(page.getByLabel("Buscar ejercicio")).toHaveValue("sprint");
  await expect(sprint).toBeVisible();
  await page.getByLabel("Buscar ejercicio").fill("tiros");
  await visibleAction(page.getByRole("button",{name:"Buscar",exact:true}));
  await visibleAction(page.getByRole("link",{name:/Tiros libres/}));
  await expect(page.getByText("0/5 aciertos",{exact:true})).toHaveCount(2);
  await expect(page.getByText("0 % de aciertos",{exact:true})).toHaveCount(2);
  await page.goto("/gym/rendimiento");
  await expect(page.getByRole("link",{name:/Press banca/})).toBeVisible();
  await expect(page.getByRole("link",{name:/Sprint 20 m|Tiros libres/})).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
});

test("training shows the previous measured workout without filling today's sets or mixing modes and identities",async({page},info)=>{
  await signIn(page,`measured-reference-${info.project.name}-${Date.now()}@test.example`);
  const headers={Origin:"http://localhost:5287"},name="Sprint de prueba";
  const created=await page.request.post("/api/gym/exercises",{headers,data:{name,technique:"Prueba de velocidad",video:null,muscles:[]}});
  expect(created.status()).toBe(201);
  const {id}=await created.json();
  const row=(measurement:object,exerciseOrder:number,setOrder:number,exerciseId:string|null=id,exerciseName=name)=>({exerciseName,exerciseId,exerciseOrder,setOrder,kg:null,reps:null,rir:null,done:true,kind:"effective",measurement});
  const prior=await page.request.post("/api/gym/sessions",{headers,data:{date:"2000-12-14",name:"Prueba anterior",durationSec:90,cardio:null,sets:[
    row({mode:"time-distance",meters:20,seconds:4.5},0,0),
    row({mode:"time-distance",meters:20,seconds:3.25},0,1),
    {...row({mode:"time-distance",meters:20,seconds:9},0,2),kind:"warmup"},
    {...row({mode:"time-distance",meters:20,seconds:8},0,3),done:false},
    row({mode:"seconds",seconds:45},1,0),
    row({mode:"seconds",seconds:77},2,0,null),
    row({mode:"attempts-successes",attempts:5,successes:0},3,0,null,"Tiros de prueba"),
  ]}});
  expect(prior.status()).toBe(201);
  const item=(exerciseName:string,tracking:string,exerciseId:string|null)=>({exerciseName,exerciseId,tracking,sets:2,reps:null,restSec:60,group:null,note:null});
  const routine=await page.request.post("/api/gym/routines",{headers,data:{name:"Rutina de mediciones",cardio:null,items:[
    item(name,"time-distance",id),item(name,"time-distance",null),item(name,"seconds",id),item("Tiros de prueba","attempts-successes",null),
  ]}});
  expect(routine.status()).toBe(201);
  await page.goto(`/gym/rutina/${(await routine.json()).id}`);
  await visibleAction(page.getByRole("button",{name:"Empezar entrenamiento",exact:true}));
  const active=page.getByRole("region",{name:`Ejercicio activo: ${name}`});
  const reference=active.locator("details").filter({has:page.getByText("Última vez",{exact:true})});
  await expect(reference.locator("summary")).toContainText("20 m · 3,25 s");
  await expect(active.getByLabel("S1 · Distancia (m)",{exact:true})).toHaveValue("");
  await expect(active.getByLabel("S1 · Tiempo (s)",{exact:true})).toHaveValue("");
  await expect(active.getByLabel("S1 · hecha",{exact:true})).not.toBeChecked();
  await visibleAction(reference.locator("summary"));
  await expect(reference.getByRole("listitem")).toHaveText(["20 m · 4,5 s","20 m · 3,25 s"]);
  await expect(reference.getByText(/20 m · [89] s/)).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
  await active.getByLabel("S1 · Tiempo (s)",{exact:true}).fill("3,1");
  await expect(reference.locator("summary")).toContainText("20 m · 3,25 s");
  const next=page.getByRole("button",{name:"Siguiente →",exact:true});
  await visibleAction(next);
  await expect(active.getByRole("heading",{name:`2. ${name}`,exact:true})).toBeVisible();
  await expect(active.getByText("Última vez",{exact:true})).toHaveCount(0);
  await expect(active.getByLabel("S1 · Tiempo (s)",{exact:true})).toHaveValue("");
  await visibleAction(next);
  await expect(active.getByRole("heading",{name:`3. ${name}`,exact:true})).toBeVisible();
  await expect(active.getByText("45 s",{exact:true})).toBeVisible();
  await expect(active.getByText("77 s",{exact:true})).toHaveCount(0);
  await expect(active.getByLabel("S1 · Tiempo (s)",{exact:true})).toHaveValue("");
  await visibleAction(next);
  const shots=page.getByRole("region",{name:"Ejercicio activo: Tiros de prueba"});
  await expect(shots.getByText("0/5 aciertos",{exact:true})).toBeVisible();
  await expect(shots.getByLabel("S1 · Aciertos",{exact:true})).toHaveValue("");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
  await page.reload();
  // A reload restores the draft, not historical values into editable inputs.
  await expect(active.getByLabel("S1 · Tiempo (s)",{exact:true})).toHaveValue("3,1");
  await expect(reference.locator("summary")).toContainText("20 m · 3,25 s");
});
