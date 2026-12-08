import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { leadApi } from "@/api/services/sales.api";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import DataTable from "@/components/common/DataTable";
import FilterBar from "@/components/common/FilterBar";
import IconLink from "@/components/common/IconLink";
import InlineSelect from "@/components/common/InlineSelect";
import Input, { Select } from "@/components/common/Input";
import Pagination from "@/components/common/Pagination";
import StateCitySelect from "@/components/common/StateCitySelect";
import { useAsync } from "@/hooks/useAsync";
import { useLocations } from "@/hooks/useLocations";
import { LEAD_PRIORITIES, LEAD_STATUSES } from "@/utils/constants";
import { formatDate, formatDateTime, titleCase } from "@/utils/formatters";

const EMPTY = { event_type: "", client_id: "", state: "", city: "", lead_status: "", priority: "" };

// fixedStatus="new" turns the list into the Inquiries page
export default function LeadTable({ title, fixedStatus }) {
  const navigate = useNavigate();
  const { stateName } = useLocations();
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
    { key: "client_id", header: "Client ID" },
    { key: "track", header: "Track", render: (l) => <IconLink solid to={`/sales/track-lead?id=${l.id}`} icon="bx-map" label="Track lead" /> },
    { key: "event_type", header: "Event Type", render: (l) => titleCase(l.event_type) },
    { key: "state", header: "State", render: (l) => stateName(l.state) },
    { key: "city", header: "City", render: (l) => l.city || "N/A" },
    { key: "venue", header: "Venue" },
    { key: "event_date", header: "Event Date", render: (l) => formatDate(l.event_date) },
    { key: "lead_source", header: "Source", render: (l) => titleCase(l.lead_source) },
    { key: "lead_status", header: "Status", render: (l) => <InlineSelect label="Lead status" value={l.lead_status} options={LEAD_STATUSES} success={(r) => r.message} onSave={(v) => saveStatus(l, v)} /> },
    { key: "priority", header: "Priority", render: (l) => <InlineSelect label="Lead priority" value={l.priority} options={LEAD_PRIORITIES} success={(r) => r.message} onSave={(v) => leadApi.setPriority(l.id, v)} /> },
    ...(fixedStatus ? [] : [{ key: "last_followup", header: "Last Follow-Up", render: (l) => formatDateTime(l.last_followup) }]),
    { key: "next_followup", header: "Next Follow-up", render: (l) => formatDateTime(l.next_followup) },
    { key: "createdBy", header: "Created By" },
  ];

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
      <FilterBar>
        <Input type="search" placeholder="Search by Event Type" {...field("event_type")} />
        <Input type="search" placeholder="Search by Client ID" {...field("client_id")} />
        <StateCitySelect labels={null} className="" state={filters.state} city={filters.city} onChange={apply} />
        {!fixedStatus && <Select placeholder="All Statuses" options={LEAD_STATUSES} {...field("lead_status")} />}
        <Select placeholder="All Priorities" options={LEAD_PRIORITIES} {...field("priority")} />
      </FilterBar>
      <DataTable columns={columns} rows={rows} loading={loading} error={error} emptyText="No leads found" />
      <Pagination page={page} totalPages={data?.totalPages} onChange={setPage} />
    </Card>
  );
}
