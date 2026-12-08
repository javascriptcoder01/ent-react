import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { vendorApi } from "@/api/services/management.api";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import DataTable from "@/components/common/DataTable";
import FilterBar from "@/components/common/FilterBar";
import IconLink from "@/components/common/IconLink";
import Input from "@/components/common/Input";
import Pagination from "@/components/common/Pagination";
import StateCitySelect from "@/components/common/StateCitySelect";
import { useAsync } from "@/hooks/useAsync";
import { useLocations } from "@/hooks/useLocations";
import { parseJsonArray } from "@/utils/formatters";

export default function VendorListPage() {
  const navigate = useNavigate();
  const { stateName } = useLocations();
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ name: "", state: "", city: "" });
  const { data, loading, error } = useAsync(() => vendorApi.list({ page, limit: 50 }), [page]);

  const rows = (data?.vendors ?? []).filter(
    (v) =>
      (!filters.state || v.state === filters.state) &&
      (!filters.city || v.city === filters.city) &&
      v.vendorName.toLowerCase().includes(filters.name.toLowerCase()),
  );

  const columns = [
    { key: "id", header: "Vendor ID" },
    { key: "vendorName", header: "Vendor Name" },
    { key: "state", header: "State", render: (v) => stateName(v.state, "Unknown") },
    { key: "city", header: "City" },
    { key: "phoneNumber", header: "Contact" },
    { key: "vendorNotes", header: "Note", render: (v) => v.vendorNotes || "-" },
    { key: "vendorStatus", header: "Status" },
    {
      key: "services",
      header: "Services",
      render: (v) => {
        const services = parseJsonArray(v.services);
        if (!services.length) return "No services available";
        return services.map((s, i) => (
          <div key={i}><strong>{s.serviceName}:</strong> {s.serviceDetails} (Avg Rent: ₹{s.avgRent || 0})</div>
        ));
      },
    },
    { key: "actions", header: "Actions", render: (v) => <IconLink to={`/management/add-vendor?id=${v.id}`} icon="bx-edit" label="Edit vendor" /> },
  ];

  return (
    <Card title="All Vendors" bodyClassName="" actions={<Button icon="bx-plus" onClick={() => navigate("/management/add-vendor")}>Vendor</Button>}>
      <FilterBar>
        <Input type="search" placeholder="Search by Vendor Name" value={filters.name} onChange={(e) => setFilters({ ...filters, name: e.target.value })} />
        <StateCitySelect labels={null} className="" state={filters.state} city={filters.city} onChange={(next) => setFilters({ ...filters, ...next })} />
      </FilterBar>
      <DataTable columns={columns} rows={rows} loading={loading} error={error} emptyText="No vendors found" />
      <Pagination page={page} totalPages={data?.totalPages} onChange={setPage} />
    </Card>
  );
}
