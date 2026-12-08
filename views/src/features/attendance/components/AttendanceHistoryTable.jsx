import Card from "@/components/common/Card";
import DataTable from "@/components/common/DataTable";
import Badge from "@/components/common/Badge";
import { formatDateTime, formatLeaveDate } from "@/utils/attendanceTime";
import StatusBadge from "./StatusBadge";

const TYPE = { FULL: "Full", HALF: "Half" };
const nowrap = (content) => <span className="whitespace-nowrap">{content}</span>;
const badge = (status, dayType) => {
  if (!status) return "—";
  return status === "CLEARED" ? <Badge tone="neutral">Cleared</Badge> : <StatusBadge day={{ status, dayType }} />;
};

// rows server se nayi pehle aati hain
export default function AttendanceHistoryTable({ history, timezone }) {
  const columns = [
    { key: "createdAt", header: "Kab", render: (h) => nowrap(formatDateTime(h.createdAt, timezone)) },
    { key: "attDate", header: "Date", render: (h) => nowrap(formatLeaveDate(h.attDate)) },
    { key: "status", header: "Status", render: (h) => nowrap(<>{badge(h.oldStatus, h.oldDayType)} → {badge(h.newStatus, h.newDayType)}</>) },
    {
      key: "dayType",
      header: "Day type",
      render: (h) => (h.oldDayType === h.newDayType ? "—" : nowrap(`${TYPE[h.oldDayType] ?? "—"} → ${TYPE[h.newDayType] ?? "—"}`)),
    },
    { key: "by", header: "By", render: (h) => nowrap(h.changedBy === null ? "System" : h.changedByName ?? `#${h.changedBy}`) },
    { key: "reason", header: "Reason", render: (h) => (h.reason ? <span className="block min-w-40">{h.reason}</span> : "—") },
  ];

  return (
    <Card title="History" bodyClassName="">
      <DataTable columns={columns} rows={history} pageSize={10} emptyText="Is mahine koi badlav nahi" />
    </Card>
  );
}
