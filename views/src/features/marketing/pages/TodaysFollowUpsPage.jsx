import { useState } from "react";
import { clientApi } from "@/api/services/marketing.api";
import Card from "@/components/common/Card";
import DataTable from "@/components/common/DataTable";
import IconLink from "@/components/common/IconLink";
import { Select } from "@/components/common/Input";
import { useAsync } from "@/hooks/useAsync";
import { useLocations } from "@/hooks/useLocations";
import { FOLLOWUP_RANGES } from "@/utils/constants";
import { formatDateTime } from "@/utils/formatters";

export default function TodaysFollowUpsPage() {
  const [range, setRange] = useState("today");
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

  return (
    <Card title="Client Follow-Ups" bodyClassName="" actions={<Select aria-label="Range" options={FOLLOWUP_RANGES} value={range} onChange={(e) => setRange(e.target.value)} />}>
      <DataTable columns={columns} rows={data} loading={loading} error={error} pageSize={20} emptyText="No follow-ups in this period" />
    </Card>
  );
}
