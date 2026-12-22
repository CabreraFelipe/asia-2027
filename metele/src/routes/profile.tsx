import { useArrowProtection } from "../account-navigation";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { AVATARS, AVATAR_GROUPS } from "../../shared/avatars";
import type { AvatarSelection } from "../../shared/avatar-photo";
import type { Profile as ProfileData } from "../../shared/profile";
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
  useArrowProtection(saving ? "busy" : data && name !== (data.preferredName ?? "") ? "dirty" : null);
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


type AvatarMode = "characters" | "photo" | "initials";

function AvatarPicker({ name }: { name: string | null }) {
  const api = useAccountApi();
  const [saved, setSaved] = useState<AvatarSelection | undefined>(undefined);
  const [selected, setSelected] = useState<AvatarSelection>({ avatarId: null, avatarPhoto: null });
  const [mode, setMode] = useState<AvatarMode>("characters");
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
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
      setMode(value.avatarPhoto ? "photo" : value.avatarId ? "characters" : "initials");
    }, (e: Error) => { if (!controller.signal.aborted) setMessage({ tone: "error", text: e.message }); });
    return () => { mounted.current = false; sequence.current++; controller.abort(); };
  }, [api]);

  const changed = saved !== undefined && (selected.avatarId !== saved.avatarId || selected.avatarPhoto !== saved.avatarPhoto);
  useArrowProtection(saving || reading ? "busy" : changed || crop ? "dirty" : null);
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

  const choose = (id: string | null) => { setSelected({ avatarId: id, avatarPhoto: null }); setCrop(null); setMessage(null); };
  const disabled = saving || reading || Boolean(crop);
  const switchMode = (next: AvatarMode) => {
    setMode(next);
    setMessage(null);
    if (next === "initials") choose(null);
  };
  // Browsing another mode alone does not replace an existing avatar.
  const ready = mode === "photo" ? Boolean(selected.avatarPhoto) : mode === "characters" ? Boolean(selected.avatarId) : !selected.avatarId && !selected.avatarPhoto;
  return (
    <Card title="Tu avatar">
      {saved === undefined ? (!message && <Status>Cargando tu avatar…</Status>) : (
        <div className="grid min-w-0 gap-4">
          <div className="flex flex-col items-center gap-2">
            <Avatar id={selected.avatarId} name={name} photo={selected.avatarPhoto} className="!size-24 text-3xl" />
            <span className="text-sm font-medium text-soft">{changed ? "Vista previa" : "Tu avatar actual"}</span>
          </div>
          <fieldset className="grid min-w-0 grid-cols-3 gap-2" disabled={disabled}>
            <legend className="sr-only">Tipo de avatar</legend>
            {([
              ["characters", "Personajes"],
              ["photo", "Foto propia"],
              ["initials", "Iniciales"],
            ] as const).map(([key, label]) => (
              <button key={key} type="button" aria-pressed={mode === key} onClick={() => switchMode(key)}
                className={`flex min-h-20 min-w-0 flex-col items-center justify-center gap-2 rounded-xl border px-1 py-3 text-xs font-bold sm:text-sm ${mode === key ? "border-accent bg-line text-accent" : "border-line text-ink"}`}>
                {key === "initials" ? (
                  <Avatar id={null} name={name} className="!size-7 !text-xs" />
                ) : key === "characters" ? (
                  <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>
                ) : (
                  <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m3 17 5-5 4 4 3-3 6 6"/></svg>
                )}
                <span>{label}</span>
              </button>
            ))}
          </fieldset>
          {mode === "photo" && (
            <div className="grid min-w-0 gap-2">
              <input ref={fileInput} id="avatar-file" aria-label="Subir una foto" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" className="hidden" disabled={disabled} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; void read(file); }} />
              <input ref={cameraInput} id="avatar-camera" aria-label="Capturar foto" type="file" accept="image/*" capture="user" className="hidden" disabled={disabled} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; void read(file); }} />
              {!crop && <>
                <Button type="button" disabled={disabled} onClick={() => fileInput.current?.click()}>{selected.avatarPhoto ? "Cambiar foto" : "Elegir de mi galería"}</Button>
                <Button type="button" variant="ghost" disabled={disabled} onClick={() => cameraInput.current?.click()}>Sacar una foto</Button>
              </>}
              {reading && <Status>Preparando tu foto…</Status>}
              {crop && <AvatarCrop image={crop} onCancel={() => setCrop(null)} onAccept={(avatarPhoto) => { setSelected({ avatarId: null, avatarPhoto }); setCrop(null); setMessage(null); }} />}
            </div>
          )}
          {mode === "characters" && (
          <fieldset className="grid min-w-0 grid-cols-4 gap-2" disabled={disabled}>
            <legend className="sr-only">Galería de avatares</legend>
            {[...AVATARS, ...AVATAR_GROUPS.flatMap((group) => group.variants.map((variant) => ({ id: variant.id, label: `${group.label} · ${variant.label}` })))].map((a) => (
              <button key={a.id} type="button" aria-label={`Avatar: ${a.label}`} aria-pressed={selected.avatarId === a.id} onClick={() => choose(a.id)}
                className={`grid min-h-11 min-w-0 place-items-center rounded-xl border p-1 focus-visible:outline-2 focus-visible:outline-accent ${selected.avatarId === a.id ? "border-accent bg-line" : "border-line"}`}>
                <Avatar id={a.id} className="aspect-square !h-auto !w-full max-w-14" />
              </button>
            ))}
          </fieldset>
          )}
          {saved.avatarPhoto && changed && !selected.avatarPhoto && ready && (
            <p className="text-sm text-soft">Al guardar, se reemplazará tu foto anterior.</p>
          )}
          <Button type="button" disabled={disabled || !changed || !ready} onClick={save}>{saving ? "Guardando…" : "Guardar avatar"}</Button>
        </div>
      )}
      {message && <div className="mt-3"><Status tone={message.tone}>{message.text}</Status></div>}
    </Card>
  );
}
