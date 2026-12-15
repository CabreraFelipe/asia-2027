import { useEffect, useRef, useState } from "react";
import { AVATAR_SIZE, MAX_AVATAR_URL } from "../shared/avatar-photo";
import { Button, Field, Status } from "./ui";

export function AvatarCrop({ image, onAccept, onCancel }: { image: HTMLImageElement; onAccept: (photo: string) => void; onCancel: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [zoom, setZoom] = useState(1);
  const [x, setX] = useState(50);
  const [y, setY] = useState(50);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const side = Math.min(image.naturalWidth, image.naturalHeight) / zoom;
    const left = (image.naturalWidth - side) * x / 100;
    const top = (image.naturalHeight - side) * y / 100;
    ctx.fillStyle = "#0b1422";
    ctx.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
    ctx.drawImage(image, left, top, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
  }, [image, zoom, x, y]);

  function accept() {
    const c = canvas.current;
    if (!c) return;
    try {
      for (const quality of [.92, .8, .65, .5, .35]) {
        const result = c.toDataURL("image/jpeg", quality);
        if (result.startsWith("data:image/jpeg;base64,") && result.length <= MAX_AVATAR_URL) { onAccept(result); return; }
      }
      setError("No pudimos preparar una foto liviana. Probá con otra.");
    } catch { setError("No pudimos recortar esa foto."); }
  }
  return (
    <section aria-label="Ajustar foto" className="grid gap-3 rounded-xl border border-line p-3">
      <h3 className="font-bold">Ajustá tu foto</h3>
      <canvas ref={canvas} width={AVATAR_SIZE} height={AVATAR_SIZE} aria-label="Vista previa del recorte" className="mx-auto aspect-square w-48 max-w-full rounded-full border border-line" />
      <Field id="avatar-zoom" label="Zoom" type="range" min={1} max={3} step={.05} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
      <Field id="avatar-x" label="Posición horizontal" type="range" min={0} max={100} value={x} onChange={(e) => setX(Number(e.target.value))} />
      <Field id="avatar-y" label="Posición vertical" type="range" min={0} max={100} value={y} onChange={(e) => setY(Number(e.target.value))} />
      {error && <Status tone="error">{error}</Status>}
      <Button type="button" onClick={accept}>Usar este recorte</Button>
      <Button type="button" variant="ghost" onClick={onCancel}>Cancelar recorte</Button>
    </section>
  );
}
