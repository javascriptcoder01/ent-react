import { useEffect, useRef, useState } from "react";

export const MODE_OPTIONS = [
    { value: "CASH", label: "Cash" },
    { value: "NEFT", label: "NEFT" },
    { value: "CHEQUE", label: "Cheque" },
    { value: "UPI", label: "UPI" },
];

export const modeLabel = (mode) => MODE_OPTIONS.find((m) => m.value === mode)?.label ?? "Cash";

const ACCOUNT_TYPES = ["Savings", "Current", "Other"];
const UPI_SOURCES = ["GPay", "PhonePe", "Paytm", "QR Code"];

// Field definitions per mode. Every field is optional: a mode can be saved with no details.
// A format check runs only when a value is entered (the server checks the same rules).
const FIELDS = {
    NEFT: [
        { key: "account_number", label: "Account Number", inputMode: "numeric", pattern: /^\d{6,20}$/, error: "Enter 6 to 20 digits." },
        { key: "ifsc_code", label: "IFSC Code", upper: true, pattern: /^[A-Z]{4}0[A-Z0-9]{6}$/, error: "Enter a valid 11-character IFSC (e.g. HDFC0001234)." },
        { key: "account_type", label: "A/C Type", options: ACCOUNT_TYPES },
        { key: "remark", label: "Remark", multiline: true },
    ],
    CHEQUE: [
        { key: "cheque_number", label: "Cheque Number", inputMode: "numeric", pattern: /^\d{7}$/, error: "Enter a 7-digit cheque number." },
        { key: "cheque_date", label: "Cheque Date", type: "date" },
        { key: "remark", label: "Remark", multiline: true },
    ],
    UPI: [
        { key: "source", label: "Source", options: UPI_SOURCES },
        { key: "utr_reference", label: "UTR / UPI Reference No." },
        { key: "receipt", label: "Upload Receipt", file: true },
        { key: "remark", label: "Remark", multiline: true },
    ],
};

// Receipt upload rules (UPI): JPEG / JPG / PDF only, up to 5 MB
const RECEIPT_TYPES = ["image/jpeg", "application/pdf"];
const RECEIPT_EXT = /\.(jpe?g|pdf)$/i;
const RECEIPT_MAX_BYTES = 5 * 1024 * 1024;

const CONTROL = "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-heading focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200";

/**
 * Collects payment-mode details for NEFT / Cheque / UPI.
 *
 * Props
 *  - mode, initial: the mode and its saved details (initial.receipt = { name, size, type } when a receipt is saved)
 *  - receiptHref: link that opens the saved receipt (optional)
 *  - onSave({ details, receiptFile, removeReceipt }): async; the modal stays open and shows the error if it throws
 *  - onCancel()
 */
