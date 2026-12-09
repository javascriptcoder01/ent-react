// Dashboard formatters: Indian number format (12,50,000), ₹12.5 L / ₹1.2 Cr, "09 Dec 2026"
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const number = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

const toDate = (value) => (value instanceof Date ? value : new Date(value));
const isValid = (date) => !Number.isNaN(date.getTime());
const pad = (n) => String(n).padStart(2, "0");
const trimDecimal = (value) => (value >= 100 ? value.toFixed(0) : value.toFixed(1).replace(/\.0$/, ""));

export const formatNumber = (value) => number.format(Number(value) || 0);

export const formatINR = (value) => inr.format(Math.round(Number(value) || 0));

// ₹45,000 · ₹12.5 L · ₹1.2 Cr
export function formatCompactINR(value) {
  const amount = Number(value) || 0;
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1e7) return `${sign}₹${trimDecimal(abs / 1e7)} Cr`;
  if (abs >= 1e5) return `${sign}₹${trimDecimal(abs / 1e5)} L`;
  return formatINR(amount);
}

// For chart axes, where space is short: ₹0 · ₹50K · ₹12 L
export function formatAxisINR(value) {
  const abs = Math.abs(Number(value) || 0);
  if (abs >= 1e5) return formatCompactINR(value);
  if (abs >= 1e3) return `₹${trimDecimal(abs / 1e3)}K`;
  return formatINR(value);
}

export function formatPercent(value, digits = 1) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  return `${n.toFixed(digits).replace(/\.0+$/, "")}%`;
}

export function formatDate(value, fallback = "—") {
  if (value === null || value === undefined || value === "") return fallback;
  const date = toDate(value);
  if (!isValid(date)) return fallback;
  return `${pad(date.getDate())} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatDayMonth(value) {
  const date = toDate(value);
  return isValid(date) ? `${pad(date.getDate())} ${MONTHS[date.getMonth()]}` : "—";
}

export const formatLongDate = (value) => {
  const date = toDate(value);
  return isValid(date) ? `${WEEKDAYS[date.getDay()]}, ${formatDate(date)}` : "—";
};

export function formatTime(value) {
  const date = toDate(value);
  if (!isValid(date)) return "—";
  const hours = date.getHours();
  return `${pad(hours % 12 || 12)}:${pad(date.getMinutes())} ${hours < 12 ? "AM" : "PM"}`;
}

// "2026-04" -> "Apr 26"
export function formatMonthKey(key, withYear = true) {
  const [year, month] = String(key).split("-").map(Number);
  if (!year || !month) return key;
  return withYear ? `${MONTHS[month - 1]} ${String(year).slice(2)}` : MONTHS[month - 1];
}

export function timeAgo(value, now = Date.now()) {
  const date = toDate(value);
  if (!isValid(date)) return "—";
  const seconds = Math.max(0, Math.round((now - date.getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return formatDate(date);
}

// unit: "inr" | "percent" | "count"
export function formatByUnit(value, unit, compact = true) {
  if (value === null || value === undefined) return "—";
  if (unit === "inr") return compact ? formatCompactINR(value) : formatINR(value);
  if (unit === "percent") return formatPercent(value);
  return formatNumber(value);
}

// % change vs previous; null when there is nothing to compare with
export function percentChange(current, previous) {
  if (previous === null || previous === undefined) return null;
  if (!previous) return current ? null : 0;
  return ((current - previous) / Math.abs(previous)) * 100;
}

export const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "U";
