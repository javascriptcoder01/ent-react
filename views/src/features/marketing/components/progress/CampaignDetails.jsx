import { useState } from "react";
import Button from "@/components/common/Button";
import DataTable from "@/components/common/DataTable";
import { Select } from "@/components/common/Input";
import Loader from "@/components/common/Loader";
import Pagination from "@/components/common/Pagination";
import ViewToggle, { useViewMode } from "@/components/common/ViewToggle";
import EmptyState from "@/components/feedback/EmptyState";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import WaPanel from "@/features/whatsapp/components/WaPanel";
import { WaBadge } from "@/features/whatsapp/components/WaUi";
import { useWaBalance } from "@/hooks/useWaBalance";
import { titleCase } from "@/utils/formatters";
import ProgressBar from "./ProgressBar";

const percent = (value, total) => (total ? Math.round((value / total) * 100) : 0);

export function RetryError({ message, onRetry, className = "" }) {
  return (
    <div className={`flex flex-wrap items-center gap-3 ${className}`}>
      <ErrorMessage message={message} />
      {onRetry && <Button size="sm" variant="outline" icon="bx-refresh" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

// One icon per status; any status without an entry (e.g. e-mail campaigns) gets the default icon
const TILE_ICONS = {
  queued: "bx-time-five",
  sending: "bx-loader-circle",
  sent: "bx-send",
  delivered: "bx-check-double",
  read: "bx-envelope-open",
  failed: "bx-error-circle",
  skipped: "bx-block",
};

// Compact, wide status card: icon, name, count and % on one line, with a progress line underneath.
// `tone` (tinted background + text colour) and `bar` (solid colour) come from the status list, so every card
// matches its badge and its progress-bar colour automatically
function Tile({ status, value, label, pct, tone, bar, active, onClick }) {
  const isTotal = !status;
  const palette = isTotal ? "bg-linear-to-br from-primary to-primary/75 text-white" : tone || "bg-primary-soft text-primary";
  const accent = isTotal ? "bg-white" : bar || "bg-primary";
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`group relative flex min-w-0 flex-col gap-2.5 overflow-hidden rounded-xl border px-3.5 py-3 text-left shadow-sm transition duration-150 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current ${palette} ${isTotal ? "border-transparent" : "border-current/15"} ${active ? "-translate-y-0.5 shadow-lg ring-2 ring-current ring-offset-2 ring-offset-surface" : ""}`}
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-linear-to-br from-white/40 to-transparent" />

      <span className="relative flex items-center gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/80 text-base text-current shadow-sm" aria-hidden="true">
          <i className={`bx ${isTotal ? "bx-message-square-detail" : TILE_ICONS[status] ?? "bx-label"}`} />
        </span>
        <span className="min-w-0 flex-1 truncate text-xs font-semibold tracking-wide uppercase">{label}</span>
        <span className="shrink-0 text-xl leading-none font-bold tabular-nums">{value}</span>
        <span className="shrink-0 rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-current tabular-nums">{pct}%</span>
      </span>

      {/* Progress line: fills with the percentage and gets deeper in colour as it grows */}
      <span className="relative h-2 overflow-hidden rounded-full bg-white/70" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`${label} ${pct}%`}>
        <span
          className={`relative block h-full rounded-full ${accent} transition-all duration-700 ease-out`}
          style={{ width: `${pct}%`, opacity: 0.55 + (pct / 100) * 0.45 }}
        >
          <span aria-hidden="true" className="absolute inset-0 rounded-full bg-linear-to-r from-white/35 via-transparent to-black/10" />
        </span>
      </span>
    </button>
  );
}