export default function ModeDetailsModal({ mode, initial, receiptHref, readOnly = false, onSave, onCancel }) {
    const fields = FIELDS[mode] ?? [];
    const [values, setValues] = useState(() => {
        const { receipt, ...rest } = initial || {};
        return rest;
    });
    const [file, setFile] = useState(null); // newly picked receipt
    const [savedReceipt, setSavedReceipt] = useState(() => initial?.receipt ?? null); // receipt already on the server
    const [errors, setErrors] = useState({});
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState("");
    const firstRef = useRef(null);
    const locked = saving || readOnly; // View mode: nothing can be changed

    useEffect(() => {
        firstRef.current?.focus();
        const onKey = (ev) => ev.key === "Escape" && !saving && onCancel();
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [onCancel, saving]);

    const set = (key, val) => setValues((v) => ({ ...v, [key]: val }));

    const pickFile = (key, ev) => {
        const picked = ev.target.files?.[0];
        if (!picked) return;
        const okType = RECEIPT_TYPES.includes(picked.type) || RECEIPT_EXT.test(picked.name);
        let err = "";
        if (!okType) err = "Only JPEG, JPG or PDF files are allowed.";
        else if (picked.size > RECEIPT_MAX_BYTES) err = "File is larger than 5 MB.";
        setErrors((e) => ({ ...e, [key]: err }));
        if (err) ev.target.value = "";
        else setFile(picked);
    };
    const clearFile = (key) => {
        setFile(null);
        setErrors((e) => ({ ...e, [key]: "" }));
    };

    const submit = async (ev) => {
        ev.preventDefault();
        if (saving) return;
        const next = {};
        fields.forEach((f) => {
            if (f.file) return;
            const v = String(values[f.key] ?? "").trim();
            if (v && f.pattern && !f.pattern.test(v)) next[f.key] = f.error;
        });
        setErrors(next);
        if (Object.keys(next).length) return;

        const details = {};
        fields.forEach((f) => {
            if (f.file) return;
            const v = String(values[f.key] ?? "").trim();
            if (v) details[f.key] = v;
        });
        setSaving(true);
        setFormError("");
        try {
            await onSave({ details, receiptFile: file, removeReceipt: !file && !savedReceipt && Boolean(initial?.receipt) });
        } catch (error) {
            setFormError(error?.message || "The mode could not be saved. Please try again.");
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={(ev) => ev.target === ev.currentTarget && !saving && onCancel()}>
            <form role="dialog" aria-modal="true" aria-labelledby="mode-modal-title" onSubmit={submit} noValidate className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl bg-white p-5 shadow-xl">
                <h5 id="mode-modal-title" className="text-base font-semibold text-heading">{modeLabel(mode)} details</h5>
                {!readOnly && <p className="mt-1 text-xs">All fields are optional. The mode is saved even if you leave them empty.</p>}
                <div className="mt-4 space-y-3">
                    {fields.map((f, i) => {
                        const id = `mode-${mode}-${f.key}`;
                        const common = {
                            id,
                            ref: i === 0 ? firstRef : undefined,
                            className: CONTROL,
                            value: values[f.key] ?? "",
                            disabled: locked,
                            "aria-invalid": errors[f.key] ? "true" : undefined,
                            "aria-describedby": errors[f.key] ? `${id}-err` : undefined,
                        };
                        return (
                            <div key={f.key}>
                                <label htmlFor={id} className="mb-1 block text-xs font-semibold">{f.label}</label>
                                {f.file ? (
                                    <div>
                                        <input
                                            id={id}
                                            type="file"
                                            accept=".jpeg,.jpg,.pdf,image/jpeg,application/pdf"
                                            disabled={saving}
                                            onChange={(e) => pickFile(f.key, e)}
                                            aria-invalid={errors[f.key] ? "true" : undefined}
                                            aria-describedby={`${id}-help${errors[f.key] ? ` ${id}-err` : ""}`}
                                            className={readOnly ? "hidden" : "block w-full text-sm file:mr-3 file:rounded-lg file:border file:border-border file:bg-white file:px-3 file:py-2 file:text-sm"}
                                        />
                                        <p id={`${id}-help`} className={readOnly ? "hidden" : "mt-1 text-xs"}>JPEG, JPG or PDF. Maximum size 5 MB.</p>
                                        {file ? (
                                            <p className="mt-1 flex items-center gap-2 text-xs text-heading">
                                                <span className="truncate">{file.name}</span>
                                                <button type="button" className="text-red-700 underline" hidden={readOnly} disabled={saving} onClick={() => clearFile(f.key)}>Remove</button>
                                            </p>
                                        ) : (
                                            savedReceipt && (
                                                <p className="mt-1 flex items-center gap-2 text-xs text-heading">
                                                    {receiptHref ? (
                                                        <a className="truncate text-indigo-700 underline" href={receiptHref} target="_blank" rel="noreferrer">{savedReceipt.name}</a>
                                                    ) : (
                                                        <span className="truncate">{savedReceipt.name}</span>
                                                    )}
                                                    <button type="button" className="text-red-700 underline" hidden={readOnly} disabled={saving} onClick={() => setSavedReceipt(null)}>Remove</button>
                                                </p>
                                            )
                                        )}
                                    </div>
                                ) : f.options ? (
                                    <select {...common} onChange={(e) => set(f.key, e.target.value)}>
                                        <option value="">Select</option>
                                        {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
                                    </select>
                                ) : f.multiline ? (
                                    <textarea {...common} rows={2} onChange={(e) => set(f.key, e.target.value)} />
                                ) : (
                                    <input {...common} type={f.type || "text"} inputMode={f.inputMode} onChange={(e) => set(f.key, f.upper ? e.target.value.toUpperCase() : e.target.value)} />
                                )}
                                {errors[f.key] && <p id={`${id}-err`} role="alert" className="mt-1 text-xs text-red-700">{errors[f.key]}</p>}
                            </div>
                        );
                    })}
                </div>
                {formError && <p role="alert" className="mt-3 text-sm text-red-700">{formError}</p>}
                <div className="mt-5 flex justify-end gap-2">
                    <button type="button" className="btn btn-outline" disabled={saving} onClick={onCancel}>{readOnly ? "Close" : "Cancel"}</button>
                    {!readOnly && <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Saving…" : "Save"}</button>}
                </div>
            </form>
        </div>
    );
}