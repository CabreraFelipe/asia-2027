import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

const source = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
const origin = "https://metele.test";
type Event = { request?: { url: string; method: string; mode: string }; respondWith?: (response: Promise<Response>) => void; waitUntil?: (promise: Promise<unknown>) => void };
function setup() {
  const handlers = new Map<string, (event: Event) => void>();
  const put = vi.fn(async () => {});
  const match = vi.fn(async (): Promise<Response | undefined> => undefined);
  const keys = vi.fn(async () => ["unrelated", "metele-v1", "metele-static:old", "metele-static:__METELE_BUILD__"]);
  const remove = vi.fn(async () => true);
  const open = vi.fn(async () => ({ put, match }));
  const claim = vi.fn(async () => {});
  const network = vi.fn(async (..._args: unknown[]) => new Response("asset", { headers: { "content-type": "text/javascript" } }));
  runInNewContext(source, {
    URL, Response, fetch: network,
    caches: { keys, delete: remove, open },
    self: { location: { origin }, clients: { claim }, addEventListener: (name: string, handler: (event: Event) => void) => handlers.set(name, handler) },
  });
  const request = (path: string, method = "GET", mode = "cors") => {
    let response: Promise<Response> | undefined;
    handlers.get("fetch")!({ request: { url: new URL(path, origin).href, method, mode }, respondWith: (value) => { response = value; } });
    return response;
  };
  return { handlers, request, put, match, remove, open, claim, network };
}
describe("safe app updates and public cache", () => {
  it("does not force activation and removes only its own previous caches", async () => {
    const s = setup();
    expect(s.handlers.has("install")).toBe(false);
    expect(s.handlers.has("message")).toBe(false);
    let task: Promise<unknown> | undefined;
    s.handlers.get("activate")!({ waitUntil: (promise) => { task = promise; } });
    await task;
    expect(s.remove.mock.calls).toEqual([["metele-v1"], ["metele-static:old"]]);
    expect(s.claim).toHaveBeenCalledOnce();
  });
  it("never intercepts private API calls, writes, other origins or unversioned icons", () => {
    const s = setup();
    for (const path of ["/api", "/api/me", "/api/photos/x", "/icons/icon-192.png", "/manifest.webmanifest", "/assets/index-abcdefgh.js?x=1", "https://other.test/assets/index-abcdefgh.js"]) expect(s.request(path)).toBeUndefined();
    expect(s.request("/assets/index-abcdefgh.js", "POST")).toBeUndefined();
    expect(s.open).not.toHaveBeenCalled();
    expect(s.network).not.toHaveBeenCalled();
  });
  it("serves online HTML without caching it and leaves server errors intact", async () => {
    const s = setup();
    s.network.mockResolvedValueOnce(new Response("server unavailable", { status: 503 }));
    const res = await s.request("/gym/entrenar", "GET", "navigate");
    expect(res?.status).toBe(503);
    expect(await res?.text()).toBe("server unavailable");
    expect(s.network.mock.calls[0]?.[1]).toEqual({ cache: "no-store" });
    expect(s.open).not.toHaveBeenCalled();
  });
  it("shows a generic offline page rather than a previous account's HTML", async () => {
    const s = setup();
    s.network.mockRejectedValueOnce(new Error("offline"));
    const res = await s.request("/gym/entrenar", "GET", "navigate");
    expect(res?.status).toBe(503);
    expect(res?.headers.get("cache-control")).toBe("no-store");
    expect(await res?.text()).toContain("Estás sin conexión");
    expect(s.open).not.toHaveBeenCalled();
  });
  it("caches a valid fingerprinted asset, then reads it without network", async () => {
    const s = setup();
    const path = "/assets/index-abcdefgh.js";
    expect((await s.request(path))?.status).toBe(200);
    expect(s.put).toHaveBeenCalledOnce();
    s.match.mockResolvedValueOnce(new Response("cached"));
    expect(await (await s.request(path))?.text()).toBe("cached");
    expect(s.network).toHaveBeenCalledOnce();
  });
  it("does not cache errors, fallback HTML or private responses", async () => {
    const s = setup();
    for (const response of [
      new Response("error", { status: 503, headers: { "content-type": "text/javascript" } }),
      new Response("<html>", { headers: { "content-type": "text/html" } }),
      new Response("private", { headers: { "content-type": "text/javascript", "cache-control": "private, no-store" } }),
    ]) {
      s.network.mockResolvedValueOnce(response);
      await s.request("/assets/index-abcdefgh.js");
    }
    expect(s.put).not.toHaveBeenCalled();
  });
  it("still serves the network when cache storage is unavailable", async () => {
    const s = setup();
    s.open.mockRejectedValueOnce(new Error("quota"));
    expect(await (await s.request("/assets/index-abcdefgh.js"))?.text()).toBe("asset");
  });
});
