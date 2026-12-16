import { ledgerApi } from "@/api/services/ledger.api";
import Button from "@/components/common/Button";
import DataTable from "@/components/common/DataTable";
import { Select } from "@/components/common/Input";
import Loader from "@/components/common/Loader";
import ViewToggle, { useViewMode } from "@/components/common/ViewToggle";
import EmptyState from "@/components/feedback/EmptyState";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { useAsync } from "@/hooks/useAsync";
import { formatDay, formatRupee } from "@/utils/billbook";
import { useState } from "react";
import { SECTION_HEADER } from "./ledger.constants";
import { Cash, DueCell, EntryAmount, EntryDetails, MoneyCard, PartyStatus, TypeChip } from "./LedgerBits";
import ModeDetailsModal, { MODE_OPTIONS, modeLabel } from "./ModeDetailsModal";

// Gradient strip on top of a grid card, by entry type
const CARD_STRIP = { PAYMENT_IN: "from-blue-600 to-indigo-500", EXPENSE: "from-[#b7410e] to-orange-400", REFUND: "from-red-600 to-rose-400" };

// One bordered box holds the Mode dropdown and, for NEFT / Cheque / UPI, the View (eye) and Edit (pencil) icons.
// Cash (the default) shows the dropdown only.
const MODE_BOX = "flex min-w-[9.5rem] items-center rounded-lg border border-border bg-white transition focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-200";
const MODE_SELECT = "w-full appearance-none bg-transparent py-1.5 pr-6 pl-2.5 text-sm text-heading outline-none disabled:opacity-60";
const MODE_BTN = "inline-flex size-7 items-center justify-center rounded-md border text-sm shadow-sm transition duration-200 focus-visible:outline-2 focus-visible:outline-offset-1 enabled:hover:-translate-y-0.5 enabled:hover:text-white enabled:hover:shadow-md enabled:active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40";
const MODE_BTN_VIEW = `${MODE_BTN} border-sky-300 bg-sky-50 text-sky-700 focus-visible:outline-sky-600 enabled:hover:border-sky-600 enabled:hover:bg-sky-600`;
const MODE_BTN_EDIT = `${MODE_BTN} border-amber-300 bg-amber-50 text-amber-700 focus-visible:outline-amber-500 enabled:hover:border-amber-500 enabled:hover:bg-amber-500`;

