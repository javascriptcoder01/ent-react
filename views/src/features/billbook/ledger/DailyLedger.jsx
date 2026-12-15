import { useState } from "react";
import { ledgerApi } from "@/api/services/ledger.api";
import Button from "@/components/common/Button";
import Input, { Select } from "@/components/common/Input";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/feedback/EmptyState";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { useAsync } from "@/hooks/useAsync";
import { currentMonthKey, formatDay, formatRupee, todayKey } from "@/utils/billbook";
import { ENTRY_TYPES, IN_CLASS, OUT_CLASS } from "./ledger.constants";
import { EntryAmount, EntryDetails, MoneyCard, TypeChip } from "./LedgerBits";

// Every entry by date (party entries and general expenses) with the day's total in and out
export default function DailyLedger({ version, parties, onEditEntry, onVoid }) {
  const [filters, setFilters] = useState({ from: `${currentMonthKey()}-01`, to: todayKey(), type: "", party_id: "" });
  const rangeError = filters.from && filters.to && filters.from > filters.to ? "From date cannot be after To date." : "";
  const { data, loading, error } = useAsync(
    () => (rangeError ? Promise.resolve(null) : ledgerApi.daily(Object.fromEntries(Object.entries(filters).filter(([, v]) => v)))),
    [version, JSON.stringify(filters)],
  );
  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));
  const partyOptions = [{ value: "general", label: "General expenses only" }, ...parties.map((p) => ({ value: String(p.id), label: p.name }))];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-linear-to-r from-slate-50 to-white p-3 md:grid-cols-4">
        <Input label="From" type="date" value={filters.from} max={todayKey()} onChange={set("from")} error={rangeError} />
        <Input label="To" type="date" value={filters.to} max={todayKey()} onChange={set("to")} />
        <Select label="Type" placeholder="All types" options={Object.entries(ENTRY_TYPES).map(([value, t]) => ({ value, label: t.label }))} value={filters.type} onChange={set("type")} />
        <Select label="Party" placeholder="All parties" options={partyOptions} value={filters.party_id} onChange={set("party_id")} />
      </div>

      {error ? (
        <ErrorMessage message={error} />
      ) : !data && loading ? (
        <Loader />
      ) : data ? (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3" aria-label="Daily totals">
            <MoneyCard label="Total Credit" value={data.totals.in} tone="in" icon="bx-down-arrow-circle" />
            <MoneyCard label="Total Debit" value={data.totals.out} tone="out" icon="bx-up-arrow-circle" />
            <MoneyCard label="Net" value={data.totals.net} tone={data.totals.net < 0 ? "negative" : "plain"} icon="bx-transfer" />
          </div>
          {!data.days.length ? (
            <EmptyState icon="bx-calendar" message="No entries in these dates." />
          ) : (
            data.days.map((day) => (
              <section key={day.date} className="card overflow-hidden" aria-label={`Entries of ${formatDay(day.date)}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-linear-to-r from-indigo-50 via-white to-white px-4 py-2.5">
                  <h6 className="flex items-center gap-2 font-semibold text-heading"><i className="bx bx-calendar text-indigo-600" aria-hidden="true" /> {formatDay(day.date)}</h6>
                  <p className="text-sm">
                    <span className={IN_CLASS}>In {formatRupee(day.total_in)}</span> · <span className={OUT_CLASS}>Out {formatRupee(day.total_out)}</span>
                  </p>
                </div>
                <ul className="divide-y divide-border">
                  {day.entries.map((e) => (
                    <li key={e.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                      <TypeChip type={e.type} />
                      <div className="min-w-0 flex-1"><EntryDetails entry={e} /></div>
                      <EntryAmount entry={e} />
                      {!e.is_void && (
                        <span className="flex gap-1">
                          <Button variant="icon" icon="bx-edit" title="Edit" aria-label="Edit entry" onClick={() => onEditEntry(e)} />
                          <Button variant="icon" icon="bx-block" title="Void" aria-label="Void entry" onClick={() => onVoid(e)} />
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </>
      ) : null}
    </div>
  );
}
