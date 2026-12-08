import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { userApi } from "@/api/services/user.api";
import Button from "@/components/common/Button";
import DataTable from "@/components/common/DataTable";
import IconLink from "@/components/common/IconLink";
import Input, { Select } from "@/components/common/Input";
import Tabs from "@/components/common/Tabs";
import EmptyState from "@/components/feedback/EmptyState";
import { useAsync } from "@/hooks/useAsync";
import { formatDate, formatDateTime, toDateInput } from "@/utils/formatters";
import EmployeePicker from "../components/EmployeePicker";
import EmployeeSummary from "../components/EmployeeSummary";

const RANGES = [
  { value: "today", label: "Today" },
  { value: "week", label: "This Week" },
  { value: "month", label: "This Month" },
  { value: "custom", label: "Custom Range" },
];

function rangeDates(range, custom) {
  if (range === "custom") return custom;
  const start = new Date();
  if (range === "week") start.setDate(start.getDate() - start.getDay());
  if (range === "month") start.setDate(1);
  return { start: toDateInput(start), end: toDateInput() };
}

const trackLead = (leadId) => <IconLink solid to={`/sales/track-lead?id=${leadId}`} icon="bx-map" label="Track lead" />;
const client = { key: "clientName", header: "Client Name", render: (r) => r.clientName || "N/A" };

const TABLES = [
  {
    id: "leads",
    label: "Generated Leads",
    load: userApi.leads,
    columns: [
      { key: "id", header: "Lead ID" },
      { key: "track", header: "Track", render: (l) => trackLead(l.id) },
      client,
      { key: "event_type", header: "Event Type" },
      { key: "venue", header: "Venue" },
      { key: "event_date", header: "Event Date", render: (l) => formatDate(l.event_date) },
      { key: "lead_source", header: "Source" },
      { key: "lead_status", header: "Status" },
    ],
  },
  {
    id: "leadInteractions",
    label: "Lead Interactions",
    load: userApi.leadInteractions,
    columns: [
      { key: "id", header: "Interaction ID" },
      { key: "track", header: "Track", render: (i) => trackLead(i.lead_id) },
      client,
      { key: "interaction_type", header: "Type" },
      { key: "interaction_date", header: "Date", render: (i) => formatDateTime(i.interaction_date) },
      { key: "outcome", header: "Outcome" },
      { key: "notes", header: "Notes" },
    ],
  },
  {
    id: "clientInteractions",
    label: "Client Interactions",
    load: userApi.clientInteractions,
    columns: [
      { key: "id", header: "Interaction ID" },
      { key: "track", header: "Track", render: (i) => <IconLink solid to={`/marketing/track-client?id=${i.client_id}`} icon="bx-map" label="Track client" /> },
      client,
      { key: "interaction_type", header: "Type" },
      { key: "interaction_date", header: "Date", render: (i) => formatDateTime(i.interaction_date) },
      { key: "outcome", header: "Outcome" },
      { key: "leadGenerated", header: "Lead Generated", render: (i) => i.leadGenerated || "No" },
    ],
  },
];

function ActivityTable({ employeeId, table, range }) {
  const { data, loading, error } = useAsync(() => table.load(employeeId, range), [employeeId, range], []);
  return <DataTable columns={table.columns} rows={data} loading={loading} error={error} pageSize={10} />;
}

export default function TeamWorkPage() {
  const [params, setParams] = useSearchParams();
  const id = params.get("id");
  const [range, setRange] = useState("today");
  const [custom, setCustom] = useState({ start: toDateInput(), end: toDateInput() });
  const [applied, setApplied] = useState(() => rangeDates("today"));

  return (
    <>
      <EmployeePicker value={id} onChange={(next) => next && setParams({ id: next })} />
      {!id ? (
        <EmptyState message="Select an employee to see their work" icon="bx-user" />
      ) : (
        <>
          <EmployeeSummary id={id} />
          <div className="flex flex-wrap items-end gap-3">
            <Select label="Show" options={RANGES} value={range} onChange={(e) => setRange(e.target.value)} />
            {range === "custom" && (
              <>
                <Input label="From" type="date" value={custom.start} onChange={(e) => setCustom({ ...custom, start: e.target.value })} />
                <Input label="To" type="date" value={custom.end} onChange={(e) => setCustom({ ...custom, end: e.target.value })} />
              </>
            )}
            <Button onClick={() => setApplied({ ...rangeDates(range, custom) })}>Apply</Button>
          </div>
          <div className="card">
            <Tabs tabs={TABLES.map((table) => ({ id: table.id, label: table.label, content: <ActivityTable employeeId={id} table={table} range={applied} /> }))} />
          </div>
        </>
      )}
    </>
  );
}
