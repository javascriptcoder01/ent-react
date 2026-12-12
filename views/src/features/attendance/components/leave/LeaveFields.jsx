// Fields shared by Apply Leave and Admin Add Leave: dates, half day, preview, reason
import Input, { Textarea } from "@/components/common/Input";
import LeaveDaysPreview from "./LeaveDaysPreview";

export default function LeaveFields({ values, errors, onChange, count, type, available }) {
  const singleDay = Boolean(values.fromDate) && values.fromDate === values.toDate;

  const set = (changes) => {
    const next = { ...values, ...changes };
    // When "From" changes and "To" is empty or earlier, set "To" = "From"
    if (changes.fromDate && (!next.toDate || next.toDate < next.fromDate)) next.toDate = next.fromDate;
    if (next.fromDate !== next.toDate) next.dayType = "FULL"; // half day is allowed for a single date only
    onChange(next);
  };

  const bind = (name) => ({ value: values[name], error: errors[name], onChange: (event) => set({ [name]: event.target.value }) });

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input type="date" label="From" required {...bind("fromDate")} />
        <Input type="date" label="To" required min={values.fromDate || undefined} {...bind("toDate")} />
      </div>
      <div>
        <label className={`flex items-center gap-2 ${singleDay ? "" : "opacity-50"}`}>
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={values.dayType === "HALF"}
            disabled={!singleDay}
            onChange={(e) => set({ dayType: e.target.checked ? "HALF" : "FULL" })}
          />
          Half day <span className="text-xs">(single date only)</span>
        </label>
        {errors.dayType && <p className="mt-1 text-xs text-danger">{errors.dayType}</p>}
      </div>
      <LeaveDaysPreview count={count} type={type} available={available} />
      <Textarea label="Reason" required maxLength={500} {...bind("reason")} />
    </>
  );
}