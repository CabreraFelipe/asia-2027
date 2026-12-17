import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { app } from "../worker/index";
import { login, ORIGIN } from "./helpers";
import { beginContext, contextRevision } from "../worker/coach/version";

type Row = { date: string; metric: string; value: number; unit: string };

const ingest = (token: string | null, body: unknown) =>
  app.request(
    `${ORIGIN}/api/ingest/health`,
    { method: "POST", headers: { "content-type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: typeof body === "string" ? body : JSON.stringify(body) },
    env,
  );

async function newToken(api: Awaited<ReturnType<typeof login>>["api"]) {
  const res = await api("/api/salud/token", { method: "POST" });
  expect(res.status).toBe(200);
  return (await res.json<{ token: string }>()).token;
}

const daily = async (api: Awaited<ReturnType<typeof login>>["api"], from = "2026-11-01", to = "2026-12-31") =>
  (await (await api(`/api/salud/daily?from=${from}&to=${to}`)).json<{ rows: Row[]; stepsGoal: number }>());

// Health Auto Export v2 JSON, daily aggregation, phone in Montevideo (-0300).
const payload = (steps = 9123) => ({
  data: {
    metrics: [
      { name: "step_count", units: "count", data: [{ date: "2026-12-01 00:00:00 -0300", qty: steps, source: "iPhone|Apple Watch" }, { date: "2026-12-02 00:00:00 -0300", qty: 4500 }] },
      { name: "active_energy", units: "kJ", data: [{ date: "2026-12-01 00:00:00 -0300", qty: 2092 }] },
      { name: "resting_heart_rate", units: "count/min", data: [{ date: "2026-12-01 00:00:00 -0300", qty: 58 }] },
      { name: "heart_rate_variability", units: "ms", data: [{ date: "2026-12-01 00:00:00 -0300", qty: 44.5 }] },
      { name: "walking_running_distance", units: "km", data: [{ date: "2026-12-01 00:00:00 -0300", qty: 6.8 }] },
      // 23:30 local on Dec 1 is already Dec 2 in UTC: it must land on Dec 1.
      { name: "sleep_analysis", units: "hr", data: [{ date: "2026-12-01 23:30:00 -0300", totalSleep: 7.25, asleep: 0, core: 4, deep: 1.2, rem: 2.05, awake: 0.3, inBed: 7.8, sleepStart: "2026-12-01 00:10:00 -0300", sleepEnd: "2026-12-01 07:40:00 -0300" }] },
      { name: "weight_body_mass", units: "kg", data: [{ date: "2026-12-01 07:45:00 -0300", qty: 82.4 }, { date: "2026-12-02 07:45:00 -0300", qty: 82.1 }] },
      { name: "heart_rate", units: "count/min", data: [{ date: "2026-12-01 00:00:00 -0300", Min: 50, Avg: 70, Max: 140 }] },
    ],
  },
});

describe("weigh-ins", () => {
  it("creates, edits (upsert by date), lists and deletes", async () => {
    const { api } = await login("body");
    expect((await api("/api/salud/body/2026-12-03", { method: "PUT", body: JSON.stringify({ weight: 81.2, fat: 18.5, visceral: 9, hip: 98 }) })).status).toBe(200);
    expect((await api("/api/salud/body/2026-12-03", { method: "PUT", body: JSON.stringify({ weight: 80.9, waist: 88 }) })).status).toBe(200);
    const { bodies } = await (await api("/api/salud/body")).json<{ bodies: Record<string, unknown>[] }>();
    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toMatchObject({ date: "2026-12-03", weight: 80.9, waist: 88, fat: null, hip: null });

    expect((await api("/api/salud/body/2026-12-03", { method: "DELETE" })).status).toBe(200);
    expect((await api("/api/salud/body/2026-12-03", { method: "DELETE" })).status).toBe(404);
    expect(await (await api("/api/salud/body")).json()).toEqual({ bodies: [] });
  });

  it("rejects missing weight and out-of-range fields in Spanish", async () => {
    const { api } = await login("body");
    const noWeight = await api("/api/salud/body/2026-12-03", { method: "PUT", body: JSON.stringify({ fat: 20 }) });
    expect(noWeight.status).toBe(400);
    expect((await noWeight.json<{ error: string }>()).error).toMatch(/Peso/);
    const badFat = await api("/api/salud/body/2026-12-03", { method: "PUT", body: JSON.stringify({ weight: 80, fat: 90 }) });
    expect((await badFat.json<{ error: string }>()).error).toBe("Grasa corporal: máximo 70.");
    expect((await api("/api/salud/body/ayer", { method: "PUT", body: JSON.stringify({ weight: 80 }) })).status).toBe(400);
  });
});

describe("Apple Health token", () => {
  it("reports existence, rotates, and the old token stops working", async () => {
    const { api } = await login("tok");
    expect(await (await api("/api/salud/token")).json()).toEqual({ exists: false, createdAt: null });
    const first = await newToken(api);
    expect(first).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const status = await (await api("/api/salud/token")).json<Record<string, unknown>>();
    expect(status.exists).toBe(true);
    expect(status).not.toHaveProperty("token");
    const stored = await env.DB.prepare("SELECT token_hash FROM health_tokens WHERE token_hash = ?").bind(first).first();
    expect(stored).toBeNull(); // only the hash is stored

    expect((await ingest(first, payload())).status).toBe(200);
    const second = await newToken(api);
    expect(second).not.toBe(first);
    expect((await ingest(first, payload())).status).toBe(401);
    expect((await ingest(second, payload())).status).toBe(200);
  });
});

describe("Health Auto Export ingest", () => {
  it("maps a multi-metric payload to health_daily rows on the local day", async () => {
    const { api, userId } = await login("ing");
    const res = await ingest(await newToken(api), payload());
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, saved: 9, skipped: 0 });

    const { rows, stepsGoal } = await daily(api);
    expect(stepsGoal).toBe(8000);
    const get = (date: string, metric: string) => rows.find((r) => r.date === date && r.metric === metric);
    expect(get("2026-12-01", "step_count")).toMatchObject({ value: 9123, unit: "pasos" });
    expect(get("2026-12-02", "step_count")?.value).toBe(4500);
    expect(get("2026-12-01", "active_energy")?.value).toBeCloseTo(500, 0);
    expect(get("2026-12-01", "resting_heart_rate")?.value).toBe(58);
    expect(get("2026-12-01", "heart_rate_variability")?.value).toBe(44.5);
    expect(get("2026-12-01", "walking_running_distance")).toMatchObject({ value: 6.8, unit: "km" });
    expect(get("2026-12-01", "sleep_analysis")).toMatchObject({ value: 7.25, unit: "h" });
    expect(get("2026-12-02", "sleep_analysis")).toBeUndefined();
    expect(rows.some((r) => r.metric === "heart_rate")).toBe(false);
    const src = await env.DB.prepare("SELECT DISTINCT source FROM health_daily WHERE user_id = ?").bind(userId).all();
    expect(src.results).toEqual([{ source: "health-auto-export" }]);
  });

  it("re-ingesting the same day updates instead of duplicating", async () => {
    const { api, userId } = await login("ing");
    const token = await newToken(api);
    await ingest(token, payload(5000));
    await ingest(token, payload(11_000));
    const n = await env.DB.prepare("SELECT count(*) AS n FROM health_daily WHERE user_id = ? AND date = '2026-12-01' AND metric = 'step_count'").bind(userId).first<{ n: number }>();
    expect(n!.n).toBe(1);
    expect((await daily(api)).rows.find((r) => r.date === "2026-12-01" && r.metric === "step_count")?.value).toBe(11_000);
  });

  it("preserves stored daily totals when incoming groups conflict or dates are impossible", async () => {
    const { api, userId } = await login("health-conflict");
    const other = await login("health-conflict-other");
    const token = await newToken(api);
    expect((await ingest(token, payload(5000))).status).toBe(200);
    const before = (await env.DB.prepare("SELECT * FROM health_daily WHERE user_id=? AND date='2026-12-01' AND metric='step_count'").bind(userId).all()).results;
    const res = await ingest(token, { data: { metrics: [
      { name: "step_count", units: "count", data: [
        { date: "2026-12-01 00:00:00 -0300", qty: 3000 },
        { date: "2026-12-01 00:00:00 -0300", qty: 4000 },
        { date: "2026-02-30", qty: 200 },
        { date: "2026-12-03 00:00:00 -0300", qty: 0 },
        { date: "2026-12-03T03:00:00Z", qty: 0 },
      ] },
    ] } });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ saved: 1, skipped: 4 });
    expect((await env.DB.prepare("SELECT * FROM health_daily WHERE user_id=? AND date='2026-12-01' AND metric='step_count'").bind(userId).all()).results).toEqual(before);
    expect((await daily(api)).rows.find((r) => r.date === "2026-12-03" && r.metric === "step_count")?.value).toBe(0);
    expect((await daily(other.api)).rows).toEqual([]);
    expect((await api("/api/salud/body/2026-02-30", { method: "PUT", body: JSON.stringify({ weight: 80 }) })).status).toBe(400);
    expect((await api("/api/salud/daily?from=2026-02-30&to=2026-03-10")).status).toBe(400);
  });

  it("weight from Health only fills days without a weigh-in", async () => {
    const { api } = await login("ing");
    await api("/api/salud/body/2026-12-01", { method: "PUT", body: JSON.stringify({ weight: 80, fat: 17 }) });
    await ingest(await newToken(api), payload());
    const { bodies } = await (await api("/api/salud/body")).json<{ bodies: { date: string; weight: number; fat: number | null }[] }>();
    expect(bodies.find((b) => b.date === "2026-12-01")).toMatchObject({ weight: 80, fat: 17 });
    expect(bodies.find((b) => b.date === "2026-12-02")?.weight).toBe(82.1);
  });

  it("updates only proven synchronized weigh-ins and rejects stale or contradictory observations", async () => {
    const { api, userId } = await login("weight-order");
    const other = await login("weight-order-other");
    const token = await newToken(api);
    const date = "2026-12-03";
    const send = async (stamp: string, qty: number) => {
      const res = await ingest(token, { data: { metrics: [{ name: "weight_body_mass", units: "kg", data: [{ date: stamp, qty }] }] } });
      expect(res.status).toBe(200);
      return res.json<{ saved: number; skipped: number }>();
    };
    const weight = async () => env.DB.prepare("SELECT weight,health_observed_at FROM body_measurements WHERE user_id=? AND date=?").bind(userId,date).first();
    const sync = async () => (await daily(api)).rows.find((r) => r.date === date && r.metric === "weight_body_mass")?.value;
    const at = (time: string) => date + " " + time + " -0300";
    expect(await send(at("08:00:00"), 82)).toMatchObject({ saved: 1 });
    expect(await send(at("10:00:00"), 81)).toMatchObject({ saved: 1 });
    const latest = { weight: 81, health_observed_at: Date.parse(date+"T13:00:00Z") };
    expect(await weight()).toEqual(latest);
    for (const [stamp, kg] of [[at("09:00:00"), 83], [at("10:00:00"), 85], [date, 90], [at("10:00:00"), 81]] as const) {
      expect(await send(stamp, kg)).toMatchObject({ saved: 0, skipped: 1 });
      expect(await weight()).toEqual(latest);
      expect(await sync()).toBe(81);
    }
    expect((await api(`/api/salud/body/${date}`, { method: "PUT", body: JSON.stringify({ weight: 80, fat: 17 }) })).status).toBe(200);
    expect(await send(at("11:00:00"), 79)).toMatchObject({ saved: 1 });
    expect(await weight()).toEqual({ weight: 80, health_observed_at: null });
    expect(await sync()).toBe(79);
    expect((await api(`/api/salud/body/${date}`, { method: "DELETE" })).status).toBe(200);
    expect(await send(at("12:00:00"), 78)).toMatchObject({ saved: 1 });
    expect(await weight()).toBeNull();
    expect(await sync()).toBe(78);
    expect((await daily(other.api)).rows).toEqual([]);
  });

  it("keeps unknown legacy weights and date-only weigh-ins without guessing provenance", async () => {
    const { api, userId } = await login("weight-legacy");
    await env.DB.prepare("INSERT INTO body_measurements(id,user_id,date,weight) VALUES (?,?,?,?)").bind(crypto.randomUUID(),userId,"2026-12-01",80).run();
    const token = await newToken(api);
    const send = (data: { date: string; qty: number }[]) => ingest(token, { data: { metrics: [{ name: "weight_body_mass", units: "kg", data }] } });
    expect((await send([{ date: "2026-12-01 08:00:00 -0300", qty: 81 }, { date: "2026-12-02", qty: 82 }])).status).toBe(200);
    expect((await send([{ date: "2026-12-02 08:00:00 -0300", qty: 83 }])).status).toBe(200);
    expect((await env.DB.prepare("SELECT date,weight,health_observed_at FROM body_measurements WHERE user_id=? ORDER BY date").bind(userId).all()).results).toEqual([
      { date: "2026-12-01", weight: 80, health_observed_at: null },
      { date: "2026-12-02", weight: 82, health_observed_at: null },
    ]);
  });

  it("returns 401 without or with a bad token", async () => {
    expect((await ingest(null, payload())).status).toBe(401);
    expect((await ingest("not-a-real-token", payload())).status).toBe(401);
  });

  it("returns 413 above 2 MB", async () => {
    const { api } = await login("ing");
    const big = JSON.stringify({ data: { metrics: [{ name: "step_count", units: "count", data: [{ date: "2026-12-01 00:00:00 -0300", qty: 1, pad: "x".repeat(2.1 * 1024 * 1024) }] }] } });
    expect((await ingest(await newToken(api), big)).status).toBe(413);
  });

  it("handles more rows than fit in one D1 statement", async () => {
    const { api, userId } = await login("ing");
    const days = Array.from({ length: 120 }, (_, i) => ({ date: `${new Date(Date.UTC(2026, 7, 1 + i)).toISOString().slice(0, 10)} 00:00:00 -0300`, qty: 1000 + i }));
    const res = await ingest(await newToken(api), { data: { metrics: [{ name: "step_count", units: "count", data: days }, { name: "resting_heart_rate", units: "count/min", data: days.map((d) => ({ ...d, qty: 60 })) }] } });
    expect(res.status).toBe(200);
    const n = await env.DB.prepare("SELECT count(*) AS n FROM health_daily WHERE user_id = ?").bind(userId).first<{ n: number }>();
    expect(n!.n).toBe(240);
  });

  it("rejects a non-JSON body with a Spanish message", async () => {
    const { api } = await login("ing");
    const res = await ingest(await newToken(api), "steps=10");
    expect(res.status).toBe(400);
    expect((await res.json<{ error: string }>()).error).toMatch(/JSON/);
  });
});

