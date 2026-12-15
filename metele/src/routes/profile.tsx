import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import type { Profile as ProfileData } from "../../shared/profile";
import { useAccountApi } from "../account";
import { Button, Card, Field, Status } from "../ui";

export function Profile() {
  const api = useAccountApi();
  const [data, setData] = useState<ProfileData | null>(null);
  const [name, setName] = useState("");
  const [message, setMessage] = useState<{ tone: "info" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();
    api<ProfileData>("/perfil", { signal: controller.signal }).then((value) => {
      if (controller.signal.aborted) return;
      setData(value);
      setName(value.preferredName ?? "");
    }, (e: Error) => { if (!controller.signal.aborted) setMessage({ tone: "error", text: e.message }); });
    return () => { mounted.current = false; controller.abort(); };
  }, [api]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!data || busy.current) return;
    busy.current = true;
    setSaving(true);
    setMessage(null);
    try {
      const result = await api<{ preferredName: string | null }>("/perfil", {
        method: "PUT", body: JSON.stringify({ preferredName: name.trim() || null }),
      });
      if (!mounted.current) return;
      setData({ ...data, preferredName: result.preferredName });
      setName(result.preferredName ?? "");
      setMessage({ tone: "info", text: "Perfil guardado." });
    } catch (e) {
      if (mounted.current) setMessage({ tone: "error", text: (e as Error).message });
    } finally {
      busy.current = false;
      if (mounted.current) setSaving(false);
    }
  }

  return (
    <>
      <h1 className="text-3xl font-extrabold">Mi perfil</h1>
      <Card title="Tu nombre">
        {!data ? (!message && <Status>Cargando tu perfil…</Status>) : (
          <form onSubmit={save} className="grid gap-4">
            <p className="text-soft">Elegí cómo querés que te salude metele. Solo cambia el nombre que aparece en la app, no tu cuenta de Google.</p>
            <Field id="preferred-name" label="Nombre visible" maxLength={60} autoComplete="nickname" value={name} disabled={saving} onChange={(e) => setName(e.target.value)} />
            <p className="text-sm text-soft break-words">Si lo dejás vacío, {data.inheritedName ? `se usará «${data.inheritedName}».` : "te saludaremos sin nombre."}</p>
            <Button type="submit" disabled={saving || (name.trim() || null) === data.preferredName}>{saving ? "Guardando…" : "Guardar perfil"}</Button>
          </form>
        )}
        {message && <div className="mt-3"><Status tone={message.tone}>{message.text}</Status></div>}
      </Card>
      <Link className="inline-flex min-h-11 items-center justify-center rounded-xl border border-line px-4 font-bold" to="/">Volver a Inicio</Link>
    </>
  );
}
