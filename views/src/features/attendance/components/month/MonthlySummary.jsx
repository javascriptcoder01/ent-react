import Card from "@/components/common/Card";
import StatTile from "@/components/common/StatTile";
import { minutesToDuration } from "@/utils/attendanceTime";

// numbers seedhe backend ke summary se; UI kuch calculate nahi karta
export default function MonthlySummary({ summary, lateCount }) {
  const tiles = [
    ["Paid days", summary.paidDays],
    ["LOP days", summary.lopDays],
    ["Full days", summary.fullDays],
    ["Half days", summary.halfDays],
    ["Leave", summary.leaveDays + summary.unpaidLeaveDays],
    ["Absent", summary.absentDays],
    ["Holidays", summary.holidays],
    ["Week offs", summary.weekOffs],
    ["Late count", lateCount],
    ...(summary.otMinutes > 0 ? [["Overtime", minutesToDuration(summary.otMinutes)]] : []),
  ];

  return (
    <Card title="Summary">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {tiles.map(([label, value]) => (
          <StatTile key={label} label={label} value={value} />
        ))}
      </div>
      <p className="mt-3 text-xs">
        Total {summary.totalDays} days · {summary.notMarked} days remaining to mark attendance.
      </p>
    </Card>
  );
}
