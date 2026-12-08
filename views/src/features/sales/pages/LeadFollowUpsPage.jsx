import { useState } from "react";
import { leadApi } from "@/api/services/sales.api";
import Badge from "@/components/common/Badge";
import Card from "@/components/common/Card";
import DataTable from "@/components/common/DataTable";
import IconLink from "@/components/common/IconLink";
import { Select } from "@/components/common/Input";
import { useAsync } from "@/hooks/useAsync";
import { useLocations } from "@/hooks/useLocations";
import { FOLLOWUP_RANGES, PRIORITY_TONES } from "@/utils/constants";
import { formatDateTime } from "@/utils/formatters";

export default function LeadFollowUpsPage() {
  const [range, setRange] = useState("today");
  const { stateName } = useLocations();
  const { data, loading, error } = useAsync(() => leadApi.todaysFollowUps(range), [range], []);
  const client = (f) => f.lead.client ?? {};

  const columns = [
    { key: "lead_id", header: "Lead ID" },
    { key: "name", header: "Client Name", render: (f) => client(f).clientName || "N/A" },
    { key: "phone", header: "Phone", render: (f) => client(f).phoneNumber || "N/A" },
    { key: "email", header: "Email", render: (f) => client(f).email || "N/A" },
    { key: "city", header: "City", render: (f) => client(f).city || "N/A" },
    { key: "state", header: "State", render: (f) => stateName(client(f).state) },
    { key: "nextFollowUpTime", header: "Next Follow-Up", render: (f) => formatDateTime(f.nextFollowUpTime) },
    { key: "priority", header: "Priority", render: (f) => <Badge tone={PRIORITY_TONES[f.lead.priority]}>{f.lead.priority}</Badge> },
    { key: "actions", header: "Actions", render: (f) => <IconLink solid to={`/sales/track-lead?id=${f.lead_id}`} icon="bx-right-arrow-alt" label="Follow up" /> },
  ];

  return (
    <Card title="Lead Follow-Ups" bodyClassName="" actions={<Select aria-label="Range" options={FOLLOWUP_RANGES} value={range} onChange={(e) => setRange(e.target.value)} />}>
      <DataTable columns={columns} rows={data} loading={loading} error={error} pageSize={20} emptyText="No follow-ups in this period" />
    </Card>
  );
}
