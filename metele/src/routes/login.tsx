import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { api } from "../api";
import { Button, Card, Field, Status, Wordmark } from "../ui";

const ERRORS: Record<string, string> = {
  flujo: "No se pudo completar el ingreso. Probá de nuevo.",
  google: "Google no confirmó el ingreso. Probá de nuevo.",
  email: "Tu cuenta de Google no tiene un email verificado.",
  invitacion: "Todavía no tenés invitación para metele.",
  sesion: "Tu sesión venció. Volvé a entrar con Google.",
  cuenta: "Ese email ya está asociado a otra cuenta de Google.",
};

export function Login() {
  const [config, setConfig] = useState<{ google: boolean; devLogin: boolean } | null>(null);
  const code = useSearchParams()[0].get("error");
  const [error, setError] = useState(code ? (ERRORS[code] ?? ERRORS.flujo!) : null);
  const navigate = useNavigate();
  useEffect(() => { api<{ google: boolean; devLogin: boolean }>("/auth/config").then(setConfig, (e) => setError(e.message)); }, []);

  return (
    <main className="mx-auto grid min-h-dvh max-w-sm content-center gap-6 px-4">
      <div className="grid justify-items-center gap-1 text-center">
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
      <p className="text-center text-sm text-soft">
        <Link className="underline hover:text-ink" to="/privacidad">Política de privacidad</Link>
      </p>
    </main>
  );
}
