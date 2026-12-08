import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { hotelApi } from "@/api/services/management.api";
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

export default function HotelListPage() {
  const navigate = useNavigate();
  const { stateName } = useLocations();
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ name: "", state: "", city: "" });
  const { data, loading, error } = useAsync(() => hotelApi.list({ page, limit: 50 }), [page]);

  // filters apply to the loaded page, as before
  const rows = (data?.hotels ?? []).filter(
    (h) =>
      (!filters.state || h.state === filters.state) &&
      (!filters.city || h.city === filters.city) &&
      h.hotelName.toLowerCase().includes(filters.name.toLowerCase()),
  );

  const columns = [
    { key: "id", header: "Hotel ID" },
    {
      key: "hotelName",
      header: "Hotel Name",
      render: (h) => (
        <span className="flex items-center gap-2">
          {h.hotelImage ? <img src={`/MyUploads/${h.hotelImage}`} alt="" className="size-8 rounded-full object-cover" /> : <i className="bx bx-building-house text-2xl" />}
          {h.hotelName}
        </span>
      ),
    },
    { key: "state", header: "State", render: (h) => stateName(h.state, "Unknown") },
    { key: "city", header: "City" },
    { key: "totalRooms", header: "Total Rooms" },
    { key: "usp", header: "USP", render: (h) => h.usp || "N/A" },
    { key: "status", header: "Status", render: (h) => (h.status ? "Active" : "Inactive") },
    { key: "actions", header: "Actions", render: (h) => <IconLink to={`/management/add-hotel?id=${h.id}`} icon="bx-edit" label="Edit hotel" /> },
  ];

  return (
    <Card title="All Hotels" bodyClassName="" actions={<Button icon="bx-plus" onClick={() => navigate("/management/add-hotel")}>Hotel</Button>}>
      <FilterBar>
        <Input type="search" placeholder="Search by Hotel Name" value={filters.name} onChange={(e) => setFilters({ ...filters, name: e.target.value })} />
        <StateCitySelect labels={null} className="" state={filters.state} city={filters.city} onChange={(next) => setFilters({ ...filters, ...next })} />
      </FilterBar>
      <DataTable columns={columns} rows={rows} loading={loading} error={error} emptyText="No hotels found" />
      <Pagination page={page} totalPages={data?.totalPages} onChange={setPage} />
    </Card>
  );
}
