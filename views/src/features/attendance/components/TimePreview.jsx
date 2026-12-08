// TimePreview.jsx — settings form se live cut-off timing (save se pehle)
import { computeCutoffs, formatTime12 } from "@/utils/attendanceTime";

export default function TimePreview({ settings }) {
  const cutoffs = computeCutoffs(settings);
  if (!cutoffs) return <p className="text-warning">Preview ke liye Office Timing set karein.</p>;

  const { onTimeUntil, lateFrom, halfDayAfter, autoPunchOutAt } = cutoffs.display;
  const hasLateWindow = cutoffs.halfDayAfter > cutoffs.lateAfter;

  const rows = [
    ["On time", `till ${formatTime12(onTimeUntil)}`],
    ["Late", hasLateWindow ? `${formatTime12(lateFrom)} – ${formatTime12(halfDayAfter)}` : "—"],
    ["Half day", `after ${formatTime12(halfDayAfter)}`],
    ["Auto punch-out", settings.autoPunchOut ? formatTime12(autoPunchOutAt) : "Off"],
  ];

  return (
    <div className="rounded-md border border-border">
      <p className="border-b border-border px-4 py-2 font-semibold text-heading">
        <i className="bx bx-time-five mr-1" />
        Live preview (office opens {formatTime12(cutoffs.display.officeStart)})
      </p>
      <table className="table">
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label}>
              <td className="font-medium text-heading">{label}</td>
              <td>{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
