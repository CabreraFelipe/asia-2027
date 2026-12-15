import { prepareAvatarPhoto, validAvatarPhoto } from "../shared/avatar-photo";
import { describe, expect, it } from "vitest";
import { decryptBackup, sha256Hex } from "../shared/backup-crypto";
import type { InicioToday } from "../shared/inicio";
import { mapFullPayload } from "../shared/legacy-map";
import full from "../tools/backup-fixtures/out/full.json";
import manifest from "../tools/backup-fixtures/out/manifest.json";
import { login } from "./helpers";

type Api = Awaited<ReturnType<typeof login>>["api"];
type Obj = Record<string, unknown>;

const today = async (api: Api, date: string) => {
  const res = await api(`/api/inicio/today?date=${date}`);
  expect(res.status).toBe(200);
  return res.json<InicioToday>();
};

async function importFull(api: Api) {
  const text = JSON.stringify(full);
  const payload = await decryptBackup(text, manifest.fixtures.full.passphrase);
  const mapped = mapFullPayload(payload);
  const res = await api("/api/import", { method: "POST", body: JSON.stringify({ format: "asia84-portable-v1", fileSha256: await sha256Hex(text), ...mapped.request }) });
  expect(res.status).toBe(200);
  return (payload as { legacy: { diet: Record<string, Obj>; body: Record<string, Obj>; settings: Obj } }).legacy;
}

