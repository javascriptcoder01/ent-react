import { useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { lookupApi } from "@/api/services/lookup.api";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import FilterBar from "@/components/common/FilterBar";
import Input, { Select } from "@/components/common/Input";
import Pagination from "@/components/common/Pagination";
import StatTile from "@/components/common/StatTile";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { useAsync } from "@/hooks/useAsync";
import { useDebounce } from "@/hooks/useDebounce";
import { exportAttendanceReport, otHours, REPORT_COLUMNS, reportValue } from "@/utils/attendanceExport";
import { todayInTz } from "@/utils/attendanceTime";
import { getErrorMessage } from "@/utils/errorHandler";
import { toast } from "@/utils/toast";
import { fetchReport, fetchSettings } from "../attendanceActions";
import { selectResource } from "../attendanceSelectors";
import MonthSwitcher, { isMonth } from "../components/MonthSwitcher";
import UserAttendanceDetail from "../components/UserAttendanceDetail";
import ResourceTable from "@/features/attendance/components/ResourceTable";
import PageState from "@/features/attendance/components/PageState";

const STICKY = "sticky left-0 z-10 bg-surface";
const sum = (rows, key) => Math.round(rows.reduce((total, row) => total + Number(row[key] ?? 0), 0) * 10) / 10;
// khali values URL mein mat daalo
const query = (values) => `?${new URLSearchParams(Object.entries(values).filter(([, value]) => value && value !== 1))}`;

function ReportList({ month, onMonth, params, onOpen }) {
  const dispatch = useAppDispatch();
  const resource = useAppSelector(selectResource("report"));
  // filters URL se shuru hote hain (month badalne / wapas aane par page naya banta hai)
  const [search, setSearch] = useState(params.get("q") ?? "");
  const [dept, setDept] = useState(params.get("dept") ?? "");
  const [page, setPage] = useState(Number(params.get("page")) || 1);
  const q = useDebounce(search.trim());
  const [exporting, setExporting] = useState(false);
  const departments = useAsync(() => lookupApi.field("Department"), [], []);

  useEffect(() => {
    dispatch(fetchReport({ month, search: q, dept, page, limit: 20 }));
  }, [dispatch, month, q, dept, page]);

  const filters = { q: search.trim(), dept, page };
  const data = resource.data?.month === month ? resource.data : null;
  const rows = data?.rows ?? [];

  const download = async () => {
    setExporting(true);
    try {
      await exportAttendanceReport({ month, search: search.trim(), dept });
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setExporting(false);
    }
  };

  const columns = [
    {
      key: "name",
      header: "Employee",
      className: STICKY,
      render: (row) => (
        <button type="button" className="block min-w-28 text-left">
          <span className="block font-medium text-primary">{row.name}</span>
          <span className="block text-xs">{row.dept}</span>
        </button>
      ),
    },
    ...REPORT_COLUMNS.map(([key, header]) => ({
      key,
      header,
      render: (row) => <span className={key === "lopDays" && row.lopDays > 0 ? "font-semibold text-danger" : undefined}>{reportValue(row, key)}</span>,
    })),
  ];

  // poori row clickable (DataTable ko badle bina)
  const openRow = (event) => {
    const tr = event.target.closest("tbody tr");
    if (tr && rows[tr.sectionRowIndex]) onOpen(rows[tr.sectionRowIndex].empId, filters);
  };

  return (
    <Card
      title="Attendance Report"
      bodyClassName=""
      actions={<Button icon="bx-download" variant="outline" loading={exporting} onClick={download}>Export Excel</Button>}
    >
      <div className="flex justify-center px-5 pt-4">
        <MonthSwitcher month={month} onChange={(next) => onMonth(next, { ...filters, page: 1 })} />
      </div>
      <FilterBar>
        <Input
          type="search"
          label="Employee"
          placeholder="Search name"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <Select
          label="Department"
          placeholder="All"
          value={dept}
          options={departments.data.map((item) => ({ value: item.name, label: item.name }))}
          onChange={(e) => {
            setDept(e.target.value);
            setPage(1);
          }}
        />
      </FilterBar>

      <div className="grid grid-cols-2 gap-3 px-5 py-4 sm:grid-cols-3 xl:grid-cols-5">
        <StatTile label="Employees (page)" value={rows.length} />
        <StatTile label="Paid days" value={sum(rows, "paidDays")} />
        <StatTile label="LOP days" value={sum(rows, "lopDays")} />
        <StatTile label="Late count" value={sum(rows, "lateCount")} />
        <StatTile label="OT hours" value={otHours(sum(rows, "otMinutes"))} />
      </div>

      <div onClick={openRow} className="[&_tbody_tr]:cursor-pointer">
        <ResourceTable resourceKey="report" columns={columns} rows={rows} loading={resource.loading} rowKey={(row) => row.empId} emptyText="Koi employee nahi mila" />
      </div>
      {data?.total > 0 && <Pagination page={data.currentPage} totalPages={data.totalPages} info={`${data.total} employees`} onChange={setPage} />}
    </Card>
  );
}

export default function AttendanceReportPage() {
  const dispatch = useAppDispatch();
  const { data } = useAppSelector(selectResource("settings"));
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();

  useEffect(() => {
    dispatch(fetchSettings());
  }, [dispatch]);

  if (!data) return <PageState keys={["settings"]} />;

  const month = isMonth(params.get("month")) ? params.get("month") : todayInTz(data.settings.timezone).slice(0, 7);
  const empId = Number(params.get("empId")) || null;
  const go = (values, options) => setParams(new URLSearchParams(query(values)), options);

  if (empId) {
    const filters = state?.filters ?? {};
    return (
      <UserAttendanceDetail
        empId={empId}
        month={month}
        settings={data.settings}
        backTo={query({ month, ...filters })}
        onMonth={(next) => go({ empId, month: next }, { replace: true, state })}
      />
    );
  }

  return (
    <ReportList
      month={month}
      params={params}
      onMonth={(next, filters) => go({ month: next, ...filters }, { replace: true })}
      onOpen={(id, filters) => go({ empId: id, month }, { state: { filters } })}
    />
  );
}