describe("user isolation", () => {
  it("ingest lands on the token owner and reads only see your own data", async () => {
    const a = await login("iso");
    const b = await login("iso");
    const tokenB = await newToken(b.api);
    await a.api("/api/salud/body/2026-12-05", { method: "PUT", body: JSON.stringify({ weight: 70 }) });
    await ingest(tokenB, payload());

    expect((await daily(a.api)).rows).toEqual([]);
    expect((await daily(b.api)).rows.length).toBe(9);
    const owners = await env.DB.prepare("SELECT DISTINCT user_id FROM health_daily WHERE user_id IN (?, ?)").bind(a.userId, b.userId).all();
    expect(owners.results).toEqual([{ user_id: b.userId }]);

    const bBodies = await (await b.api("/api/salud/body")).json<{ bodies: { date: string }[] }>();
    expect(bBodies.bodies.map((x) => x.date)).not.toContain("2026-12-05");
    expect((await b.api("/api/salud/body/2026-12-05", { method: "DELETE" })).status).toBe(404);
    expect((await (await a.api("/api/salud/body")).json<{ bodies: unknown[] }>()).bodies).toHaveLength(1);
  });

  it("caps the daily range at 400 days", async () => {
    const { api } = await login("iso");
    const res = await api("/api/salud/daily?from=2025-01-01&to=2026-12-31");
    expect(res.status).toBe(400);
    expect((await res.json<{ error: string }>()).error).toMatch(/400 días/);
  });
});


