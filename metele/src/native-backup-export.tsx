import { useArrowProtection } from "./account-navigation";
import { useEffect, useRef, useState } from "react";
import { ACCOUNT_INVALIDATED, accountApi, useAccountId } from "./account";
import { prepareNativeBackup } from "./native-backup";
import { Button, Card, Field, Status } from "./ui";

type ExportState = { busy?: string; error?: string; ready?: Blob };

export function NativeBackupExport() {
  const userId = useAccountId();
  const active = useRef<AbortController | null>(null);
  const [state, setState] = useState<ExportState>({});
  useArrowProtection(state.busy ? "busy" : state.ready ? "dirty" : null);

  function cancel() {
    active.current?.abort();
    active.current = null;
    setState({});
  }

  useEffect(() => {
    const invalidate = (event: Event) => {
      if ((event as CustomEvent<string>).detail === userId) cancel();
    };
    const storage = (event: StorageEvent) => {
      if (event.key === "metele-active-account" && event.newValue !== userId) cancel();
    };
    window.addEventListener(ACCOUNT_INVALIDATED, invalidate);
    window.addEventListener("storage", storage);
    return () => {
      window.removeEventListener(ACCOUNT_INVALIDATED, invalidate);
      window.removeEventListener("storage", storage);
      active.current?.abort();
      active.current = null;
    };
  }, [userId]);

  async function download() {
    const file = state.ready;
    if (!file || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setState({ busy: "Comprobando tu cuenta…" });
    try {
      const account = await accountApi<{ userId: string }>(userId, "/me", { signal: controller.signal, cache: "no-store" });
      if (controller.signal.aborted || active.current !== controller) return;
      if (account.userId !== userId) throw new Error("La cuenta cambió. Prepará el respaldo de nuevo.");
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = "metele-respaldo-" + new Date().toISOString().slice(0, 10) + ".metele";
      document.body.appendChild(link);
      try { link.click(); }
      finally {
        link.remove();
        // Allow the browser to consume the URL before revoking it.
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }
      setState({}); // We cannot know whether the browser saved the file.
    } catch (error) {
      if (active.current === controller && !controller.signal.aborted) {
        setState({ error: error instanceof Error ? error.message : "No pudimos iniciar la descarga." });
      }
    } finally {
      if (active.current === controller) active.current = null;
    }
  }

  return (
    <Card title="Crear copia de seguridad">
      <p className="mb-3 text-soft">Guardá una copia protegida de tus registros y fotos de Metele. No modifica tus datos.</p>
      <p className="mb-4 text-sm text-soft">Elegí una frase de al menos 12 caracteres. Guardala en un lugar seguro: sin ella no vas a poder abrir la copia. No es tu contraseña de Google y no sale de este dispositivo.</p>
      <form className="grid gap-3" onSubmit={async (event) => {
        event.preventDefault();
        if (active.current) return;
        const form = event.currentTarget;
        const values = new FormData(form);
        const phrase = String(values.get("phrase") ?? "");
        const confirmation = String(values.get("confirm") ?? "");
        if (Array.from(phrase).length < 12 || new TextEncoder().encode(phrase).length > 1024) {
          return setState({ error: "Elegí una frase de al menos 12 caracteres y hasta 1024 bytes." });
        }
        if (phrase !== confirmation) return setState({ error: "Las frases no coinciden." });
        const controller = new AbortController();
        active.current = controller;
        form.reset();
        setState({ busy: "Preparando tu copia… No cierres esta pantalla." });
        try {
          const file = await prepareNativeBackup(userId, phrase, controller.signal);
          if (active.current === controller && !controller.signal.aborted) setState({ ready: file });
        } catch (error) {
          if (active.current === controller && !controller.signal.aborted) {
            setState({ error: error instanceof Error ? error.message : "No pudimos preparar el respaldo." });
          }
        } finally {
          if (active.current === controller) active.current = null;
        }
      }}>
        <Field id="native-export-phrase" name="phrase" label="Frase para proteger la copia" type="password" autoComplete="new-password" maxLength={1024} required disabled={Boolean(state.busy)} />
        <Field id="native-export-confirm" name="confirm" label="Repetí la frase" type="password" autoComplete="new-password" maxLength={1024} required disabled={Boolean(state.busy)} />
        <Button type="submit" disabled={Boolean(state.busy)}>Preparar copia</Button>
      </form>
      {state.busy && <div className="mt-3 grid gap-2"><Status>{state.busy}</Status><Button variant="ghost" type="button" onClick={cancel}>Cancelar copia</Button></div>}
      {state.ready && <div className="mt-3 grid gap-2">
        <Status>Tu copia está lista. Descargala y conservá el archivo junto con tu frase en un lugar seguro.</Status>
        <Button type="button" onClick={download}>Descargar copia</Button>
        <Button variant="ghost" type="button" onClick={cancel}>Descartar copia</Button>
      </div>}
      {state.error && <div className="mt-3"><Status tone="error">{state.error}</Status></div>}
      <p className="mt-4 text-sm text-soft">Podés revisar el contenido de una copia desde el apartado de abajo. Las copias grandes pueden requerir varias recuperaciones; algunas todavía pueden superar los límites de esta versión. Conservá siempre el archivo original.</p>
    </Card>
  );
}