describe("GET /api/inicio/today", () => {
  it("a brand-new user gets the empty state", async () => {
    const { api } = await login("inicio-new");
    expect(await today(api, "2026-12-11")).toEqual({
      date: "2026-12-11",
      displayName: null,
      avatarId: null,
      avatarPhoto: null,
      empty: true,
      weight: null,
      nutrition: { kcal: 0, protein: 0, foods: 0, intake: { kcal: { value: null, source: "none", declared: null, subtotal: null, known: 0 }, protein: { value: null, source: "none", declared: null, subtotal: null, known: 0 }, foods: 0 }, target: null },
      steps: { value: null, source: null, goal: 8000 },
      checkin: false,
      lastWorkout: null,
      goal: null,
      loggedDays: { count: 0, from: null, to: "2026-12-11" },
    });
  });

  it("needs the client's date", async () => {
    const { api } = await login("inicio-nodate");
    expect((await api("/api/inicio/today")).status).toBe(400);
    expect((await api("/api/inicio/today?date=2026-02-30")).status).toBe(400);
    expect((await api("/api/inicio/today?date=2026-13-45")).status).toBe(400);
    expect((await api("/api/inicio/today?date=hoy")).status).toBe(400);
  });

  it("matches the decrypted V10.6 fixture and keeps it to its owner", async () => {
    const { api } = await login("inicio-full");
    const legacy = await importFull(api);

    // A diet day with foods, inside the goal window and with weigh-ins a week back.
    const date = Object.keys(legacy.diet).sort().find((d) => d >= "2027-02-01" && (legacy.diet[d]!.foods52 as unknown[] | undefined)?.length)!;
    const foods = legacy.diet[date]!.foods52 as { kcal: number; protein: number }[];
    const kcal = Math.round(foods.reduce((a, f) => a + f.kcal, 0) * 10) / 10;

    const weighIns = Object.entries(legacy.body).filter(([d, b]) => d <= date && typeof b.weight === "number").sort(([a], [b]) => a.localeCompare(b));
    const [lastDay, lastBody] = weighIns.at(-1)!;
    const weekBefore = new Date(Date.parse(lastDay) - 7 * 86_400_000).toISOString().slice(0, 10);
    const [, priorBody] = weighIns.filter(([d]) => d <= weekBefore).at(-1)!;

    // v44.js milestones: logged days from the goal start to min(today, deadline); V12 also counts days with foods.
    const goal = (legacy.settings.goals101 as { primary: string; items: { id: string; start: string; deadline: string; target: string; title: string }[] });
    const primary = goal.items.find((g) => g.id === goal.primary)!;
    const to = [primary.deadline, date].sort()[0]!;
    const logged = Object.entries(legacy.diet).filter(([d, r]) =>
      d >= primary.start && d <= to &&
      (["yes", "partial", "no", "vac"].includes(String(r.ad)) || r.intakeComplete === true || r.vacActivity44 === true ||
        (r.intakeKcal ?? "") !== "" || (r.proteinG ?? "") !== "" || String(r.sleep ?? "") !== "" || (r.foods52 as unknown[] | undefined)?.length),
    ).length;

    const t = await today(api, date);
    expect(t.empty).toBe(false);
    expect(t.displayName).toBe((legacy.settings.profile100 as { displayName: string }).displayName);
    expect(t.nutrition.intake.kcal.subtotal).toBe(kcal);
    const raw = legacy.diet[date]!.intakeKcal;
    const declared = raw == null || raw === "" ? null : Math.round(Number(String(raw).replace(",", ".")));
    expect(t.nutrition.intake.kcal).toMatchObject({ declared, value: declared ?? kcal, source: declared == null ? "foods" : "declared" });
    expect(t.nutrition.kcal).toBe(declared ?? kcal);
    expect(t.nutrition.foods).toBe(foods.length);
    expect(t.nutrition.target).toMatchObject({ calories: 2100, protein: 160, source: "plan" });
    expect(t.weight).toMatchObject({ date: lastDay, kg: lastBody.weight, deltaKg: Math.round(((lastBody.weight as number) - (priorBody.weight as number)) * 10) / 10 });
    expect(t.loggedDays).toEqual({ count: logged, from: primary.start, to });
    expect(logged).toBeGreaterThan(0);
    expect(t.goal).toEqual({ title: primary.title, target: primary.target, deadline: primary.deadline, daysLeft: Math.round((Date.parse(primary.deadline) - Date.parse(date)) / 86_400_000) });
    const last = t.lastWorkout!;
    expect(last.date <= date).toBe(true);
    expect(last.daysAgo).toBe(Math.round((Date.parse(date) - Date.parse(last.date)) / 86_400_000));

    // Another account sees none of it, for the same date.
    const other = await login("inicio-other");
    const o = await today(other.api, date);
    expect(o).toMatchObject({ empty: true, weight: null, lastWorkout: null, goal: null, checkin: false, displayName: null });
    expect(o.nutrition).toMatchObject({ kcal: 0, foods: 0 });
    expect(o.loggedDays.count).toBe(0);
  }, 60_000);

  it("uses the client's local date, not the server's", async () => {
    const { api } = await login("inicio-date");
    const date = "2020-02-29";
    expect((await api(`/api/dieta/day/${date}/foods`, { method: "POST", body: JSON.stringify({ name: "Banana", basis: "1 unidad", kcal: 105, protein: 1.3 }) })).status).toBe(201);
    expect((await api(`/api/dieta/day/${date}`, { method: "PUT", body: JSON.stringify({ adherence: null, steps: 6500, energy: 4, sleep: null, recovery: null, notes: null }) })).status).toBe(200);
    expect((await api(`/api/salud/body/${date}`, { method: "PUT", body: JSON.stringify({ weight: 80.4 }) })).status).toBe(200);
    expect((await api("/api/salud/body/2020-02-20", { method: "PUT", body: JSON.stringify({ weight: 81 }) })).status).toBe(200);

    const t = await today(api, date);
    expect(t.empty).toBe(false);
    expect(t.nutrition).toMatchObject({ kcal: 105, protein: 1.3, foods: 1 });
    expect(t.steps).toEqual({ value: 6500, source: "manual", goal: 8000 });
    expect(t.checkin).toBe(true);
    expect(t.weight).toEqual({ date, kg: 80.4, deltaKg: -0.6, vsDate: "2020-02-20" });
    expect(t.loggedDays).toEqual({ count: 1, from: null, to: date });

    // The day before knows nothing about the 29th.
    const before = await today(api, "2020-02-28");
    expect(before).toMatchObject({ checkin: false, steps: { value: null }, nutrition: { kcal: 0 }, weight: { date: "2020-02-20", kg: 81, deltaKg: null } });
    expect(before.loggedDays.count).toBe(0);
  });
});


