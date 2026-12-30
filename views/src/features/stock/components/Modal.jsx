// import { useEffect, useState } from "react";
// import Card from "@/components/common/Card";
// import { selectPermissions } from "@/features/auth/authSelectors";
// import { useAppSelector } from "@/hooks/useAppSelector";
// import { setRole, useStore } from "./stockDummyData";

// const CONTROL = "w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-heading";

// export function Modal({ title, onClose, children }) {
//     return (
//         <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/50 p-4" onKeyDown={(e) => e.key === "Escape" && onClose()}>
//             <div role="dialog" aria-modal="true" aria-label={title} className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-lg bg-surface shadow-card">
//                 <div className="flex items-center justify-between border-b border-border px-5 py-3">
//                     <h5 className="text-base text-heading">{title}</h5>
//                     <button type="button" onClick={onClose} aria-label="Close" className="text-xl"><i className="bx bx-x" /></button>
//                 </div>
//                 <div className="overflow-y-auto p-5">{children}</div>
//             </div>
//         </div>
//     );
// }

// // fields: [{ name, label, type, options, required, full, min, max }]
// // Optional props (the older forms work without them):
// //   keepOpen - do not close after submit (the page closes it when the server confirms the save)
// //   busy     - a save is running: buttons are disabled
// //   error    - message from the server, shown in the form
// export function FormModal({ title, fields, initial = {}, submitLabel = "Save", onSubmit, onClose, keepOpen = false, busy = false, error: serverError = "" }) {
//     const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.name, initial[f.name] ?? ""])));
//     const [error, setError] = useState("");
//     const submit = (e) => {
//         e.preventDefault();
//         if (busy) return;
//         try {
//             onSubmit(values);
//             if (!keepOpen) onClose();
//         } catch (err) {
//             setError(err.message);
//         }
//     };
//     const message = error || serverError;
//     return (
//         <Modal title={title} onClose={onClose}>
//             <form onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
//                 {fields.map((f, i) => {
//                     const props = {
//                         id: f.name, className: CONTROL, required: f.required, autoFocus: i === 0, value: values[f.name],
//                         onChange: (e) => { setError(""); setValues((v) => ({ ...v, [f.name]: e.target.value })); },
//                     };
//                     return (
//                         <div key={f.name} className={f.full ? "sm:col-span-2" : ""}>
//                             <label htmlFor={f.name} className="mb-1 block text-[11px] font-medium tracking-wide uppercase">
//                                 {f.label}{f.required ? " *" : ""}
//                             </label>
//                             {f.options ? (
//                                 <select {...props}>
//                                     <option value="">Select</option>
//                                     {f.options.map((o) => {
//                                         const { value, label } = typeof o === "string" ? { value: o, label: o } : o;
//                                         return <option key={value} value={value}>{label}</option>;
//                                     })}
//                                 </select>
//                             ) : (
//                                 <input {...props} type={f.type ?? "text"} min={f.min} max={f.max} pattern={f.pattern} title={f.title} />
//                             )}
//                         </div>
//                     );
//                 })}
//                 {message && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{message}</p>}
//                 <div className="flex justify-end gap-2 sm:col-span-2">
//                     <button type="button" className="btn btn-label" onClick={onClose} disabled={busy}>Cancel</button>
//                     <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Saving..." : submitLabel}</button>
//                 </div>
//             </form>
//         </Modal>
//     );
// }

// export function DetailModal({ title, rows, children, onClose }) {
//     return (
//         <Modal title={title} onClose={onClose}>
//             <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
//                 {rows.map(([label, value]) => (
//                     <div key={label}>
//                         <dt className="text-[11px] font-medium tracking-wide uppercase">{label}</dt>
//                         <dd className="break-words text-heading">{value === 0 ? 0 : value || "N/A"}</dd>
//                     </div>
//                 ))}
//             </dl>
//             {children}
//         </Modal>
//     );
// }

// export const IconBtn = ({ icon, label, onClick }) => (
//     <button type="button" className="btn btn-label btn-sm" title={label} aria-label={label} onClick={onClick}>
//         <i className={`bx ${icon}`} aria-hidden="true" />
//     </button>
// );

