// Only committed locations of the current signed-in shell. Never infer browser
// history from document.referrer, history.length or information from another account.
export type Visit = { key: string; path: string };
export type Trail = { visits: Visit[]; at: number };
export type Transition = "POP" | "PUSH" | "REPLACE";
const limit = 64;
export function observeVisit(trail: Trail, visit: Visit, action: Transition): Trail {
  const current = trail.visits[trail.at];
  if (current?.key === visit.key && current.path === visit.path) return trail;
  if (!current) return { visits: [visit], at: 0 };
  if (action === "POP") {
    const at = trail.visits.findIndex(v => v.key === visit.key && v.path === visit.path);
    return at >= 0 ? { visits: trail.visits, at } : { visits: [visit], at: 0 };
  }
  if (action === "REPLACE") return { visits: trail.visits.map((v, i) => i === trail.at ? visit : v), at: trail.at };
  const visits = [...trail.visits.slice(0, trail.at + 1), visit].slice(-limit);
  return { visits, at: visits.length - 1 };
}
export function knownDelta(trail: Trail, direction: -1 | 1): number | null {
  const current = trail.visits[trail.at];
  if (!current) return null;
  for (let i = trail.at + direction; i >= 0 && i < trail.visits.length; i += direction) {
    if (trail.visits[i]?.path !== current.path) return i - trail.at;
  }
  return null;
}
// A direct link has no confirmed prior visit; use its actual section instead.
export function sectionParent(path: string): string | null {
  const clean = path.replace(/\/+$/, "") || "/";
  if (clean === "/gym/rutina/nueva") return "/gym/rutinas";
  const edit = clean.match(/^\/gym\/rutina\/([^/]+)\/editar$/);
  if (edit) return "/gym/rutina/" + edit[1];
  if (/^\/gym\/rutina\/[^/]+$/.test(clean)) return "/gym/rutinas";
  if (/^\/gym\/historial\/[^/]+$/.test(clean)) return "/gym/historial";
  if (/^\/gym\/(rutinas|planificacion|entrenar|historial|ejercicios|discos|resumen\/[^/]+)$/.test(clean)) return "/gym";
  if (clean === "/dieta/meta" || clean === "/dieta/planes") return "/dieta";
  if (clean === "/perfil" || clean === "/historial" || clean === "/importar") return "/";
  return null;
}
