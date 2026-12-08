const selectCls = "w-full rounded-md border border-border bg-white px-3 py-2 text-sm outline-none focus:border-primary";

export function WaSelect({ label, options, placeholder, className, ...rest }) {
    return (
        <label className={`block space-y-1.5 ${className ?? ""}`}>
            {label && <span className="label">{label}</span>}
            <select {...rest} aria-label={label || placeholder} className={selectCls}>
                {placeholder !== undefined && <option value="">{placeholder}</option>}
                {options.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                ))}
            </select>
        </label>
    );
}

export function WaBadge({ className, children }) {
    return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${className || "bg-gray-100 text-gray-700"}`}>{children}</span>;
}