describe("personal display name", () => {
  it("stores the preferred name per account without blocking later import", async () => {
    const { api } = await login("profile-a");
    const other = await login("profile-b");
    expect(await (await api("/api/perfil")).json()).toEqual({ preferredName: null, inheritedName: null });
    expect((await api("/api/perfil", { method: "PUT", body: JSON.stringify({ preferredName: "  Nombre propio  " }) })).status).toBe(200);
    expect((await today(api, "2026-12-11")).displayName).toBe("Nombre propio");
    expect((await today(other.api, "2026-12-11")).displayName).toBeNull();
    const legacy = await importFull(api);
    const inherited = (legacy.settings.profile100 as { displayName: string }).displayName;
    expect(await (await api("/api/perfil")).json()).toEqual({ preferredName: "Nombre propio", inheritedName: inherited });
    expect((await today(api, "2027-02-01")).displayName).toBe("Nombre propio");
    expect((await api("/api/perfil", { method: "PUT", body: JSON.stringify({ preferredName: null }) })).status).toBe(200);
    expect((await today(api, "2027-02-01")).displayName).toBe(inherited);
  }, 60_000);

  it("rejects malformed input and stale-account writes", async () => {
    const a = await login("profile-guard-a"), b = await login("profile-guard-b");
    expect((await b.api("/api/perfil", { headers: { "x-metele-account": a.userId } })).status).toBe(409);
    expect((await b.api("/api/perfil", { method: "PUT", headers: { "x-metele-account": a.userId }, body: JSON.stringify({ preferredName: "Otro" }) })).status).toBe(409);
    for (const body of [{ preferredName: "x".repeat(61) }, { preferredName: 123 }, { preferredName: "Ok", userId: a.userId }, {}]) {
      expect((await b.api("/api/perfil", { method: "PUT", body: JSON.stringify(body) })).status).toBe(400);
    }
    expect(await (await b.api("/api/perfil")).json()).toEqual({ preferredName: null, inheritedName: null });
  });
});


describe("personal step goal", () => {
  it("uses the same goal in Inicio and Salud, preserves later import and isolates accounts", async () => {
    const { api } = await login("steps-a");
    const b = await login("steps-b");
    const path = "/api/perfil/pasos";
    const date = "2026-12-11";
    const daily = "/api/salud/daily?from=2026-12-01&to=2026-12-11";
    expect(await (await api(path)).json()).toEqual({ preferredStepsGoal: null, inheritedStepsGoal: 8000, effectiveStepsGoal: 8000 });
    expect((await api(path, { method: "PUT", body: JSON.stringify({ preferredStepsGoal: 12345 }) })).status).toBe(200);
    expect((await today(api, date)).steps.goal).toBe(12345);
    expect(await (await api(daily)).json()).toMatchObject({ stepsGoal: 12345 });
    expect((await today(b.api, date)).steps.goal).toBe(8000);
    await importFull(api);
    const preference = await (await api(path)).json<{ inheritedStepsGoal: number; effectiveStepsGoal: number }>();
    expect(preference.effectiveStepsGoal).toBe(12345);
    expect((await api(path, { method: "PUT", body: JSON.stringify({ preferredStepsGoal: null }) })).status).toBe(200);
    expect((await today(api, date)).steps.goal).toBe(preference.inheritedStepsGoal);
    expect(await (await api(daily)).json()).toMatchObject({ stepsGoal: preference.inheritedStepsGoal });
  }, 60_000);
  it("rejects invalid goals and stale-account writes", async () => {
    const a = await login("steps-guard-a"), b = await login("steps-guard-b");
    const path = "/api/perfil/pasos";
    for (const body of [{preferredStepsGoal:0},{preferredStepsGoal:-1},{preferredStepsGoal:200001},{preferredStepsGoal:1.5},{preferredStepsGoal:"9000"},{preferredStepsGoal:9000,userId:a.userId},{}]) {
      expect((await b.api(path, { method: "PUT", body: JSON.stringify(body) })).status).toBe(400);
    }
    expect((await b.api(path,{method:"PUT",headers:{"x-metele-account":a.userId},body:JSON.stringify({preferredStepsGoal:9000})})).status).toBe(409);
    expect((await today(a.api,"2026-12-11")).steps.goal).toBe(8000);
    expect((await today(b.api,"2026-12-11")).steps.goal).toBe(8000);
  });
});