// export function GridCards({ rows, columns, emptyText }) {
//     if (!rows.length) return <p className="p-8 text-center text-sm">{emptyText}</p>;
//     const [head, ...rest] = columns;
//     return (
//         <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 2xl:grid-cols-3">
//             {rows.map((row) => (
//                 <article key={row.id} className="rounded-lg border border-border bg-surface shadow-card">
//                     <h6 className="border-b border-border bg-primary-soft/40 px-4 py-3 text-base">{head.render ? head.render(row) : row[head.key]}</h6>
//                     <div className="grid grid-cols-2 gap-3 px-4 py-3 text-sm">
//                         {rest.map((c) => (
//                             <div key={c.key} className="min-w-0">
//                                 <span className="text-[11px] font-medium tracking-wide uppercase">{c.header}</span>
//                                 <div className="break-words text-heading">{c.render ? c.render(row) : row[c.key] || "N/A"}</div>
//                             </div>
//                         ))}
//                     </div>
//                 </article>
//             ))}
//         </div>
//     );
// }

// // Role login se aata hai. Admin = jiske paas Admin > Dashboard permission hai.

// const STOCK_MODULES = ["stock", "orders"];

// export function Page({ title, adminOnly = false, permission, actions, children }) {
//     const permissions = useAppSelector(selectPermissions);
//     const { role } = useStore();
//     const isAdmin = (permissions?.admin ?? []).includes("dashboard");
//     const hasPermission = permission ? STOCK_MODULES.some((m) => (permissions?.[m] ?? []).includes(permission)) : false;
//     const permitted = permission ? hasPermission : !adminOnly;
//     const current = isAdmin ? "admin" : permitted ? "employee" : "noaccess";
//     useEffect(() => setRole(current), [current]);
//     if (role !== current) return null; // purane role ke saath price na dikhe

//     const allowed = current !== "noaccess";
//     return (
//         <Card title={title} bodyClassName="" actions={allowed ? actions : null}>
//             {allowed ? children : <p className="p-8 text-center text-sm">You do not have permission to view this page.</p>}
//         </Card>
//     );
// }





import { useState } from "react";
import Card from "@/components/common/Card";
import { selectPermissions } from "@/features/auth/authSelectors";
import { useAppSelector } from "@/hooks/useAppSelector";
import { errorText } from "@/utils/whatsapp";

const CONTROL = "w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-heading";

export function Modal({ title, onClose, children }) {
    return (
        <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/50 p-4" onKeyDown={(e) => e.key === "Escape" && onClose()}>
            <div role="dialog" aria-modal="true" aria-label={title} className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-lg bg-surface shadow-card">
                <div className="flex items-center justify-between border-b border-border px-5 py-3">
                    <h5 className="text-base text-heading">{title}</h5>
                    <button type="button" onClick={onClose} aria-label="Close" className="text-xl"><i className="bx bx-x" /></button>
                </div>
                <div className="overflow-y-auto p-5">{children}</div>
            </div>
        </div>
    );
}

