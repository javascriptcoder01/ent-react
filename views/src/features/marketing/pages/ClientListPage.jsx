import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { clientApi } from "@/api/services/marketing.api";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import DataTable from "@/components/common/DataTable";
import IconLink from "@/components/common/IconLink";
import InlineSelect from "@/components/common/InlineSelect";
import Pagination from "@/components/common/Pagination";
import { useAsync } from "@/hooks/useAsync";
import { useDebounce } from "@/hooks/useDebounce";
import { useLocations } from "@/hooks/useLocations";
import { CLIENT_PRIORITIES, CLIENT_STATUSES } from "@/utils/constants";
import { formatDate, titleCase } from "@/utils/formatters";
import ClientFilters, { EMPTY_CLIENT_FILTERS } from "../components/ClientFilters";

export default function ClientListPage() {
  const navigate = useNavigate();
  const { stateName } = useLocations();
  const [filters, setFilters] = useState(EMPTY_CLIENT_FILTERS);
  const [page, setPage] = useState(1);
  const query = useDebounce(JSON.stringify(filters));
  const { data, loading, error } = useAsync(() => clientApi.list({ ...JSON.parse(query), page, limit: 50 }), [query, page]);

  const apply = (patch) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  };

  const columns = [
    { key: "id", header: "Client ID" },
    { key: "track", header: "Track", render: (c) => <IconLink solid to={`/marketing/track-client?id=${c.id}`} icon="bx-map" label="Track client" /> },
    { key: "registrationDate", header: "Reg. Date", render: (c) => formatDate(c.registrationDate) },
    { key: "clientName", header: "Client Name" },
    { key: "clientType", header: "Type", render: (c) => titleCase(c.clientType) },
    { key: "state", header: "State", render: (c) => stateName(c.state) },
    { key: "city", header: "City", render: (c) => c.city || "N/A" },
    { key: "contact", header: "Contact", render: (c) => <>{c.phoneNumber}<div className="text-xs">{c.email}</div></> },
    { key: "clientStatus", header: "Status", render: (c) => <InlineSelect label="Status" value={c.clientStatus} options={CLIENT_STATUSES} success={(r) => r.message} onSave={(v) => clientApi.setStatus(c.id, v)} /> },
    { key: "priority", header: "Priority", render: (c) => <InlineSelect label="Priority" value={c.priority} options={CLIENT_PRIORITIES} success={(r) => r.message} onSave={(v) => clientApi.setPriority(c.id, v)} /> },
    { key: "clientCategory", header: "Category", render: (c) => titleCase(c.clientCategory) },
    { key: "createdBy", header: "Created By" },
    { key: "actions", header: "Actions", render: (c) => <IconLink to={`/marketing/add-client?id=${c.id}`} icon="bx-edit" label="Edit client" /> },
  ];

  return (
    <Card
      title="All Clients"
      bodyClassName=""
      actions={
        <>
          <a className="btn btn-success" href={clientApi.exportUrl(filters)}><i className="bx bx-export" />Export</a>
          <Button icon="bx-plus" onClick={() => navigate("/marketing/add-client")}>Client</Button>
        </>
      }
    >
      <ClientFilters filters={filters} onChange={apply} />
      <DataTable columns={columns} rows={data?.clients ?? []} loading={loading} error={error} emptyText="No clients found" />
      <Pagination page={page} totalPages={data?.totalPages} onChange={setPage} info={data ? `${data.totalClients} clients` : ""} />
    </Card>
  );
}
