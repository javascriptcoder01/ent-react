import { useEffect, useState } from "react";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import FilterBar from "@/components/common/FilterBar";
import { Select } from "@/components/common/Input";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { formatDays, formatLeaveDate, toLocalDate } from "@/utils/attendanceTime";
import { REQUEST_STATUS } from "../../attendance.constants";
import { cancelLeave, fetchMyLeaves } from "../../attendanceActions";
import { selectResource } from "../../attendanceSelectors";
import { useSaveOp } from "../../hooks/useSaveOp";
import ConfirmModal from "../ConfirmModal";
import { dateRange, RequestStatusBadge, STATUS_OPTIONS } from "./leaveLabels";
import ResourceTable from "@/features/attendance/components/ResourceTable";

const PAST_HINT = "Pichhli / aaj ki date wali leave admin hi cancel kar sakta hai";

export default function MyLeaveRequests({ today, timezone }) {
  const dispatch = useAppDispatch();
  const { data, loading } = useAppSelector(selectResource("myLeaves"));
  const [filters, setFilters] = useState({ status: "", year: "" });
  const [cancelling, setCancelling] = useState(null);
  const [cancel, saving] = useSaveOp(cancelLeave);

  useEffect(() => {
    dispatch(fetchMyLeaves(filters));
  }, [dispatch, filters]);

  const year = Number(today.slice(0, 4));
  const years = [year + 1, year, year - 1, year - 2].map((value) => ({ value, label: value }));
  const bind = (name) => ({ value: filters[name], onChange: (e) => setFilters((current) => ({ ...current, [name]: e.target.value })) });

  const action = (leave) => {
    const pending = leave.status === REQUEST_STATUS.PENDING;
    if (!pending && leave.status !== REQUEST_STATUS.APPROVED) return "—";
    const allowed = pending || leave.fromDate > today; // saari dates aane wali hon
    return (
      <span title={allowed ? undefined : PAST_HINT}>
        <Button variant="outline" size="sm" disabled={!allowed} aria-label={allowed ? "Cancel" : `Cancel: ${PAST_HINT}`} onClick={() => setCancelling(leave)}>
          Cancel
        </Button>
      </span>
    );
  };

  const nowrap = (text) => <span className="whitespace-nowrap">{text}</span>;
  const columns = [
    { key: "type", header: "Type", render: (l) => <b className="text-heading">{l.leaveType?.code}</b> },
    { key: "dates", header: "Dates", render: (l) => nowrap(dateRange(l)) },
    { key: "days", header: "Days", render: (l) => nowrap(formatDays(l.totalDays)) },
    { key: "dayType", header: "Full / Half", render: (l) => (l.dayType === "HALF" ? "Half" : "Full") },
    { key: "status", header: "Status", render: (l) => <RequestStatusBadge status={l.status} /> },
    { key: "createdAt", header: "Applied on", render: (l) => nowrap(formatLeaveDate(toLocalDate(l.createdAt, timezone))) },
    { key: "adminRemark", header: "Admin remark", render: (l) => (l.adminRemark ? <span className="block min-w-40">{l.adminRemark}</span> : "—") },
    { key: "action", header: "Action", render: action },
  ];

  return (
    <Card title="My requests" bodyClassName="">
      <FilterBar>
        <Select label="Status" placeholder="All" options={STATUS_OPTIONS} {...bind("status")} />
        <Select label="Year" placeholder="All" options={years} {...bind("year")} />
      </FilterBar>
      <ResourceTable resourceKey="myLeaves" columns={columns} rows={data ?? []} loading={loading} pageSize={10} emptyText="No leave requests found" />
      <ConfirmModal
        open={Boolean(cancelling)}
        title="Leave cancel karein"
        message={cancelling && `${cancelling.leaveType?.code} · ${dateRange(cancelling)} · ${formatDays(cancelling.totalDays)} ki leave cancel karein?`}
        confirmLabel="Cancel leave"
        cancelLabel="Wapas"
        loading={saving}
        onConfirm={() => cancel({ id: cancelling.id }, () => setCancelling(null))}
        onClose={() => setCancelling(null)}
      />
    </Card>
  );
}
