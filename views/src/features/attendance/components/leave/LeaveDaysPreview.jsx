// Live box under the dates: days to be deducted, days not counted, and the remaining balance
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { formatDays, formatShortDate } from "@/utils/attendanceTime";
import LoadError from "@/features/attendance/components/LoadError";

const SHOW = 6;
const dates = (list) => {
  const text = list.slice(0, SHOW).map(formatShortDate).join(", ");
  return list.length > SHOW ? `${text} +${list.length - SHOW} more` : text;
};

// Grouped by reason: "15 Dec not counted (Holiday: Diwali)", "13 Dec, 20 Dec not counted (Week off)"
function skippedText(skipped) {
  const byReason = new Map();
  skipped.forEach(({ date, reason }) => byReason.set(reason, [...(byReason.get(reason) ?? []), date]));
  return [...byReason].map(([reason, list]) => `${dates(list)} not counted (${reason})`).join(" · ");
}

// Whether Submit should be blocked
export function leaveBlocker(count, type, available) {
  if (!count.ready || !type) return true;
  if (!count.days) return true;
  return type.isPaid && available !== undefined && count.days > available;
}

export default function LeaveDaysPreview({ count, type, available }) {
  if (!count.valid) return null;
  if (!count.ready) return count.error ? <LoadError keys={["holidays"]} /> : <ErrorMessage tone="info" message="Calculating leave days…" />;

  const skipped = count.skipped.length ? ` · ${skippedText(count.skipped)}` : "";
  if (!count.days) return <ErrorMessage tone="warning" message={`There are no working days in the selected dates${skipped}`} />;

  const short = type?.isPaid && available !== undefined && count.days > available;

  return (
    <div className="rounded-md bg-primary-soft px-4 py-3 text-primary">
      <p>
        Days to be deducted: <b>{formatDays(count.days)}</b> ({dates(count.countedDates)}){skipped}
      </p>
      {type && !type.isPaid && <p className="mt-1 font-medium text-warning">These days will be counted as loss of pay (LOP).</p>}
      {short && <p className="mt-1 font-medium text-danger">Insufficient balance ({Number(available)} available).</p>}
      {type?.isPaid && !short && available !== undefined && <p className="mt-1">Balance after this leave: {formatDays(available - count.days)}</p>}
    </div>
  );
}