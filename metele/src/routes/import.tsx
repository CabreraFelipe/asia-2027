import { useState } from "react";
import { useNavigate } from "react-router";
import { BackupError, decryptBackup, plainCopy, sha256Hex } from "../../shared/backup-crypto";
import { mapFullPayload } from "../../shared/legacy-map";
import { useAccountApi } from "../account";
import { Button, Card, Field, Status } from "../ui";

type Preview = ReturnType<typeof mapFullPayload> & { fileSha256: string };
const LABELS: Record<string, string> = {
  bodyDays: "Pesajes", dietDays: "Días de dieta", foodEntries: "Alimentos registrados", workoutSessions: "Entrenamientos",
  gymSessions: "Sesiones PRO", workoutSets: "Series", routines: "Rutinas propias", photos: "Fotos",
  recipes: "Recetas", favorites: "Favoritos", journalEntries: "Notas del diario", goals: "Metas",
};

export function Import() {
  const api = useAccountApi();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [state, setState] = useState<{ busy?: string; error?: string; done?: Record<string, number>; already?: boolean }>({});
  const navigate = useNavigate();

  return (
    <>
      <h1 className="text-3xl font-extrabold">Importar mi respaldo</h1>
      <Card>
        <p className="mb-4 text-soft">
          Usá el <strong className="text-ink">Respaldo integral cifrado</strong> de Asia 2027 con su frase, o la <strong className="text-ink">Copia</strong>{" "}
          simple (esa no lleva frase). El archivo se abre en este dispositivo: la frase no se envía a ningún lado.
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
              const payload = plainCopy(text) ?? (await decryptBackup(text, pass));
              setPreview({ ...mapFullPayload(payload), fileSha256: await sha256Hex(text) });
              setState({});
            } catch (err) {
              setState({ error: err instanceof BackupError ? err.message : "No pudimos leer el respaldo." });
            }
          }}
        >
          <Field label="Archivo del respaldo (.json)" id="file" name="file" type="file" accept=".json,application/json" />
          <Field label="Frase del respaldo (solo si está cifrado)" id="pass" name="pass" type="password" autoComplete="off" />
          <Button type="submit" disabled={Boolean(state.busy)}>Revisar contenido</Button>
        </form>
      </Card>

      {preview && !state.done && (
        <Card title="Esto es lo que se va a importar">
          <dl data-testid="preview" className="mb-4 grid grid-cols-2 gap-3">
            {Object.entries(preview.counts).filter(([k]) => LABELS[k]).map(([k, v]) => (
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
              try {
                // Photos first: each upload is idempotent, so a retry after a failure never duplicates them.
                for (const [i, photo] of preview.photos.entries()) {
                  setState({ busy: `Subiendo fotos ${i + 1} de ${preview.photos.length}…` });
                  await api("/photos", { method: "POST", body: JSON.stringify(photo) });
                }
                setState({ busy: "Guardando tus registros…" });
                const r = await api<{ already: boolean; counts: Record<string, number> }>("/import", {
                  method: "POST",
                  body: JSON.stringify({ format: "asia84-portable-v1", fileSha256: preview.fileSha256, ...preview.request }),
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
          <Button onClick={() => navigate("/historial")}>Ver mi historial</Button>
        </Card>
      )}
      {state.busy && <Status>{state.busy}</Status>}
      {state.error && <Status tone="error">{state.error}</Status>}
    </>
  );
}
