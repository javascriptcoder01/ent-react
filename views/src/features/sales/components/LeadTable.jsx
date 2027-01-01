import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { leadApi } from "@/api/services/sales.api";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import DataTable from "@/components/common/DataTable";
import FilterBar from "@/components/common/FilterBar";
import IconLink from "@/components/common/IconLink";
import InlineSelect from "@/components/common/InlineSelect";
import Input, { Select } from "@/components/common/Input";
import Loader from "@/components/common/Loader";
import Pagination from "@/components/common/Pagination";
import StateCitySelect from "@/components/common/StateCitySelect";
import ViewToggle, { useViewMode } from "@/components/common/ViewToggle";
import EmptyState from "@/components/feedback/EmptyState";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { selectPermissions } from "@/features/auth/authSelectors";
import { useAppSelector } from "@/hooks/useAppSelector";
import { useAsync } from "@/hooks/useAsync";
import { useLocations } from "@/hooks/useLocations";
import { LEAD_PRIORITIES, LEAD_STATUS_TONES, LEAD_STATUSES } from "@/utils/constants";
import { formatDate, formatDateTime, titleCase } from "@/utils/formatters";

const EMPTY = { event_type: "", client_id: "", state: "", city: "", lead_status: "", priority: "" };
const VIEW_KEY = "leads.view"; // remembers Grid / List for this browser

// TODO: match these two keys with the lead list API response
const clientName = (l) => l.client_name || "N/A";
const clientContact = (l) => l.client_contact || "N/A";

// written in full so Tailwind can pick the classes up; key = number of filters
const FILTER_GRID = {
  4: "xl:grid-cols-[repeat(4,minmax(0,1fr))_auto]",
  5: "xl:grid-cols-[repeat(5,minmax(0,1fr))_auto]",
  6: "xl:grid-cols-[repeat(6,minmax(0,1fr))_auto]",
};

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

