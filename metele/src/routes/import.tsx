import { useArrowProtection } from "../account-navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { BackupError, decryptBackup, plainCopy, sha256Hex } from "../../shared/backup-crypto";
import { fullImportRequest, validPhotoUpload, type FullImportRequest } from "../../shared/import-schema";
import { buildImportManifest, importManifestSchema, type ImportManifest } from "../../shared/import-manifest";
import { mapFullPayload } from "../../shared/legacy-map";
import { useAccountApi, useAccountId, ACCOUNT_INVALIDATED } from "../account";
import { ApiError } from "../api";
import { Button, Card, Field, Status } from "../ui";
import { NativeBackupExport } from "../native-backup-export";
import { openNativeBackupForReview, nativeBackupCounts, isNativeBackup } from "../../shared/native-backup-inspect";
import { NativeCryptoError } from "../../shared/native-backup-crypto";
import { SnapshotError, type NativeSnapshot } from "../../shared/native-backup-snapshot";
import { NativeBackupComparison } from "../native-backup-comparison";

type Receipt = { counts: Record<string, number>; manifestSha256?: string };
type ManifestReservation = { mode: "historical" } | { mode: "bound"; manifestSha256: string };
type PhotoProgress = { total: number; confirmed: number };
type Preview = ReturnType<typeof mapFullPayload> & { fileSha256: string; records: FullImportRequest; manifest: ImportManifest; receipt?: Receipt | null; photoProgress?: PhotoProgress | null };
type ImportState = { busy?: string; error?: string; done?: Record<string, number>; already?: boolean; confirmedPhotos?: number; totalPhotos?: number; interrupted?: boolean; historical?: boolean; conflict?: boolean };
const LABELS: Record<string, string> = {
  bodyDays: "Pesajes", dietDays: "Días de dieta", foodEntries: "Alimentos registrados", workoutSessions: "Entrenamientos",
  gymSessions: "Sesiones PRO", workoutSets: "Series", routines: "Rutinas (incluidas originales)", photos: "Fotos",
  recipes: "Recetas", favorites: "Favoritos", journalEntries: "Notas del diario", goals: "Metas",
  exercises: "Ejercicios del catálogo", routineItems: "Ejercicios en rutinas", nutritionPlans: "Planes nutricionales",
  settings: "Configuración", legacyBlobs: "Bloques de respaldo",

};

const REPORT_ROWS = [
  ["bodyDays", "skippedBodyDays"], ["dietDays", "skippedDietDays"], ["foodEntries", "skippedFoodEntries"],
  ["workoutSessions", "skippedClassicSessions"], ["gymSessions", "skippedGymSessions"], ["workoutSets", "skippedWorkoutSets"],
  ["routines", "skippedRoutines"], ["routineItems", "skippedRoutineItems"], ["exercises", "skippedExercises"],
  ["favorites", "skippedFavorites"], ["recipes", "skippedRecipes"], ["journalEntries", "skippedJournalEntries"],
  ["goals", "skippedGoals"], ["nutritionPlans", "skippedNutritionPlans"], ["settings", "skippedSettings"], ["legacyBlobs", "skippedLegacyBlobs"],
] as const;

const COMPARISON_ROWS = [
  ["BodyDays", "bodyDays"], ["DietDays", "dietDays"], ["ClassicSessions", "workoutSessions"], ["GymSessions", "gymSessions"],
  ["Routines", "routines"], ["Exercises", "exercises"], ["Favorites", "favorites"], ["Recipes", "recipes"],
  ["JournalEntries", "journalEntries"], ["Goals", "goals"], ["NutritionPlans", "nutritionPlans"], ["Settings", "settings"],
] as const;