// fields: [{ name, label, type, options, required, full, min, max, step, pattern, title, placeholder, maxLength }]
// onSubmit may be async (an API call): the window stays open and shows the server message if it fails.
// Optional props (the older forms work without them):
//   keepOpen - do not close after submit (the page closes it when the server confirms the save)
//   busy     - a save is running: buttons are disabled
//   error    - message from the server, shown in the form
export function FormModal({ title, fields, initial = {}, submitLabel = "Save", onSubmit, onClose, keepOpen = false, busy = false, error: serverError = "" }) {
    const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.name, initial[f.name] ?? ""])));
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const working = busy || saving;
    const submit = async (e) => {
        e.preventDefault();
        if (working) return;
        setSaving(true);
        setError("");
        try {
            await onSubmit(values);
            if (!keepOpen) onClose();
        } catch (err) {
            setError(errorText(err, err?.message || "Could not save"));
        } finally {
            setSaving(false);
        }
    };
    const message = error || serverError;
    return (
        <Modal title={title} onClose={onClose}>
            <form onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {fields.map((f, i) => {
                    const props = {
                        id: f.name, className: CONTROL, required: f.required, autoFocus: i === 0, value: values[f.name],
                        onChange: (e) => { setError(""); setValues((v) => ({ ...v, [f.name]: e.target.value })); },
                    };
                    return (
                        <div key={f.name} className={f.full ? "sm:col-span-2" : ""}>
                            <label htmlFor={f.name} className="mb-1 block text-[11px] font-medium tracking-wide uppercase">
                                {f.label}{f.required ? " *" : ""}
                            </label>
                            {f.options ? (
                                <select {...props}>
                                    <option value="">Select</option>
                                    {f.options.map((o) => {
                                        const { value, label } = typeof o === "string" ? { value: o, label: o } : o;
                                        return <option key={value} value={value}>{label}</option>;
                                    })}
                                </select>
                            ) : (
                                <input {...props} type={f.type ?? "text"} min={f.min} max={f.max} step={f.step} pattern={f.pattern} title={f.title} placeholder={f.placeholder} maxLength={f.maxLength} />
                            )}
                        </div>
                    );
                })}
                {message && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{message}</p>}
                <div className="flex justify-end gap-2 sm:col-span-2">
                    <button type="button" className="btn btn-label" onClick={onClose} disabled={working}>Cancel</button>
                    <button type="submit" className="btn btn-primary" disabled={working}>{working ? "Saving..." : submitLabel}</button>
                </div>
            </form>
        </Modal>
    );
}

export function DetailModal({ title, rows, children, onClose }) {
    return (
        <Modal title={title} onClose={onClose}>
            <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                {rows.map(([label, value]) => (
                    <div key={label}>
                        <dt className="text-[11px] font-medium tracking-wide uppercase">{label}</dt>
                        <dd className="break-words text-heading">{value === 0 ? 0 : value || "N/A"}</dd>
                    </div>
                ))}
            </dl>
            {children}
        </Modal>
    );
}

export const IconBtn = ({ icon, label, onClick }) => (
    <button type="button" className="btn btn-label btn-sm" title={label} aria-label={label} onClick={onClick}>
        <i className={`bx ${icon}`} aria-hidden="true" />
    </button>
);

export function GridCards({ rows, columns, emptyText }) {
    if (!rows.length) return <p className="p-8 text-center text-sm">{emptyText}</p>;
    const [head, ...rest] = columns;
    return (
        <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 2xl:grid-cols-3">
            {rows.map((row) => (
                <article key={row.id} className="rounded-lg border border-border bg-surface shadow-card">
                    <h6 className="border-b border-border bg-primary-soft/40 px-4 py-3 text-base">{head.render ? head.render(row) : row[head.key]}</h6>
                    <div className="grid grid-cols-2 gap-3 px-4 py-3 text-sm">
                        {rest.map((c) => (
                            <div key={c.key} className="min-w-0">
                                <span className="text-[11px] font-medium tracking-wide uppercase">{c.header}</span>
                                <div className="break-words text-heading">{c.render ? c.render(row) : row[c.key] || "N/A"}</div>
                            </div>
                        ))}
                    </div>
                </article>
            ))}
        </div>
    );
}

// Who can see the page comes from the login permissions. Admin = Admin > Dashboard permission.
// The server checks the same rules on every API call, so this only decides what the screen shows.
const STOCK_MODULES = ["stock", "orders"];

export function Page({ title, adminOnly = false, permission, actions, children }) {
    const permissions = useAppSelector(selectPermissions);
    const isAdmin = (permissions?.admin ?? []).includes("dashboard");
    const hasPermission = permission ? STOCK_MODULES.some((m) => (permissions?.[m] ?? []).includes(permission)) : false;
    const permitted = permission ? hasPermission : !adminOnly;
    const allowed = isAdmin || permitted;

    return (
        <Card title={title} bodyClassName="" actions={allowed ? actions : null}>
            {allowed ? children : <p className="p-8 text-center text-sm">You do not have permission to view this page.</p>}
        </Card>
    );
}