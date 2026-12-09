import { useState } from "react";
import Button from "@/components/common/Button";
import DataTable from "@/components/common/DataTable";
import { Select } from "@/components/common/Input";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import WaPanel from "@/features/whatsapp/components/WaPanel";
import { WaBadge } from "@/features/whatsapp/components/WaUi";
import { titleCase } from "@/utils/formatters";
import ProgressBar from "./ProgressBar";

const percent = (value, total) => (total ? Math.round((value / total) * 100) : 0);

export function RetryError({ message, onRetry, className = "" }) {
  return (
    <div className={`flex flex-wrap items-center gap-3 ${className}`}>
      <ErrorMessage message={message} />
      {onRetry && <Button size="sm" variant="outline" icon="bx-refresh" onClick={onRetry}>Dobara try karein</Button>}
    </div>
  );
}

function Tile({ value, label, active, onClick }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={`rounded-md px-4 py-3 text-left transition ${active ? "bg-primary text-white" : "bg-primary-soft text-primary hover:brightness-95"}`}>
      <span className="block text-xl font-semibold">{value}</span>
      <span className="block text-xs uppercase">{label}</span>
    </button>
  );
}

/**
 * statuses: [[status, badgeClasses, barClasses]]
 * rows: message rows, each with { id, status }
 */
export default function CampaignDetails({ title, icon, subtitle, badge, statuses, counts, total, rows, loading, error, onRetry, warning, columns, onExport, onClose }) {
  const [filter, setFilter] = useState("");
  const processed = total - (counts.queued ?? 0) - (counts.sending ?? 0);
  const visible = filter ? rows.filter((r) => r.status === filter) : rows;
  const tones = Object.fromEntries(statuses.map(([status, tone]) => [status, tone]));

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

      {/* report hi na mile to koi number mat dikhao */}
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

          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
            <Tile value={total} label="Total" active={!filter} onClick={() => setFilter("")} />
            {statuses.map(([status]) => (
              <Tile key={status} value={counts[status] ?? 0} label={`${status} · ${percent(counts[status] ?? 0, total)}%`} active={filter === status} onClick={() => setFilter(status)} />
            ))}
          </div>

          <div className="my-4 flex flex-wrap items-center gap-3">
            <Select placeholder="All Statuses" value={filter} onChange={(e) => setFilter(e.target.value)} options={statuses.map(([status]) => ({ value: status, label: titleCase(status) }))} />
            <span className="text-xs">{visible.length} message(s)</span>
            <Button variant="outline" icon="bx-download" className="ml-auto" disabled={!visible.length} onClick={() => onExport(visible)}>Export Report</Button>
          </div>

          {error ? (
            <RetryError message={error} onRetry={onRetry} />
          ) : (
            <div className="rounded-md border border-border">
              <DataTable key={filter} columns={allColumns} rows={visible} loading={loading} pageSize={10} emptyText="No messages" />
            </div>
          )}
        </>
      )}
    </WaPanel>
  );
}
