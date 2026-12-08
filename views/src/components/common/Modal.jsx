import { useEffect } from "react";

export default function Modal({ open, title, onClose, children, footer, size = "max-w-md" }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`card flex max-h-[85vh] w-full flex-col ${size}`} onMouseDown={(e) => e.stopPropagation()}>
        <div className="card-header">
          <h5 className="text-base">{title}</h5>
          <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Close">
            <i className="bx bx-x" />
          </button>
        </div>
        <div className="card-body overflow-y-auto">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-border px-5 py-4">{footer}</div>}
      </div>
    </div>
  );
}
