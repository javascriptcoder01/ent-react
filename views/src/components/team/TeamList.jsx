import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { teamApi } from "@/api/services/marketing.api";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import DataTable from "@/components/common/DataTable";
import IconLink from "@/components/common/IconLink";
import Input from "@/components/common/Input";
import { useAsync } from "@/hooks/useAsync";
import { useLocations } from "@/hooks/useLocations";
import { parseJsonArray } from "@/utils/formatters";

// module: "marketing" | "sales"
export default function TeamList({ module, title }) {
  const navigate = useNavigate();
  const api = useMemo(() => teamApi(module), [module]);
  const { data, loading, error } = useAsync(api.list, [api], []);
  const { stateName, cityMap } = useLocations();
  const [search, setSearch] = useState("");

  const states = (m) => parseJsonArray(m.states).map((s) => stateName(s)).join(", ") || "N/A";
  const cities = (m) => parseJsonArray(m.cities).map((c) => cityMap[c] || c).join(", ") || "N/A";

  const rows = data.filter((m) =>
    [m.employee_id, m.emp_name, m.emp_username, m.category, states(m), cities(m), m.status].join(" ").toLowerCase().includes(search.toLowerCase()),
  );

  const columns = [
    { key: "employee_id", header: "Emp Id" },
    { key: "emp_name", header: "Name" },
    { key: "emp_username", header: "Username" },
    { key: "category", header: "Category" },
    { key: "states", header: "States", render: states },
    { key: "cities", header: "Cities", render: cities },
    { key: "status", header: "Status" },
    { key: "actions", header: "Actions", render: (m) => <IconLink to={`/${module}/assignteam?id=${m.id}`} icon="bx-edit" label="Edit assignment" /> },
  ];

  return (
    <Card
      title={title}
      bodyClassName=""
      actions={
        <>
          <Input type="search" placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} />
          <Button icon="bx-plus" onClick={() => navigate(`/${module}/assignteam`)}>Assign Member</Button>
        </>
      }
    >
      <DataTable columns={columns} rows={rows} loading={loading} error={error} pageSize={10} emptyText="No team members assigned" />
    </Card>
  );
}
