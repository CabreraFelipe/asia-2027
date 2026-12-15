import { useState } from "react";
import { useNavigate } from "react-router";
import { BackupError, decryptBackup, plainCopy, sha256Hex } from "../../shared/backup-crypto";
import { fullImportRequest, validPhotoUpload } from "../../shared/import-schema";
import { mapFullPayload } from "../../shared/legacy-map";
import { useAccountApi } from "../account";
import { Button, Card, Field, Status } from "../ui";

type Preview = ReturnType<typeof mapFullPayload> & { fileSha256: string };
type ImportState = { busy?: string; error?: string; done?: Record<string, number>; already?: boolean; confirmedPhotos?: number; totalPhotos?: number; interrupted?: boolean };
const LABELS: Record<string, string> = {
  bodyDays: "Pesajes", dietDays: "Días de dieta", foodEntries: "Alimentos registrados", workoutSessions: "Entrenamientos",
  gymSessions: "Sesiones PRO", workoutSets: "Series", routines: "Rutinas propias", photos: "Fotos",
  recipes: "Recetas", favorites: "Favoritos", journalEntries: "Notas del diario", goals: "Metas",
};

export function Import() {
  const api = useAccountApi();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [state, setState] = useState<ImportState>({});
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
              const mapped = mapFullPayload(payload);
              if (mapped.omittedPhotos > 0) {
                throw new BackupError(`Hay ${mapped.omittedPhotos} entradas de fotos que no podemos recuperar. No se importó nada. Conservá el archivo original.`);
              }
              const fileSha256 = await sha256Hex(text);
              // Check the complete mapped backup before any photo or record is sent.
              const records = fullImportRequest.safeParse({ format: "asia84-portable-v1", fileSha256, ...mapped.request });
              if (!records.success) {
                const path = records.error.issues[0]?.path.join(".") || "registros";
                throw new BackupError(`El contenido del respaldo no es válido (${path}). No se importó nada. Conservá el archivo original.`);
              }
              const invalidPhoto = mapped.photos.findIndex((photo) => !validPhotoUpload.safeParse(photo).success);
              if (invalidPhoto !== -1) {
                throw new BackupError(`La foto ${invalidPhoto + 1} del respaldo no es válida. No se importó nada. Conservá el archivo original.`);
              }
              setPreview({ ...mapped, fileSha256 });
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
          <p className="mb-4 text-sm text-soft">Si ya tenés un día o entrenamiento cargado, se conserva el tuyo. Guardá el archivo original hasta comprobar tus datos. Si se corta la conexión, podés volver a elegir el mismo respaldo y reintentar.</p>
          {state.interrupted && (
            <div className="mb-4 rounded-xl bg-night p-3 text-sm">
              <p className="font-bold">Importación interrumpida</p>
              <p>Fotos confirmadas: {state.confirmedPhotos ?? 0} de {state.totalPhotos ?? 0}.</p>
              <p>No pudimos confirmar todos los datos. Es posible que se haya guardado parte de la información. Reintentá con el mismo respaldo; no se volverán a agregar las fotos idénticas ni los registros ya importados.</p>
            </div>
          )}
          <Button
            disabled={Boolean(state.busy)}
            onClick={async () => {
              let confirmedPhotos = 0;
              const totalPhotos = preview.photos.length;
              setState({ busy: "Preparando importación…", confirmedPhotos, totalPhotos });
              try {
                // Repeat every photo on retry: a lost response is not proof of a failed write.
                for (const [i, photo] of preview.photos.entries()) {
                  setState({ busy: `Subiendo fotos ${i + 1} de ${totalPhotos}…`, confirmedPhotos, totalPhotos });
                  await api("/photos", { method: "POST", body: JSON.stringify(photo) });
                  confirmedPhotos++;
                }
                setState({ busy: "Guardando tus registros…", confirmedPhotos, totalPhotos });
                const r = await api<{ already: boolean; counts: Record<string, number> }>("/import", {
                  method: "POST",
                  body: JSON.stringify({ format: "asia84-portable-v1", fileSha256: preview.fileSha256, ...preview.request }),
                });
                setState({ done: r.counts, already: r.already, confirmedPhotos, totalPhotos });
              } catch (err) {
                setState({ interrupted: true, confirmedPhotos, totalPhotos, error: (err as Error).message });
              }
            }}
          >
            {state.interrupted ? "Reintentar importación" : "Confirmar e importar"}
          </Button>
        </Card>
      )}

      {state.done && (
        <Card title={state.already ? "Este respaldo ya estaba importado" : "Listo, importado"}>
          <p className="mb-4 text-soft">
            {state.already ? "Los registros de este archivo ya estaban importados." : `${state.done.bodyDays} pesajes y ${(state.done.workoutSessions ?? 0) + (state.done.gymSessions ?? 0)} entrenamientos nuevos.`}
          </p>
          <p className="mb-4 text-sm text-soft">Fotos confirmadas: {state.confirmedPhotos ?? 0} de {state.totalPhotos ?? 0}. Revisá tu historial y conservá el respaldo original.</p>
          <Button onClick={() => navigate("/historial")}>Ver mi historial</Button>
        </Card>
      )}
      {state.busy && <Status>{state.busy}</Status>}
      {state.error && <Status tone="error">{state.error}</Status>}
    </>
  );
}
