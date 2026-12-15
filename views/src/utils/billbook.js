// billbook.js — Bill Book helpers: money, India-time periods, URL <-> period
import { MIN_YEAR, MONTHS } from "@/features/billbook/billbook.constants";

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** "Rs 1,23,456.00" */
export const formatINR = (n) => inr.format(Number(n) || 0).replace("₹", "Rs ");

// Today's date parts in India time (the server works in +05:30 too)
const indiaParts = () => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value]),
  );
  return { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day) };
};
const pad = (n) => String(n).padStart(2, "0");

/** "2026-12" */
export function currentMonthKey() {
  const { year, month } = indiaParts();
  return `${year}-${pad(month)}`;
}
export const todayKey = () => {
  const { year, month, day } = indiaParts();
  return `${year}-${pad(month)}-${pad(day)}`;
};
export const currentYear = () => indiaParts().year;

/** [{ value: "2026", label: "2026" }, ...] newest first, down to MIN_YEAR */
export const yearOptions = () =>
  Array.from({ length: currentYear() - MIN_YEAR + 1 }, (_, i) => String(currentYear() - i)).map((y) => ({ value: y, label: y }));

const isMonthKey = (v) => /^\d{4}-(0[1-9]|1[0-2])$/.test(v ?? "");
const isDateKey = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v ?? "") && !Number.isNaN(new Date(`${v}T00:00:00`).getTime());

/** "2026-12" + 1 -> "2027-01" */
export function shiftMonth(key, step) {
  const [y, m] = key.split("-").map(Number);
  const date = new Date(y, m - 1 + step, 1);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

/** URL search params -> period ({ period, month } | { period, year } | { period, from, to }); current month by default */
export function periodFromSearch(searchParams) {
  const get = (key) => searchParams.get(key) ?? "";
  const thisMonth = currentMonthKey();
  if (get("period") === "year") {
    const year = Number(get("year"));
    return { period: "year", year: String(year >= MIN_YEAR && year <= currentYear() ? year : currentYear()) };
  }
  if (get("period") === "custom" && isDateKey(get("from")) && isDateKey(get("to")) && get("from") <= get("to")) {
    return { period: "custom", from: get("from"), to: get("to") };
  }
  const month = get("month");
  return { period: "month", month: isMonthKey(month) && month <= thisMonth && month >= `${MIN_YEAR}-01` ? month : thisMonth };
}

/** period -> plain object for the URL / API query */
export function periodToSearch(p) {
  if (p.period === "year") return { period: "year", year: p.year };
  if (p.period === "custom") return { period: "custom", from: p.from, to: p.to };
  return { period: "month", month: p.month };
}

const longDate = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  return `${pad(d)} ${MONTHS[m - 1]} ${y}`;
};
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "December 2026" / "2026" / "15 Oct 2026 – 10 Dec 2026" */
export function periodLabel(p) {
  if (p.period === "year") return String(p.year);
  if (p.period === "custom") return `${longDate(p.from)} – ${longDate(p.to)}`;
  const [y, m] = p.month.split("-").map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

/** % change from prev to now; null when there is nothing to compare with (prev = 0) */
export function percentChange(now, prev) {
  const before = Number(prev) || 0;
  if (!before) return null;
  return Math.round((((Number(now) || 0) - before) / Math.abs(before)) * 1000) / 10;
}

/** "2026-12-14" -> "14 Dec 2026" ("" for an empty value) */
export const formatDay = (key) => (key ? longDate(String(key).slice(0, 10)) : "");

/** 1 April of the current Indian financial year, "YYYY-MM-DD" (same rule as the server) */
export function financialYearStart() {
  const { year, month } = indiaParts();
  return `${month >= 4 ? year : year - 1}-04-01`;
}

// ---------- Entry filters in the URL (next to the period) ----------
export const FILTER_KEYS = ["type", "category_id", "account_id", "payment_status", "party_type", "q", "overdue", "due_within"];

/** URL -> { type, category_id, ... } with "" for every filter that is not set */
export const filtersFromSearch = (searchParams) => Object.fromEntries(FILTER_KEYS.map((key) => [key, searchParams.get(key) ?? ""]));

/** Only the filters that are set, for the URL */
export const filtersToSearch = (filters) => Object.fromEntries(FILTER_KEYS.filter((key) => filters[key]).map((key) => [key, filters[key]]));

/** Short INR for chart axes: 950, 45K, 1.2L, 3.4Cr (no "Rs") */
export function formatShortINR(n) {
  const value = Number(n) || 0;
  const abs = Math.abs(value);
  const short = (v, unit) => `${Math.round(v * 10) / 10}${unit}`;
  if (abs >= 1e7) return short(value / 1e7, "Cr");
  if (abs >= 1e5) return short(value / 1e5, "L");
  if (abs >= 1e3) return short(value / 1e3, "K");
  return String(Math.round(value));
}

/** Text for "vs ..." under a dashboard card: "Nov 2026", "2025", "the previous 10 days" */
export function previousPeriodLabel(p) {
  if (p.period === "year") return String(Number(p.year) - 1);
  if (p.period === "custom") {
    const days = Math.round((new Date(`${p.to}T00:00:00`) - new Date(`${p.from}T00:00:00`)) / 86400000) + 1;
    return `the previous ${days} day${days === 1 ? "" : "s"}`;
  }
  const [y, m] = shiftMonth(p.month, -1).split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

const rupee = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2 });
/** Daily Ledger money: "₹2,20,000" / "₹1,250.5" / "-₹30,000" */
export const formatRupee = (n) => rupee.format(Number(n) || 0);

/** A new id for one save attempt (sent as X-Request-Id so a double click cannot save twice) */
export const newRequestId = () => (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
