import { AVATARS, initials } from "../shared/avatars";

export function Avatar({ id, name, className = "" }: { id: string | null | undefined; name?: string | null; className?: string }) {
  const index = AVATARS.findIndex((a) => a.id === id);
  return (
    <span
      aria-hidden="true"
      data-avatar-id={index >= 0 ? id : "initials"}
      className={`inline-flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-card text-lg font-extrabold text-ink ${className}`}
      style={index < 0 ? undefined : {
        backgroundImage: "url('/brand/avatars-uy-v1.webp')",
        backgroundSize: "400% 400%",
        backgroundPosition: `${(index % 4) * 100 / 3}% ${Math.floor(index / 4) * 100 / 3}%`,
      }}
    >{index < 0 ? initials(name) : null}</span>
  );
}
