// Month calendar (Monday se). Cells sirf dikhate hain, data upar se aata hai.
import { buildCalendarGrid, formatTime12, toLocalTime } from "@/utils/attendanceTime";
import { STATUS_META } from "../../attendance.constants";
import { statusMeta } from "../dayStatus";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const CELL_TONES = {
  green: "border-success/30 bg-success/15 text-success",
  amber: "border-warning/30 bg-warning/15 text-warning",
  blue: "border-info/30 bg-info/15 text-info",
  red: "border-danger/30 bg-danger/15 text-danger",
  purple: "border-primary/30 bg-primary-soft text-primary",
  gray: "border-border bg-border/60 text-text",
  none: "border-transparent text-text",
};
const NOT_MARKED = "border-dashed border-text/50 text-text";

const cellClass = ({ key, tone }) => (key === "NOT_MARKED" ? NOT_MARKED : CELL_TONES[tone]);

const LEGEND = ["PRESENT", "HALF", "LEAVE", "ABSENT", "HOLIDAY", "WEEK_OFF", "NOT_MARKED"];

function Cell({ day, isToday, timezone, onSelect }) {
  const meta = statusMeta(day);
  const half = day.dayType === "HALF";
  const faded = day.state === "BEFORE_JOINING" ? "opacity-40" : "";
  const punchIn = formatTime12(toLocalTime(day.punchInAt, timezone));
  const label = [Number(day.attDate.slice(8)), meta.label || "Aane wala din", day.isLate && "late"].filter(Boolean).join(", ");

  return (
    <button
      type="button"
      aria-label={label}
      title={meta.label}
      data-date={day.attDate}
      onClick={() => onSelect(day)}
      className={`relative flex min-h-11 w-full flex-col items-center justify-center rounded-md border md:min-h-16 ${cellClass(meta)} ${faded} ${isToday ? "ring-2 ring-primary" : ""}`}
    >
      <span className="font-semibold">{Number(day.attDate.slice(8))}</span>
      {punchIn && <span className="hidden text-[11px] md:block">{punchIn}</span>}
      {half && <span className="absolute top-0.5 right-1 text-[11px] font-semibold">½</span>}
      {day.isLate && <span className="absolute top-1 left-1 size-1.5 rounded-full bg-danger" />}
    </button>
  );
}

export default function AttendanceCalendar({ month, days, today, timezone, onSelect }) {
  const byDate = new Map(days.map((day) => [day.attDate, day]));

  return (
    <div className="p-3 md:p-5">
      <div className="grid grid-cols-7 gap-1 md:gap-2">
        {WEEKDAYS.map((name) => (
          <div key={name} className="text-center text-xs font-semibold text-heading uppercase">{name}</div>
        ))}
        {buildCalendarGrid(month, 1)
          .flat()
          .map((date, index) =>
            date && byDate.has(date) ? (
              <Cell key={date} day={byDate.get(date)} isToday={date === today} timezone={timezone} onSelect={onSelect} />
            ) : (
              <div key={`blank-${index}`} />
            ),
          )}
      </div>

      <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs">
        {LEGEND.map((key) => (
          <li key={key} className="flex items-center gap-1.5">
            <span className={`size-3 rounded border ${cellClass({ key, tone: STATUS_META[key].tone })}`} />
            {STATUS_META[key].label}
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-danger" />
          Late
        </li>
        <li>½ Half day</li>
      </ul>
    </div>
  );
}
