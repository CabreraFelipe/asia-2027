import { useState } from "react";
import { AVATARS, initials } from "../shared/avatars";

export function Avatar({ id, name, photo, className = "" }: { id: string | null | undefined; name?: string | null; photo?: string | null; className?: string }) {
  const index = AVATARS.findIndex((a) => a.id === id);
  const [failed, setFailed] = useState<string | null>(null);
  const showPhoto = Boolean(photo && failed !== photo);
  return (
    <span
      aria-hidden="true"
      data-avatar-id={showPhoto ? "photo" : index >= 0 ? id : "initials"}
      className={`inline-flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-card text-lg font-extrabold text-ink ${className}`}
      style={showPhoto || index < 0 ? undefined : {
        backgroundImage: "url('/brand/avatars-uy-v2.webp')",
        backgroundSize: "400% 400%",
        backgroundPosition: `${(index % 4) * 100 / 3}% ${Math.floor(index / 4) * 100 / 3}%`,
      }}
    >{showPhoto ? <img src={photo!} alt="" className="size-full object-cover" onError={() => setFailed(photo!)} /> : index < 0 ? initials(name) : null}</span>
  );
}
