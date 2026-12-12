import { useEffect, useState } from "react";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import FilterBar from "@/components/common/FilterBar";
import Input, { Select } from "@/components/common/Input";
import Pagination from "@/components/common/Pagination";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { useAttendancePermission } from "@/hooks/useAttendancePermission";
import { useDebounce } from "@/hooks/useDebounce";
import { formatDays, formatLeaveDate, formatShortDate, toLocalDate } from "@/utils/attendanceTime";
import { DEFAULT_TIMEZONE, REQUEST_STATUS } from "../attendance.constants";
import { cancelLeave, fetchLeaveRequests, fetchLeaveTypes, fetchSettings } from "../attendanceActions";
import { selectResource } from "../attendanceSelectors";
import ConfirmModal from "../components/ConfirmModal";
import AdminLeaveForm from "../components/leave/AdminLeaveForm";
import { dateRange, RequestStatusBadge, STATUS_OPTIONS } from "../components/leave/leaveLabels";
import ReviewModal from "../components/leave/ReviewModal";
import { useSaveOp } from "../hooks/useSaveOp";
import ResourceTable from "@/features/attendance/components/ResourceTable";
import LoadError from "@/features/attendance/components/LoadError";

const CANCEL_TEXT = "Future dates will be removed and their leave balance restored; today and past dates will be marked Absent";

export default function LeaveApprovalsPage() {
  const dispatch = useAppDispatch();
  const { data, loading } = useAppSelector(selectResource("leaveRequests"));
  const types = useAppSelector(selectResource("leaveTypes"));
  const timezone = useAppSelector((state) => state.attendance.resources.settings.data?.settings.timezone) ?? DEFAULT_TIMEZONE;
  const myEmpId = useAppSelector((state) => state.attendance.resources.myPermissions.data?.empId);
  const { isAdmin } = useAttendancePermission();

  const [filters, setFilters] = useState({ status: REQUEST_STATUS.PENDING, month: "", page: 1 });
  const [search, setSearch] = useState("");
  const query = useDebounce(search.trim());
  const [review, setReview] = useState(null); // { request, approve }
  const [cancelling, setCancelling] = useState(null);
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState("");
  const [cancel, cancelSaving] = useSaveOp(cancelLeave);

  useEffect(() => {
    dispatch(fetchSettings());
    dispatch(fetchLeaveTypes());
  }, [dispatch]);

  useEffect(() => {
    dispatch(fetchLeaveRequests({ ...filters, search: query, limit: 20 }));
  }, [dispatch, filters, query]);

  const filter = (name) => ({
    value: filters[name],
    onChange: (e) => setFilters((current) => ({ ...current, [name]: e.target.value, page: 1 })),
  });

  // After approve / add, keep showing the skipped dates until the notice is closed
  const done = (result) => {
    const skipped = result.skippedDates ?? [];
    setNotice(skipped.length ? `Leave was not applied on ${skipped.map(formatShortDate).join(", ")} because the employee was present.` : "");
    setReview(null);
    setAdding(false);
  };

  const actions = (row) => {
    const own = row.empId === myEmpId && !isAdmin;
    if (row.status === REQUEST_STATUS.PENDING) {
      if (own) return <span className="text-xs">Your request</span>;
      return (
        <div className="flex gap-2">
          <Button size="sm" variant="success" onClick={() => setReview({ request: row, approve: true })}>Approve</Button>
          <Button size="sm" variant="outline" onClick={() => setReview({ request: row, approve: false })}>Reject</Button>
        </div>
      );
    }
    if (row.status === REQUEST_STATUS.APPROVED) {
      return <Button size="sm" variant="outline" onClick={() => setCancelling(row)}>Cancel</Button>;
    }
    return "—";
  };

  const available = (row) => {
    if (!row.balance) return <span className="text-xs">Unpaid</span>;
    const { closing, pending } = row.balance;
    const short = row.status === REQUEST_STATUS.PENDING && closing < row.totalDays;
    return (
      <span className="whitespace-nowrap">
        <b className={short ? "text-danger" : "text-heading"}>{formatDays(closing)}</b>
        {pending > 0 && <span className="block text-xs">{Number(pending)} pending</span>}
      </span>
    );
  };

  const nowrap = (text) => <span className="whitespace-nowrap">{text}</span>;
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
    { key: "type", header: "Type", render: (r) => r.leaveType?.code },
    { key: "dates", header: "Dates", render: (r) => <span className="block min-w-32">{dateRange(r)}</span> },
    { key: "days", header: "Days", render: (r) => nowrap(formatDays(r.totalDays)) },
    { key: "dayType", header: "Full / Half", render: (r) => (r.dayType === "HALF" ? "Half" : "Full") },
    { key: "reason", header: "Reason", render: (r) => <span className="block min-w-40">{r.reason}</span> },
    { key: "available", header: "Available", render: available },
    { key: "status", header: "Status", render: (r) => <RequestStatusBadge status={r.status} /> },
    { key: "createdAt", header: "Applied on", render: (r) => nowrap(formatLeaveDate(toLocalDate(r.createdAt, timezone))) },
    // Keep the buttons visible even when the table is wide
    { key: "actions", header: "Actions", className: "md:sticky md:right-0 md:bg-surface", render: actions },
  ];

  const activeTypes = (types.data ?? []).filter((type) => type.isActive !== false);

  return (
    <Card
      title="Leave Approvals"
      bodyClassName=""
      actions={<Button icon="bx-plus" onClick={() => setAdding(true)}>Add Leave for Employee</Button>}
    >
      <FilterBar>
        <Select label="Status" placeholder="All" options={STATUS_OPTIONS} {...filter("status")} />
        <Input type="month" label="Month" {...filter("month")} />
        <Input
          type="search"
          label="Employee"
          placeholder="Search by name"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setFilters((current) => ({ ...current, page: 1 }));
          }}
        />
      </FilterBar>
      <LoadError keys={["settings", "leaveTypes"]} className="mx-5 mt-4" />

      {notice && (
        <div className="mx-5 mt-4 flex items-start gap-2">
          <ErrorMessage tone="warning" message={notice} className="flex-1" />
          <Button variant="icon" icon="bx-x" aria-label="Hide notice" onClick={() => setNotice("")} />
        </div>
      )}

      <ResourceTable resourceKey="leaveRequests" columns={columns} rows={data?.rows ?? []} loading={loading} emptyText="No leave requests found" />
      {data?.total > 0 && (
        <Pagination
          page={data.currentPage}
          totalPages={data.totalPages}
          info={`${data.total} ${data.total === 1 ? "request" : "requests"}`}
          onChange={(page) => setFilters((current) => ({ ...current, page }))}
        />
      )}

      {review && <ReviewModal {...review} onDone={done} onClose={() => setReview(null)} />}
      {adding && <AdminLeaveForm types={activeTypes} excludeEmpId={isAdmin ? null : myEmpId} onSaved={done} onClose={() => setAdding(false)} />}
      <ConfirmModal
        open={Boolean(cancelling)}
        title={`Cancel leave — ${cancelling?.employee?.name ?? ""}`}
        message={cancelling && `${dateRange(cancelling)}. ${CANCEL_TEXT}.`}
        confirmLabel="Cancel leave"
        cancelLabel="Keep leave"
        loading={cancelSaving}
        onConfirm={() => cancel({ id: cancelling.id }, () => setCancelling(null))}
        onClose={() => setCancelling(null)}
      />
    </Card>
  );
}