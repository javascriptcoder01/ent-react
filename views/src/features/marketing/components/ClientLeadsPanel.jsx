import { leadApi } from "@/api/services/sales.api";
import DataTable from "@/components/common/DataTable";
import IconLink from "@/components/common/IconLink";
import InlineSelect from "@/components/common/InlineSelect";
import { useAsync } from "@/hooks/useAsync";
import { LEAD_PRIORITIES, LEAD_STATUSES } from "@/utils/constants";
import { formatDate, formatDateTime, titleCase } from "@/utils/formatters";

export default function ClientLeadsPanel({ clientId, version }) {
  const { data, loading, error } = useAsync(() => leadApi.byClient(clientId), [clientId, version], []);

  const columns = [
    { key: "id", header: "Lead ID" },
    { key: "track", header: "Track", render: (l) => <IconLink solid to={`/sales/track-lead?id=${l.id}`} icon="bx-map" label="Track lead" /> },
    { key: "event_type", header: "Event Type", render: (l) => titleCase(l.event_type) },
    { key: "venue", header: "Venue" },
    { key: "event_date", header: "Event Date", render: (l) => formatDate(l.event_date) },
    { key: "lead_source", header: "Source", render: (l) => titleCase(l.lead_source) },
    { key: "lead_status", header: "Status", render: (l) => <InlineSelect label="Lead status" value={l.lead_status} options={LEAD_STATUSES} success={(r) => r.message} onSave={(v) => leadApi.setStatus(l.id, v)} /> },
    { key: "priority", header: "Priority", render: (l) => <InlineSelect label="Lead priority" value={l.priority} options={LEAD_PRIORITIES} success={(r) => r.message} onSave={(v) => leadApi.setPriority(l.id, v)} /> },
    { key: "next_followup", header: "Next Follow-up", render: (l) => formatDateTime(l.next_followup) },
    { key: "createdBy", header: "Created By" },
    { key: "createdAt", header: "Created At", render: (l) => formatDate(l.createdAt) },
  ];

  return <DataTable columns={columns} rows={data} loading={loading} error={error} pageSize={10} emptyText="No leads for this client" />;
}
