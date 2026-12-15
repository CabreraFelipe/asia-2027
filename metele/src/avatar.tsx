import { useState } from "react";
import { avatarSprite, initials } from "../shared/avatars";

export function Avatar({ id, name, photo, className = "" }: { id: string | null | undefined; name?: string | null; photo?: string | null; className?: string }) {
  const sprite = avatarSprite(id);
  const [failed, setFailed] = useState<string | null>(null);
  const showPhoto = Boolean(photo && failed !== photo);
  return (
    <span
      aria-hidden="true"
      data-avatar-id={showPhoto ? "photo" : sprite ? id : "initials"}
      className={`inline-flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-card text-lg font-extrabold text-ink ${className}`}
      style={showPhoto || !sprite ? undefined : {
        backgroundImage: `url("${sprite.path}")`,
        backgroundSize: "400% 400%",
        backgroundPosition: `${(sprite.index % 4) * 100 / 3}% ${Math.floor(sprite.index / 4) * 100 / 3}%`,
      }}
    >{showPhoto ? <img src={photo!} alt="" className="size-full object-cover" onError={() => setFailed(photo!)} /> : !sprite ? initials(name) : null}</span>
  );
}