// fixedStatus="new" turns the list into the Inquiries page; viewToggle adds the Grid / List switch
export default function LeadTable({ title, fixedStatus, viewToggle = false }) {
  const navigate = useNavigate();
  const { stateName } = useLocations();
  const permissions = useAppSelector(selectPermissions);
  const isAdmin = (permissions?.admin ?? []).includes("dashboard"); // Client ID is for admin only
  const [savedView, setView] = useViewMode(VIEW_KEY);
  const view = viewToggle ? savedView : "list";
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState(EMPTY);
  const { data, loading, error, reload } = useAsync(() => leadApi.list({ page, limit: 50, lead_status: fixedStatus }), [page, fixedStatus]);
  const apply = (patch) => setFilters((f) => ({ ...f, ...patch }));
  const field = (name) => ({ value: filters[name], onChange: (e) => apply({ [name]: e.target.value }) });

  // filters apply to the loaded page, as before; Export applies them server-side
  const rows = (data?.leads ?? []).filter(
    (l) =>
      (l.event_type ?? "").toLowerCase().includes(filters.event_type.toLowerCase()) &&
      (!filters.client_id || String(l.client_id) === filters.client_id.trim()) &&
      (!filters.state || l.state === filters.state) &&
      (!filters.city || l.city === filters.city) &&
      (!filters.lead_status || l.lead_status === filters.lead_status) &&
      (!filters.priority || l.priority === filters.priority),
  );

  const saveStatus = async (lead, status) => {
    const result = await leadApi.setStatus(lead.id, status);
    if (fixedStatus && status !== fixedStatus) reload();
    return result;
  };

  const columns = [
    { key: "id", header: "Lead ID" },
    { key: "client_name", header: "Name", render: clientName },
    { key: "client_contact", header: "Contact", render: clientContact },
    ...(isAdmin ? [{ key: "client_id", header: "Client ID" }] : []),
    { key: "state", header: "State", render: (l) => stateName(l.state) },
    { key: "venue", header: "Venue" },
    { key: "event_date", header: "Event Date", render: (l) => formatDate(l.event_date) },
    { key: "lead_source", header: "Source", render: (l) => titleCase(l.lead_source) },
    { key: "lead_status", header: "Status", render: (l) => <InlineSelect label="Lead status" value={l.lead_status} options={LEAD_STATUSES} success={(r) => r.message} onSave={(v) => saveStatus(l, v)} /> },
    { key: "next_followup", header: "Next Follow-up", render: (l) => formatDateTime(l.next_followup) },
    { key: "createdBy", header: "Created By" },
    { key: "track", header: "Track", render: (l) => <IconLink solid to={`/sales/track-lead?id=${l.id}`} icon="bx-map" label="Track lead" /> },
  ];

  const statusSelect = (l) => <InlineSelect label="Lead status" value={l.lead_status} options={LEAD_STATUSES} success={(r) => r.message} onSave={(v) => saveStatus(l, v)} />;

  const cards = (
    <div className="p-5">
      {error ? (
        <ErrorMessage message={error} />
      ) : loading ? (
        <Loader />
      ) : !rows.length ? (
        <EmptyState message="No leads found" />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
          {rows.map((l) => (
            <article key={l.id} className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-card transition hover:border-primary/40">
              <div className="flex items-start justify-between gap-3 border-b border-border bg-primary-soft/40 px-4 py-3">
                <div className="min-w-0">
                  <h6 className="text-base">Lead #{l.id}</h6>
                  {isAdmin && <p className="text-xs">Client ID {l.client_id ?? "N/A"}</p>}
                </div>
                <div className="flex flex-wrap justify-end gap-1.5">
                  <Badge tone={LEAD_STATUS_TONES[l.lead_status]}>{titleCase(l.lead_status)}</Badge>
                </div>
              </div>
              <div className="grid flex-1 grid-cols-2 gap-x-4 gap-y-3 px-4 py-3 text-sm">
                <CardRow icon="bx-id-card" label="Name">{clientName(l)}</CardRow>
                <CardRow icon="bx-phone" label="Contact">{clientContact(l)}</CardRow>
                <CardRow icon="bx-calendar" label="Event Date">{formatDate(l.event_date)}</CardRow>
                <CardRow icon="bx-map-pin" label="State">{stateName(l.state)}</CardRow>
                <CardRow icon="bx-buildings" label="Venue">{l.venue}</CardRow>
                <CardRow icon="bx-git-branch" label="Source">{titleCase(l.lead_source)}</CardRow>
                <CardRow icon="bx-alarm" label="Next Follow-up">{formatDateTime(l.next_followup)}</CardRow>
                <CardRow icon="bx-user" label="Created By">{l.createdBy}</CardRow>
              </div>
              <div className="grid grid-cols-2 gap-2 border-t border-border bg-body/50 px-4 py-3">
                <div className="col-span-2 min-w-0 [&_select]:w-full [&_select]:min-w-0">{statusSelect(l)}</div>
                <Link to={`/sales/track-lead?id=${l.id}`} className="btn btn-label btn-sm col-span-2">
                  <i className="bx bx-map" aria-hidden="true" /> Track Lead <i className="bx bx-right-arrow-alt" aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );

  const filterFields = (
    <>
      <Input type="search" placeholder="Search by Event Type" {...field("event_type")} />
      {isAdmin && <Input type="search" placeholder="Search by Client ID" {...field("client_id")} />}
      <StateCitySelect labels={null} className="" state={filters.state} city={filters.city} onChange={apply} />
      {!fixedStatus && <Select placeholder="All Statuses" options={LEAD_STATUSES} {...field("lead_status")} />}
      <Select placeholder="All Priorities" options={LEAD_PRIORITIES} {...field("priority")} />
    </>
  );

  const filterCount = 4 + (isAdmin ? 1 : 0) + (fixedStatus ? 0 : 1);

  return (
    <Card
      title={title}
      bodyClassName=""
      actions={
        <>
          <a className="btn btn-success" href={leadApi.exportUrl({ ...filters, lead_status: fixedStatus ?? filters.lead_status })}><i className="bx bx-export" />Export</a>
          <Button icon="bx-plus" onClick={() => navigate("/sales/add-lead")}>Lead</Button>
        </>
      }
    >
      {viewToggle ? (
        // same look as FilterBar, plus one narrow column for the Grid / List switch after "All Priorities"
        <div className={`grid grid-cols-2 gap-3 border-b border-border px-5 py-4 md:grid-cols-4 ${FILTER_GRID[filterCount]}`}>
          {filterFields}
          <ViewToggle view={view} onChange={setView} label="Leads view" className="self-end justify-self-start" />
        </div>
      ) : (
        <FilterBar>{filterFields}</FilterBar>
      )}
      {view === "grid" ? cards : <DataTable columns={columns} rows={rows} loading={loading} error={error} emptyText="No leads found" />}
      <Pagination page={page} totalPages={data?.totalPages} onChange={setPage} />
    </Card>
  );
}