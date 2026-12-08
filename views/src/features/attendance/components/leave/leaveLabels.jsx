// leaveLabels.jsx — leave screens ke common labels
import Badge from "@/components/common/Badge";
import { formatLeaveDate } from "@/utils/attendanceTime";
import { REQUEST_STATUS } from "../../attendance.constants";

const STATUS = {
  [REQUEST_STATUS.PENDING]: { label: "Pending", tone: "warning" },
  [REQUEST_STATUS.APPROVED]: { label: "Approved", tone: "success" },
  [REQUEST_STATUS.REJECTED]: { label: "Rejected", tone: "danger" },
  [REQUEST_STATUS.CANCELLED]: { label: "Cancelled", tone: "neutral" },
  [REQUEST_STATUS.AUTO]: { label: "Auto (punch-in nahi)", tone: "info" },
};

export const STATUS_OPTIONS = Object.entries(STATUS).map(([value, { label }]) => ({ value, label: value === "AUTO" ? "Auto" : label }));

export const LOG_REASONS = {
  CREDIT: "Monthly credit",
  USED: "Leave use",
  REFUND: "Wapas aaya",
  CARRY_FORWARD: "Carry forward",
  LAPSE: "Lapse",
  ADJUST: "Admin adjust",
};

export function RequestStatusBadge({ status }) {
  const { label, tone } = STATUS[status] ?? { label: status, tone: "neutral" };
  return <span className="whitespace-nowrap"><Badge tone={tone}>{label}</Badge></span>;
}

export const dateRange = ({ fromDate, toDate }) =>
  fromDate === toDate ? formatLeaveDate(fromDate) : `${formatLeaveDate(fromDate)} – ${formatLeaveDate(toDate)}`;

export function Change({ days }) {
  const value = Number(days);
  return <b className={`whitespace-nowrap ${value > 0 ? "text-success" : "text-danger"}`}>{value > 0 ? `+${value}` : `−${Math.abs(value)}`}</b>;
}