// Authkey wallet card (same look as the status cards). The line shows how much of the balance the
// messages still waiting to be sent will use; the card turns red when the balance is low or cannot cover them.
const LOW_BALANCE = 200;
function BalanceTile({ pendingMessages }) {
  const { balance, costPerMessage, loading, error } = useWaBalance();
  const known = balance !== null;
  const pendingCost = pendingMessages * costPerMessage;
  const pct = known && balance > 0 ? Math.min(100, Math.round((pendingCost / balance) * 100)) : known ? 100 : 0;
  const low = known && (balance < LOW_BALANCE || pendingCost > balance);
  const tone = low ? "bg-red-50 text-red-600" : "bg-amber-50 text-amber-600";
  const bar = low ? "bg-red-500" : "bg-amber-500";
  const title = known ? `Pending messages will use about ₹${pendingCost.toFixed(2)} of the balance` : "Authkey balance";

  return (
    <div title={known && !error ? `${title} (live)` : title} className={`group relative flex min-w-0 flex-col gap-2.5 overflow-hidden rounded-xl border border-current/15 px-3.5 py-3 text-left shadow-sm ${tone}`}>
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-linear-to-br from-white/40 to-transparent" />

      <span className="relative flex items-center gap-2.5">
        <span className="relative grid size-8 shrink-0 place-items-center rounded-lg bg-white/80 text-base text-current shadow-sm" aria-hidden="true">
          <i className="bx bx-wallet" />
          {known && !error && <span className="absolute -top-1 -right-1 size-2.5 animate-pulse rounded-full bg-current ring-2 ring-white" />}
        </span>
        <span className="flex-1 text-xs font-semibold tracking-wide whitespace-nowrap uppercase">Balance</span>
        <span className="shrink-0 text-xl leading-none font-bold tabular-nums">
          {known ? `₹${balance.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : loading ? "..." : "—"}
        </span>
      </span>

      <span className="relative h-2 overflow-hidden rounded-full bg-white/70" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`Pending messages use ${pct}% of the balance`}>
        <span className={`relative block h-full rounded-full ${bar} transition-all duration-700 ease-out`} style={{ width: `${pct}%`, opacity: 0.55 + (pct / 100) * 0.45 }}>
          <span aria-hidden="true" className="absolute inset-0 rounded-full bg-linear-to-r from-white/35 via-transparent to-black/10" />
        </span>
      </span>
    </div>
  );
}

const GRID_PAGE_SIZE = 12;
const cellValue = (column, row) => (column.render ? column.render(row) : row[column.key]);

// Grid view of the messages: one card per message (same data as the table, 12 cards per page)
function MessageGrid({ rows, allRows, columns, tones, bars, loading }) {
  const [page, setPage] = useState(1);
  if (loading) return <Loader />;
  if (!rows.length) return <EmptyState message="No messages" />;

  const [first, ...rest] = columns;
  const totalPages = Math.ceil(rows.length / GRID_PAGE_SIZE);
  const shown = rows.slice((page - 1) * GRID_PAGE_SIZE, page * GRID_PAGE_SIZE);

  return (
    <>
      <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((r) => (
          <article key={r.id ?? allRows.indexOf(r)} className={`relative flex min-w-0 flex-col gap-3 overflow-hidden rounded-xl border border-current/15 p-4 pt-5 shadow-sm transition duration-150 hover:-translate-y-0.5 hover:shadow-md ${tones[r.status] ?? "bg-primary-soft text-primary"}`}>
            <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-linear-to-br from-white/40 to-transparent" />
            <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-1 ${bars[r.status] ?? "bg-primary"}`} />

            <div className="relative flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/80 text-sm font-bold text-current shadow-sm">{allRows.indexOf(r) + 1}</span>
                <p className="min-w-0 font-semibold break-words text-current">{(first && cellValue(first, r)) || "N/A"}</p>
              </div>
              <WaBadge className="bg-white/80! text-current! shadow-sm">{titleCase(r.status)}</WaBadge>
            </div>

            {rest.length > 0 && (
              <dl className="relative grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                {rest.map((c) => (
                  <div key={c.key} className="min-w-0">
                    <dt className="text-[11px] font-medium tracking-wide uppercase opacity-70">{c.header}</dt>
                    <dd className="font-medium break-words text-current">{cellValue(c, r) || "N/A"}</dd>
                  </div>
                ))}
              </dl>
            )}

            {r.error && (
              <p className="relative flex items-start gap-1.5 rounded-md bg-white/70 px-3 py-2 text-xs font-medium text-red-600">
                <i className="bx bx-error-circle mt-px text-sm" aria-hidden="true" />
                <span className="min-w-0 break-words">{r.error}</span>
              </p>
            )}

            <p className="relative mt-auto flex items-center gap-1.5 border-t border-current/15 pt-2 text-xs opacity-80">
              <i className="bx bx-time-five text-sm" aria-hidden="true" />
              {r.updatedAt}
            </p>
          </article>
        ))}
      </div>
      <Pagination page={page} totalPages={totalPages} onChange={setPage} info={`${rows.length} message(s)`} />
    </>
  );
}

