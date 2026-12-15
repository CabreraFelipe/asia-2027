import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { AVATARS, AVATAR_GROUPS, HAIR_AVATAR_GROUPS, avatarGroupFor, type AvatarGroupId } from "../../shared/avatars";
import type { AvatarSelection } from "../../shared/avatar-photo";
import type { Profile as ProfileData, StepsPreference } from "../../shared/profile";
import { useAccountApi } from "../account";
import { Avatar } from "../avatar";
import { AvatarCrop } from "../avatar-crop";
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
  const [saved, setSaved] = useState<AvatarSelection | undefined>(undefined);
  const [selected, setSelected] = useState<AvatarSelection>({ avatarId: null, avatarPhoto: null });
  const [variantGroup, setVariantGroup] = useState<AvatarGroupId | null>(null);
  const group = AVATAR_GROUPS.find((item) => item.id === variantGroup);
  const [crop, setCrop] = useState<HTMLImageElement | null>(null);
  const [reading, setReading] = useState(false);
  const [message, setMessage] = useState<{ tone: "info" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const mounted = useRef(false);
  const sequence = useRef(0);
  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();
    api<AvatarSelection>("/perfil/avatar", { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) return;
      const value = { avatarId: result.avatarId, avatarPhoto: result.avatarPhoto ?? null };
      setSaved(value);
      setSelected(value);
      setVariantGroup(avatarGroupFor(value.avatarId));
    }, (e: Error) => { if (!controller.signal.aborted) setMessage({ tone: "error", text: e.message }); });
    return () => { mounted.current = false; sequence.current++; controller.abort(); };
  }, [api]);

  const changed = saved !== undefined && (selected.avatarId !== saved.avatarId || selected.avatarPhoto !== saved.avatarPhoto);
  async function save() {
    if (!changed || busy.current || reading || crop) return;
    busy.current = true;
    setSaving(true);
    setMessage(null);
    try {
      const result = selected.avatarPhoto
        ? await api<AvatarSelection>("/perfil/avatar/photo", { method: "PUT", body: JSON.stringify({ avatarPhoto: selected.avatarPhoto }) })
        : await api<AvatarSelection>("/perfil/avatar", { method: "PUT", body: JSON.stringify({ avatarId: selected.avatarId }) });
      if (!mounted.current) return;
      setSaved(result);
      setSelected(result);
      setMessage({ tone: "info", text: "Avatar guardado." });
    } catch (e) {
      if (mounted.current) setMessage({ tone: "error", text: (e as Error).message });
    } finally {
      busy.current = false;
      if (mounted.current) setSaving(false);
    }
  }

  async function read(file: File | undefined) {
    if (!file || busy.current) return;
    const token = ++sequence.current;
    setCrop(null);
    setMessage(null);
    setReading(true);
    let url: string | undefined;
    try {
      if (file.size > 15 * 1024 * 1024 || (file.type && !["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"].includes(file.type))) throw new Error("Elegí una foto JPEG, PNG, WebP o HEIC de hasta 15 MB.");
      url = URL.createObjectURL(file);
      const image = new Image();
      image.src = url;
      await image.decode();
      if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 40_000_000) throw new Error("La foto es demasiado grande para recortarla.");
      if (mounted.current && sequence.current === token) setCrop(image);
    } catch (e) {
      if (mounted.current && sequence.current === token) setMessage({ tone: "error", text: e instanceof DOMException ? "No pudimos abrir esa foto. Probá en JPEG o PNG." : (e as Error).message });
    } finally {
      if (url) URL.revokeObjectURL(url);
      if (mounted.current && sequence.current === token) setReading(false);
    }
  }

  const choose = (id: string | null) => { setSelected({ avatarId: id, avatarPhoto: null }); setVariantGroup(avatarGroupFor(id)); setCrop(null); setMessage(null); };
  const disabled = saving || reading || Boolean(crop);
  return (
    <Card title="Tu avatar">
      {saved === undefined ? (!message && <Status>Cargando tu avatar…</Status>) : (
        <div className="grid min-w-0 gap-4">
          <div className="flex items-center gap-3">
            <Avatar id={selected.avatarId} name={name} photo={selected.avatarPhoto} />
            <p className="min-w-0 break-words text-soft">Elegí un personaje, tu propia foto o tus iniciales.</p>
          </div>
          <fieldset className="grid min-w-0 gap-3" disabled={saving || reading}>
            <legend className="sr-only">Fotografía personal</legend>
            <Field id="avatar-file" label="Subir una foto" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; void read(file); }} />
            <Field id="avatar-camera" label="Sacar una foto" type="file" accept="image/*" capture="user" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; void read(file); }} />
          </fieldset>
          {reading && <Status>Preparando tu foto…</Status>}
          {crop && <AvatarCrop image={crop} onCancel={() => setCrop(null)} onAccept={(avatarPhoto) => { setSelected({ avatarId: null, avatarPhoto }); setCrop(null); setMessage(null); }} />}
          <Button type="button" variant={!selected.avatarId && !selected.avatarPhoto ? "primary" : "ghost"} aria-pressed={!selected.avatarId && !selected.avatarPhoto} disabled={disabled} onClick={() => choose(null)}>{saved.avatarPhoto ? "Quitar foto y usar iniciales" : "Usar iniciales"}</Button>
          <fieldset className="grid min-w-0 grid-cols-4 gap-2" disabled={disabled}>
            <legend className="sr-only">Galería de avatares</legend>
            {AVATARS.map((a) => (
              <button key={a.id} type="button" aria-label={`Avatar: ${a.label}`} aria-pressed={selected.avatarId === a.id} onClick={() => choose(a.id)}
                className={`grid min-h-11 min-w-0 place-items-center rounded-xl border p-1 focus-visible:outline-2 focus-visible:outline-accent ${selected.avatarId === a.id ? "border-accent bg-line" : "border-line"}`}>
                <Avatar id={a.id} className="max-w-full" />
              </button>
            ))}
          </fieldset>
          <fieldset className="grid min-w-0 gap-3" disabled={disabled}>
            <legend className="font-bold">Personajes con variantes</legend>
            <p className="text-sm text-soft">Elegí un deporte y después el personaje que más te represente.</p>
            <div className="grid grid-cols-2 gap-2">
              {AVATAR_GROUPS.map((item) => (
                <button key={item.id} type="button" aria-label={`Variantes: ${item.label}`} aria-pressed={variantGroup === item.id}
                  onClick={() => setVariantGroup(variantGroup === item.id ? null : item.id)}
                  className={`grid min-h-11 min-w-0 place-items-center gap-1 rounded-xl border p-2 text-sm font-bold focus-visible:outline-2 focus-visible:outline-accent ${variantGroup === item.id ? "border-accent bg-line" : "border-line"}`}>
                  <Avatar id={item.variants[0].id} />
                  <span className="break-words">{item.label}</span>
                </button>
              ))}
            </div>
            {group && (
              <fieldset className="grid min-w-0 grid-cols-2 gap-2">
                <legend className="font-bold">{HAIR_AVATAR_GROUPS.some((item) => item.id === group.id) ? "Color de pelo" : "Personajes"} — {group.label}</legend>
                {group.variants.map((variant) => (
                  <button key={variant.id} type="button" aria-label={`Avatar: ${group.label} · ${variant.label}`} aria-pressed={selected.avatarId === variant.id}
                    onClick={() => choose(variant.id)}
                    className={`grid min-h-11 min-w-0 place-items-center gap-1 rounded-xl border p-2 text-sm focus-visible:outline-2 focus-visible:outline-accent ${selected.avatarId === variant.id ? "border-accent bg-line" : "border-line"}`}>
                    <Avatar id={variant.id} />
                    <span>{variant.label}</span>
                  </button>
                ))}
              </fieldset>
            )}
          </fieldset>
          <p className="text-sm text-soft">Solo se guarda el recorte final en tu cuenta. Si elegís otro avatar o tus iniciales, la foto anterior se quita al guardar.</p>
          <Button type="button" disabled={disabled || !changed} onClick={save}>{saving ? "Guardando…" : "Guardar avatar"}</Button>
        </div>
      )}
      {message && <div className="mt-3"><Status tone={message.tone}>{message.text}</Status></div>}
    </Card>
  );
}
