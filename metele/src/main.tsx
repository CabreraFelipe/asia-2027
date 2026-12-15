import "./zod-jitless"; // must stay first: runs before any module builds a schema
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import "./styles.css";
import { routes as dieta } from "./modules/dieta/routes";
import { routes as gym } from "./modules/gym/routes";
import { routes as inicio } from "./modules/inicio/routes";
import { routes as progreso } from "./modules/progreso/routes";
import { routes as salud } from "./modules/salud/routes";
import { History } from "./routes/history";
import { Import } from "./routes/import";
import { Login } from "./routes/login";
import { Privacy } from "./routes/privacy";
import { Profile } from "./routes/profile";
import { Shell, shellLoader } from "./routes/shell";
import { registerUpdates, UpdateNotice } from "./updates";

const router = createBrowserRouter([
  { path: "/entrar", element: <Login /> },
  { path: "/privacidad", element: <Privacy /> },
  {
    path: "/",
    id: "account-shell",
    element: <Shell />,
    loader: shellLoader,
    hydrateFallbackElement: <p className="p-6 text-soft">Cargando…</p>,
    children: [
      ...inicio,
      { path: "perfil", element: <Profile /> },
      { path: "dieta", children: dieta },
      { path: "gym", children: gym },
      { path: "salud", children: salud },
      { path: "progreso", children: progreso },
      { path: "historial", element: <History /> },
      { path: "importar", element: <Import /> },
    ],
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <UpdateNotice />
    <RouterProvider router={router} />
  </StrictMode>,
);

// Dev skips it: a cached shell would hide Vite's hot reload.
if (import.meta.env.PROD) void registerUpdates();
