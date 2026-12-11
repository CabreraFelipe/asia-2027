import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { api } from "../api";
import { Button, Card, Field, Status, Wordmark } from "../ui";

export function Login() {
  const [config, setConfig] = useState<{ google: boolean; devLogin: boolean } | null>(null);
  const [error, setError] = useState(useSearchParams()[0].get("error"));
  const navigate = useNavigate();
  useEffect(() => { api<{ google: boolean; devLogin: boolean }>("/auth/config").then(setConfig, (e) => setError(e.message)); }, []);

  return (
    <main className="mx-auto grid min-h-dvh max-w-sm content-center gap-6 px-4">
      <div className="grid gap-1 text-center">
        <Wordmark />
        <p className="text-soft">Por vos.</p>
      </div>
      <Card>
        <div className="grid gap-4">
          {config?.google && (
            <a href="/api/auth/google" className="grid min-h-11 place-items-center rounded-xl bg-accent font-bold text-night hover:bg-accent-hi">
              Entrar con Google
            </a>
          )}
          {config?.devLogin && (
            <form
              className="grid gap-3"
              onSubmit={async (e) => {
                e.preventDefault();
                const email = new FormData(e.currentTarget).get("email");
                try { await api("/auth/dev", { method: "POST", body: JSON.stringify({ email }) }); navigate("/"); }
                catch (err) { setError((err as Error).message); }
              }}
            >
              <Field label="Email (solo desarrollo)" id="email" name="email" type="email" required autoComplete="email" />
              <Button type="submit" variant="ghost">Entrar en modo desarrollo</Button>
            </form>
          )}
          {config && !config.google && !config.devLogin && <Status>El ingreso todavía no está habilitado.</Status>}
          {error && <Status tone="error">{error}</Status>}
        </div>
      </Card>
    </main>
  );
}
