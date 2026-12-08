// Calendar ka list roop (mobile par default)
import DataTable from "@/components/common/DataTable";
import { formatTime12, minutesToDuration, toLocalTime } from "@/utils/attendanceTime";
import { SOURCE_LABELS } from "../dayStatus";
import StatusBadge from "../StatusBadge";

const format = (date, options) => new Intl.DateTimeFormat("en-IN", { ...options, timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

export default function AttendanceList({ days, today, timezone, onSelect }) {
  const time = (iso) => formatTime12(toLocalTime(iso, timezone)) || "—";

  const columns = [
    {
      key: "attDate",
      header: "Date",
      render: (day) => (
        <button type="button" data-date={day.attDate} className="font-medium whitespace-nowrap text-primary underline" onClick={() => onSelect(day)}>
          {format(day.attDate, { day: "2-digit", month: "short" })}
          {day.attDate === today && " (aaj)"}
        </button>
      ),
    },
    { key: "day", header: "Day", render: (day) => format(day.attDate, { weekday: "short" }) },
    { key: "status", header: "Status", render: (day) => <span className="whitespace-nowrap"><StatusBadge day={day} /></span> },
    { key: "in", header: "In", render: (day) => <span className="whitespace-nowrap">{time(day.punchInAt)}</span> },
    { key: "out", header: "Out", render: (day) => <span className="whitespace-nowrap">{time(day.punchOutAt)}</span> },
    { key: "worked", header: "Worked", render: (day) => (day.punchOutAt ? <span className="whitespace-nowrap">{minutesToDuration(day.workMinutes)}</span> : "—") },
    { key: "late", header: "Late", render: (day) => (day.isLate ? <span className="whitespace-nowrap">{day.lateMinutes} min</span> : "—") },
    { key: "source", header: "Source", render: (day) => <span className="whitespace-nowrap">{SOURCE_LABELS[day.source] ?? "—"}</span> },
    { key: "remarks", header: "Remarks", render: (day) => (day.remarks ? <span className="block min-w-40">{day.remarks}</span> : "—") },
  ];

  return <DataTable columns={columns} rows={days} rowKey={(day) => day.attDate} />;
}
