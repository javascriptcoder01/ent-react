import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import DataTable from "@/components/common/DataTable";
import IconLink from "@/components/common/IconLink";
import InlineSelect from "@/components/common/InlineSelect";
import Input from "@/components/common/Input";
import Loader from "@/components/common/Loader";
import Pagination from "@/components/common/Pagination";
import ViewToggle, { useViewMode } from "@/components/common/ViewToggle";
import EmptyState from "@/components/feedback/EmptyState";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { userApi } from "@/api/services/user.api";
import { selectUser } from "@/features/auth/authSelectors";
import { userActions } from "@/features/users/userSlice";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { useEmployees } from "@/hooks/useEmployees";

const CARDS_PER_PAGE = 12;
const STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];
const photo = (e) => (e.empImage ? `/MyUploads/${e.empImage}` : "/images/5.png");

function CardRow({ icon, label, children }) {
  return (
    <div className="flex items-start gap-2.5">
      <i className={`bx ${icon} mt-0.5 text-base text-primary`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <span className="text-[11px] font-medium tracking-wide uppercase">{label}</span>
        <p className="break-words text-heading">{children || "N/A"}</p>
      </div>
    </div>
  );
}

export default function EmployeeListPage() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const me = useAppSelector(selectUser);
  const { employees, loading, error } = useEmployees();
  const [search, setSearch] = useState("");
  const [view, setView] = useViewMode("employees.view");
  const [cardPage, setCardPage] = useState(1);

  const rows = employees.filter((e) =>
    [e.id, e.name, e.username, e.phoneNumber, e.email, e.dept, e.shiftTimming].join(" ").toLowerCase().includes(search.toLowerCase()),
  );
  const totalCardPages = Math.max(1, Math.ceil(rows.length / CARDS_PER_PAGE));
  const currentCardPage = Math.min(cardPage, totalCardPages);
  const visibleCards = rows.slice((currentCardPage - 1) * CARDS_PER_PAGE, currentCardPage * CARDS_PER_PAGE);

  // Active / Inactive select: saves at once, rolls back if the server refuses. Your own status cannot be changed.
  const statusSelect = (e) => (
    <span title={e.id === me?.id ? "You cannot change your own status" : undefined}>
      <InlineSelect
        label={`Status of ${e.name}`}
        value={e.status ? "active" : "inactive"}
        options={STATUS_OPTIONS}
        disabled={e.id === me?.id}
        success={(r) => r.message}
        onSave={async (value) => {
          const result = await userApi.setStatus(e.id, value === "active");
          dispatch(userActions.employeeStatusChanged({ id: e.id, status: value === "active" }));
          return result;
        }}
        style={(value) => ({ color: value === "active" ? "var(--color-success)" : "var(--color-danger)" })}
      />
    </span>
  );

  const columns = [
    { key: "id", header: "Emp Id" },
    {
      key: "name",
      header: "Name",
      render: (e) => (
        <span className="flex items-center gap-2 whitespace-nowrap">
          <img src={photo(e)} alt="" className="size-8 rounded-full object-cover" />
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
    { key: "status", header: "Status", render: statusSelect },
    { key: "actions", header: "Actions", render: (e) => <IconLink to={`/hr/add-employee?id=${e.id}`} icon="bx-edit" label="Edit employee" /> },
  ];

  const cards = (
    <>
      <div className="p-5">
        {error ? (
          <ErrorMessage message={error} />
        ) : loading ? (
          <Loader />
        ) : !rows.length ? (
          <EmptyState message="No employees found" />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {visibleCards.map((e) => (
              <article key={e.id} className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-card transition hover:border-primary/40">
                <div className="flex items-start gap-3 border-b border-border bg-primary-soft/40 px-4 py-4">
                  <img src={photo(e)} alt="" className="size-14 shrink-0 rounded-full object-cover ring-2 ring-surface" />
                  <div className="min-w-0 flex-1">
                    <h6 className="truncate text-base">{e.name}</h6>
                    <p className="truncate text-xs">
                      {e.username} · Emp #{e.id}
                    </p>
                    <div className="mt-1.5">
                      <Badge tone={e.status ? "success" : "danger"}>{e.status ? "Active" : "Inactive"}</Badge>
                    </div>
                  </div>
                </div>
                <div className="grid flex-1 grid-cols-1 gap-y-3 px-4 py-3 text-sm">
                  <CardRow icon="bx-buildings" label="Department">{e.dept}</CardRow>
                  <CardRow icon="bx-phone" label="Mobile">{e.phoneNumber}</CardRow>
                  <CardRow icon="bx-envelope" label="E-mail">{e.email}</CardRow>
                  <CardRow icon="bx-time-five" label="Shift">{e.shiftTimming}</CardRow>
                </div>
                <div className="grid grid-cols-2 gap-2 border-t border-border bg-body/50 px-4 py-3">
                  <div className="col-span-2 min-w-0 [&_select]:w-full [&_select]:min-w-0">{statusSelect(e)}</div>
                  <Link to={`/hr/teamwork?id=${e.id}`} className="btn btn-label btn-sm" aria-label={`Track work of ${e.name}`}>
                    <i className="bx bx-map" aria-hidden="true" /> Work
                  </Link>
                  <Link to={`/hr/add-employee?id=${e.id}`} className="btn btn-outline btn-sm" aria-label={`Edit ${e.name}`}>
                    <i className="bx bx-edit" aria-hidden="true" /> Edit
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
      {!loading && !error && totalCardPages > 1 && <Pagination page={currentCardPage} totalPages={totalCardPages} onChange={setCardPage} />}
    </>
  );

  return (
    <Card
      title="All Employees"
      bodyClassName=""
      actions={
        <>
          <Input
            type="search"
            placeholder="Search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCardPage(1);
            }}
          />
          <ViewToggle view={view} onChange={setView} label="Employees view" />
          <Button icon="bx-plus" onClick={() => navigate("/hr/add-employee")}>Add Employee</Button>
        </>
      }
    >
      {view === "grid" ? cards : <DataTable columns={columns} rows={rows} loading={loading} error={error} pageSize={10} emptyText="No employees found" />}
    </Card>
  );
}
