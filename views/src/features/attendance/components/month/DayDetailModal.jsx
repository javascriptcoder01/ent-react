import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import DetailList from "@/components/common/DetailList";
import Modal from "@/features/attendance/components/AttModal";
import { canRegularize, formatTime12, minutesToDuration, toLocalTime } from "@/utils/attendanceTime";
import { SOURCE_LABELS } from "../dayStatus";
import StatusBadge from "../StatusBadge";

const dateLabel = (date) =>
  new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );

// onRegularize na ho to (admin view) regularization wala hissa nahi dikhta; actions = extra buttons
export default function DayDetailModal({ day, settings, today, onRegularize, actions, onClose }) {
  const time = (iso) => formatTime12(toLocalTime(iso, settings.timezone)) || "—";
  const { ok, reason } = canRegularize(day, settings, today);

  const items = [
    ["Source", SOURCE_LABELS[day.source]],
    ["Punch in", day.punchInAt && time(day.punchInAt)],
    [
      "Punch out",
      day.punchOutAt && (
        <span className="flex flex-wrap items-center gap-2">
          {time(day.punchOutAt)}
          {day.punchOutType === "AUTO" && <Badge tone="info">AUTO</Badge>}
        </span>
      ),
    ],
    ["Worked", day.punchOutAt && minutesToDuration(day.workMinutes)],
    ["Late", day.isLate && `${day.lateMinutes} min`],
    ["Overtime", day.otMinutes > 0 && minutesToDuration(day.otMinutes)],
    ["Leave", day.leaveDays > 0 && `${day.leaveTypeCode ?? "Leave"} · ${Number(day.leaveDays)} din`],
    ["Remarks", day.remarks],
  ].filter(([, value]) => value);

  return (
    <Modal open title={dateLabel(day.attDate)} onClose={onClose}>
      <div className="mb-4 flex flex-wrap gap-2">
        <StatusBadge day={day} />
        {day.dayType === "FULL" && <Badge tone="neutral">Full Day</Badge>}
      </div>
      {items.length > 0 && <DetailList items={items} className="grid-cols-2" />}
      {actions && <div className="mt-4">{actions}</div>}
      {onRegularize && (
        <div className="mt-4">
          {ok ? (
            <Button icon="bx-edit" onClick={() => onRegularize(day)}>Send Regularization Request</Button>
          ) : (
            <p className="text-xs">No Regularization: {reason}</p>
          )}
        </div>
      )}
    </Modal>
  );
}
