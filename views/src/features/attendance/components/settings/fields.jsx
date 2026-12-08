// fields.jsx — settings tabs ke chhote inputs (common Input / Select par bane)
import { useState } from "react";
import Input, { Field, Select } from "@/components/common/Input";

const YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

// number input ki value: khali ho to "", warna Number
export const toNumber = (text) => (text === "" ? "" : Number(text));

export function YesNo({ value, onChange, ...props }) {
  return <Select {...props} options={YES_NO} value={value ? "yes" : "no"} onChange={(e) => onChange(e.target.value === "yes")} />;
}

const minutesLabel = (minutes) => (minutes < 60 ? `${minutes} min` : `${minutes / 60} hr`);

// Ready options + "Custom" number
export function PresetMinutes({ label, error, value, options, onChange }) {
  const [custom, setCustom] = useState(false);
  const isCustom = custom || !options.includes(value);

  const pick = (event) => {
    const next = event.target.value;
    setCustom(next === "custom");
    if (next !== "custom") onChange(Number(next));
  };

  return (
    <div>
      <Select
        label={label}
        error={isCustom ? undefined : error}
        value={isCustom ? "custom" : value}
        onChange={pick}
        options={[...options.map((m) => ({ value: m, label: minutesLabel(m) })), { value: "custom", label: "Custom" }]}
      />
      {isCustom && (
        <Input
          type="number"
          min="0"
          className="mt-2"
          placeholder="Minutes"
          error={error}
          value={value}
          onChange={(e) => onChange(toNumber(e.target.value))}
        />
      )}
    </div>
  );
}

// hours + minutes dikhao, value minutes mein
export function DurationInput({ label, error, value, onChange }) {
  const total = Number(value) || 0;
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  const update = (h, m) => onChange((Number(h) || 0) * 60 + (Number(m) || 0));

  return (
    <Field label={label} error={error}>
      <div className="flex items-center gap-2">
        <input type="number" min="0" max="24" className="input" aria-label={`${label} hours`} value={hours} onChange={(e) => update(e.target.value, minutes)} />
        <span>hr</span>
        <input type="number" min="0" max="59" className="input" aria-label={`${label} minutes`} value={minutes} onChange={(e) => update(hours, e.target.value)} />
        <span>min</span>
      </div>
    </Field>
  );
}