export default function CampaignDetails({ title, icon, subtitle, badge, statuses, counts, total, rows, loading, error, onRetry, warning, columns, onExport, onClose, showBalance = false }) {
  const [filter, setFilter] = useState("");
  const [view, setView] = useViewMode("campaign.messages.view"); // list (table) or grid (cards)
  const processed = total - (counts.queued ?? 0) - (counts.sending ?? 0);
  const visible = filter ? rows.filter((r) => r.status === filter) : rows;
  const tones = Object.fromEntries(statuses.map(([status, tone]) => [status, tone]));
  const bars = Object.fromEntries(statuses.map(([status, , bar]) => [status, bar]));

  const allColumns = [
    { key: "index", header: "#", render: (r) => rows.indexOf(r) + 1 },
    ...columns,
    { key: "status", header: "Status", render: (r) => <WaBadge className={tones[r.status]}>{titleCase(r.status)}</WaBadge> },
    { key: "updatedAt", header: "Updated At", render: (r) => r.updatedAt },
    { key: "error", header: "Error", render: (r) => r.error || "—" },
  ];

  return (
    <WaPanel title={title} icon={icon} onClose={onClose}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs">{subtitle}</p>
        {badge}
      </div>

      {warning && <p className="mb-3 rounded-md bg-warning/15 px-4 py-3 text-xs text-warning">{warning}</p>}

      {/* If the report itself could not be loaded, show no numbers at all */}
      {error && !total ? (
        <RetryError message={error} onRetry={onRetry} />
      ) : (
        <>
          <div className="mb-1 flex justify-between text-sm">
            <span>Overall progress</span>
            <span>{percent(processed, total)}%</span>
          </div>
          <ProgressBar statuses={statuses} counts={counts} total={total} className="h-2" />
          <ul className="mt-2 flex flex-wrap gap-3 text-xs">
            {statuses.map(([status, , bar]) => (
              <li key={status} className="flex items-center gap-1">
                <span className={`size-2 rounded-full ${bar}`} />
                {titleCase(status)}
              </li>
            ))}
          </ul>

          <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(14rem,1fr))] gap-3">
            <Tile value={total} label="Total" pct={100} active={!filter} onClick={() => setFilter("")} />
            {statuses.map(([status, tone, bar]) => (
              <Tile key={status} status={status} value={counts[status] ?? 0} label={titleCase(status)} pct={percent(counts[status] ?? 0, total)} tone={tone} bar={bar} active={filter === status} onClick={() => setFilter(status)} />
            ))}
            {showBalance && <BalanceTile pendingMessages={(counts.queued ?? 0) + (counts.sending ?? 0)} />}
          </div>

          <div className="my-4 flex flex-wrap items-center gap-3">
            <Select placeholder="All Statuses" value={filter} onChange={(e) => setFilter(e.target.value)} options={statuses.map(([status]) => ({ value: status, label: titleCase(status) }))} />
            <span className="text-xs">{visible.length} message(s)</span>
            <Button variant="outline" icon="bx-download" className="ml-auto" disabled={!visible.length} onClick={() => onExport(visible)}>Export Report</Button>
            <ViewToggle view={view} onChange={setView} label="Messages view" />
          </div>

          {error ? (
            <RetryError message={error} onRetry={onRetry} />
          ) : (
            <div className="rounded-md border border-border">
              {view === "grid" ? (
                <MessageGrid key={filter} rows={visible} allRows={rows} columns={columns} tones={tones} bars={bars} loading={loading} />
              ) : (
                <DataTable key={filter} columns={allColumns} rows={visible} loading={loading} pageSize={100} maxHeight="60rem" emptyText="No messages" />
              )}
            </div>
          )}
        </>
      )}
    </WaPanel>
  );
}