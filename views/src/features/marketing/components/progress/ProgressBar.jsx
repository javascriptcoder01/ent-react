// statuses: [[status, badgeClasses, barClasses]]; `queued` stays as the empty part of the bar
export default function ProgressBar({ statuses, counts, total, className = "h-1.5" }) {
  return (
    <div className={`flex overflow-hidden rounded-full bg-gray-200 ${className}`}>
      {statuses
        .filter(([status]) => status !== "queued")
        .map(([status, , bar]) => (
          <span key={status} className={bar} style={{ width: `${((counts[status] ?? 0) / (total || 1)) * 100}%` }} />
        ))}
    </div>
  );
}