describe("avatar selection", () => {
  it("persists the chosen avatar only for its account, allows initials and preserves import", async () => {
    const a = await login("avatar-a"), b = await login("avatar-b");
    const path = "/api/perfil/avatar";
    expect(await (await a.api(path)).json()).toEqual({ avatarId: null, avatarPhoto: null });
    expect((await a.api(path, { method: "PUT", body: JSON.stringify({ avatarId: "uy-03" }) })).status).toBe(200);
    expect((await today(a.api, "2026-12-11")).avatarId).toBe("uy-03");
    expect((await today(b.api, "2026-12-11")).avatarId).toBeNull();
    await importFull(a.api);
    expect((await today(a.api, "2026-12-11")).avatarId).toBe("uy-03");
    expect((await a.api(path, { method: "PUT", body: JSON.stringify({ avatarId: null }) })).status).toBe(200);
    expect((await today(a.api, "2026-12-11")).avatarId).toBeNull();
  }, 60_000);

  it("rejects unknown, remote and stale-account avatar changes", async () => {
    const a = await login("avatar-guard-a"), b = await login("avatar-guard-b");
    const path = "/api/perfil/avatar";
    for (const body of [{avatarId:"uy-99"},{avatarId:"https://example.com/image"},{avatarId:1},{avatarId:"uy-01",userId:a.userId},{}]) {
      expect((await b.api(path, { method: "PUT", body: JSON.stringify(body) })).status).toBe(400);
    }
    expect((await b.api(path, { method: "PUT", headers: {"x-metele-account":a.userId}, body: JSON.stringify({avatarId:"uy-01"}) })).status).toBe(409);
    expect(await (await b.api(path)).json()).toEqual({avatarId:null,avatarPhoto:null});
  });
});


describe("private avatar photos", () => {
  it("stores a crop for its owner only, rejects bad input and removes it when selecting another avatar", async () => {
    const a = await login("photo-a"), b = await login("photo-b");
    const path = "/api/perfil/avatar/photo";
    // Real 256x256 solid-color JPEG fixture, no personal data.
    const photo = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAoHBwgHBgoICAgLCgoLDhgQDg0NDh0VFhEYIx8lJCIfIiEmKzcvJik0KSEiMEExNDk7Pj4+JS5ESUM8SDc9Pjv/2wBDAQoLCw4NDhwQEBw7KCIoOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozv/wAARCAEAAQADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAb/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCuAhVeAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//2Q==";
    const result = await a.api(path, { method: "PUT", body: JSON.stringify({ avatarPhoto: photo }) });
    expect(result.status).toBe(200);
    expect((await today(a.api, "2026-12-11")).avatarPhoto).toBe(photo);
    expect((await today(b.api, "2026-12-11")).avatarPhoto).toBeNull();
    expect(await (await b.api("/api/perfil/avatar")).json()).toEqual({ avatarId: null, avatarPhoto: null });
    expect((await b.api(path, { method: "PUT", headers: { "x-metele-account": a.userId }, body: JSON.stringify({ avatarPhoto: photo }) })).status).toBe(409);
    for (const bad of ["https://example.com/photo.jpg", "data:image/svg+xml;base64,AAAA", "data:image/jpeg;base64,AAAA", photo.slice(0,-4)]) {
      expect((await a.api(path, { method: "PUT", body: JSON.stringify({ avatarPhoto: bad }) })).status).toBe(400);
    }
    expect((await today(a.api, "2026-12-11")).avatarPhoto).toBe(photo);
    expect((await a.api("/api/perfil/avatar", { method: "PUT", body: JSON.stringify({ avatarId: "uy-03" }) })).status).toBe(200);
    expect((await today(a.api, "2026-12-11"))).toMatchObject({ avatarId: "uy-03", avatarPhoto: null });
  });
});


