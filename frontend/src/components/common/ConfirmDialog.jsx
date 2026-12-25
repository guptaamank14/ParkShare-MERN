import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

export default function ConfirmDialog({ title, children, confirmLabel = "Confirm", cancelLabel = "Cancel", onConfirm, onClose, danger = false }) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section role="dialog" aria-modal="true" aria-labelledby="dialog-title" className="surface w-full max-w-md p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 id="dialog-title" className="text-lg font-semibold">{title}</h2>
          <button className="rounded-lg p-1 text-slate-500 hover:bg-slate-100" aria-label="Close dialog" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="muted py-4 text-sm">{children}</div>
        <div className="flex justify-end gap-2">
          <button className="button-secondary" onClick={onClose}>{cancelLabel}</button>
          <button className={danger ? "button-danger" : "button-primary"} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </section>
    </div>,
    document.body,
  );
}
