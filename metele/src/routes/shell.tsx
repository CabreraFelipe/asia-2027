import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, redirect, useLocation, useRevalidator } from "react-router";
import { ACCOUNT_INVALIDATED, accountApi, useAccountId } from "../account";
import { ApiError, api } from "../api";
import { Status, Wordmark } from "../ui";
import { AccountNavigation } from "../account-navigation";

const ACCOUNT_MARKER = "metele-active-account";

export async function shellLoader() {
  try {
    return await api<{ userId: string }>("/me");
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) throw redirect(e.code === "session_revoked" ? "/entrar?error=invitacion" : "/entrar");
    throw e;
  }
}

const tabs = [
  { to: "/", label: "Inicio", end: true },
  { to: "/dieta", label: "Dieta" },
  { to: "/gym", label: "Gym" },
  { to: "/salud", label: "Salud" },
  { to: "/progreso", label: "Progreso" },
];

export function Shell() {
  const userId = useAccountId();
  const { revalidate } = useRevalidator();
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const previousRoute = useRef<{ userId: string; pathname: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  // Animate committed navigation, never the initial render or a change of account.
  useLayoutEffect(() => {
    const previous = previousRoute.current;
    previousRoute.current = { userId, pathname };
    const main = mainRef.current;
    if (!previous || previous.userId !== userId || previous.pathname === pathname || !main) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches || typeof main.animate !== "function") return;
    const style = getComputedStyle(main);
    const durationToken = style.getPropertyValue("--motion-fast").trim();
    const duration = Number.parseFloat(durationToken) * (durationToken.endsWith("ms") ? 1 : 1000);
    const easing = style.getPropertyValue("--motion-ease").trim() || "ease-out";
    const animation = main.animate([{ opacity: 0.88 }, { opacity: 1 }], {
      duration: Number.isFinite(duration) ? duration : 150,
      easing,
    });
    const reduce = () => { if (motion.matches) animation.cancel(); };
    motion.addEventListener?.("change", reduce);
    return () => {
      motion.removeEventListener?.("change", reduce);
      animation.cancel();
    };
  }, [userId, pathname]);

  useEffect(() => {
    try {
      if (localStorage.getItem(ACCOUNT_MARKER) !== userId) localStorage.setItem(ACCOUNT_MARKER, userId);
    } catch { /* session is verified by the server, not by local storage */ }
  }, [userId]);

  useEffect(() => {
    const verify = () => { if (document.visibilityState === "visible") void revalidate(); };
    const changed = (event: StorageEvent) => {
      if (event.key === ACCOUNT_MARKER && event.newValue !== userId) void revalidate();
    };
    const invalidated = (event: Event) => {
      if ((event as CustomEvent<string>).detail === userId) void revalidate();
    };
    window.addEventListener(ACCOUNT_INVALIDATED, invalidated);
    window.addEventListener("storage", changed);
    window.addEventListener("focus", verify);
    document.addEventListener("visibilitychange", verify);
    return () => {
      window.removeEventListener(ACCOUNT_INVALIDATED, invalidated);
      window.removeEventListener("storage", changed);
      window.removeEventListener("focus", verify);
      document.removeEventListener("visibilitychange", verify);
    };
  }, [revalidate, userId]);

  async function logout() {
    setLoggingOut(true);
    setError(null);
    try {
      await accountApi(userId, "/auth/logout", { method: "POST" });
      try { localStorage.removeItem(ACCOUNT_MARKER); } catch { /* optional signal */ }
      location.assign("/entrar");
    } catch (e) {
      if (e instanceof ApiError && (e.status === 401 || e.status === 409)) {
        void revalidate();
      }
      setError((e as Error).message);
      setLoggingOut(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-4 pb-24 pt-[max(1rem,env(safe-area-inset-top))]">
      <header className="flex min-w-0 items-center justify-between gap-2 py-3">
        <div className="min-w-0 flex-1">
          <Link to="/" aria-label="Ir a Inicio" className="inline-flex min-h-11 max-w-full items-center rounded-md focus-visible:outline-2 focus-visible:outline-accent"><Wordmark /></Link>
        </div>
        <div className="flex shrink-0 items-center gap-1">
        <NavLink to="/historial" className={({ isActive }) => `min-h-11 px-2 py-3 text-sm ${isActive ? "text-accent" : "text-soft hover:text-ink"}`}>Historial</NavLink>
        <NavLink to="/importar" className={({ isActive }) => `min-h-11 px-2 py-3 text-sm ${isActive ? "text-accent" : "text-soft hover:text-ink"}`}>Respaldos</NavLink>
        <button
          type="button"
          className="min-h-11 px-2 text-sm text-soft hover:text-ink"
          disabled={loggingOut}
          onClick={logout}
        >
          Salir
        </button>
        </div>
      </header>
      <AccountNavigation key={userId} mainRef={mainRef}>
        <main ref={mainRef} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
          {error && <Status tone="error">{error}</Status>}
          <Outlet key={userId} />
        </main>
      </AccountNavigation>
      <nav aria-label="Secciones" className="fixed inset-x-0 bottom-0 border-t border-line bg-night/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <ul className="mx-auto flex max-w-3xl justify-around">
          {tabs.map((t) => (
            <li key={t.to}>
              <NavLink to={t.to} end={t.end} className={({ isActive }) => `metele-tab block min-h-11 px-2 py-3 text-sm font-bold sm:px-4 ${isActive ? "text-accent" : "text-soft"}`}>
                {t.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
