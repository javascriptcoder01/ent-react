import { useEffect, useState } from "react";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import FilterBar from "@/components/common/FilterBar";
import Input, { Select } from "@/components/common/Input";
import Pagination from "@/components/common/Pagination";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { useAttendancePermission } from "@/hooks/useAttendancePermission";
import { useDebounce } from "@/hooks/useDebounce";
import { formatLeaveDate, formatShortDate, formatTime12, toLocalDate } from "@/utils/attendanceTime";
import { DEFAULT_TIMEZONE, REQUEST_STATUS } from "../attendance.constants";
import { fetchLeaveTypes, fetchRegularizations, fetchSettings } from "../attendanceActions";
import { selectResource } from "../attendanceSelectors";
import { SOURCE_LABELS } from "../components/dayStatus";
import { RequestStatusBadge, STATUS_OPTIONS } from "../components/leave/leaveLabels";
import RegularizationReviewModal from "../components/regularization/RegularizationReviewModal";
import StatusBadge from "../components/StatusBadge";
import ResourceTable from "@/features/attendance/components/ResourceTable";
import LoadError from "@/features/attendance/components/LoadError";

const nowrap = (content) => <span className="whitespace-nowrap">{content}</span>;

export default function RegularizationApprovalsPage() {
  const dispatch = useAppDispatch();
  const { data, loading } = useAppSelector(selectResource("regularizations"));
  const types = useAppSelector(selectResource("leaveTypes"));
  const settings = useAppSelector((state) => state.attendance.resources.settings.data?.settings);
  const myEmpId = useAppSelector((state) => state.attendance.resources.myPermissions.data?.empId);
  const { isAdmin } = useAttendancePermission();

  const [filters, setFilters] = useState({ status: REQUEST_STATUS.PENDING, month: "", page: 1 });
  const [search, setSearch] = useState("");
  const query = useDebounce(search.trim());
  const [review, setReview] = useState(null); // { request, approve }

  useEffect(() => {
    dispatch(fetchSettings());
    dispatch(fetchLeaveTypes());
  }, [dispatch]);

  useEffect(() => {
    dispatch(fetchRegularizations({ ...filters, search: query, limit: 20 }));
  }, [dispatch, filters, query]);

  const timezone = settings?.timezone ?? DEFAULT_TIMEZONE;
  const filter = (name) => ({
    value: filters[name],
    onChange: (e) => setFilters((current) => ({ ...current, [name]: e.target.value, page: 1 })),
  });

  const actions = (row) => {
    if (row.status !== REQUEST_STATUS.PENDING) return <RequestStatusBadge status={row.status} />;
    if (row.empId === myEmpId && !isAdmin) return <span className="text-xs">Aapki request</span>;
    return (
      <div className="flex gap-2">
        <Button size="sm" variant="success" onClick={() => setReview({ request: row, approve: true })}>Approve</Button>
        <Button size="sm" variant="outline" onClick={() => setReview({ request: row, approve: false })}>Reject</Button>
      </div>
    );
  };

  const columns = [
    {
      key: "employee",
      header: "Employee",
      render: (r) => (
        <div className="min-w-28">
          <p className="font-medium text-heading">{r.employee?.name ?? "—"}</p>
          <p className="text-xs">{r.employee?.dept}</p>
        </div>
      ),
    },
    { key: "attDate", header: "Date", render: (r) => nowrap(formatLeaveDate(r.attDate)) },
    {
      key: "current",
      header: "Abhi",
      render: (r) =>
        r.attendance ? (
          <div className="whitespace-nowrap">
            <StatusBadge day={r.attendance} />
            <p className="text-xs">{SOURCE_LABELS[r.attendance.source]}</p>
          </div>
        ) : (
          <span className="text-xs whitespace-nowrap">Koi record nahi</span>
        ),
    },
    { key: "times", header: "Maanga", render: (r) => nowrap(`${formatTime12(r.requestedPunchIn)} – ${formatTime12(r.requestedPunchOut)}`) },
    {
      key: "preview",
      header: "Banega",
      render: (r) =>
        nowrap(
          <>
            {{ FULL: "Full", HALF: "Half" }[r.preview.dayType] ?? "Kam ghante"}{" "}
            {r.preview.isLate && <Badge tone="warning">Late {r.preview.lateMinutes}m</Badge>}
          </>,
        ),
    },
    { key: "reason", header: "Reason", render: (r) => <span className="block min-w-28">{r.reason}</span> },
    { key: "createdAt", header: "Requested", render: (r) => nowrap(formatShortDate(toLocalDate(r.createdAt, timezone))) },
    { key: "actions", header: "Action / Status", className: "md:sticky md:right-0 md:bg-surface", render: actions },
  ];

  return (
    <Card title="Regularization Approvals" bodyClassName="">
      <FilterBar>
        <Select label="Status" placeholder="All" options={STATUS_OPTIONS.filter((o) => o.value !== "AUTO")} {...filter("status")} />
        <Input type="month" label="Month" {...filter("month")} />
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
      </FilterBar>
      <LoadError keys={["settings", "leaveTypes"]} className="mx-5 mt-4" />
      <ResourceTable resourceKey="regularizations" columns={columns} rows={data?.rows ?? []} loading={loading} emptyText="No regularization requests found" />
      {data?.total > 0 && (
        <Pagination
          page={data.currentPage}
          totalPages={data.totalPages}
          info={`${data.total} requests`}
          onChange={(page) => setFilters((current) => ({ ...current, page }))}
        />
      )}
      {review && (
        <RegularizationReviewModal
          {...review}
          types={types.data ?? []}
          halfRemainder={settings?.halfDayRemainderFromBalance}
          onClose={() => setReview(null)}
        />
      )}
    </Card>
  );
}