// Mode dropdown shown on every entry (table row and grid card).
// Voided entries show the saved mode as plain text.
function ModeCell({ entry: e, mode, hasDetails, busy, onChange, onView, onEditDetails }) {
  if (e.is_void) return <span>{modeLabel(mode)}</span>;
  return (
    <div className={MODE_BOX}>
      <div className="relative min-w-0 flex-1">
        <select className={MODE_SELECT} value={mode} disabled={busy} onChange={(ev) => onChange(e, ev.target.value)} aria-label={`Mode for entry of ${formatDay(e.entry_date)}`}>
          {MODE_OPTIONS.map((m) => (
            <option key={m.value} value={m.value}>{m.label}</option>
          ))}
        </select>
        <i className="bx bx-chevron-down pointer-events-none absolute top-1/2 right-1 -translate-y-1/2 text-base" aria-hidden="true" />
      </div>
      {mode !== "CASH" && (
        <div className="flex shrink-0 items-center gap-1.5 border-l border-border px-1.5 py-1">
          <button type="button" className={MODE_BTN_VIEW} disabled={!hasDetails || busy} title={hasDetails ? "View details" : "No details saved yet"} aria-label={`View ${modeLabel(mode)} details`} onClick={() => onView(e, mode)}>
            <i className="bx bx-show" aria-hidden="true" />
          </button>
          <button type="button" className={MODE_BTN_EDIT} disabled={busy} title={hasDetails ? "Edit details" : "Add details"} aria-label={`${hasDetails ? "Edit" : "Add"} ${modeLabel(mode)} details`} onClick={() => onEditDetails(e, mode)}>
            <i className="bx bx-edit-alt" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

function EntryCard({ entry: e, modeProps, onEdit, onVoid }) {
  return (
    <article className={`flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${e.is_void ? "opacity-60" : ""}`}>
      <span className={`h-1.5 bg-linear-to-r ${e.is_void ? "from-slate-300 to-slate-200" : CARD_STRIP[e.type]}`} aria-hidden="true" />
      <div className="flex items-center justify-between gap-2 px-4 pt-3">
        <TypeChip type={e.type} />
        <span className="flex items-center gap-1 text-xs whitespace-nowrap">
          <i className="bx bx-calendar" aria-hidden="true" /> {formatDay(e.entry_date)}
        </span>
      </div>
      <div className="flex-1 px-4 py-3">
        <EntryDetails entry={e} showParty={false} />
        <div className="mt-2">
          <p className="mb-1 text-xs tracking-wide uppercase">Mode</p>
          <ModeCell entry={e} {...modeProps(e)} />
        </div>
        <p className="mt-2 text-xl font-bold">
          <EntryAmount entry={e} />
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 border-t border-border bg-linear-to-r from-slate-50 to-indigo-50/50 px-4 py-2.5 text-xs">
        <div className="min-w-0">
          <p className="tracking-wide uppercase">Balance due</p>
          <p className="mt-0.5 text-sm font-semibold text-heading">{e.is_void ? "—" : <DueCell due={e.balance_due} advance={e.advance} />}</p>
        </div>
        <div className="min-w-0">
          <p className="tracking-wide uppercase">Cash position</p>
          <p className="mt-0.5 text-sm font-semibold text-heading">{e.is_void ? "—" : <Cash value={e.cash_position} />}</p>
        </div>
      </div>
      {!e.is_void && (
        <div className="flex justify-end gap-1 border-t border-border px-3 py-1.5">
          <Button variant="icon" icon="bx-edit" title="Edit" aria-label={`Edit entry of ${formatDay(e.entry_date)}`} onClick={() => onEdit(e)} />
          <Button variant="icon" icon="bx-block" title="Void" aria-label={`Void entry of ${formatDay(e.entry_date)}`} onClick={() => onVoid(e)} />
        </div>
      )}
    </article>
  );
}

export default function PartyLedger({ version, parties, partyId, onSelect, onEditParty, onEditEntry, onVoid }) {
  const [refresh, setRefresh] = useState(0); // bumped after a mode is saved, to reload this ledger
  const { data, loading, error } = useAsync(() => (partyId ? ledgerApi.partyLedger(partyId) : Promise.resolve(null)), [partyId, version, refresh]);
  const [view, setView] = useViewMode("ledger.party.view");
  const party = data?.party;

  // --- Payment mode (saved through the API: PUT /ledger/entries/:id/mode) ---
  // The API returns entry.mode (old entries come back as CASH) and entry.mode_details.
  const [pending, setPending] = useState(null); // { entry, mode } while the details modal is open
  const [busyId, setBusyId] = useState(null); // entry whose mode is being saved
  const [modeError, setModeError] = useState("");

  const getMode = (e) => e.mode ?? "CASH";
  const getDetails = (e) => e.mode_details ?? {};
  const requestId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;

  const persistMode = async (entry, payload) => {
    await ledgerApi.saveEntryMode(entry.id, payload, requestId());
    setRefresh((n) => n + 1);
  };

  const handleModeChange = async (e, next) => {
    setModeError("");
    if (next === "CASH") {
      // Cash: no modal; saved straight away, any earlier details are cleared
      setBusyId(e.id);
      try {
        await persistMode(e, { mode: "CASH", details: {} });
      } catch (err) {
        setModeError(err?.message || "The mode could not be saved. Please try again.");
      } finally {
        setBusyId(null);
      }
    } else {
      // The dropdown stays on the saved value until the modal is saved
      setPending({ entry: e, mode: next });
    }
  };
  const openDetails = (e, mode) => setPending({ entry: e, mode });
  const viewDetails = (e, mode) => setPending({ entry: e, mode, readOnly: true });
  // The modal shows its own error when this throws
  const saveDetails = async ({ details, receiptFile, removeReceipt }) => {
    await persistMode(pending.entry, { mode: pending.mode, details, receiptFile, removeReceipt });
    setPending(null);
  };
  const modeProps = (e) => ({
    mode: getMode(e),
    hasDetails: Object.keys(getDetails(e)).length > 0,
    busy: busyId === e.id,
    onChange: handleModeChange,
    onView: viewDetails,
    onEditDetails: openDetails,
  });
  const sameMode = pending && getMode(pending.entry) === pending.mode;

  const columns = [
    { key: "entry_date", header: "Date", render: (e) => <span className="whitespace-nowrap">{formatDay(e.entry_date)}</span> },
    { key: "type", header: "Type", render: (e) => <TypeChip type={e.type} /> },
    { key: "details", header: "Details", render: (e) => <EntryDetails entry={e} showParty={false} /> },
    { key: "mode", header: "Mode", render: (e) => <ModeCell entry={e} {...modeProps(e)} /> },
    { key: "amount", header: "Amount", className: "text-right", render: (e) => <EntryAmount entry={e} /> },
    { key: "due", header: "Balance due", className: "text-right", render: (e) => (e.is_void ? "—" : <DueCell due={e.balance_due} advance={e.advance} />) },
    { key: "cash", header: "Cash position", className: "text-right", render: (e) => (e.is_void ? "—" : <Cash value={e.cash_position} />) },
    {
      key: "actions",
      header: "Actions",
      render: (e) =>
        e.is_void ? null : (
          <div className="flex gap-1">
            <Button variant="icon" icon="bx-edit" title="Edit" aria-label={`Edit entry of ${formatDay(e.entry_date)}`} onClick={() => onEditEntry(e)} />
            <Button variant="icon" icon="bx-block" title="Void" aria-label={`Void entry of ${formatDay(e.entry_date)}`} onClick={() => onVoid(e)} />
          </div>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <Select className="w-full sm:w-72" label="Party" placeholder="Select a party" options={parties.map((p) => ({ value: String(p.id), label: p.name }))} value={partyId ? String(partyId) : ""} onChange={(e) => onSelect(e.target.value ? Number(e.target.value) : null)} />
        {party && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" icon="bx-edit" onClick={() => onEditParty(party)}>Edit party</Button>
            <a className="btn btn-outline" href={ledgerApi.statementUrl(party.id, "pdf")} title="Statement for the party (no expenses or margin)">
              <i className="bx bxs-file-pdf" aria-hidden="true" /> PDF
            </a>
            <a className="btn btn-outline" href={ledgerApi.statementUrl(party.id, "xlsx")} title="Statement for the party (no expenses or margin)">
              <i className="bx bx-spreadsheet" aria-hidden="true" /> Excel
            </a>
          </div>
        )}
      </div>

      {!partyId ? (
        <EmptyState icon="bx-user-circle" message="Select a party to see its ledger." />
      ) : error ? (
        <ErrorMessage message={error} />
      ) : !party && loading ? (
        <Loader />
      ) : party ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <h5 className="text-base">{party.name}</h5>
            <PartyStatus status={party.status} />
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6" aria-label="Party summary">
            <MoneyCard label="Deal amount" value={party.deal} icon="bx-briefcase" />
            <MoneyCard label="Received" value={party.received} tone="in" icon="bx-down-arrow-circle" />
            {party.advance > 0 ? (
              <MoneyCard label="Advance / Credit" value={party.advance} tone="in" note="Paid more than the deal" icon="bx-badge-check" />
            ) : (
              <MoneyCard label="Balance due" value={party.balanceDue} icon="bx-time" />
            )}
            <MoneyCard label="Expense" value={party.expense} tone="out" icon="bx-up-arrow-circle" />
            <MoneyCard label="Cash position" value={party.cashPosition} tone={party.cashPosition < 0 ? "negative" : "plain"} note={party.cashPosition < 0 ? "My own money is invested" : "Received minus expense"} icon="bx-wallet" />
            <MoneyCard label={party.marginLabel} value={party.margin} tone={party.margin < 0 ? "negative" : "plain"} note="Deal minus expense" icon="bx-line-chart" />
          </div>
          {modeError && <ErrorMessage message={modeError} />}
          <section className="card overflow-hidden" aria-label="Ledger">
            <div className={SECTION_HEADER}>
              <h5 className="flex items-center gap-2 text-base"><i className="bx bx-list-ul text-indigo-600" aria-hidden="true" /> Ledger</h5>
              <div className="flex flex-wrap items-center gap-3">
                <ViewToggle view={view} onChange={setView} label="Ledger view" />
              </div>
            </div>
            {view === "grid" ? (
              data.ledger.length ? (
                <div className="grid grid-cols-1 gap-4 bg-linear-to-b from-slate-50/60 to-white p-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Ledger cards">
                  {data.ledger.map((e) => (
                    <EntryCard key={e.id} entry={e} modeProps={modeProps} onEdit={onEditEntry} onVoid={onVoid} />
                  ))}
                </div>
              ) : (
                <EmptyState icon="bx-list-ul" message={`No entries yet. Deal amount: ${formatRupee(party.deal)}.`} />
              )
            ) : (
              <DataTable columns={columns} rows={data.ledger} emptyText={`No entries yet. Deal amount: ${formatRupee(party.deal)}.`} />
            )}
          </section>
        </>
      ) : null}

      {pending && (
        <ModeDetailsModal
          key={`${pending.entry.id}-${pending.mode}-${pending.readOnly ? "view" : "edit"}`}
          mode={pending.mode}
          readOnly={Boolean(pending.readOnly)}
          initial={sameMode ? getDetails(pending.entry) : {}}
          receiptHref={sameMode && getDetails(pending.entry).receipt ? ledgerApi.receiptUrl(pending.entry.id) : undefined}
          onSave={saveDetails}
          onCancel={() => setPending(null)}
        />
      )}
    </div>
  );
}