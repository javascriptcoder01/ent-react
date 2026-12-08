import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { campaignApi, clientApi } from "@/api/services/marketing.api";
import { whatsappApi } from "@/api/services/whatsapp.api";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import DataTable from "@/components/common/DataTable";
import Pagination from "@/components/common/Pagination";
import StatTile from "@/components/common/StatTile";
import WaCampaignPanel from "@/features/whatsapp/components/WaCampaignPanel";
import { useAsync } from "@/hooks/useAsync";
import { useDebounce } from "@/hooks/useDebounce";
import { useLocations } from "@/hooks/useLocations";
import { PRIORITY_TONES, STATUS_TONES } from "@/utils/constants";
import { downloadCsv, titleCase } from "@/utils/formatters";
import CampaignFilters from "../components/CampaignFilters";
import { EMPTY_CLIENT_FILTERS } from "../components/ClientFilters";
import EmailCampaignPanel from "../components/EmailCampaignPanel";

// Email + WhatsApp campaigns together; a failing list does not hide the other
const countCampaigns = async () => {
  const [email, whatsapp] = await Promise.all([
    campaignApi.list().catch(() => []),
    whatsappApi.campaigns().then((d) => d.campaigns ?? []).catch(() => []),
  ]);
  return email.length + whatsapp.length;
};

const badge = (value, tones) => (value ? <Badge tone={tones[value]}>{titleCase(value)}</Badge> : "N/A");

export default function CampaignPage() {
  const { stateName } = useLocations();
  const [params, setParams] = useSearchParams();
  const panel = params.get("new"); // email | whatsapp
  const [filters, setFilters] = useState(EMPTY_CLIENT_FILTERS);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(() => new Map());
  const query = useDebounce(JSON.stringify(filters));
  const { data, loading, error } = useAsync(() => clientApi.list({ ...JSON.parse(query), page, limit: 100 }), [query, page]);
  const { data: total } = useAsync(countCampaigns, [], 0);

  const clients = data?.clients ?? [];
  const allOnPage = clients.length > 0 && clients.every((c) => selected.has(c.id));

  const openPanel = (name) => setParams({ new: name }, { replace: true });
  const closePanel = () => setParams({}, { replace: true });

  const apply = (patch) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  };

  const toggle = (list, on) =>
    setSelected((current) => {
      const next = new Map(current);
      list.forEach((c) => (on ? next.set(c.id, c) : next.delete(c.id)));
      return next;
    });

  const exportSelected = () =>
    downloadCsv(
      "selected-clients.csv",
      ["ID", "Name", "Type", "Phone", "Email", "State", "City", "Status", "Priority"],
      [...selected.values()].map((c) => [c.id, c.clientName, c.clientType, c.phoneNumber, c.email, stateName(c.state, ""), c.city, c.clientStatus, c.priority]),
    );

  const columns = [
    {
      key: "select",
      header: "Select",
      render: (c) => <input type="checkbox" aria-label={`Select ${c.clientName}`} checked={selected.has(c.id)} onChange={(e) => toggle([c], e.target.checked)} />,
    },
    { key: "id", header: "Client ID" },
    { key: "clientName", header: "Client Name", render: (c) => <span className="font-medium text-heading">{c.clientName}</span> },
    { key: "clientType", header: "Type", render: (c) => titleCase(c.clientType) },
    { key: "email", header: "Email", render: (c) => c.email || "N/A" },
    { key: "phoneNumber", header: "Phone", render: (c) => c.phoneNumber || "N/A" },
    { key: "location", header: "Location", render: (c) => `${stateName(c.state)}, ${c.city || "N/A"}` },
    { key: "clientStatus", header: "Status", render: (c) => badge(c.clientStatus, STATUS_TONES) },
    { key: "priority", header: "Priority", render: (c) => badge(c.priority, PRIORITY_TONES) },
  ];

  return (
    <Card
      title="Bulk Messaging Campaigns"
      bodyClassName=""
      actions={
        <>
          <Button icon="bx-envelope" onClick={() => openPanel("email")}>Create Email Campaign</Button>
          <Button icon="bx-message-rounded" onClick={() => openPanel("whatsapp")}>Create WhatsApp Campaign</Button>
        </>
      }
    >
      <div className="px-5 py-4">
        <div className="inline-block">
          <StatTile value={total} label="Total Campaigns" />
        </div>
      </div>

      <CampaignFilters filters={filters} onChange={apply}>
        <Button variant="outline" icon="bx-download" disabled={!selected.size} onClick={exportSelected}>Export Selected</Button>
      </CampaignFilters>

      {panel === "email" && <EmailCampaignPanel selected={selected} onClose={closePanel} />}
      {panel === "whatsapp" && <WaCampaignPanel selected={selected} onClose={closePanel} />}

      <div className="flex flex-wrap items-center gap-3 px-5 py-3">
        <label className="flex items-center gap-2 text-heading">
          <input type="checkbox" checked={allOnPage} disabled={!clients.length} onChange={(e) => toggle(clients, e.target.checked)} />
          Select all on this page
        </label>
        <span className="text-xs">({selected.size} selected in total)</span>
        {selected.size > 0 && (
          <button type="button" className="text-xs text-primary" onClick={() => setSelected(new Map())}>Clear selection</button>
        )}
      </div>

      <DataTable columns={columns} rows={clients} loading={loading} error={error} emptyText="No clients found" />
      <Pagination page={page} totalPages={data?.totalPages} onChange={setPage} info={data ? `${data.totalClients} clients` : ""} />
    </Card>
  );
}