it("persists a hair variant independently of other accounts and original avatars", async () => {
  const a = await login("variant-a"), b = await login("variant-b");
  const path = "/api/perfil/avatar";
  const save = (avatarId: string | null) => ({ method: "PUT", body: JSON.stringify({ avatarId }) });
  expect((await b.api(path, save("uy-03"))).status).toBe(200);
  expect((await a.api(path, save("uy-running-rubio"))).status).toBe(200);
  expect((await today(a.api, "2026-12-11")).avatarId).toBe("uy-running-rubio");
  expect((await today(b.api, "2026-12-11")).avatarId).toBe("uy-03");
  expect((await a.api(path, save("uy-running-canoso"))).status).toBe(400);
  expect((await today(a.api, "2026-12-11")).avatarId).toBe("uy-running-rubio");
  expect((await a.api(path, save(null))).status).toBe(200);
  expect((await today(a.api, "2026-12-11")).avatarId).toBeNull();
});


it("persists diversity variants without changing earlier collections or other users", async () => {
  const a = await login("diversity-a"), b = await login("diversity-b");
  const path = "/api/perfil/avatar";
  const save = (avatarId: string) => ({ method: "PUT", body: JSON.stringify({ avatarId }) });
  expect((await b.api(path, save("uy-running-rubio"))).status).toBe(200);
  for (const id of ["uy-ciclismo-canoso", "uy-basquet-rulos", "uy-natacion-gorro-blanco", "uy-rugby-barba-larga"]) {
    expect((await a.api(path, save(id))).status).toBe(200);
    expect((await today(a.api, "2026-12-11")).avatarId).toBe(id);
    expect((await today(b.api, "2026-12-11")).avatarId).toBe("uy-running-rubio");
  }
});


it("normalizes browser-added JPEG metadata without relaxing the server validator", async () => {
  const original = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAoHBwgHBgoICAgLCgoLDhgQDg0NDh0VFhEYIx8lJCIfIiEmKzcvJik0KSEiMEExNDk7Pj4+JS5ESUM8SDc9Pjv/2wBDAQoLCw4NDhwQEBw7KCIoOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozv/wAARCAEAAQADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAb/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCuAhVeAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//2Q==";
  const bytes = atob(original.split(",")[1]!);
  const app1 = String.fromCharCode(255, 225, 0, 8) + "Exif\0\0";
  const comment = String.fromCharCode(255, 254, 0, 6) + "test";
  const browserPhoto = "data:image/jpeg;base64," + btoa(bytes.slice(0, 2) + app1 + comment + bytes.slice(2));
  expect(validAvatarPhoto(browserPhoto)).toBe(false);
  expect(prepareAvatarPhoto(browserPhoto)).toBe(original);
  expect(prepareAvatarPhoto(original)).toBe(original);
  expect(prepareAvatarPhoto(browserPhoto.slice(0, -8))).toBeNull();
  const wrongSize = bytes.replace(String.fromCharCode(255,192,0,17,8,1,0,1,0), String.fromCharCode(255,192,0,17,8,2,0,1,0));
  expect(wrongSize).not.toBe(bytes);
  expect(prepareAvatarPhoto("data:image/jpeg;base64," + btoa(wrongSize))).toBeNull();
  const { api } = await login("normalized-photo");
  expect((await api("/api/perfil/avatar/photo", { method: "PUT", body: JSON.stringify({ avatarPhoto: prepareAvatarPhoto(browserPhoto) }) })).status).toBe(200);
  expect((await today(api, "2026-12-11")).avatarPhoto).toBe(original);
});
