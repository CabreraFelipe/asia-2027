import { useSyncExternalStore } from "react";

let waiting = false;
const listeners = new Set<() => void>();
function setWaiting(value: boolean) {
  if (waiting === value) return;
  waiting = value;
  for (const listener of listeners) listener();
}
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const snapshot = () => waiting;

export async function registerUpdates() {
  if (!("serviceWorker" in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
    const inspect = () => setWaiting(Boolean(registration.waiting));
    const track = () => {
      const installing = registration.installing;
      if (installing) installing.addEventListener("statechange", inspect);
      inspect();
    };
    registration.addEventListener("updatefound", track);
    navigator.serviceWorker.addEventListener("controllerchange", inspect);
    track();
    let lastCheck = Date.now();
    const check = () => {
      if (document.visibilityState !== "visible" || Date.now() - lastCheck < 60_000) return;
      lastCheck = Date.now();
      void registration.update().catch(() => { /* Offline: check again next time. */ });
      inspect();
    };
    window.addEventListener("focus", check);
    window.addEventListener("online", check);
    document.addEventListener("visibilitychange", check);
  } catch { /* A blocked service worker does not prevent online use. */ }
}

export function UpdateNotice() {
  const ready = useSyncExternalStore(subscribe, snapshot);
  if (!ready) return null;
  return (
    <aside role="status" className="mx-auto max-w-3xl px-4 pt-3">
      <div className="rounded-xl border border-line bg-card p-3 text-sm">
        <p className="font-bold text-accent">¡Hay una nueva versión de metele.!</p>
        <p className="mt-1 text-soft">Terminá lo que estés haciendo y guardá tus cambios. Cuando quieras actualizar, cerrá todas las ventanas de la app y volvé a abrirla. No precisás reinstalarla.</p>
      </div>
    </aside>
  );
}
