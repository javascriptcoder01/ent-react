// attendanceTime.js — pure helpers (Intl only). UTC math on "YYYY-MM-DD" strings.
import { DEFAULT_TIMEZONE } from "@/features/attendance/attendance.constants";

const MINUTES_PER_DAY = 1440;
const pad = (n) => String(n).padStart(2, "0");

export const isValidTime = (value) => typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

export function timeToMinutes(time) {
  if (!isValidTime(time)) return null;
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToTime(minutes) {
  const m = ((Math.trunc(minutes) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

// "13:05" -> "1:05 PM"
export function formatTime12(time) {
  const minutes = timeToMinutes(time);
  if (minutes === null) return "";
  const h = Math.floor(minutes / 60);
  return `${h % 12 || 12}:${pad(minutes % 60)} ${h < 12 ? "AM" : "PM"}`;
}

// ISO instant -> date/time parts in the given timezone; null for invalid input
function zonedParts(iso, timeZone) {
  const date = new Date(iso ?? NaN);
  if (Number.isNaN(date.getTime())) return null;
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  return Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, part.value]));
}

export function toLocalTime(iso, timeZone = DEFAULT_TIMEZONE) {
  const p = zonedParts(iso, timeZone);
  return p ? `${p.hour}:${p.minute}` : "";
}

export function toLocalDate(iso, timeZone = DEFAULT_TIMEZONE) {
  const p = zonedParts(iso, timeZone);
  return p ? `${p.year}-${p.month}-${p.day}` : "";
}

export const todayInTz = (timeZone = DEFAULT_TIMEZONE) => toLocalDate(new Date(), timeZone);

// 535 -> "8h 55m"
export function minutesToDuration(minutes) {
  if (minutes === null || minutes === undefined || minutes === "") return "";
  const total = Math.max(0, Math.trunc(Number(minutes)));
  const h = Math.floor(total / 60);
  return h ? `${h}h ${total % 60}m` : `${total}m`;
}

// Same formula as the backend computeCutoffs (for the live preview on the settings screen)
export function computeCutoffs(settings) {
  const officeStart = timeToMinutes(settings?.officeStartTime);
  const officeEnd = timeToMinutes(settings?.officeEndTime);
  if (officeStart === null || officeEnd === null) return null;

  const lateAfter = officeStart + Number(settings.lateGraceMinutes ?? 0);
  const halfDayAfter = officeStart + Number(settings.halfDayAfterMinutes ?? 0);
  const autoPunchOutAt = officeEnd + Number(settings.autoPunchOutAfterMinutes ?? 0);
  const otAfter = officeEnd + Number(settings.otAfterMinutes ?? 0);

  return {
    officeStart,
    officeEnd,
    lateAfter,
    halfDayAfter,
    autoPunchOutAt,
    otAfter,
    display: {
      officeStart: minutesToTime(officeStart),
      officeEnd: minutesToTime(officeEnd),
      onTimeUntil: minutesToTime(lateAfter),
      lateFrom: minutesToTime(lateAfter + 1),
      halfDayAfter: minutesToTime(halfDayAfter),
      autoPunchOutAt: minutesToTime(autoPunchOutAt),
    },
  };
}

// ---------- Calendar (month: 1-12) ----------
export const daysInMonth = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();

const monthStart = (month) => new Date(`${month}-01T00:00:00Z`);

// "2026-12" -> "December 2026"
export function monthLabel(month) {
  const date = monthStart(month);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(date);
}

export function shiftMonth(month, step) {
  const date = monthStart(month);
  date.setUTCMonth(date.getUTCMonth() + step);
  return date.toISOString().slice(0, 7);
}

// weeks x 7 cells: "YYYY-MM-DD" or null. weekStartsOn: 0 = Sunday, 1 = Monday
export function buildCalendarGrid(month, weekStartsOn = 1) {
  const first = monthStart(month);
  const total = daysInMonth(first.getUTCFullYear(), first.getUTCMonth() + 1);
  const blanks = (first.getUTCDay() - weekStartsOn + 7) % 7;

  const cells = [...Array(blanks).fill(null), ...Array.from({ length: total }, (_, i) => `${month}-${pad(i + 1)}`)];
  while (cells.length % 7) cells.push(null);

  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7));
}

// ---------- Punch / regularization (UI hint only; the server decides) ----------
// Day type from punch in and punch out "HH:mm" (same as backend evaluateDay)
export function previewDay(punchIn, punchOut, settings) {
  const start = timeToMinutes(punchIn);
  const end = timeToMinutes(punchOut);
  const cutoffs = computeCutoffs(settings);
  if (start === null || end === null || end <= start || !cutoffs) return null;

  const workMinutes = end - start;
  let dayType = null; // null = less than the half-day minimum
  if (workMinutes >= Number(settings.fullDayMinMinutes) && start <= cutoffs.halfDayAfter) dayType = "FULL";
  else if (workMinutes >= Number(settings.halfDayMinMinutes)) dayType = "HALF";
  return { workMinutes, dayType };
}

