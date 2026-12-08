import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import DataTable from "@/components/common/DataTable";
import IconLink from "@/components/common/IconLink";
import Input from "@/components/common/Input";
import { useEmployees } from "@/hooks/useEmployees";

export default function EmployeeListPage() {
  const navigate = useNavigate();
  const { employees, loading, error } = useEmployees();
  const [search, setSearch] = useState("");

  const rows = employees.filter((e) =>
    [e.id, e.name, e.username, e.phoneNumber, e.email, e.dept, e.shiftTimming].join(" ").toLowerCase().includes(search.toLowerCase()),
  );

  const columns = [
    { key: "id", header: "Emp Id" },
    {
      key: "name",
      header: "Name",
      render: (e) => (
        <span className="flex items-center gap-2 whitespace-nowrap">
          <img src={e.empImage ? `/MyUploads/${e.empImage}` : "/images/5.png"} alt="" className="size-8 rounded-full object-cover" />
          {e.name}
        </span>
      ),
    },
    { key: "work", header: "Work", render: (e) => <IconLink solid to={`/hr/teamwork?id=${e.id}`} icon="bx-map" label="Track work" /> },
    { key: "username", header: "Username" },
    { key: "phoneNumber", header: "Mobile" },
    { key: "email", header: "E-mail", render: (e) => e.email || "N/A" },
    { key: "dept", header: "Department", render: (e) => e.dept || "N/A" },
    { key: "shiftTimming", header: "Shift", render: (e) => e.shiftTimming || "N/A" },
    { key: "status", header: "Status", render: (e) => (e.status ? "Active" : "Inactive") },
    { key: "actions", header: "Actions", render: (e) => <IconLink to={`/hr/add-employee?id=${e.id}`} icon="bx-edit" label="Edit employee" /> },
  ];

  return (
    <Card
      title="All Employees"
      bodyClassName=""
      actions={
        <>
          <Input type="search" placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} />
          <Button icon="bx-plus" onClick={() => navigate("/hr/add-employee")}>Add Employee</Button>
        </>
      }
    >
      <DataTable columns={columns} rows={rows} loading={loading} error={error} pageSize={10} emptyText="No employees found" />
    </Card>
  );
}
