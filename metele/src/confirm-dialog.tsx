import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";

type ConfirmOptions = {
  title: string;
  description: string;
  confirmLabel: string;
  tone?: "normal" | "danger";
};

function ConfirmDialog({ options, onDecision }: { options: ConfirmOptions; onDecision: (confirmed: boolean) => void }) {
  const element = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useLayoutEffect(() => {
    const dialog = element.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    cancel.current?.focus();
    return () => { if (dialog.open) dialog.close(); };
  }, []);

  return (
    <dialog ref={element} className="metele-confirm" aria-labelledby={titleId} aria-describedby={descriptionId}
      onCancel={(event) => { event.preventDefault(); onDecision(false); }}>
      <div className="grid gap-4">
        <div className="grid gap-2">
          <h2 id={titleId} className="text-lg font-extrabold text-ink">{options.title}</h2>
          <p id={descriptionId} className="text-sm text-soft">{options.description}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button ref={cancel} type="button" className="min-h-11 min-w-0 rounded-xl border border-line px-2 text-sm font-bold text-ink transition-colors hover:bg-line" onClick={() => onDecision(false)}>Cancelar</button>
          <button type="button" className={`min-h-11 min-w-0 rounded-xl px-2 text-sm font-bold text-night transition-colors ${options.tone === "danger" ? "bg-danger hover:opacity-90" : "bg-accent hover:bg-accent-hi"}`} onClick={() => onDecision(true)}>{options.confirmLabel}</button>
        </div>
      </div>
    </dialog>
  );
}

// Only one confirmation may be active. Unmounting (navigation/account change) is a safe cancellation.
export function useConfirmDialog() {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const pending = useRef<((value: boolean) => void) | null>(null);
  const requestConfirm = useCallback((next: ConfirmOptions) => {
    if (pending.current) return Promise.resolve(false);
    return new Promise<boolean>((resolve) => {
      pending.current = resolve;
      setOptions(next);
    });
  }, []);
  const decide = useCallback((confirmed: boolean) => {
    const resolve = pending.current;
    pending.current = null;
    setOptions(null);
    resolve?.(confirmed);
  }, []);
  useEffect(() => () => {
    const resolve = pending.current;
    pending.current = null;
    resolve?.(false);
  }, []);
  return { requestConfirm, confirmation: options ? <ConfirmDialog options={options} onDecision={decide} /> : null };
}
