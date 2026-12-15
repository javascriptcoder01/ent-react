import { useState } from "react";
import Button from "@/components/common/Button";
import Input, { Select } from "@/components/common/Input";
import { currentMonthKey, currentYear, shiftMonth, todayKey, yearOptions } from "@/utils/billbook";
import { MIN_YEAR, MONTHS, PERIOD_TYPES } from "../billbook.constants";

const MAX_CUSTOM_DAYS = 1830; // same limit as the server (about 5 years)
const DAY_MS = 86400000;
const pad = (n) => String(n).padStart(2, "0");

function customError(from, to) {
  if (!from || !to) return "Select both dates.";
  if (from > to) return "From date cannot be after To date.";
  if ((new Date(`${to}T00:00:00`) - new Date(`${from}T00:00:00`)) / DAY_MS + 1 > MAX_CUSTOM_DAYS) return "The date range cannot be longer than 5 years.";
  return "";
}

// Monthly | Yearly | Custom period picker. value / onChange use the period shape of utils/billbook.js
export default function PeriodFilter({ value, onChange }) {
  const thisMonth = currentMonthKey();
  const [draft, setDraft] = useState({ from: value.from ?? `${thisMonth}-01`, to: value.to ?? todayKey() });

  // Switching the type picks a sensible period of that type at once
  const switchType = (type) => {
    if (type === value.period) return;
    if (type === "month") onChange({ period: "month", month: thisMonth });
    else if (type === "year") onChange({ period: "year", year: String(currentYear()) });
    else {
      const range = { from: `${thisMonth}-01`, to: todayKey() };
      setDraft(range);
      onChange({ period: "custom", ...range });
    }
  };

  const [year, month] = (value.month ?? thisMonth).split("-");
  const setMonth = (key) => onChange({ period: "month", month: key > thisMonth ? thisMonth : key });
  const monthOptions = MONTHS.map((label, i) => ({ value: pad(i + 1), label })).filter((m) => `${year}-${m.value}` <= thisMonth);
  const error = customError(draft.from, draft.to);
  const applied = value.period === "custom" && draft.from === value.from && draft.to === value.to;

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="inline-flex h-[38px] items-center gap-1 rounded-md border border-border bg-surface p-0.5" role="group" aria-label="Period type">
        {PERIOD_TYPES.map((t) => (
          <button
            key={t.value}
            type="button"
            aria-pressed={value.period === t.value}
            onClick={() => switchType(t.value)}
            className={`h-full rounded px-3 text-sm font-medium transition ${value.period === t.value ? "bg-primary text-white shadow-sm" : "text-text hover:bg-body"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {value.period === "month" && (
        <>
          <Button variant="outline" icon="bx-chevron-left" aria-label="Previous month" title="Previous month" disabled={value.month <= `${MIN_YEAR}-01`} onClick={() => setMonth(shiftMonth(value.month, -1))} />
          <Select aria-label="Month" className="w-28" options={monthOptions} value={month} onChange={(e) => setMonth(`${year}-${e.target.value}`)} />
          <Select aria-label="Year" className="w-28" options={yearOptions()} value={year} onChange={(e) => setMonth(`${e.target.value}-${month}`)} />
          <Button variant="outline" icon="bx-chevron-right" aria-label="Next month" title="Next month" disabled={value.month >= thisMonth} onClick={() => setMonth(shiftMonth(value.month, 1))} />
          <Button variant="label" disabled={value.month === thisMonth} onClick={() => setMonth(thisMonth)}>
            This month
          </Button>
        </>
      )}

      {value.period === "year" && <Select aria-label="Year" className="w-32" options={yearOptions()} value={value.year} onChange={(e) => onChange({ period: "year", year: e.target.value })} />}

      {value.period === "custom" && (
        <>
          <Input label="From" type="date" className="w-40" max={todayKey()} value={draft.from} onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))} />
          <Input label="To" type="date" className="w-40" max={todayKey()} value={draft.to} onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))} />
          <Button icon="bx-check" disabled={Boolean(error) || applied} onClick={() => onChange({ period: "custom", ...draft })}>
            Apply
          </Button>
          {error && draft.from && draft.to && <p className="w-full text-xs text-danger">{error}</p>}
        </>
      )}
    </div>
  );
}