function ImportReport({ counts }: { counts: Record<string, number> }) {
  const compared = COMPARISON_ROWS.filter(([key]) => counts[`matched${key}`] !== undefined);
  const conflicts = compared.reduce((sum, [key]) => sum + (counts[`conflict${key}`] ?? 0), 0);
  const uncertain = compared.reduce((sum, [key]) => sum + (counts[`unverified${key}`] ?? 0), 0);
  return (
    <>
      <table data-testid="import-report" className="mb-3 w-full text-left text-sm">
        <thead><tr className="text-soft"><th scope="col" className="py-2">Registro</th><th scope="col" className="px-1 text-right">Agregados</th><th scope="col" className="text-right">Omitidos</th></tr></thead>
        <tbody>
          {REPORT_ROWS.map(([added, skipped]) => (
            <tr key={added} className="border-t border-line">
              <th scope="row" className="py-2 pr-1 font-normal">{LABELS[added]}</th>
              <td data-count={added} className="px-1 text-right tabular-nums">{counts[added] ?? "—"}</td>
              <td data-count={skipped} className="text-right tabular-nums">{counts[skipped] ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {counts.skippedClassicSessions === undefined && counts.skippedWorkouts !== undefined && <p className="mb-2 text-sm text-soft">Entrenamientos omitidos (sin desglose): {counts.skippedWorkouts}.</p>}
      {counts.favorites === undefined && counts.savedFoods !== undefined && <p className="mb-2 text-sm text-soft">Favoritos y recetas agregados (sin desglose): {counts.savedFoods}.</p>}
      <p className="mb-4 text-sm text-soft">Los omitidos tenían una clave ya existente o dependían de un registro existente. —: no consta en el informe original.</p>
      {compared.length > 0 ? (
        <details className="mb-4 rounded-xl bg-night p-3 text-sm" data-testid="import-comparison" open={conflicts + uncertain > 0}>
          <summary className="cursor-pointer font-bold">Registros conservados: {conflicts} con diferencias, {uncertain} sin verificar</summary>
          <p className="my-2 text-soft">Comparación de campos importables y sus elementos asociados al revisar el respaldo, no de todos los datos originales ni del estado actual. Las diferencias no se sobrescribieron. Una coincidencia no prueba identidad histórica.</p>
          <table className="w-full text-left text-sm">
            <thead><tr><th scope="col">Registro</th><th scope="col" className="text-right">Coinciden</th><th scope="col" className="text-right">Difieren</th><th scope="col" className="text-right">Sin verificar</th></tr></thead>
            <tbody>{compared.map(([key, label]) => (
              <tr key={key} className="border-t border-line">
                <th scope="row" className="py-2 pr-1 font-normal">{LABELS[label]}</th>
                {["matched", "conflict", "unverified"].map((status) => <td key={status} data-count={`${status}${key}`} className="text-right tabular-nums">{counts[`${status}${key}`] ?? "—"}</td>)}
              </tr>
            ))}</tbody>
          </table>
        </details>
      ) : <p className="mb-4 text-sm text-soft">El informe original no incluye comparación de valores.</p>}
    </>
  );
}

export function Import() {
  const api = useAccountApi();
  const [preview, setPreview] = useState<Preview | null>(null);
  const userId=useAccountId();
  const [nativeSource,setNativeSource]=useState<{userId:string;snapshot:NativeSnapshot;file:File}|null>(null);
  const nativePreview=nativeSource?.userId===userId?nativeBackupCounts(nativeSource.snapshot):null;
  const reviewGeneration=useRef(0);
  const [nativeLocked,setNativeLocked]=useState(false);
  const closeNative=useCallback(()=>{reviewGeneration.current++;setNativeSource(null);setNativeLocked(false);},[]);
  useEffect(()=>{
    const invalidate=(event:Event)=>{if((event as CustomEvent<string>).detail===userId) closeNative();};
    const storage=(event:StorageEvent)=>{if(event.key==="metele-active-account"&&event.newValue!==userId) closeNative();};
    window.addEventListener(ACCOUNT_INVALIDATED,invalidate);
    window.addEventListener("storage",storage);
    return ()=>{reviewGeneration.current++;window.removeEventListener(ACCOUNT_INVALIDATED,invalidate);window.removeEventListener("storage",storage);};
  },[userId,closeNative]);
  const [state, setState] = useState<ImportState>({});
  useArrowProtection(state.busy || nativeLocked ? "busy" : preview || nativePreview ? "dirty" : null);
  const navigate = useNavigate();
  const receiptMismatch = Boolean(preview?.receipt?.manifestSha256 && preview.receipt.manifestSha256 !== preview.manifest.manifestSha256);

  return (
    <>
      <h1 className="text-3xl font-extrabold">Respaldos</h1>
      <NativeBackupExport />
      <Card title="Recuperar datos">
        <p className="mb-4 text-soft">
          Elegí tu archivo de respaldo. Metele reconoce automáticamente las copias anteriores compatibles (.json) y las copias protegidas (.metele). Si el archivo está cifrado, ingresá su frase. Revisá la copia y elegí qué recuperar antes de confirmar. La frase nunca sale de este dispositivo.
        </p>
        <form
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (state.busy||nativeLocked) return;
            const formElement = e.currentTarget;
            const form = new FormData(formElement);
            const file = form.get("file") as File | null;
            const pass = String(form.get("pass") ?? "");
            setPreview(null);
            closeNative();
            const generation=reviewGeneration.current;
            if (!file?.size) return setState({ error: "Elegí el archivo del respaldo." });
            setState({ busy: "Abriendo el respaldo… puede tardar unos segundos." });
            try {
              if (file.name.toLowerCase().endsWith(".metele") || await isNativeBackup(file)) {
                formElement.reset();
                const snapshot = await openNativeBackupForReview(file, pass);
                if(generation!==reviewGeneration.current) {setState({});return;}
                setNativeSource({userId,snapshot,file});
                setState({});
                return;
              }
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
                const issue = records.error.issues[0];
                const path = issue?.path.join(".") || "registros";
                const detail = issue?.message === "El respaldo contiene claves repetidas." ? " Hay claves repetidas." : "";
                throw new BackupError(`El contenido del respaldo no es válido (${path}).${detail} No se importó nada. Conservá el archivo original.`);
              }
              const invalidPhoto = mapped.photos.findIndex((photo) => !validPhotoUpload.safeParse(photo).success);
              if (invalidPhoto !== -1) {
                throw new BackupError(`La foto ${invalidPhoto + 1} del respaldo no es válida. No se importó nada. Conservá el archivo original.`);
              }
              if (mapped.photos.length > 20_000) throw new BackupError("El respaldo supera el límite de 20.000 fotos. No se importó nada. Conservá el archivo original.");
              let manifest: ImportManifest;
              try {
                manifest = importManifestSchema.parse(await buildImportManifest(records.data, mapped.photos));
              } catch {
                throw new BackupError("No pudimos comprobar la identidad del contenido. No se importó nada. Conservá el archivo original.");
              }
              // A failed read is not evidence that the file has never been imported.
              let receipt: Receipt | null | undefined;
              try {
                receipt = (await api<{ receipt: Receipt | null }>(`/import/${fileSha256}`)).receipt;
              } catch {
                // The subsequent idempotent write still checks the server receipt.
              }
              let photoProgress: PhotoProgress | null | undefined;
              try {
                photoProgress = (await api<{ progress: PhotoProgress | null }>(`/import/${fileSha256}/photos`)).progress;
              } catch {
                // The absence of a response does not establish that no photos were saved.
              }
              setPreview({ ...mapped, fileSha256, records: records.data, manifest, receipt, photoProgress });
              setState({});
            } catch (err) {
              setState({ error: err instanceof BackupError || err instanceof NativeCryptoError || err instanceof SnapshotError ? err.message : "No pudimos leer el respaldo." });
            }
          }}
        >
          <Field label="Archivo del respaldo (.json o .metele)" id="file" name="file" type="file" accept=".json,.metele,application/json,application/octet-stream" disabled={nativeLocked} />
          <Field label="Frase del respaldo (solo si está cifrado)" id="pass" name="pass" type="password" autoComplete="off" disabled={nativeLocked} />
          <Button type="submit" disabled={Boolean(state.busy)||nativeLocked}>Revisar contenido</Button>
        </form>
      </Card>

      {nativePreview && (
        <Card title="Contenido de la copia de Metele">
          <p className="mb-3 text-soft">Pudimos abrir y comprobar el archivo completo. Esta revisión no modificó tu cuenta.</p>
          <dl data-testid="native-backup-preview" className="mb-4 grid grid-cols-2 gap-3">
            {nativePreview.map(({ label, count }) => <div key={label} className="rounded-xl bg-night p-3"><dt className="text-sm text-soft">{label}</dt><dd className="text-2xl font-extrabold tabular-nums">{count}</dd></div>)}
          </dl>
          <p className="mb-3 text-sm text-soft">Estas cantidades corresponden a la copia original, no al estado de tu cuenta.</p>
          {nativeSource?.userId===userId&&<NativeBackupComparison source={nativeSource.snapshot} file={nativeSource.file} close={closeNative} onLock={setNativeLocked}/>}
          <Button variant="ghost" type="button" onClick={closeNative} disabled={nativeLocked}>Cerrar revisión</Button>
        </Card>
      )}

      {preview && !state.done && (
        <Card title="Esto es lo que se va a importar">
          <dl data-testid="preview" className="mb-4 grid grid-cols-2 gap-3">
            {Object.entries({
              ...preview.counts, routines: preview.request.routines.length,
              routineItems: preview.request.routines.reduce((n, r) => n + r.items.length, 0),
              exercises: preview.request.exercises.length, nutritionPlans: preview.request.nutritionPlans.length,
              settings: 1, legacyBlobs: preview.request.blobs.length,
            }).filter(([k]) => LABELS[k]).map(([k, v]) => (
              <div key={k} className="rounded-xl bg-night p-3">
                <dt className="text-sm text-soft">{LABELS[k] ?? k}</dt>
                <dd className="text-2xl font-extrabold tabular-nums" data-count={k}>{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mb-4 text-sm text-soft">Si ya existe un registro con la misma fecha o clave, se conserva completo, incluidos sus elementos asociados. La vista previa no descuenta esas coincidencias. Guardá el archivo original hasta comprobar tus datos. Si se corta la conexión, podés volver a elegir el mismo respaldo y reintentar.</p>
          {receiptMismatch && <p role="alert" className="mb-4 text-sm">El contenido no coincide con la identidad registrada para este respaldo. No se importará ni modificará nada. Conservá el archivo original.</p>}
          {preview.receipt && !receiptMismatch && (
            <div className="mb-4 rounded-xl bg-night p-3 text-sm" data-testid="prior-import-receipt">
              <p className="font-bold">Los registros de este respaldo ya fueron importados.</p>
              <p>El informe corresponde a la primera importación, no al estado actual de tus datos. Si confirmás, se verificarán las fotos con el archivo original.</p>
              {!preview.receipt.manifestSha256 && <p data-testid="historical-import-notice" className="my-2 text-soft">Recibo histórico: la importación original no tenía una identidad integral verificable.</p>}
              <ImportReport counts={preview.receipt.counts} />
            </div>
          )}
          {preview.receipt === undefined && <p className="mb-4 text-sm text-soft">No pudimos consultar si este respaldo ya fue importado. Podés reintentar sin duplicar los registros.</p>}
          {preview.photoProgress && (
            <div className="mb-4 rounded-xl bg-night p-3 text-sm" data-testid="prior-photo-progress">
              <p className="font-bold">Avance anterior: {preview.photoProgress.confirmed} de {preview.photoProgress.total} fotos confirmadas.</p>
              <p>Es el último avance registrado, no una comprobación de los archivos actuales. Se volverán a verificar todas las fotos con el respaldo original.</p>
              {preview.photoProgress.total !== preview.photos.length && <p>La cantidad de fotos no coincide con el intento anterior. Conservá el archivo original; no se sobrescribirá el avance.</p>}
            </div>
          )}
          {preview.photos.length > 0 && preview.photoProgress === undefined && <p className="mb-4 text-sm text-soft">No pudimos consultar el avance anterior de las fotos.</p>}
          {state.conflict && <p className="mb-4 text-sm" data-testid="import-manifest-conflict">No se confirmó esta importación. Si se guardaron fotos en un intento anterior, se conservan. Revisá el archivo original antes de continuar.</p>}
          {state.interrupted && (
            <div className="mb-4 rounded-xl bg-night p-3 text-sm">
              <p className="font-bold">Importación interrumpida</p>
              <p>Fotos confirmadas: {state.confirmedPhotos ?? 0} de {state.totalPhotos ?? 0}.</p>
              <p>No pudimos confirmar todos los datos. Es posible que se haya guardado parte de la información. Reintentá con el mismo respaldo; no se volverán a agregar las fotos idénticas ni los registros ya importados.</p>
            </div>
          )}
          <Button
            disabled={Boolean(state.busy || state.conflict || receiptMismatch) || Boolean(preview.photoProgress && preview.photoProgress.total !== preview.photos.length)}
            onClick={async () => {
              let confirmedPhotos = 0;
              let savingRecords = false;
              let reservation: ManifestReservation | undefined;
              const totalPhotos = preview.photos.length;
              setState({ busy: "Preparando importación…", confirmedPhotos, totalPhotos });
              try {
                // Reserve only on explicit confirmation, not while reviewing the local file.
                const reserved = await api<ManifestReservation>(`/import/${preview.fileSha256}/manifest`, {
                  method: "POST", body: JSON.stringify(preview.manifest),
                });
                if (reserved.mode !== "historical" && (reserved.mode !== "bound" || reserved.manifestSha256 !== preview.manifest.manifestSha256)) {
                  throw new ApiError("La identidad del respaldo no coincide con la reserva.", 409, "manifest_conflict");
                }
                reservation = reserved;
                // Repeat every photo on retry: a lost response is not proof of a failed write.
                for (const [i, photo] of preview.photos.entries()) {
                  setState({ busy: `Subiendo fotos ${i + 1} de ${totalPhotos}…`, confirmedPhotos, totalPhotos });
                  await api("/photos", { method: "POST", body: JSON.stringify({ ...photo, importContext: { fileSha256: preview.fileSha256, position: i, total: totalPhotos } }) });
                  confirmedPhotos++;
                }
                setState({ busy: "Guardando tus registros…", confirmedPhotos, totalPhotos });
                savingRecords = true;
                const r = await api<{ already: boolean; counts: Record<string, number> }>("/import", {
                  method: "POST",
                  body: JSON.stringify({ ...preview.records, ...(reservation.mode === "bound" ? { manifestSha256: reservation.manifestSha256 } : {}) }),
                });
                setState({ done: r.counts, already: r.already, confirmedPhotos, totalPhotos, historical: reservation.mode === "historical" });
              } catch (err) {
                // A lost response after the records transaction may be reconciled without resending it.
                // Never infer photo confirmation from a records receipt.
                const explicitRejection = err instanceof ApiError && err.status >= 400 && err.status < 500;
                if (savingRecords && reservation && !explicitRejection) {
                  try {
                    const { receipt } = await api<{ receipt: Receipt | null }>(`/import/${preview.fileSha256}`);
                    const matches = receipt && (reservation.mode === "bound" ? receipt.manifestSha256 === reservation.manifestSha256 : receipt.manifestSha256 === undefined);
                    if (receipt && matches) {
                      setState({ done: receipt.counts, already: true, confirmedPhotos, totalPhotos, historical: reservation.mode === "historical" });
                      return;
                    }
                  } catch {
                    // Still uncertain: retain the retry path.
                  }
                }
                const conflict = err instanceof ApiError && err.status === 409;
                setState({ interrupted: !conflict, conflict, confirmedPhotos, totalPhotos, error: err instanceof Error ? err.message : "No pudimos confirmar la importación." });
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
            {state.already ? "No se volvieron a importar los registros de este archivo. Este es el informe de la primera importación, no el estado actual de tus datos." : "Resultado de esta importación de registros."}
          </p>
          {state.historical && <p data-testid="historical-import-result" className="mb-3 text-sm text-soft">Recibo histórico: no acredita la identidad integral del respaldo original.</p>}
          <ImportReport counts={state.done} />
          <p className="mb-4 text-sm text-soft">Fotos confirmadas: {state.confirmedPhotos ?? 0} de {state.totalPhotos ?? 0}. Revisá tu historial y conservá el respaldo original.</p>
          <Button onClick={() => navigate("/historial")}>Ver mi historial</Button>
        </Card>
      )}
      {state.busy && <Status>{state.busy}</Status>}
      {state.error && <Status tone="error">{state.error}</Status>}
    </>
  );
}