// day = one day of the month view. Returns { ok, reason }
export function canRegularize(day, settings, today, nowTime = toLocalTime(new Date(), settings.timezone)) {
  const no = (reason) => ({ ok: false, reason });
  if (day.state === "BEFORE_JOINING") return no("This date is before your date of joining.");
  if (day.attDate > today) return no("Regularization is not allowed for future dates.");

  if (day.attDate === today) {
    const cutoffs = computeCutoffs(settings);
    if (cutoffs && timeToMinutes(nowTime) < cutoffs.autoPunchOutAt) {
      return no(`You can request regularization for today after ${formatTime12(cutoffs.display.autoPunchOutAt)}.`);
    }
  }

  const age = (Date.parse(today) - Date.parse(day.attDate)) / 86400000;
  const limit = Number(settings.regularizationDaysLimit);
  if (age > limit) return no(`Regularization is allowed only for the last ${limit} ${limit === 1 ? "day" : "days"}.`);
  if (day.calendar !== "WORKING" && !settings.allowPunchOnOffDays) return no("This is not a working day.");

  if (!day.status || day.status === "ABSENT") return { ok: true, reason: "" };
  if (day.status === "LEAVE") {
    return day.source === "SYSTEM" ? { ok: true, reason: "" } : no("This day has approved leave. Please cancel the leave first.");
  }
  if (day.status === "PRESENT") return day.dayType === "HALF" ? { ok: true, reason: "" } : no("You are already marked present for the full day.");
  return no("Regularization is not allowed for this day.");
}

// ---------- Leave (UI preview only; the server counts again) ----------
const formatUtc = (date, options) => new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

// "Mon, 14 Dec 2026"
export const formatLeaveDate = (date) => (date ? formatUtc(date, { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "");
// "14 Dec"
export const formatShortDate = (date) => (date ? formatUtc(date, { day: "numeric", month: "short" }) : "");
// 1 -> "1 day", 0.5 -> "0.5 day", 1.5 -> "1.5 days"
export const formatDays = (days) => {
  const n = Number(days) || 0;
  return `${n} ${Math.abs(n) > 1 ? "days" : "day"}`;
};

// holidayDates: Set or Map (a Map also provides the holiday name)
export function getDayCategory(dateStr, { workingDays = [], holidayDates = new Set() } = {}) {
  if (holidayDates.has(dateStr)) return "HOLIDAY";

  const date = new Date(`${dateStr}T00:00:00Z`);
  const rule = workingDays.find((day) => Number(day.dayOfWeek) === date.getUTCDay());
  // No rule: backend default, Sunday off
  if (rule ? !rule.isWorking : date.getUTCDay() === 0) return "WEEK_OFF";

  // weekRule "2,4" = 2nd and 4th occurrence in the month are off
  const nth = Math.ceil(date.getUTCDate() / 7);
  return String(rule?.weekRule ?? "").split(",").map(Number).includes(nth) ? "WEEK_OFF" : "WORKING";
}

// Sandwich rule off: only working days are counted; HALF = 0.5 (single date only)
export function countLeaveDaysClient({ fromDate, toDate, dayType, workingDays, holidayDates = new Set() }) {
  const result = { days: 0, countedDates: [], skipped: [] };
  const start = Date.parse(`${fromDate}T00:00:00Z`);
  const end = Date.parse(`${toDate}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start || (end - start) / 86400000 > 365) return result;

  for (let time = start; time <= end; time += 86400000) {
    const date = new Date(time).toISOString().slice(0, 10);
    const category = getDayCategory(date, { workingDays, holidayDates });
    if (category === "WORKING") result.countedDates.push(date);
    else if (category === "HOLIDAY") result.skipped.push({ date, reason: `Holiday: ${holidayDates.get?.(date) ?? ""}`.replace(/: $/, "") });
    else result.skipped.push({ date, reason: "Week off" });
  }
  const half = dayType === "HALF" && fromDate === toDate;
  result.days = result.countedDates.length * (half ? 0.5 : 1);
  return result;
}

// "Mon, 14 Dec 2026, 10:22 AM" (office timezone)
export const formatDateTime = (iso, timezone) =>
  iso ? `${formatLeaveDate(toLocalDate(iso, timezone))}, ${formatTime12(toLocalTime(iso, timezone))}` : "";