// Dates ke neeche live box: kitne din katenge, kya nahi gina, balance bachega ya nahi
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { formatDays, formatShortDate } from "@/utils/attendanceTime";
import LoadError from "@/features/attendance/components/LoadError";

const SHOW = 6;
const dates = (list) => {
  const text = list.slice(0, SHOW).map(formatShortDate).join(", ");
  return list.length > SHOW ? `${text} +${list.length - SHOW} aur` : text;
};

// wajah ke hisaab se: "15 Dec Holiday: Diwali", "13 Dec, 20 Dec Week off"
function skippedText(skipped) {
  const byReason = new Map();
  skipped.forEach(({ date, reason }) => byReason.set(reason, [...(byReason.get(reason) ?? []), date]));
  return [...byReason].map(([reason, list]) => `${dates(list)} ${reason} nahi gina gaya`).join(" · ");
}

// kya Submit rokna hai
export function leaveBlocker(count, type, available) {
  if (!count.ready || !type) return true;
  if (!count.days) return true;
  return type.isPaid && available !== undefined && count.days > available;
}

export default function LeaveDaysPreview({ count, type, available }) {
  if (!count.valid) return null;
  if (!count.ready) return count.error ? <LoadError keys={["holidays"]} /> : <ErrorMessage tone="info" message="Din gin rahe hain…" />;

  const skipped = count.skipped.length ? ` · ${skippedText(count.skipped)}` : "";
  if (!count.days) return <ErrorMessage tone="warning" message={`In dates me koi working day nahi${skipped}`} />;

  const short = type?.isPaid && available !== undefined && count.days > available;

  return (
    <div className="rounded-md bg-primary-soft px-4 py-3 text-primary">
      <p>
        Katenge: <b>{formatDays(count.days)}</b> ({dates(count.countedDates)}){skipped}
      </p>
      {type && !type.isPaid && <p className="mt-1 font-medium text-warning">Yeh din LOP (salary cut) me gine jaayenge</p>}
      {short && <p className="mt-1 font-medium text-danger">Balance kam hai (available {Number(available)})</p>}
      {type?.isPaid && !short && available !== undefined && <p className="mt-1">Balance baad me: {formatDays(available - count.days)}</p>}
    </div>
  );
}
