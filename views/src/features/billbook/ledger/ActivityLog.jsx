import { useState } from "react";
import { ledgerApi } from "@/api/services/ledger.api";
import DataTable from "@/components/common/DataTable";
import Pagination from "@/components/common/Pagination";
import ViewToggle, { useViewMode } from "@/components/common/ViewToggle";
import EmptyState from "@/components/feedback/EmptyState";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import Loader from "@/components/common/Loader";
import { useAsync } from "@/hooks/useAsync";
import { formatDateTime } from "@/utils/formatters";
import { formatDay, formatRupee } from "@/utils/billbook";
import { ENTRY_TYPES, FIELD_LABELS, PARTY_STATUSES } from "./ledger.constants";

const ACTIONS = { CREATE: "Added", UPDATE: "Edited", VOID: "Voided" };
// Grid card colours by action: strip on top + badge
const ACTION_STYLE = {
  CREATE: { strip: "from-emerald-500 to-teal-400", badge: "bg-emerald-50 text-emerald-700", icon: "bx-plus-circle" },
  UPDATE: { strip: "from-amber-500 to-yellow-400", badge: "bg-amber-50 text-amber-700", icon: "bx-edit" },
  VOID: { strip: "from-red-600 to-rose-400", badge: "bg-red-50 text-danger", icon: "bx-block" },
};

// A logged value as text
function show(field, value, partyName) {
  if (value === null || value === undefined || value === "") return "—";
  if (field === "amount" || field === "deal_amount") return formatRupee(value);
  if (field === "entry_date") return formatDay(value);
  if (field === "type") return ENTRY_TYPES[value]?.label ?? value;
  if (field === "status") return PARTY_STATUSES.find((s) => s.value === value)?.label ?? value;
  if (field === "is_void") return value ? "Yes" : "No";
  if (field === "party_id") return partyName(value);
  return String(value);
}

// Old -> new for every changed field of one log row
function ChangeList({ log, partyName, className = "" }) {
  if (!log.changes) return <span className="text-xs">—</span>;
  return (
    <ul className={`space-y-0.5 text-xs ${className}`}>
      {Object.entries(log.changes).map(([field, [before, after]]) => (
        <li key={field}>
          <span className="font-medium text-heading">{FIELD_LABELS[field] ?? field}:</span> {show(field, before, partyName)} → {show(field, after, partyName)}
        </li>
      ))}
    </ul>
  );
}

// One log row as a card (grid view)
function LogCard({ log, partyName }) {
  const style = ACTION_STYLE[log.action] ?? ACTION_STYLE.UPDATE;
  const party = log.party_name ?? (log.entity === "ENTRY" ? "General" : "—");
  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <span className={`h-1.5 bg-linear-to-r ${style.strip}`} aria-hidden="true" />
      <div className="flex items-start justify-between gap-2 px-4 pt-3">
        <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-semibold ${style.badge}`}>
          <i className={`bx ${style.icon}`} aria-hidden="true" /> {ACTIONS[log.action]} {log.entity === "PARTY" ? "party" : "entry"}
        </span>
        <span className="text-right text-xs whitespace-nowrap">{formatDateTime(log.createdAt)}</span>
      </div>
      <div className="flex-1 px-4 py-3">
        <p className="flex items-center gap-1.5 font-medium text-heading">
          <i className="bx bx-user-circle text-indigo-600" aria-hidden="true" /> {party}
        </p>
        <ChangeList log={log} partyName={partyName} className="mt-2 rounded-md bg-linear-to-r from-slate-50 to-indigo-50/50 p-2.5" />
      </div>
      <p className="border-t border-border px-4 py-2 text-xs">
        <i className="bx bx-user" aria-hidden="true" /> By <span className="font-medium text-heading">{log.done_by || "—"}</span>
      </p>
    </article>
  );
}

// Who changed what, when: old -> new for every field (list or grid)
export default function ActivityLog({ version, parties }) {
  const [page, setPage] = useState(1);
  const [view, setView] = useViewMode("ledger.activity.view"); // List by default, the choice is remembered
  const { data, loading, error } = useAsync(() => ledgerApi.activity({ page, limit: 25 }), [page, version], { logs: [], totalPages: 0, total: 0 });
  const partyName = (id) => parties.find((p) => String(p.id) === String(id))?.name ?? `#${id}`;

  const columns = [
    { key: "createdAt", header: "When", render: (l) => <span className="whitespace-nowrap">{formatDateTime(l.createdAt)}</span> },
    { key: "done_by", header: "Who" },
    { key: "what", header: "What", render: (l) => <span className="whitespace-nowrap">{ACTIONS[l.action]} {l.entity === "PARTY" ? "party" : "entry"}</span> },
    { key: "party", header: "Party", render: (l) => l.party_name ?? (l.entity === "ENTRY" ? "General" : "—") },
    {
      key: "changes",
      header: "Old → New",
      render: (l) => <ChangeList log={l} partyName={partyName} className="min-w-56" />,
    },
  ];

  return (
    <section className="card overflow-hidden" aria-label="Activity log">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-linear-to-r from-indigo-50 via-white to-white px-5 py-3.5">
        <h5 className="flex items-center gap-2 text-base"><i className="bx bx-history text-indigo-600" aria-hidden="true" /> Activity log</h5>
        <ViewToggle view={view} onChange={setView} label="Activity log view" />
      </div>
      {view === "grid" ? (
        error ? (
          <ErrorMessage message={error} className="m-5" />
        ) : loading && !data.logs.length ? (
          <Loader />
        ) : !data.logs.length ? (
          <EmptyState icon="bx-history" message="No activity yet." />
        ) : (
          <div className="grid grid-cols-1 gap-4 bg-linear-to-b from-slate-50/60 to-white p-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Activity cards">
            {data.logs.map((l) => (
              <LogCard key={l.id} log={l} partyName={partyName} />
            ))}
          </div>
        )
      ) : (
        <DataTable columns={columns} rows={data.logs} loading={loading} error={error} emptyText="No activity yet." />
      )}
      {data.totalPages > 1 && <Pagination page={page} totalPages={data.totalPages} onChange={setPage} info={`${data.total} changes`} />}
    </section>
  );
}
