import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { AVATARS, type AvatarId } from "../../shared/avatars";
import type { Profile as ProfileData, StepsPreference } from "../../shared/profile";
import { useAccountApi } from "../account";
import { Avatar } from "../avatar";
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
      <AvatarPicker name={data?.preferredName || data?.inheritedName || null} />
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
      <StepsGoal />
      <Link className="inline-flex min-h-11 items-center justify-center rounded-xl border border-line px-4 font-bold" to="/">Volver a Inicio</Link>
    </>
  );
}


function StepsGoal() {
  const api = useAccountApi();
  const [data, setData] = useState<StepsPreference | null>(null);
  const [value, setValue] = useState("");
  const [message, setMessage] = useState<{ tone: "info" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();
    api<StepsPreference>("/perfil/pasos", { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) return;
      setData(result);
      setValue(result.preferredStepsGoal?.toString() ?? "");
    }, (e: Error) => { if (!controller.signal.aborted) setMessage({ tone: "error", text: e.message }); });
    return () => { mounted.current = false; controller.abort(); };
  }, [api]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!data || busy.current) return;
    const preferredStepsGoal = value.trim() ? Number(value) : null;
    if (preferredStepsGoal !== null && (!Number.isInteger(preferredStepsGoal) || preferredStepsGoal < 1 || preferredStepsGoal > 200_000)) {
      setMessage({ tone: "error", text: "Ingresá una cantidad entera de 1 a 200.000 pasos." });
      return;
    }
    busy.current = true;
    setSaving(true);
    setMessage(null);
    try {
      await api("/perfil/pasos", { method: "PUT", body: JSON.stringify({ preferredStepsGoal }) });
      const result = await api<StepsPreference>("/perfil/pasos");
      if (!mounted.current) return;
      setData(result);
      setValue(result.preferredStepsGoal?.toString() ?? "");
      setMessage({ tone: "info", text: "Meta de pasos guardada." });
    } catch (e) {
      if (mounted.current) setMessage({ tone: "error", text: (e as Error).message });
    } finally {
      busy.current = false;
      if (mounted.current) setSaving(false);
    }
  }

  const fmt = (n: number) => n.toLocaleString("es-UY");
  return (
    <Card title="Meta de pasos">
      {!data ? (!message && <Status>Cargando tu meta…</Status>) : (
        <form onSubmit={save} className="grid gap-4">
          <p className="text-soft">Elegí tu objetivo diario. Se usa en Inicio y Salud; no modifica los pasos que ya registraste.</p>
          <p className="font-bold">Meta actual: {fmt(data.effectiveStepsGoal)} pasos</p>
          <Field id="steps-goal" label="Pasos por día" type="number" min={1} max={200000} step={1} inputMode="numeric" value={value} disabled={saving} onChange={(e) => setValue(e.target.value)} />
          <p className="text-sm text-soft">Si lo dejás vacío, se usará tu meta anterior o la predeterminada: {fmt(data.inheritedStepsGoal)} pasos.</p>
          <Button type="submit" disabled={saving || (value.trim() ? Number(value) : null) === data.preferredStepsGoal}>{saving ? "Guardando…" : "Guardar meta de pasos"}</Button>
        </form>
      )}
      {message && <div className="mt-3"><Status tone={message.tone}>{message.text}</Status></div>}
    </Card>
  );
}


function AvatarPicker({ name }: { name: string | null }) {
  const api = useAccountApi();
  const [saved, setSaved] = useState<AvatarId | null | undefined>(undefined);
  const [selected, setSelected] = useState<AvatarId | null>(null);
  const [message, setMessage] = useState<{ tone: "info" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();
    api<{ avatarId: AvatarId | null }>("/perfil/avatar", { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) return;
      setSaved(result.avatarId);
      setSelected(result.avatarId);
    }, (e: Error) => { if (!controller.signal.aborted) setMessage({ tone: "error", text: e.message }); });
    return () => { mounted.current = false; controller.abort(); };
  }, [api]);

  async function save() {
    if (saved === undefined || busy.current || selected === saved) return;
    busy.current = true;
    setSaving(true);
    setMessage(null);
    try {
      const result = await api<{ avatarId: AvatarId | null }>("/perfil/avatar", {
        method: "PUT", body: JSON.stringify({ avatarId: selected }),
      });
      if (!mounted.current) return;
      setSaved(result.avatarId);
      setSelected(result.avatarId);
      setMessage({ tone: "info", text: "Avatar guardado." });
    } catch (e) {
      if (mounted.current) setMessage({ tone: "error", text: (e as Error).message });
    } finally {
      busy.current = false;
      if (mounted.current) setSaving(false);
    }
  }

  const choose = (id: AvatarId | null) => { setSelected(id); setMessage(null); };
  return (
    <Card title="Tu avatar">
      {saved === undefined ? (!message && <Status>Cargando tu avatar…</Status>) : (
        <div className="grid min-w-0 gap-4">
          <div className="flex items-center gap-3">
            <Avatar id={selected} name={name} />
            <p className="min-w-0 break-words text-soft">Elegí el personaje que más te represente, o usá tus iniciales.</p>
          </div>
          <Button type="button" variant={selected === null ? "primary" : "ghost"} aria-pressed={selected === null} disabled={saving} onClick={() => choose(null)}>Usar iniciales</Button>
          <fieldset className="grid min-w-0 grid-cols-4 gap-2" disabled={saving}>
            <legend className="sr-only">Galería de avatares</legend>
            {AVATARS.map((a) => (
              <button key={a.id} type="button" aria-label={`Avatar: ${a.label}`} aria-pressed={selected === a.id} onClick={() => choose(a.id)}
                className={`grid min-h-11 min-w-0 place-items-center rounded-xl border p-1 focus-visible:outline-2 focus-visible:outline-accent ${selected === a.id ? "border-accent bg-line" : "border-line"}`}>
                <Avatar id={a.id} className="max-w-full" />
              </button>
            ))}
          </fieldset>
          <Button type="button" disabled={saving || selected === saved} onClick={save}>{saving ? "Guardando…" : "Guardar avatar"}</Button>
        </div>
      )}
      {message && <div className="mt-3"><Status tone={message.tone}>{message.text}</Status></div>}
    </Card>
  );
}
