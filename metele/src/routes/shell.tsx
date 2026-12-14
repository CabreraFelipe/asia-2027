import { NavLink, Outlet, redirect } from "react-router";
import { ApiError, api } from "../api";
import { Wordmark } from "../ui";

export async function shellLoader() {
  try {
    return await api<{ userId: string }>("/me");
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) throw redirect("/entrar");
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
  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-4 pb-24 pt-[max(1rem,env(safe-area-inset-top))]">
      <header className="flex min-w-0 items-center justify-between gap-2 py-3">
        <div className="min-w-0 flex-1"><Wordmark /></div>
        <div className="flex shrink-0 items-center gap-1">
        <NavLink to="/historial" className={({ isActive }) => `min-h-11 px-2 py-3 text-sm ${isActive ? "text-accent" : "text-soft hover:text-ink"}`}>Historial</NavLink>
        <NavLink to="/importar" className={({ isActive }) => `min-h-11 px-2 py-3 text-sm ${isActive ? "text-accent" : "text-soft hover:text-ink"}`}>Importar</NavLink>
        <button
          type="button"
          className="min-h-11 px-2 text-sm text-soft hover:text-ink"
          onClick={async () => { await api("/auth/logout", { method: "POST" }); localStorage.removeItem("metele-gym-draft"); location.assign("/entrar"); }}
        >
          Salir
        </button>
        </div>
      </header>
      <main className="grid min-w-0 gap-4">
        <Outlet />
      </main>
      <nav aria-label="Secciones" className="fixed inset-x-0 bottom-0 border-t border-line bg-night/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <ul className="mx-auto flex max-w-3xl justify-around">
          {tabs.map((t) => (
            <li key={t.to}>
              <NavLink to={t.to} end={t.end} className={({ isActive }) => `block min-h-11 px-2 py-3 text-sm font-bold sm:px-4 ${isActive ? "text-accent" : "text-soft"}`}>
                {t.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
