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

// Field definitions per mode. Remark is always optional.
const FIELDS = {
    NEFT: [
        { key: "beneficiary_name", label: "Beneficiary Name", required: true },
        { key: "account_number", label: "Account Number", required: true, inputMode: "numeric", pattern: /^\d{6,20}$/, error: "Enter 6 to 20 digits." },
        { key: "ifsc_code", label: "IFSC Code", required: true, upper: true, pattern: /^[A-Z]{4}0[A-Z0-9]{6}$/, error: "Enter a valid 11-character IFSC (e.g. HDFC0001234)." },
        { key: "account_type", label: "A/C Type", required: true, options: ACCOUNT_TYPES },
        { key: "remark", label: "Remark", multiline: true },
    ],
    CHEQUE: [
        { key: "cheque_name", label: "Cheque Name", required: true },
        { key: "cheque_date", label: "Cheque Date", required: true, type: "date" },
        { key: "remark", label: "Remark", multiline: true },
    ],
    UPI: [
        { key: "source", label: "Source", required: true, options: UPI_SOURCES },
        { key: "utr_reference", label: "UTR / UPI Reference No.", required: true },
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
 * UI only: onSave receives the details object; persistence is wired up later.
 */
export default function ModeDetailsModal({ mode, initial, onSave, onCancel }) {
    const fields = FIELDS[mode] ?? [];
    const [values, setValues] = useState(() => ({ ...(initial || {}) }));
    const [errors, setErrors] = useState({});
    const firstRef = useRef(null);

    useEffect(() => {
        firstRef.current?.focus();
        const onKey = (ev) => ev.key === "Escape" && onCancel();
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [onCancel]);

    const set = (key, val) => setValues((v) => ({ ...v, [key]: val }));

    const pickFile = (key, ev) => {
        const file = ev.target.files?.[0];
        if (!file) return;
        const okType = RECEIPT_TYPES.includes(file.type) || RECEIPT_EXT.test(file.name);
        let err = "";
        if (!okType) err = "Only JPEG, JPG or PDF files are allowed.";
        else if (file.size > RECEIPT_MAX_BYTES) err = "File is larger than 5 MB.";
        setErrors((e) => ({ ...e, [key]: err }));
        if (err) ev.target.value = "";
        else set(key, file);
    };
    const clearFile = (key) => {
        set(key, null);
        setErrors((e) => ({ ...e, [key]: "" }));
    };

    const submit = (ev) => {
        ev.preventDefault();
        const next = {};
        fields.forEach((f) => {
            if (f.file) return; // receipt is optional and validated when picked
            const v = String(values[f.key] ?? "").trim();
            if (f.required && !v) next[f.key] = "This field is required.";
            else if (v && f.pattern && !f.pattern.test(v)) next[f.key] = f.error;
        });
        setErrors(next);
        if (Object.keys(next).length) return;
        const clean = {};
        fields.forEach((f) => (clean[f.key] = f.file ? values[f.key] ?? null : String(values[f.key] ?? "").trim()));
        onSave(clean);
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={(ev) => ev.target === ev.currentTarget && onCancel()}>
            <form role="dialog" aria-modal="true" aria-labelledby="mode-modal-title" onSubmit={submit} noValidate className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl bg-white p-5 shadow-xl">
                <h5 id="mode-modal-title" className="text-base font-semibold text-heading">{modeLabel(mode)} details</h5>
                <div className="mt-4 space-y-3">
                    {fields.map((f, i) => {
                        const id = `mode-${mode}-${f.key}`;
                        const common = {
                            id,
                            ref: i === 0 ? firstRef : undefined,
                            className: CONTROL,
                            value: values[f.key] ?? "",
                            "aria-invalid": errors[f.key] ? "true" : undefined,
                            "aria-describedby": errors[f.key] ? `${id}-err` : undefined,
                        };
                        return (
                            <div key={f.key}>
                                <label htmlFor={id} className="mb-1 block text-xs font-semibold">
                                    {f.label}{f.required && <span className="text-red-600"> *</span>}
                                </label>
                                {f.file ? (
                                    <div>
                                        <input
                                            id={id}
                                            type="file"
                                            accept=".jpeg,.jpg,.pdf,image/jpeg,application/pdf"
                                            onChange={(e) => pickFile(f.key, e)}
                                            aria-invalid={errors[f.key] ? "true" : undefined}
                                            aria-describedby={`${id}-help${errors[f.key] ? ` ${id}-err` : ""}`}
                                            className="block w-full text-sm file:mr-3 file:rounded-lg file:border file:border-border file:bg-white file:px-3 file:py-2 file:text-sm"
                                        />
                                        <p id={`${id}-help`} className="mt-1 text-xs">JPEG, JPG or PDF. Maximum size 5 MB.</p>
                                        {values[f.key]?.name && (
                                            <p className="mt-1 flex items-center gap-2 text-xs text-heading">
                                                <span className="truncate">{values[f.key].name}</span>
                                                <button type="button" className="text-red-700 underline" onClick={() => clearFile(f.key)}>Remove</button>
                                            </p>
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
                <div className="mt-5 flex justify-end gap-2">
                    <button type="button" className="btn btn-outline" onClick={onCancel}>Cancel</button>
                    <button type="submit" className="btn btn-primary">Save</button>
                </div>
            </form>
        </div>
    );
}