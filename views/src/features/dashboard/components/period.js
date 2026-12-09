// Period helpers. Indian financial year = 1 Apr – 31 Mar; FY quarters: Q1 Apr–Jun ... Q4 Jan–Mar.
import { formatDate } from "./formatters";

export const DAY_MS = 86400000;

export const PERIODS = [
  { value: "today", label: "Today" },
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
  { value: "last_month", label: "Last month" },
  { value: "quarter", label: "This quarter" },
  { value: "fy", label: "This FY" },
  { value: "custom", label: "Custom range" },
];

export const FY_MONTHS = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"];

export const startOfDay = (value) => {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
};

export const endOfDay = (value) => {
  const date = new Date(value);
  date.setHours(23, 59, 59, 999);
  return date;
};

export const addDays = (value, days) => {
  const date = new Date(value);
  date.setDate(date.getDate() + days);
  return date;
};

export const daysInMonth = (date) => new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();

// keeps the day of month where possible (31 Mar - 1 month = 28/29 Feb)
export const addMonths = (value, months) => {
  const date = new Date(value);
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + months);
  date.setDate(Math.min(day, daysInMonth(date)));
  return date;
};

const pad = (n) => String(n).padStart(2, "0");
export const toISODate = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
export const monthKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;

export function parseISODate(text) {
  const [y, m, d] = String(text ?? "").split("-").map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
}

export const fyStartYear = (date) => (date.getMonth() >= 3 ? date.getFullYear() : date.getFullYear() - 1);
export const fyLabel = (startYear) => `FY ${startYear}-${pad((Number(startYear) + 1) % 100)}`;
export const fyQuarter = (date) => Math.floor(((date.getMonth() + 9) % 12) / 3) + 1;
export const fyQuarterStart = (startYear, quarter) => new Date(startYear, 3 + (quarter - 1) * 3, 1);
// FY month index 0..11 (0 = Apr) -> Date of the 1st
export const fyMonthStart = (startYear, index) => new Date(startYear, 3 + index, 1);

export const rangeLabel = (from, to) => (toISODate(from) === toISODate(to) ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`);

/**
 * filters: { period, from?, to? } (from / to = "yyyy-mm-dd", used by "custom")
 * returns { key, from, to, label, previous: { from, to, label } } with Date objects (to = end of day)
 * "This ..." periods run up to today and are compared with the same number of days one period earlier.
 */
export function resolvePeriod({ period = "month", from, to } = {}, now = new Date()) {
  const today = startOfDay(now);
  const y = today.getFullYear();
  const m = today.getMonth();
  let start = today;
  let end = today;
  let previous;

  const shiftMonths = (months) => ({ from: addMonths(start, -months), to: addMonths(end, -months) });

  switch (period) {
    case "today":
      previous = { from: addDays(today, -1), to: addDays(today, -1) };
      break;
    case "week":
      start = addDays(today, -((today.getDay() + 6) % 7)); // Monday
      previous = { from: addDays(start, -7), to: addDays(end, -7) };
      break;
    case "last_month":
      start = new Date(y, m - 1, 1);
      end = new Date(y, m, 0);
      previous = { from: new Date(y, m - 2, 1), to: new Date(y, m - 1, 0) };
      break;
    case "quarter":
      start = fyQuarterStart(fyStartYear(today), fyQuarter(today));
      previous = shiftMonths(3);
      break;
    case "fy":
      start = new Date(fyStartYear(today), 3, 1);
      previous = shiftMonths(12);
      break;
    case "custom": {
      start = parseISODate(from) ?? today;
      end = parseISODate(to) ?? today;
      if (start > end) [start, end] = [end, start];
      const days = Math.round((end - start) / DAY_MS) + 1;
      previous = { from: addDays(start, -days), to: addDays(start, -1) };
      break;
    }
    default: // month
      start = new Date(y, m, 1);
      previous = shiftMonths(1);
  }

  return {
    key: period,
    from: start,
    to: endOfDay(end),
    label: rangeLabel(start, end),
    previous: { from: previous.from, to: endOfDay(previous.to), label: rangeLabel(previous.from, previous.to) },
  };
}
