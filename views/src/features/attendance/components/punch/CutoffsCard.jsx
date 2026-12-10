import Card from "@/components/common/Card";
import { formatTime12 } from "@/utils/attendanceTime";

export default function CutoffsCard({ cutoffs }) {
  const rows = [
    ["On time till", cutoffs.onTimeUntil],
    ["Late from", cutoffs.lateFrom],
    ["Half day after", cutoffs.halfDayAfter],
    ["Office closes", cutoffs.officeEnd],
  ];

  return (
    <Card title="Today's Timings">
      <dl className="grid grid-cols-2 gap-4">
        {rows.map(([label, time]) => (
          <div key={label}>
            <dt className="text-xs uppercase">{label}</dt>
            <dd className="text-lg font-semibold text-heading">{formatTime12(time)}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
