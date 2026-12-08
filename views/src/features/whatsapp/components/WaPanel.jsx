import { useEffect, useRef } from "react";

// Inline panel shown above a table (template view / edit, campaign forms). Scrolls into view when opened.
export default function WaPanel({ title, icon, onClose, children }) {
    const ref = useRef(null);

    useEffect(() => {
        ref.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, [title]);

    return (
        <section ref={ref} aria-label={title} className="m-5 scroll-mt-24 rounded-md border border-border p-4">
            <div className="mb-4 flex items-center justify-between gap-3">
                <h5 className="flex items-center gap-2 text-base">
                    {icon && <i className={`bx ${icon} text-primary`} />}
                    {title}
                </h5>
                <button type="button" className="btn btn-icon" aria-label="Close" onClick={onClose}>
                    <i className="bx bx-x" />
                </button>
            </div>
            {children}
        </section>
    );
}