it("combines manual and synchronized steps without double counting or treating missing as zero", async () => {
  const { api } = await login("steps-source");
  const other = await login("steps-source-other");
  const manual = (steps: number) => ({ method: "PUT", body: JSON.stringify({ adherence: null, steps, energy: null, sleep: null, recovery: null, notes: null }) });
  for (const [date, steps] of [["2026-12-01", 6000], ["2026-12-03", 7000], ["2026-12-04", 0]] as const) {
    expect((await api(`/api/dieta/day/${date}`, manual(steps))).status).toBe(200);
  }
  expect((await ingest(await newToken(api), payload(0))).status).toBe(200);
  const result = await daily(api, "2026-12-01", "2026-12-05");
  expect(result.rows.filter((r) => r.metric === "step_count").map((r) => ({ date: r.date, value: r.value, source: (r as Row & { source: string }).source }))).toEqual([
    { date: "2026-12-01", value: 0, source: "health" },
    { date: "2026-12-02", value: 4500, source: "health" },
    { date: "2026-12-03", value: 7000, source: "manual" },
    { date: "2026-12-04", value: 0, source: "manual" },
  ]);
  for (const row of result.rows.filter((r) => r.metric === "step_count")) {
    const home = await (await api(`/api/inicio/today?date=${row.date}`)).json<{ steps: { value: number; source: string } }>();
    expect(home.steps).toMatchObject({ value: row.value, source: (row as Row & { source: string }).source });
  }
  expect((await daily(other.api)).rows).toEqual([]);
});

it("does not count Coach revision-trigger writes as synchronized health rows",async()=>{
  const {api,userId}=await login("health-coach");
  const token=await newToken(api);
  const revision=await beginContext(env.DB,userId);
  const res=await ingest(token,payload());
  expect(res.status).toBe(200);
  expect(await res.json()).toMatchObject({ok:true,saved:9,skipped:0});
  expect(await contextRevision(env.DB,userId)).not.toBe(revision);
});
