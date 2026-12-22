import { describe, expect, it } from "vitest";
import { knownDelta, observeVisit, sectionParent, type Trail } from "./navigation-history";

const start = (): Trail => ({ visits: [{ key: "a", path: "/gym" }], at: 0 });
describe("account-local navigation history", () => {
  it("tracks confirmed pushes and known POPs, preserving forward", () => {
    let trail = observeVisit(start(), { key: "b", path: "/gym/rutinas" }, "PUSH");
    trail = observeVisit(trail, { key: "c", path: "/gym/rutina/123" }, "PUSH");
    expect(knownDelta(trail, -1)).toBe(-1);
    expect(knownDelta(trail, 1)).toBeNull();
    trail = observeVisit(trail, { key: "b", path: "/gym/rutinas" }, "POP");
    expect(knownDelta(trail, -1)).toBe(-1);
    expect(knownDelta(trail, 1)).toBe(1);
    trail = observeVisit(trail, { key: "d", path: "/salud" }, "PUSH");
    expect(knownDelta(trail, 1)).toBeNull();
    expect(trail.visits.map(v => v.key)).toEqual(["a", "b", "d"]);
  });
  it("forgets unknown POPs and never guesses relative history", () => {
    const trail = observeVisit(start(), { key: "other", path: "/dieta" }, "POP");
    expect(knownDelta(trail, -1)).toBeNull();
    expect(knownDelta(trail, 1)).toBeNull();
  });
  it("handles replacement, idempotent observation and duplicate paths", () => {
    let trail = observeVisit(start(), { key: "b", path: "/gym" }, "PUSH");
    trail = observeVisit(trail, { key: "c", path: "/gym/rutinas" }, "PUSH");
    trail = observeVisit(trail, { key: "b", path: "/gym" }, "POP");
    expect(knownDelta(trail, -1)).toBeNull();
    expect(knownDelta(trail, 1)).toBe(1);
    trail = observeVisit(trail, { key: "d", path: "/salud" }, "REPLACE");
    expect(knownDelta(trail, -1)).toBe(-1);
    expect(knownDelta(trail, 1)).toBe(1);
    expect(observeVisit(trail, { key: "d", path: "/salud" }, "REPLACE")).toBe(trail);
  });
  it("uses only known internal parents on a direct entry", () => {
    expect(sectionParent("/gym/rutinas")).toBe("/gym");
    expect(sectionParent("/gym/planificacion")).toBe("/gym");
    expect(sectionParent("/gym/rutina/nueva")).toBe("/gym/rutinas");
    expect(sectionParent("/gym/rutina/abc/editar")).toBe("/gym/rutina/abc");
    expect(sectionParent("/gym/historial/abc")).toBe("/gym/historial");
    expect(sectionParent("/gym/entrenar")).toBe("/gym");
    expect(sectionParent("/dieta/meta")).toBe("/dieta");
    expect(sectionParent("/perfil")).toBe("/");
    for (const path of ["/gym", "/salud", "/entrar", "/gym/unknown", "/privacidad"]) expect(sectionParent(path)).toBeNull();
  });
});
