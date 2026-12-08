import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { companyApi } from "@/api/services/master.api";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import DataTable from "@/components/common/DataTable";
import FilterBar from "@/components/common/FilterBar";
import IconLink from "@/components/common/IconLink";
import Input, { Select } from "@/components/common/Input";
import Pagination from "@/components/common/Pagination";
import StateCitySelect from "@/components/common/StateCitySelect";
import { useAsync } from "@/hooks/useAsync";
import { useDebounce } from "@/hooks/useDebounce";
import { useLocations } from "@/hooks/useLocations";

export default function CompanyListPage() {
  const navigate = useNavigate();
  const { stateName } = useLocations();
  const [filters, setFilters] = useState({ companyName: "", state: "", city: "", status: "" });
  const [page, setPage] = useState(1);
  const name = useDebounce(filters.companyName);

  const apply = (patch) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  };

  const { data, loading, error } = useAsync(
    () => companyApi.list({ ...filters, companyName: name, page, limit: 50 }),
    [name, filters.state, filters.city, filters.status, page],
  );

  const columns = [
    { key: "id", header: "ID" },
    { key: "companyName", header: "Company Name" },
    { key: "regNumber", header: "Reg Number" },
    { key: "mobile", header: "Mobile" },
    { key: "email", header: "Email" },
    { key: "gstNumber", header: "GST Numbers", render: (c) => c.gstNumber || "N/A" },
    { key: "address", header: "Address" },
    { key: "state", header: "State", render: (c) => stateName(c.state, "") },
    { key: "city", header: "City" },
    { key: "zipCode", header: "ZIP Code" },
    { key: "status", header: "Status" },
    { key: "regDate", header: "Reg Date" },
    { key: "actions", header: "Actions", render: (c) => <IconLink to={`/company-reg?id=${c.id}`} icon="bx-edit" label="Edit company" /> },
  ];

  return (
    <Card title="All Companies" bodyClassName="" actions={<Button icon="bx-plus" onClick={() => navigate("/company-reg")}>Company</Button>}>
      <FilterBar>
        <Input type="search" placeholder="Search by Company Name" value={filters.companyName} onChange={(e) => apply({ companyName: e.target.value })} />
        <StateCitySelect labels={null} className="" state={filters.state} city={filters.city} onChange={apply} />
        <Select placeholder="Select Status" value={filters.status} onChange={(e) => apply({ status: e.target.value })} options={[{ value: "Active", label: "Active" }, { value: "Inactive", label: "Inactive" }]} />
      </FilterBar>
      <DataTable columns={columns} rows={data?.companies ?? []} loading={loading} error={error} emptyText="No companies found" />
      <Pagination page={page} totalPages={data?.totalPages} onChange={setPage} />
    </Card>
  );
}
