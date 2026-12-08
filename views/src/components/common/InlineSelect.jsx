import { useEffect, useState } from "react";
import { useAction } from "@/hooks/useAction";

// A table-cell select that saves immediately and rolls back when saving fails
export default function InlineSelect({ value, options, onSave, success, label, disabled, style }) {
  const [current, setCurrent] = useState(value);
  const [run, busy] = useAction();

  useEffect(() => setCurrent(value), [value]);

  const change = async (event) => {
    const next = event.target.value;
    const previous = current;
    setCurrent(next);
    if (!(await run(() => onSave(next), { success }))) setCurrent(previous);
  };

  return (
    <select className="input min-w-32 py-1" aria-label={label} value={current ?? ""} onChange={change} disabled={disabled || busy} style={style?.(current)}>
      {!options.some((o) => o.value === current) && <option value={current ?? ""}>{current || "Select"}</option>}
      {options.map((option) => (
        <option key={option.value} value={option.value}>{option.label}</option>
      ))}
    </select>
  );
}
