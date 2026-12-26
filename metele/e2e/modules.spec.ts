import { expect, type Page, test } from "@playwright/test";

async function freshLogin(page: Page, email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@test.example`) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/entrar");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Entrar en modo desarrollo" }).click();
  await expect(page.getByRole("navigation", { name: "Secciones" })).toBeVisible();
  return errors;
}

const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

test("every tab renders for a new account without errors or sideways scroll", async ({ page }) => {
  const errors = await freshLogin(page);
  await expect(page.getByText("Arrancá por acá")).toBeVisible();
  for (const tab of ["Dieta", "Gym", "Salud", "Progreso", "Inicio"]) {
    await page.getByRole("navigation", { name: "Secciones" }).getByRole("link", { name: tab, exact: true }).click();
    await expect(page.locator("main")).not.toContainText("Cargando…", { timeout: 10_000 });
    await page.waitForLoadState("networkidle");
    expect(await noOverflow(page), `${tab} scrolls sideways`).toBe(true);
  }
  expect(errors).toEqual([]);
});

test("log a food, a weigh-in and a workout, then see them on Inicio", async ({ page }) => {
  const errors = await freshLogin(page);

  await page.goto("/dieta");
  await page.getByLabel("Alimento o plato").first().fill("Pechuga de pollo");
  await page.getByLabel("Base nutricional").first().fill("150 g");
  await page.getByLabel("Calorías (kcal)").first().fill("248");
  await page.getByLabel("Proteína (g)").first().fill("46");
  await page.getByRole("button", { name: "Sumar al día" }).click();
  await expect(page.getByText("Pechuga de pollo sumado al día.")).toBeVisible();

  await page.goto("/salud");
  await page.getByLabel("Peso (kg)").fill("80.4");
  await page.getByRole("button", { name: "Guardar pesaje" }).click();
  await expect(page.getByRole("button", { name: /Borrar pesaje del/ })).toBeVisible();

  await page.goto("/gym");
  await page.getByRole("link", { name: "Crear mi primera rutina" }).click();
  await page.getByLabel("Nombre", { exact: true }).fill("Full body");
  await page.getByLabel("Ejercicio", { exact: true }).fill("Sentadilla");
  await page.getByLabel("Series").fill("3");
  await page.getByRole("button", { name: "Guardar rutina" }).click();
  await page.getByRole("button", { name: "Empezar entrenamiento" }).click();
  await page.getByLabel("S1 · kg", { exact: true }).fill("20");
  await page.getByLabel("S1 · repeticiones", { exact: true }).fill("8");
  await page.getByLabel("S1 · hecha", { exact: true }).check();
  await page.getByRole("button", { name: "Finalizar y guardar" }).click();
  await page.getByRole("dialog", { name: "¿Finalizar entrenamiento?", exact: true }).getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page).toHaveURL(/\/gym\/resumen\/[^/]+$/);
  const workouts = await (await page.request.get("/api/gym/sessions")).json();
  expect(workouts.sessions).toHaveLength(1);
  await expect(page).toHaveURL(new RegExp(`/gym/resumen/${workouts.sessions[0].id}$`));
  await expect(page.getByRole("heading", { name: "Entrenamiento guardado", exact: true })).toBeVisible();
  expect(workouts.sessions[0].sets[0]).toMatchObject({ kg: 20, reps: 8, done: true });

  await page.goto("/");
  await expect(page.locator("main")).toContainText("248");
  await expect(page.locator("main")).toContainText("80,4");
  expect(await noOverflow(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("a new account gets its target from its own profile, never a made-up one", async ({ page }) => {
  const errors = await freshLogin(page);
  await page.goto("/dieta/meta");
  await expect(page.getByText("Todavía no tenés meta.")).toBeVisible();

  await page.getByLabel("Sexo biológico").selectOption("f");
  await page.getByLabel("Año de nacimiento").fill("1991");
  await page.getByLabel("Altura (m)").fill("1.65");
  await page.getByLabel("Objetivo").selectOption("lose");
  await page.getByLabel("Actividad").selectOption("sedentary");
  await page.getByRole("button", { name: "Guardar perfil" }).click();
  await expect(page.getByText("Perfil guardado.")).toBeVisible();

  await page.goto("/salud");
  await page.getByLabel("Peso (kg)").fill("60");
  await page.getByRole("button", { name: "Guardar pesaje" }).click();
  await expect(page.getByRole("button", { name: /Borrar pesaje del/ })).toBeVisible();

  await page.goto("/dieta/meta");
  await expect(page.getByText(/kcal · \d+ g de proteína/).first()).toBeVisible();
  await expect(page.getByText("Meta calculada con tu perfil.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Pedir revisión al coach" })).toBeDisabled();
  await page.getByLabel("Perfil y meta nutricional (necesario para revisar tu meta)").check();
  await page.getByLabel("Pesajes (necesario para revisar tu meta)").check();
  await page.getByLabel("Registros de alimentación y cumplimiento anotado (necesario para revisar el historial)").check();
  await page.getByRole("button", { name: "Guardar permisos" }).click();
  await expect(page.getByRole("button", { name: "Pedir revisión al coach" })).toBeEnabled();
  await page.getByLabel("Pesajes (necesario para revisar tu meta)").uncheck();
  await page.getByRole("button", { name: "Guardar permisos" }).click();
  await expect(page.getByRole("button", { name: "Pedir revisión al coach" })).toBeDisabled();
  await page.goto("/");
  await expect(page.locator("main")).not.toContainText("2.000");
  expect(await noOverflow(page)).toBe(true);
  expect(errors).toEqual([]);
});


test("private screens and mutations keep the verified account identifier", async ({ page }) => {
  await freshLogin(page);
  const me = await (await page.request.get("/api/me")).json();
  const checked: string[] = [], missing: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (!/^\/api\/(dieta|coach|salud|progreso|history|photos|gym|inicio|import)(\/|$)/.test(path)) return;
    checked.push(path);
    if (request.headers()["x-metele-account"] !== me.userId) missing.push(path);
  });
  for (const path of ["/dieta", "/dieta/meta", "/salud", "/progreso", "/historial", "/gym", "/"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
  }
  await page.goto("/salud");
  await page.getByLabel("Peso (kg)").fill("71.2");
  await page.getByRole("button", { name: "Guardar pesaje" }).click();
  await expect(page.getByRole("button", { name: /Borrar pesaje del/ })).toBeVisible();
  for (const prefix of ["/api/dieta/", "/api/coach", "/api/salud/", "/api/progreso/", "/api/history", "/api/gym/", "/api/inicio/"]) {
    expect(checked.some((path) => path.startsWith(prefix)), prefix).toBe(true);
  }
  expect(missing).toEqual([]);
});

test("an expired session during a save returns to login without storing the data", async ({ page }) => {
  const email = `expired-${Date.now()}-${Math.random().toString(36).slice(2)}@test.example`;
  await freshLogin(page, email);
  await page.goto("/salud");
  await expect(page.getByRole("button", { name: "Editar meta" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Peso (kg)").fill("74.3");
  // Expire the real session only when the actual save request is about to reach the Worker.
  // Previously a concurrent initial GET could log out the UI before the click.
  let rejected = false;
  await page.route("**/api/salud/body/*", async (route) => {
    if (route.request().method() !== "PUT") { await route.continue(); return; }
    const logout = await page.request.post("/api/auth/logout", { headers: { Origin: "http://localhost:5287" } });
    expect(logout.ok()).toBe(true);
    const response = await route.fetch();
    expect(response.status()).toBe(401);
    rejected = true;
    await route.fulfill({ response });
  });
  await page.getByRole("button", { name: "Guardar pesaje" }).click();
  await expect(page).toHaveURL(/\/entrar(?:\?.*)?$/);
  expect(rejected).toBe(true);
  await page.unroute("**/api/salud/body/*");
  await freshLogin(page, email);
  const stored = await page.request.get("/api/salud/body");
  expect(stored.ok()).toBe(true);
  expect(await stored.json()).toEqual({ bodies: [] });
});

test("manual target, plan and calculation keep the same origin on every screen",async({page})=>{
  const errors=await freshLogin(page);
  await page.goto("/dieta/meta");
  await page.getByLabel("Sexo biológico").selectOption("m");
  await page.getByLabel("Año de nacimiento").fill("1991");
  await page.getByLabel("Altura (m)").fill("1.78");
  await page.getByLabel("Objetivo").selectOption("maintain");
  await page.getByLabel("Actividad").selectOption("moderate");
  await page.getByRole("button",{name:"Guardar perfil"}).click();
  await expect(page.getByText("Perfil guardado.")).toBeVisible();
  await page.goto("/salud");
  await page.getByLabel("Peso (kg)").fill("80");
  await page.getByRole("button",{name:"Guardar pesaje"}).click();
  await expect(page.getByRole("button",{name:/Borrar pesaje del/})).toBeVisible();
  await page.goto("/dieta/planes");
  await page.getByLabel("Nombre",{exact:true}).fill("Plan de prueba");
  await page.getByLabel("Energía diaria (kcal)").fill("2400");
  await page.getByLabel("Proteína (g)",{exact:true}).fill("150");
  await page.getByLabel("Grasas (g)",{exact:true}).fill("60");
  await page.getByRole("button",{name:"Crear y aplicar"}).click();
  await expect(page.getByText("Plan creado y aplicado como meta vigente.")).toBeVisible();
  await page.goto("/dieta/meta");
  await expect(page.getByText("Plan: Plan de prueba.",{exact:true})).toBeVisible();
  await page.getByLabel("Meta manual (kcal)").fill("2200");
  await page.getByLabel("Meta manual (g proteína)").fill("140");
  await page.getByRole("button",{name:"Guardar meta manual"}).click();
  await expect(page.getByText("Meta manual guardada.")).toBeVisible();
  await expect(page.getByText("Meta ingresada por vos.",{exact:true})).toBeVisible();
  await page.goto("/dieta");
  await expect(page.getByText("Meta ingresada por vos.",{exact:true})).toBeVisible();
  await page.goto("/");
  await expect(page.locator("main")).toContainText("Meta ingresada por vos");
  await page.goto("/dieta/planes");
  await expect(page.getByText("Vigente",{exact:true})).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Aplicar Plan de prueba"})).toBeVisible();
  let nativeDialogs=0;
  page.on("dialog",async d=>{nativeDialogs++;await d.dismiss();});
  const planDialog=page.getByRole("dialog",{name:"¿Aplicar este plan?",exact:true});
  await page.getByRole("button",{name:"Aplicar Plan de prueba"}).click();
  await expect(planDialog).toBeVisible();
  await planDialog.getByRole("button",{name:"Cancelar",exact:true}).click();
  await expect(planDialog).toHaveCount(0);
  await expect(page.getByText("Vigente",{exact:true})).toHaveCount(0);
  await page.getByRole("button",{name:"Aplicar Plan de prueba"}).click();
  await planDialog.getByRole("button",{name:"Aplicar",exact:true}).click();
  await expect(page.getByText("Vigente",{exact:true})).toBeVisible();
  expect(nativeDialogs).toBe(0);
  await page.goto("/dieta/meta");
  await page.getByRole("button",{name:"Usar meta calculada"}).click();
  await expect(page.getByText("Meta calculada con tu perfil.",{exact:true})).toBeVisible();
  await page.goto("/");
  await expect(page.locator("main")).toContainText("Meta calculada con tu perfil");
  expect(await noOverflow(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("optional numeric weight goal appears in Progreso and Mi meta without a deadline",async({page})=>{
  const errors=await freshLogin(page);
  await page.goto("/dieta/meta");
  await page.getByLabel("Sexo biológico").selectOption("m");
  await page.getByLabel("Año de nacimiento").fill("1991");
  await page.getByLabel("Altura (m)").fill("1.78");
  await page.locator("#meta-goal").selectOption("lose");
  await page.getByLabel("Actividad").selectOption("moderate");
  await page.getByRole("button",{name:"Guardar perfil"}).click();
  await expect(page.getByText("Perfil guardado.")).toBeVisible();
  await page.getByRole("link",{name:"Gestionar objetivos en Progreso"}).click();
  await page.getByRole("button",{name:"Crear meta"}).click();
  await page.getByLabel("Nombre",{exact:true}).fill("Peso final de prueba");
  await page.locator("#g-kind").selectOption("Peso corporal");
  await page.getByLabel("Objetivo concreto (texto opcional)").fill("Bajar grasa sin apuro");
  await page.getByLabel("Peso objetivo (kg, opcional)").fill("74.5");
  await page.getByLabel("Meta principal",{exact:true}).check();
  await page.getByRole("button",{name:"Guardar meta",exact:true}).click();
  await expect(page.getByText("Peso objetivo: 74,5 kg",{exact:true})).toBeVisible();
  await page.goto("/dieta/meta");
  await expect(page.getByText("74,5 kg",{exact:true})).toBeVisible();
  await expect(page.getByText("Peso final de prueba · Activa · Sin plazo")).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("sports routine uses only explicit measurement fields, survives reload and history edit", async ({ page }) => {
  await freshLogin(page);
  await page.goto("/gym");
  await page.getByRole("link", { name: "Crear mi primera rutina" }).click();
  await page.getByLabel("Nombre", { exact: true }).fill("Velocidad y fuerza");
  await page.getByLabel("Ejercicio", { exact: true }).fill("Sprint 20 m");
  await page.getByRole("region", { name: "Biblioteca Metele" }).getByRole("button", { name: "Sprint de 20 metros", exact: true }).click();
  await expect(page.getByLabel("Cómo lo registrás", { exact: true })).toHaveValue("time-distance");
  await page.getByLabel("Series", { exact: true }).fill("1");
  await page.getByLabel("Objetivo", { exact: true }).fill("20 m");
  await page.getByRole("button", { name: "+ Agregar ejercicio" }).click();
  await page.getByLabel("Ejercicio", { exact: true }).nth(1).fill("Sentadilla");
  await page.getByLabel("Series", { exact: true }).nth(1).fill("1");
  await page.getByRole("button", { name: "+ Agregar ejercicio" }).click();
  await page.getByLabel("Ejercicio", { exact: true }).nth(2).fill("Plancha");
  await page.getByRole("region", { name: "Biblioteca Metele" }).getByRole("button", { name: "Plancha frontal", exact: true }).click();
  await expect(page.getByLabel("Cómo lo registrás", { exact: true }).nth(2)).toHaveValue("seconds");
  await page.getByLabel("Series", { exact: true }).nth(2).fill("1");
  await page.getByRole("button", { name: "Guardar rutina" }).click();
  await expect(page.getByText(/1 serie · 20 m · Tiempo y distancia/)).toBeVisible();
  await page.getByRole("button", { name: "Empezar entrenamiento" }).click();
  await page.getByLabel("S1 · Distancia (m)", { exact: true }).fill("20");
  await page.getByLabel("S1 · Tiempo (s)", { exact: true }).fill("3,42");
  await expect(page.getByLabel("S1 · kg", { exact: true })).toHaveCount(0);
  expect(await noOverflow(page)).toBe(true);
  expect(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("metele-gym-measured-draft:v1:")).length)).toBe(1);
  expect(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("metele-gym-draft:v2:")).length)).toBe(0);
  await page.reload();
  await expect(page.getByLabel("S1 · Tiempo (s)", { exact: true })).toHaveValue("3,42");
  await page.getByLabel("S1 · hecha", { exact: true }).check();
  await page.getByRole("button", { name: "Siguiente →", exact: true }).click();
  await page.getByLabel("S1 · kg", { exact: true }).fill("20");
  await page.getByLabel("S1 · repeticiones", { exact: true }).fill("8");
  await page.getByLabel("S1 · hecha", { exact: true }).check();
  await page.getByRole("button", { name: "Siguiente →", exact: true }).click();
  await page.getByLabel("S1 · Tiempo (s)", { exact: true }).fill("30");
  await expect(page.getByLabel("S1 · Distancia (m)", { exact: true })).toHaveCount(0);
  await page.getByLabel("S1 · hecha", { exact: true }).check();
  await page.getByRole("button", { name: "Finalizar y guardar" }).click();
  await page.getByRole("dialog", { name: "¿Finalizar entrenamiento?", exact: true }).getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page).toHaveURL(/\/gym\/resumen\/[^/]+$/);
  await expect(page.getByTestId("summary-exercises")).toHaveText("3");
  await expect(page.getByTestId("summary-sets")).toHaveText("3");
  await expect(page.getByTestId("summary-exercise-list")).toContainText("20 m · 3,42 s");
  await expect(page.getByTestId("summary-exercise-list")).toContainText("30 s");
  const before = (await (await page.request.get("/api/gym/sessions")).json()).sessions[0];
  expect(before.sets[0]).toMatchObject({ kg: null, reps: null, measurement: { mode: "time-distance", meters: 20, seconds: 3.42 } });
  expect(before.sets[1]).toMatchObject({ kg: 20, reps: 8 });
  expect(before.sets[2]).toMatchObject({ measurement: { mode: "seconds", seconds: 30 } });
  await page.goto(`/gym/historial/${before.id}`);
  await page.getByLabel("S1 · Tiempo (s)", { exact: true }).first().fill("3,21");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page).toHaveURL(/\/gym\/historial$/);
  const after = (await (await page.request.get(`/api/gym/sessions/${before.id}`)).json());
  expect(after.sets[0].measurement).toEqual({ mode: "time-distance", meters: 20, seconds: 3.21 });
  expect(after.sets[1].kg).toBe(20);
  expect(after.sets[2].measurement).toEqual({ mode: "seconds", seconds: 30 });
  expect(await noOverflow(page)).toBe(true);
});

test("jump, sled and shot drills keep the units and allow zero successful attempts", async ({ page }) => {
  await freshLogin(page);
  const modes = [
    { exerciseName: "Salto vertical", tracking: "jump-height", labels: [["Salto (cm)", "52,5"]], value: { mode: "jump-height", cm: 52.5 } },
    { exerciseName: "Salto horizontal", tracking: "jump-distance", labels: [["Salto (cm)", "230"]], value: { mode: "jump-distance", cm: 230 } },
    { exerciseName: "Arrastre de trineo", tracking: "load-distance", labels: [["Peso (kg)", "30"], ["Distancia (m)", "15"]], value: { mode: "load-distance", kg: 30, meters: 15 } },
    { exerciseName: "Tiros al aro", tracking: "attempts-successes", labels: [["Intentos", "10"], ["Aciertos", "0"]], value: { mode: "attempts-successes", attempts: 10, successes: 0 } },
  ];
  const created = await page.request.post("/api/gym/routines", { headers: { Origin: "http://localhost:5287" }, data: { name: "Deporte", cardio: null, items: modes.map(({ exerciseName, tracking }) => ({ exerciseName, tracking, sets: 1, reps: null, restSec: 60, group: null, note: null })) } });
  expect(created.status()).toBe(201);
  const { id } = await created.json();
  await page.goto(`/gym/rutina/${id}`);
  await page.getByRole("button", { name: "Empezar entrenamiento" }).click();
  for (const [i, mode] of modes.entries()) {
    for (const [label, value] of mode.labels) await page.getByLabel(`S1 · ${label}`, { exact: true }).fill(value!);
    await expect(page.getByLabel("S1 · RIR (opcional)", { exact: true })).toHaveCount(0);
    await page.getByLabel("S1 · hecha", { exact: true }).check();
    expect(await noOverflow(page)).toBe(true);
    if (i < modes.length - 1) await page.getByRole("button", { name: "Siguiente →", exact: true }).click();
  }
  await page.getByRole("button", { name: "Finalizar y guardar" }).click();
  await page.getByRole("dialog", { name: "¿Finalizar entrenamiento?", exact: true }).getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page).toHaveURL(/\/gym\/resumen\/[^/]+$/);
  await expect(page.getByTestId("summary-sets")).toHaveText("4");
  await expect(page.getByTestId("summary-exercise-list")).toContainText("52,5 cm de altura");
  await expect(page.getByTestId("summary-exercise-list")).toContainText("0/10 aciertos");
  const result = (await (await page.request.get("/api/gym/sessions")).json()).sessions[0];
  expect(result.sets.map((s: { measurement: unknown }) => s.measurement)).toEqual(modes.map(m => m.value));
});
