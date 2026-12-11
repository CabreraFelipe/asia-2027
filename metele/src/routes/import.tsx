import { useState } from "react";
import { useNavigate } from "react-router";
import { BackupError, decryptBackup, sha256Hex } from "../../shared/backup-crypto";
import { mapPayload } from "../../shared/legacy-map";
import { api } from "../api";
import { Button, Card, Field, Status } from "../ui";

type Preview = ReturnType<typeof mapPayload> & { fileSha256: string };
const LABELS: Record<string, string> = { bodyDays: "Pesajes", workoutSessions: "Entrenamientos", gymSessions: "Sesiones PRO", workoutSets: "Series" };

export function Import() {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [state, setState] = useState<{ busy?: string; error?: string; done?: Record<string, number>; already?: boolean }>({});
  const navigate = useNavigate();

  return (
    <>
      <h1 className="text-3xl font-extrabold">Importar mi respaldo</h1>
      <Card>
        <p className="mb-4 text-soft">
          Usá el archivo de <strong className="text-ink">Respaldo integral cifrado</strong> de Asia 2027 y su frase. El archivo se abre en este
          dispositivo: la frase no se envía a ningún lado.
        </p>
        <form
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            const file = form.get("file") as File | null;
            const pass = String(form.get("pass") ?? "");
            if (!file?.size) return setState({ error: "Elegí el archivo del respaldo." });
            setPreview(null);
            setState({ busy: "Abriendo el respaldo… puede tardar unos segundos." });
            try {
              const text = await file.text();
              const payload = await decryptBackup(text, pass);
              setPreview({ ...mapPayload(payload), fileSha256: await sha256Hex(text) });
              setState({});
            } catch (err) {
              setState({ error: err instanceof BackupError ? err.message : "No pudimos leer el respaldo." });
            }
          }}
        >
          <Field label="Archivo del respaldo (.json)" id="file" name="file" type="file" accept=".json,application/json" />
          <Field label="Frase del respaldo" id="pass" name="pass" type="password" autoComplete="off" minLength={12} required />
          <Button type="submit" disabled={Boolean(state.busy)}>Revisar contenido</Button>
        </form>
      </Card>

      {preview && !state.done && (
        <Card title="Esto es lo que se va a importar">
          <dl data-testid="preview" className="mb-4 grid grid-cols-2 gap-3">
            {Object.entries(preview.counts).map(([k, v]) => (
              <div key={k} className="rounded-xl bg-night p-3">
                <dt className="text-sm text-soft">{LABELS[k] ?? k}</dt>
                <dd className="text-2xl font-extrabold tabular-nums" data-count={k}>{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mb-4 text-sm text-soft">Si ya tenés un día o entrenamiento cargado, se conserva el tuyo. Podés repetir la importación sin duplicar nada.</p>
          <Button
            disabled={Boolean(state.busy)}
            onClick={async () => {
              setState({ busy: "Guardando…" });
              try {
                const r = await api<{ already: boolean; counts: Record<string, number> }>("/import", {
                  method: "POST",
                  body: JSON.stringify({ format: "asia84-portable-v1", fileSha256: preview.fileSha256, bodies: preview.bodies, workouts: preview.workouts }),
                });
                setState({ done: r.counts, already: r.already });
              } catch (err) {
                setState({ error: (err as Error).message });
              }
            }}
          >
            Confirmar e importar
          </Button>
        </Card>
      )}

      {state.done && (
        <Card title={state.already ? "Este respaldo ya estaba importado" : "Listo, importado"}>
          <p className="mb-4 text-soft">
            {state.already ? "No se cambió nada." : `${state.done.bodyDays} pesajes y ${(state.done.workoutSessions ?? 0) + (state.done.gymSessions ?? 0)} entrenamientos nuevos.`}
          </p>
          <Button onClick={() => navigate("/")}>Ver mi historial</Button>
        </Card>
      )}
      {state.busy && <Status>{state.busy}</Status>}
      {state.error && <Status tone="error">{state.error}</Status>}
    </>
  );
}
