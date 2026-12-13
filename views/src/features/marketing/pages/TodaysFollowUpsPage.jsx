import { useState } from "react";
import { Link } from "react-router-dom";
import { clientApi } from "@/api/services/marketing.api";
import Card from "@/components/common/Card";
import DataTable from "@/components/common/DataTable";
import IconLink from "@/components/common/IconLink";
import { Select } from "@/components/common/Input";
import Loader from "@/components/common/Loader";
import Pagination from "@/components/common/Pagination";
import ViewToggle, { useViewMode } from "@/components/common/ViewToggle";
import EmptyState from "@/components/feedback/EmptyState";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { useAsync } from "@/hooks/useAsync";
import { useLocations } from "@/hooks/useLocations";
import { FOLLOWUP_RANGES } from "@/utils/constants";
import { formatDateTime } from "@/utils/formatters";

const CARDS_PER_PAGE = 12;

function CardRow({ icon, label, children }) {
  return (
    <div className="flex items-start gap-2.5">
      <i className={`bx ${icon} mt-0.5 text-base text-primary`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <span className="text-[11px] font-medium tracking-wide uppercase">{label}</span>
        <p className="break-words text-heading">{children || "N/A"}</p>
      </div>
    </div>
  );
}

export default function TodaysFollowUpsPage() {
  const [range, setRange] = useState("today");
  const [view, setView] = useViewMode("clientFollowUps.view");
  const [cardPage, setCardPage] = useState(1);
  const { stateName } = useLocations();
  const { data, loading, error } = useAsync(() => clientApi.todaysFollowUps(range), [range], []);

  const columns = [
    { key: "client_id", header: "Client ID" },
    { key: "name", header: "Client Name", render: (f) => f.client.clientName },
    { key: "phone", header: "Phone", render: (f) => f.client.phoneNumber },
    { key: "email", header: "Email", render: (f) => f.client.email || "N/A" },
    { key: "city", header: "City", render: (f) => f.client.city || "N/A" },
    { key: "state", header: "State", render: (f) => stateName(f.client.state) },
    { key: "nextFollowUpTime", header: "Next Follow-Up", render: (f) => formatDateTime(f.nextFollowUpTime) },
    { key: "actions", header: "Actions", render: (f) => <IconLink solid to={`/marketing/track-client?id=${f.client_id}`} icon="bx-right-arrow-alt" label="Follow up" /> },
  ];

  const rows = data ?? [];
  const totalCardPages = Math.max(1, Math.ceil(rows.length / CARDS_PER_PAGE));
  const currentCardPage = Math.min(cardPage, totalCardPages);
  const visibleCards = rows.slice((currentCardPage - 1) * CARDS_PER_PAGE, currentCardPage * CARDS_PER_PAGE);
  const changeRange = (value) => {
    setRange(value);
    setCardPage(1);
  };

  const cards = (
    <div className="p-5">
      {error ? (
        <ErrorMessage message={error} />
      ) : loading ? (
        <Loader />
      ) : !rows.length ? (
        <EmptyState message="No follow-ups in this period" />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
          {visibleCards.map((f) => (
            <article key={f.id ?? `${f.client_id}-${f.nextFollowUpTime}`} className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-card transition hover:border-primary/40">
              <div className="flex items-start gap-3 border-b border-border bg-primary-soft/40 px-4 py-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-surface text-lg text-primary" aria-hidden="true">
                  <i className="bx bx-user" />
                </span>
                <div className="min-w-0">
                  <h6 className="break-words text-base">{f.client.clientName}</h6>
                  <p className="text-xs">Client ID {f.client_id}</p>
                </div>
              </div>
              <div className="grid flex-1 grid-cols-2 gap-x-4 gap-y-3 px-4 py-3 text-sm">
                <div className="col-span-2">
                  <CardRow icon="bx-alarm" label="Next Follow-Up">{formatDateTime(f.nextFollowUpTime)}</CardRow>
                </div>
                <CardRow icon="bx-phone" label="Phone">{f.client.phoneNumber}</CardRow>
                <CardRow icon="bx-map-pin" label="State & City">{[stateName(f.client.state), f.client.city].filter(Boolean).join(", ")}</CardRow>
                <div className="col-span-2">
                  <CardRow icon="bx-envelope" label="Email">{f.client.email}</CardRow>
                </div>
              </div>
              <div className="border-t border-border bg-body/50 px-4 py-3">
                <Link to={`/marketing/track-client?id=${f.client_id}`} className="btn btn-primary btn-sm w-full" aria-label={`Follow up ${f.client.clientName}`}>
                  <i className="bx bx-right-arrow-alt" aria-hidden="true" /> Follow up
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
      {!loading && !error && totalCardPages > 1 && <Pagination page={currentCardPage} totalPages={totalCardPages} onChange={setCardPage} />}
    </div>
  );

  return (
    <Card
      title="Client Follow-Ups"
      bodyClassName=""
      actions={
        <>
          <ViewToggle view={view} onChange={setView} label="Follow-ups view" />
          <Select aria-label="Range" options={FOLLOWUP_RANGES} value={range} onChange={(e) => changeRange(e.target.value)} />
        </>
      }
    >
      {view === "grid" ? cards : <DataTable columns={columns} rows={data} loading={loading} error={error} pageSize={20} emptyText="No follow-ups in this period" />}
    </Card>
  );
}
