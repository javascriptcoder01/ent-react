import Card from "@/components/common/Card";
import DataTable from "@/components/common/DataTable";
import Badge from "@/components/common/Badge";
import { formatDateTime, formatLeaveDate } from "@/utils/attendanceTime";
import StatusBadge from "./StatusBadge";

const TYPE = { FULL: "Full", HALF: "Half" };
const nowrap = (content) => <span className="whitespace-nowrap">{content}</span>;
// Status only: the day type has its own column, so it is not repeated inside the badge
const badge = (status) => {
  if (!status) return "—";
  return status === "CLEARED" ? <Badge tone="neutral">Cleared</Badge> : <StatusBadge day={{ status }} />;
};

// Rows arrive from the server newest first
export default function AttendanceHistoryTable({ history, timezone }) {
  const columns = [
    { key: "createdAt", header: "Date", render: (h) => nowrap(formatDateTime(h.createdAt, timezone)) },
    // { key: "attDate", header: "Date", render: (h) => nowrap(formatLeaveDate(h.attDate)) },
    { key: "status", header: "Status", render: (h) => nowrap(<>{badge(h.oldStatus)} → {badge(h.newStatus)}</>) },
    // Day type after the change: Full / Half, or a dash when the day has none (Absent, Holiday, Cleared)
    { key: "dayType", header: "Day type", render: (h) => nowrap(TYPE[h.newDayType] ?? "—") },
    // Role of the user who made the change (Admin, designation, or System for background jobs)
    { key: "by", header: "By", render: (h) => nowrap(h.changedBy === null ? "System" : h.changedByRole ?? "—") },
    { key: "reason", header: "Reason", render: (h) => (h.reason ? <span className="block min-w-40">{h.reason}</span> : "—") },
  ];

  return (
    <Card title="History" bodyClassName="">
      <DataTable columns={columns} rows={history} pageSize={10} emptyText="No changes this month" />
    </Card>
  );
}