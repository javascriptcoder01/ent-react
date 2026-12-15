import { useState } from "react";
import { ledgerApi } from "@/api/services/ledger.api";
import Button from "@/components/common/Button";
import DataTable from "@/components/common/DataTable";
import Input, { Select } from "@/components/common/Input";
import Loader from "@/components/common/Loader";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { useAsync } from "@/hooks/useAsync";
import { formatDay, formatRupee } from "@/utils/billbook";
import { PARTY_STATUSES, SECTION_HEADER } from "./ledger.constants";
import { Cash, DueCell, EntryAmount, EntryDetails, MoneyCard, PartyStatus, TypeChip } from "./LedgerBits";

const EMPTY = { from: "", to: "", party_id: "", status: "" };

// Dashboard: totals (receivable, money invested and margins as of today; received / spent within the date range),
// party-wise table and recent entries. onOpenParty(id) shows that party's ledger.
export default function LedgerDashboard({ version, parties, onOpenParty }) {
  const [filters, setFilters] = useState(EMPTY);
  const rangeError = filters.from && filters.to && filters.from > filters.to ? "From date cannot be after To date." : "";
  const query = Object.fromEntries(Object.entries(filters).filter(([k, v]) => v && !(rangeError && (k === "from" || k === "to"))));
  const { data, loading, error } = useAsync(() => ledgerApi.dashboard(query), [version, JSON.stringify(query)]);
  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));
  const c = data?.cards;

  // TODO: wire up the party Delete API (UI only for now).
  const handleDeleteParty = (party) => {
    void party;
  };

  const partyColumns = [
    { key: "name", header: "Party", render: (p) => <button type="button" className="text-left font-medium text-primary hover:underline" onClick={() => onOpenParty(p.id)}>{p.name}</button> },
    { key: "status", header: "Status", render: (p) => <PartyStatus status={p.status} /> },
    { key: "deal", header: "Deal", className: "text-right", render: (p) => <span className="whitespace-nowrap tabular-nums">{formatRupee(p.deal)}</span> },
    { key: "received", header: "Received", className: "text-right", render: (p) => <span className="whitespace-nowrap text-blue-700 tabular-nums">{formatRupee(p.received)}</span> },
    { key: "due", header: "Balance due", className: "text-right", render: (p) => <DueCell due={p.balanceDue} advance={p.advance} /> },
    { key: "expense", header: "Expense", className: "text-right", render: (p) => <span className="whitespace-nowrap text-[#b7410e] tabular-nums">{formatRupee(p.expense)}</span> },
    { key: "cash", header: "Cash position", className: "text-right", render: (p) => <Cash value={p.cashPosition} /> },
    {
      key: "margin",
      header: "Margin",
      className: "text-right",
      render: (p) => (
        <span className="block whitespace-nowrap tabular-nums">
          {formatRupee(p.margin)}
          <span className="block text-xs">{p.marginLabel}</span>
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (p) => (
        <div className="flex gap-1">
          <Button variant="icon" icon="bx-trash" title="Delete" className="hover:bg-red-50! hover:text-red-600! focus-visible:text-red-600!" aria-label={`Delete party ${p.name}`} onClick={() => handleDeleteParty(p)} />
        </div>
      ),
    },
  ];
  const recentColumns = [
    { key: "entry_date", header: "Date", render: (e) => <span className="whitespace-nowrap">{formatDay(e.entry_date)}</span> },
    { key: "type", header: "Type", render: (e) => <TypeChip type={e.type} /> },
    { key: "details", header: "Details", render: (e) => <EntryDetails entry={e} /> },
    { key: "amount", header: "Amount", className: "text-right", render: (e) => <EntryAmount entry={e} /> },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-linear-to-r from-slate-50 to-white p-3 md:grid-cols-5">
        <Input label="From" type="date" value={filters.from} onChange={set("from")} error={rangeError} />
        <Input label="To" type="date" value={filters.to} onChange={set("to")} />
        <Select label="Party" placeholder="All parties" options={parties.map((p) => ({ value: String(p.id), label: p.name }))} value={filters.party_id} onChange={set("party_id")} />
        <Select label="Status" placeholder="All statuses" options={PARTY_STATUSES} value={filters.status} onChange={set("status")} />
        <div className="flex items-end">
          <Button variant="outline" icon="bx-reset" className="w-full" disabled={!Object.values(filters).some(Boolean)} onClick={() => setFilters(EMPTY)}>Reset</Button>
        </div>
      </div>

      {error ? (
        <ErrorMessage message={error} />
      ) : !data && loading ? (
        <Loader />
      ) : data ? (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6" aria-label="Ledger summary">
            <MoneyCard label="Total receivable" value={c.totalReceivable} note={c.advance > 0 ? `Advance / Credit held: ${formatRupee(c.advance)}` : "Still to come from parties"} icon="bx-time" />
            <MoneyCard label="Total received" value={c.totalReceived} tone="in" note={data.range ? "In the selected dates" : "All dates"} icon="bx-down-arrow-circle" />
            <MoneyCard label="Party expenses" value={c.partyExpenses} tone="out" note={c.generalExpenses ? `+ ${formatRupee(c.generalExpenses)} general expenses` : "Spent on party work"} icon="bx-up-arrow-circle" />
            <MoneyCard label="My money invested" value={c.moneyInvested} tone={c.moneyInvested > 0 ? "negative" : "plain"} note="Spent more than received" icon="bx-wallet" />
            <MoneyCard label="Final margin" value={c.finalMargin} tone={c.finalMargin < 0 ? "negative" : "plain"} note="Parties with nothing due" icon="bx-check-circle" />
            <MoneyCard label="Expected margin" value={c.expectedMargin} tone={c.expectedMargin < 0 ? "negative" : "plain"} note="Parties still paying" icon="bx-line-chart" />
          </div>
          <p className="text-xs">Receivable, money invested and margins are as of today. Voided entries are not counted.</p>

          <section className="card overflow-hidden" aria-label="Party-wise">
            <div className={SECTION_HEADER}><h5 className="flex items-center gap-2 text-base"><i className="bx bx-group text-indigo-600" aria-hidden="true" /> Party-wise</h5></div>
            <DataTable columns={partyColumns} rows={data.parties} emptyText="No parties yet. Use New Party to add one." />
          </section>
          <section className="card overflow-hidden" aria-label="Recent entries">
            <div className={SECTION_HEADER}><h5 className="flex items-center gap-2 text-base"><i className="bx bx-time-five text-indigo-600" aria-hidden="true" /> Recent entries</h5></div>
            <DataTable columns={recentColumns} rows={data.recent} emptyText="No entries yet." />
          </section>
        </>
      ) : null}
    </div>
  );
}