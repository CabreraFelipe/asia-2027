import { createContext, type ReactNode, type RefObject, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useNavigation, useNavigationType } from "react-router";
import { useConfirmDialog } from "./confirm-dialog";
import { AppIcon } from "./icons";
import { knownDelta, observeVisit, sectionParent, type Trail } from "../shared/navigation-history";

type Protection = "dirty" | "busy" | null;
type Register = (id: string, value: Protection) => () => void;
const ProtectionContext = createContext<Register | null>(null);

// Explicit guards for stateful editors, saves and operations. Applies to app
// arrow actions only; existing submit/cancel flows retain their own behavior.
export function useArrowProtection(value: Protection) {
  const register = useContext(ProtectionContext);
  const id = useId();
  useLayoutEffect(() => register?.(id, value), [register, id, value]);
}

// Uncontrolled form fields (e.g. food/plan inputs) are guarded even if the
// section has no dedicated React editor state. Never capture or store values.
function hasUnsavedForm(main: HTMLElement | null): boolean {
  if (!main) return false;
  for (const input of main.querySelectorAll<HTMLInputElement>("form input")) {
    if (input.disabled || input.readOnly || ["submit", "button", "reset", "hidden", "search"].includes(input.type)) continue;
    if (input.type === "file") { if (input.files?.length) return true; }
    else if (input.type === "checkbox" || input.type === "radio") { if (input.checked !== input.defaultChecked) return true; }
    else if (input.value !== input.defaultValue) return true;
  }
  for (const input of main.querySelectorAll<HTMLTextAreaElement>("form textarea")) {
    if (!input.disabled && !input.readOnly && input.value !== input.defaultValue) return true;
  }
  for (const input of main.querySelectorAll<HTMLSelectElement>("form select")) {
    if (input.disabled) continue;
    const options = Array.from(input.options);
    const defaults = options.filter(o => o.defaultSelected);
    if (input.multiple) {
      if (options.some(o => o.selected !== o.defaultSelected)) return true;
    } else {
      const expected = defaults.at(-1) ?? options.find(o => !o.disabled);
      if (expected && input.selectedOptions[0] !== expected) return true;
    }
  }
  return false;
}

export function AccountNavigation({ children, mainRef }: { children: ReactNode; mainRef: RefObject<HTMLElement | null> }) {
  const location = useLocation(), action = useNavigationType(), navigate = useNavigate(), navigation = useNavigation();
  const visit = { key: location.key, path: location.pathname + location.search + location.hash };
  const [trail, setTrail] = useState<Trail>(() => ({ visits: [visit], at: 0 }));
  const [guards, setGuards] = useState<Record<string, Exclude<Protection, null>>>({});
  const [working, setWorking] = useState(false);
  const pending = useRef(false), current = useRef(location.key);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { requestConfirm, confirmation } = useConfirmDialog();
  const register = useCallback<Register>((id, value) => {
    if (value) setGuards(previous => previous[id] === value ? previous : { ...previous, [id]: value });
    return () => setGuards(previous => {
      if (!(id in previous)) return previous;
      const next = { ...previous }; delete next[id]; return next;
    });
  }, []);
  const release = useCallback(() => {
    if (timeout.current !== null) clearTimeout(timeout.current);
    timeout.current = null;
    pending.current = false;
    setWorking(false);
  }, []);
  useLayoutEffect(() => {
    setTrail(previous => observeVisit(previous, { key: location.key, path: location.pathname + location.search + location.hash }, action));
    if (current.current !== location.key) { current.current = location.key; release(); }
  }, [location.key, location.pathname, location.search, location.hash, action, release]);
  useEffect(() => () => { if (timeout.current !== null) clearTimeout(timeout.current); }, []);
  const back = knownDelta(trail, -1), forward = knownDelta(trail, 1);
  const parent = sectionParent(location.pathname);
  const blocked = Object.values(guards).includes("busy");
  const disabled = blocked || working || navigation.state !== "idle";
  async function move(direction: -1 | 1) {
    const delta = direction === -1 ? back : forward;
    const fallback = direction === -1 ? parent : null;
    if (pending.current || disabled || (delta === null && !fallback)) return;
    pending.current = true;
    setWorking(true);
    const from = current.current;
    if (Object.values(guards).includes("dirty") || ((location.pathname === "/dieta" || location.pathname.startsWith("/dieta/") || location.pathname === "/importar") && hasUnsavedForm(mainRef.current))) {
      const ok = await requestConfirm({ title: "¿Salir sin guardar?", description: "Los cambios que no guardaste se van a perder.", confirmLabel: "Salir", tone: "danger" });
      if (!ok || current.current !== from) { release(); return; }
    }
    // Router POP commits asynchronously; prevent two fast taps from traversing
    // a second entry, and recover if a navigation is interrupted.
    timeout.current = setTimeout(release, 2000);
    try {
      if (delta !== null) await navigate(delta);
      else if (fallback) await navigate(fallback, { replace: true });
    } catch { release(); }
  }
  const arrowClass = "grid size-11 shrink-0 place-items-center rounded-xl text-soft hover:bg-line hover:text-ink focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-30";
  return <ProtectionContext.Provider value={register}>
    {(back !== null || parent || forward !== null) && <nav aria-label="Navegación interna" className="mb-1 flex w-fit items-center gap-1">
      <button type="button" title={back === null && parent ? "Volver al apartado" : "Atrás"} aria-label="Atrás" className={arrowClass} disabled={disabled || (back === null && !parent)} onClick={() => void move(-1)}><AppIcon name="chevron-left" /></button>
      <button type="button" title="Adelante" aria-label="Adelante" className={arrowClass} disabled={disabled || forward === null} onClick={() => void move(1)}><AppIcon name="chevron-right" /></button>
    </nav>}
    {confirmation}
    {children}
  </ProtectionContext.Provider>;
}
