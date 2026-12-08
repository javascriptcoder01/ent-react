import { useEffect, useState } from "react";
import { lookupApi } from "@/api/services/lookup.api";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import FilterBar from "@/components/common/FilterBar";
import Input, { Select } from "@/components/common/Input";
import Pagination from "@/components/common/Pagination";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { useAsync } from "@/hooks/useAsync";
import { useAttendancePermission } from "@/hooks/useAttendancePermission";
import { useDebounce } from "@/hooks/useDebounce";
import { DEFAULT_TIMEZONE } from "../attendance.constants";
import { fetchBalances, fetchLeaveTypes, fetchSettings } from "../attendanceActions";
import { selectResource } from "../attendanceSelectors";
import AdjustBalanceModal from "../components/leave/AdjustBalanceModal";
import BalanceLogsModal from "../components/leave/BalanceLogsModal";
import ResourceTable from "@/features/attendance/components/ResourceTable";
import LoadError from "@/features/attendance/components/LoadError";

const STICKY = "sticky left-0 z-10 bg-surface"; // right scroll par bhi naam dikhe

export default function LeaveBalancesPage() {
  const dispatch = useAppDispatch();
  const { data, loading } = useAppSelector(selectResource("balances"));
  const types = useAppSelector(selectResource("leaveTypes"));
  const timezone = useAppSelector((state) => state.attendance.resources.settings.data?.settings.timezone) ?? DEFAULT_TIMEZONE;
  const myEmpId = useAppSelector((state) => state.attendance.resources.myPermissions.data?.empId);
  const { isAdmin } = useAttendancePermission();
  // department ki list wahi jo Employee form use karta hai
  const departments = useAsync(() => lookupApi.field("Department"), [], []);

  const [filters, setFilters] = useState({ dept: "", page: 1 });
  const [search, setSearch] = useState("");
  const query = useDebounce(search.trim());
  const [adjusting, setAdjusting] = useState(null); // { empId, leaveTypeId }
  const [history, setHistory] = useState(null);

  useEffect(() => {
    dispatch(fetchSettings());
    dispatch(fetchLeaveTypes());
  }, [dispatch]);

  useEffect(() => {
    dispatch(fetchBalances({ ...filters, search: query, limit: 20 }));
  }, [dispatch, filters, query]);

  const rows = data?.rows ?? [];
  const active = (types.data ?? []).filter((type) => type.isActive !== false);
  const mayAdjust = (row) => isAdmin || row.empId !== myEmpId;
  const adjustRow = rows.find((row) => row.empId === adjusting?.empId);

  const columns = [
    {
      key: "name",
      header: "Employee",
      className: STICKY,
      render: (row) => (
        <div className="min-w-28">
          <p className="font-medium text-heading">{row.name}</p>
          <p className="text-xs">{row.dept}</p>
        </div>
      ),
    },
    ...active.map((type) => ({
      key: type.code,
      header: type.code,
      className: "text-center",
      render: (row) => {
        const balance = row.balances[type.code];
        return (
          <button
            type="button"
            className="min-w-14 rounded-md px-2 py-1 enabled:hover:bg-primary-soft"
            disabled={!mayAdjust(row)}
            aria-label={`${row.name} ${type.code} adjust`}
            onClick={() => setAdjusting({ empId: row.empId, leaveTypeId: type.id })}
          >
            <b className="block text-heading">{Number(balance?.closing ?? 0)}</b>
            <span className="block text-xs">used {Number(balance?.used ?? 0)}</span>
          </button>
        );
      },
    })),
    {
      key: "actions",
      header: "Actions",
      render: (row) => (
        <div className="flex gap-2">
          {mayAdjust(row) && <Button size="sm" variant="outline" onClick={() => setAdjusting({ empId: row.empId })}>Adjust</Button>}
          <Button size="sm" variant="outline" icon="bx-history" onClick={() => setHistory(row)}>History</Button>
        </div>
      ),
    },
  ];

  const month = data?.month ? new Date(data.year, data.month - 1).toLocaleString("en-US", { month: "long", year: "numeric" }) : "";

  return (
    <Card title={`Leave Balances${month ? ` — ${month}` : ""}`} bodyClassName="">
      <FilterBar>
        <Input
          type="search"
          label="Employee"
          placeholder="Search name"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setFilters((current) => ({ ...current, page: 1 }));
          }}
        />
        <Select
          label="Department"
          placeholder="All"
          value={filters.dept}
          options={departments.data.map((item) => ({ value: item.name, label: item.name }))}
          onChange={(e) => setFilters({ dept: e.target.value, page: 1 })}
        />
      </FilterBar>
      <LoadError keys={["settings", "leaveTypes"]} className="m-5" />
      <ResourceTable resourceKey="balances" columns={columns} rows={rows} loading={loading} rowKey={(row) => row.empId} emptyText="Koi employee nahi mila" />
      {data?.total > 0 && (
        <Pagination
          page={data.currentPage}
          totalPages={data.totalPages}
          info={`${data.total} employees`}
          onChange={(page) => setFilters((current) => ({ ...current, page }))}
        />
      )}

      {adjustRow && (
        <AdjustBalanceModal row={adjustRow} types={active} initialTypeId={adjusting.leaveTypeId} onClose={() => setAdjusting(null)} />
      )}
      {history && <BalanceLogsModal row={history} types={active} timezone={timezone} onClose={() => setHistory(null)} />}
    </Card>
  );
}
