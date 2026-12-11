import type { ButtonHTMLAttributes, ReactNode } from "react";

export function Wordmark() {
  return (
    <span className="text-2xl font-extrabold tracking-tight">
      metele<span className="sr-only">.</span><span aria-hidden className="ml-[0.08em] inline-block size-[0.3em] rounded-full bg-accent" />
    </span>
  );
}

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="rounded-card border border-line bg-card p-5">
      {title && <h2 className="mb-3 text-lg font-bold">{title}</h2>}
      {children}
    </section>
  );
}

export function Button({ variant = "primary", className = "", ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" }) {
  const look = variant === "primary" ? "bg-accent text-night hover:bg-accent-hi" : "border border-line text-ink hover:bg-line";
  return <button {...p} className={`min-h-11 rounded-xl px-4 font-bold transition-colors disabled:opacity-50 ${look} ${className}`} />;
}

export function Field({ label, id, ...p }: { label: string; id: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label htmlFor={id} className="grid min-w-0 gap-1.5 text-sm text-soft">
      {label}
      <input id={id} {...p} className="min-h-11 w-full min-w-0 rounded-xl border border-line bg-night px-3 text-base text-ink file:mr-3 file:rounded-lg file:border-0 file:bg-line file:px-3 file:py-1.5 file:text-ink" />
    </label>
  );
}

export function Status({ tone = "info", children }: { tone?: "info" | "error"; children: ReactNode }) {
  return <p role={tone === "error" ? "alert" : "status"} className={tone === "error" ? "text-danger" : "text-soft"}>{children}</p>;
}
