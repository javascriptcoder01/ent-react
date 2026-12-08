import { useId } from "react";

export function Field({ id, label, error, required, className = "", children }) {
  return (
    <div className={className}>
      {label && (
        <label className="label" htmlFor={id}>
          {label}
          {required && <span className="text-danger"> *</span>}
        </label>
      )}
      {children}
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}

const inputClass = (error, extra = "") => `input ${error ? "input-invalid" : ""} ${extra}`;

export default function Input({ label, error, required, className, inputClassName, ...props }) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error} required={required} className={className}>
      <input id={id} className={inputClass(error, inputClassName)} aria-label={label ? undefined : props.placeholder} {...props} />
    </Field>
  );
}

export function Textarea({ label, error, required, className, rows = 3, ...props }) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error} required={required} className={className}>
      <textarea id={id} rows={rows} className={inputClass(error)} {...props} />
    </Field>
  );
}

// options: [{ value, label }]
export function Select({ label, error, required, className, inputClassName, options = [], placeholder, children, ...props }) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error} required={required} className={className}>
      <select id={id} className={inputClass(error, inputClassName)} aria-label={label ? undefined : placeholder} {...props}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
        {children}
      </select>
    </Field>
  );
}
