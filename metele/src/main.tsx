import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import "./styles.css";
import { History } from "./routes/history";
import { Import } from "./routes/import";
import { Login } from "./routes/login";
import { Shell, shellLoader } from "./routes/shell";

const router = createBrowserRouter([
  { path: "/entrar", element: <Login /> },
  {
    path: "/",
    element: <Shell />,
    loader: shellLoader,
    hydrateFallbackElement: <p className="p-6 text-soft">Cargando…</p>,
    children: [
      { index: true, element: <History /> },
      { path: "importar", element: <Import /> },
    ],
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
