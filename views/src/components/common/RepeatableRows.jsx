import Button from "./Button";
import Input, { Field } from "./Input";

/**
 * Editable list of rows (room types, contacts, services, POCs).
 * fields: [{ key, placeholder, type?, required? }]
 */
export default function RepeatableRows({ label, addLabel, rows, fields, onChange, className = "md:col-span-12" }) {
  const blank = () => Object.fromEntries(fields.map((f) => [f.key, ""]));
  const update = (index, key, value) => onChange(rows.map((row, i) => (i === index ? { ...row, [key]: value } : row)));

  return (
    <Field label={label} className={className}>
      <div className="space-y-2">
        {rows.map((row, index) => (
          // rows have no id; they are only appended or removed
          <div key={index} className="flex flex-wrap items-start gap-2 sm:flex-nowrap">
            {fields.map((field) => (
              <Input
                key={field.key}
                className="min-w-0 flex-1"
                type={field.type || "text"}
                required={field.required}
                placeholder={field.placeholder}
                value={row[field.key] ?? ""}
                onChange={(e) => update(index, field.key, e.target.value)}
              />
            ))}
            <Button variant="danger" icon="bx-x" aria-label="Remove" onClick={() => onChange(rows.filter((_, i) => i !== index))} />
          </div>
        ))}
      </div>
      <Button variant="label" size="sm" icon="bx-plus" className="mt-2" onClick={() => onChange([...rows, blank()])}>
        {addLabel}
      </Button>
    </Field>
  );
}
