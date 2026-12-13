// ================= Dashboard helpers =================
// Shared by controllers/UserDashboardCtrl.js, controllers/AdminDashboardCtrl.js and utils/revenueDashboard.js.
// All dates are bucketed in IST (Asia/Kolkata); the Indian financial year runs Apr–Mar.
//
// Deal rules (only leads + quotations exist; there are no invoice / payment / target tables yet):
//   deal        = one lead; its owner is leads.createdBy (username)
//   won         = lead_status "closed_won", or a lead with an Accepted quotation (unless it is "closed_lost")
//   value       = sum of its Accepted quotations; if none, its latest quotation amount; if no quotation, 0
//   won on      = when its last Accepted quotation was updated; else the lead's updatedAt
//   lost on     = the lead's updatedAt when it is "closed_lost" (no status history is stored)
//   open        = not won and status new / in_progress / follow_up
import { Op, QueryTypes } from "sequelize";
import { sequelize } from "../db.js";
import { Client } from "../models/MarketingSchema.js";
import { Lead, LeadQuotation } from "../models/SalesSchema.js";

// ---------- Constants ----------
export const DAY_MS = 86400000;
export const FY_MONTHS = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"];
export const OPEN_STAGES = ["new", "in_progress", "follow_up"];
export const FUNNEL_STAGES = [...OPEN_STAGES, "closed_won"];
export const STAGE_LABEL = { new: "New", in_progress: "In Progress", follow_up: "Follow-Up", closed_won: "Closed Won", closed_lost: "Closed Lost" };
export const CLIENT_TYPES = ["individual", "corporate", "key-account"];
const EVENT_LABEL = { corporate: "Corporate", travel: "Travel", wedding: "Wedding", conference: "Conference", exhibition: "Exhibition", concert: "Concert", sports: "Sports", other: "Other" };
export const CLIENT_SOURCE_LABEL = { website: "Website", referral: "Referral", "social-media": "Social Media", "walk-in": "Walk-in", exhibition: "Exhibition", "existing-client": "Existing Client", other: "Other" };
const IST_OFFSET_MS = 330 * 60000;

// ---------- Errors ----------
// Thrown for bad input; the controllers answer it with its status and message
export class DashboardError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

/** One error format for every dashboard endpoint. `context` goes to the server log only. */
export function sendDashboardError(res, error, context) {
  if (error instanceof DashboardError) return res.status(error.status).json({ success: false, message: error.message });
  console.error(`[dashboard] ${context}:`, error);
  return res.status(500).json({ success: false, message: "The dashboard could not be loaded. Please try again." });
}

/**
 * Runs one dashboard section; if it fails, logs it and returns `fallback` so the rest of the dashboard still loads
 * (for example when the attendance tables do not exist yet on a server).
 */
export async function safeSection(name, fallback, load) {
  try {
    return await load();
  } catch (error) {
    console.error(`[dashboard] section "${name}" failed:`, error);
    return fallback;
  }
}

// ---------- IST date helpers ----------
// First instant of y-m-d in IST (month / day may overflow: m = 12 is January of y + 1)
export const istDate = (y, m, d = 1) => new Date(Date.UTC(y, m, d) - IST_OFFSET_MS);
export const istParts = (date) => {
  const shifted = new Date(date.getTime() + IST_OFFSET_MS);
  return { y: shifted.getUTCFullYear(), m: shifted.getUTCMonth(), d: shifted.getUTCDate() };
};
export const istDayStart = (date) => {
  const { y, m, d } = istParts(date);
  return istDate(y, m, d);
};
export const fyStartYear = (date) => {
  const { y, m } = istParts(date);
  return m >= 3 ? y : y - 1;
};
export const fyLabel = (fy) => `FY ${fy}-${String((fy + 1) % 100).padStart(2, "0")}`;
export const monthKey = (date) => {
  const { y, m } = istParts(date);
  return `${y}-${String(m + 1).padStart(2, "0")}`;
};
const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
export const formatDay = (date) => dateFormat.format(date);
// `to` is exclusive
export const rangeLabel = (from, to) => {
  const a = formatDay(from);
  const b = formatDay(new Date(to.getTime() - 1));
  return a === b ? a : `${a} – ${b}`;
};
export const inRange = (date, range) => Boolean(date) && date >= range.from && date < range.to;
export const monthRangeOf = (y, m) => ({ from: istDate(y, m), to: istDate(y, m + 1) });

/** The last `count` calendar months ending with the current one: [{ key: "yyyy-mm", from, to }] */
export function lastMonths(now, count = 12) {
  const { y, m } = istParts(now);
  return Array.from({ length: count }, (_, i) => {
    const range = monthRangeOf(y, m - (count - 1 - i));
    return { key: monthKey(range.from), ...range };
  });
}

// ---------- Period filter (same options as the dashboard header) ----------
const PERIODS = ["today", "week", "month", "last_month", "quarter", "fy", "custom"];
const daysIn = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
const parseDay = (text, name) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text ?? ""));
  const [y, m, d] = match ? [Number(match[1]), Number(match[2]) - 1, Number(match[3])] : [];
  if (!match || m > 11 || d < 1 || d > daysIn(y, m)) throw new DashboardError(`Invalid ${name}: "${text ?? ""}" (expected yyyy-mm-dd).`);
  return { y, m, d };
};
// Same day of month `months` earlier, clipped to the month's length (31 Mar - 1 month = 28/29 Feb)
const shiftMonths = ({ y, m, d }, months) => {
  const target = new Date(Date.UTC(y, m - months, 1));
  const ty = target.getUTCFullYear();
  const tm = target.getUTCMonth();
  return { y: ty, m: tm, d: Math.min(d, daysIn(ty, tm)) };
};
const shiftDays = ({ y, m, d }, days) => istParts(istDate(y, m, d + days));

/**
 * query: { period = "month", from?, to? } (from / to = "yyyy-mm-dd", only for "custom")
 * -> { key, from, to, label, previous: { from, to, label } }  with Dates; `to` is exclusive.
 * "This ..." periods run up to today and are compared with the same span one period earlier.
 */
export function resolveDashboardPeriod(query = {}, now = new Date()) {
  const key = query.period || "month";
  if (!PERIODS.includes(key)) throw new DashboardError(`Invalid period: "${key}". Use one of: ${PERIODS.join(", ")}.`);

  const today = istParts(now);
  let start = today;
  let end = today; // inclusive
  let previous;

  switch (key) {
    case "today":
      previous = { start: shiftDays(today, -1), end: shiftDays(today, -1) };
      break;
    case "week": {
      const weekday = new Date(Date.UTC(today.y, today.m, today.d)).getUTCDay();
      start = shiftDays(today, -((weekday + 6) % 7)); // Monday
      previous = { start: shiftDays(start, -7), end: shiftDays(end, -7) };
      break;
    }
    case "last_month":
      start = { y: today.y, m: today.m - 1, d: 1 };
      end = shiftDays({ y: today.y, m: today.m, d: 1 }, -1);
      previous = { start: { y: today.y, m: today.m - 2, d: 1 }, end: shiftDays(start, -1) };
      break;
    case "quarter": {
      const fy = fyStartYear(now);
      const quarterIndex = Math.floor(((today.m + 9) % 12) / 3);
      start = istParts(istDate(fy, 3 + quarterIndex * 3));
      previous = { start: shiftMonths(start, 3), end: shiftMonths(end, 3) };
      break;
    }
    case "fy":
      start = { y: fyStartYear(now), m: 3, d: 1 };
      previous = { start: shiftMonths(start, 12), end: shiftMonths(end, 12) };
      break;
    case "custom": {
      start = query.from ? parseDay(query.from, "from") : today;
      end = query.to ? parseDay(query.to, "to") : today;
      if (istDate(start.y, start.m, start.d) > istDate(end.y, end.m, end.d)) [start, end] = [end, start];
      const days = Math.round((istDate(end.y, end.m, end.d) - istDate(start.y, start.m, start.d)) / DAY_MS) + 1;
      previous = { start: shiftDays(start, -days), end: shiftDays(start, -1) };
      break;
    }
    default: // month
      start = { y: today.y, m: today.m, d: 1 };
      previous = { start: shiftMonths(start, 1), end: shiftMonths(end, 1) };
  }

  const toRange = (a, b) => {
    const from = istDate(a.y, a.m, a.d);
    const to = istDate(b.y, b.m, b.d + 1);
    return { from, to, label: rangeLabel(from, to) };
  };
  return { key, ...toRange(start, end), previous: toRange(previous.start, previous.end) };
}

/** Period as the UI expects it (ISO strings; `to` = last millisecond of the range). */
export const periodForResponse = (period) => {
  const out = ({ from, to, label }) => ({ from: from.toISOString(), to: new Date(to.getTime() - 1).toISOString(), label });
  return { key: period.key, ...out(period), previous: out(period.previous) };
};

// ---------- Small helpers ----------
export const sumBy = (list, pick) => list.reduce((total, item) => total + pick(item), 0);
export const countBy = (list, test) => list.reduce((total, item) => total + (test(item) ? 1 : 0), 0);
export const average = (deals) => (deals.length ? Math.round(sumBy(deals, (d) => d.value) / deals.length) : 0);
export const toMoney = (value) => Math.round(Number(value) || 0);
export const percent = (part, whole) => (whole ? Math.round((part / whole) * 1000) / 10 : 0);
export const titleize = (text) => String(text || "Other").split(/[-_\s]+/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
export const eventLabel = (key) => EVENT_LABEL[key] ?? titleize(key);
export const firstName = (name) => String(name ?? "").trim().split(/\s+/)[0] || "Someone";

// ₹ in Indian units for short texts: ₹950, ₹12.5K, ₹3.4L, ₹1.2Cr
export function formatCompactINR(value) {
  const n = Number(value) || 0;
  const units = [[1e7, "Cr"], [1e5, "L"], [1e3, "K"]];
  const [size, unit] = units.find(([s]) => Math.abs(n) >= s) ?? [1, ""];
  const shown = size === 1 ? Math.round(n) : Math.round((n / size) * 10) / 10;
  return `₹${shown.toLocaleString("en-IN")}${unit}`;
}

// ---------- People ----------
/** Map of lower-case username -> { id, name, dept, desg } for the app's employees. */
export async function loadEmployees(appId) {
  const rows = await sequelize.query("SELECT id, username, name, dept, desg, doj, status FROM employees WHERE app_id = :appId", {
    replacements: { appId },
    type: QueryTypes.SELECT,
  });
  return new Map(rows.map((row) => [String(row.username).toLowerCase(), row]));
}
export const nameFrom = (employees, username) => employees.get(String(username ?? "").toLowerCase())?.name || username || "—";

// ---------- Deals ----------
// "yyyy-mm-dd" (DATEONLY) -> start of that day in IST
const fromDateOnly = (text) => {
  const [y, m, d] = String(text ?? "").split("-").map(Number);
  return y && m && d ? istDate(y, m - 1, d) : null;
};
const latestFirst = (a, b) => b.date - a.date || b.id - a.id;

// One lead + its client + its quotations -> a deal with the rules above applied
function toDeal(lead, client, quotes) {
  const sorted = [...quotes].sort(latestFirst);
  const accepted = sorted.filter((q) => q.status === "Accepted");
  const latest = sorted[0];
  const status = lead.lead_status;
  const won = status !== "closed_lost" && (status === "closed_won" || accepted.length > 0);
  const lastAccepted = accepted.reduce((last, q) => (!last || q.updatedAt > last ? q.updatedAt : last), null);
  const open = !won && OPEN_STAGES.includes(status);

  return {
    id: lead.id,
    client_id: lead.client_id,
    client: client?.clientName ?? `Client #${lead.client_id}`,
    client_type: client?.clientType ?? null,
    client_source: client?.clientSource ?? null,
    city: client?.city ?? lead.city ?? "",
    lead_city: lead.city ?? client?.city ?? "",
    venue: lead.venue ?? "",
    event_type: lead.event_type,
    event_date: fromDateOnly(lead.event_date),
    people: lead.people_count ?? 0,
    priority: lead.priority,
    status,
    owner: lead.createdBy,
    created_at: new Date(lead.createdAt),
    value: accepted.length ? sumBy(accepted, (q) => q.amount) : latest?.amount ?? 0,
    won,
    won_on: won ? new Date(lastAccepted ?? lead.updatedAt) : null,
    lost_on: status === "closed_lost" ? new Date(lead.updatedAt) : null,
    open,
    pending_quote: open && latest?.status === "Not Accepted",
    quoted_on: latest ? latest.date : null,
    quote_value: latest?.amount ?? 0,
  };
}

/**
 * Leads of the app as deals, with their quotations.
 * owner = username (only that person's leads), eventType / clientType = optional filters.
 */
export async function loadDeals(appId, { owner, eventType, clientType } = {}) {
  const where = { app_id: appId };
  if (owner) where.createdBy = owner;
  if (eventType) where.event_type = eventType;

  const leads = await Lead.findAll({
    where,
    attributes: ["id", "client_id", "event_type", "event_date", "venue", "people_count", "priority", "lead_status", "city", "createdBy", "createdAt", "updatedAt"],
    raw: true,
  });
  if (!leads.length) return { deals: [], quotes: [] };

  const leadIds = leads.map((l) => l.id);
  const clientIds = [...new Set(leads.map((l) => l.client_id))];
  const [clients, quoteRows] = await Promise.all([
    Client.findAll({ where: { app_id: appId, id: { [Op.in]: clientIds } }, attributes: ["id", "clientName", "clientType", "clientSource", "city"], raw: true }),
    LeadQuotation.findAll({
      where: { app_id: appId, lead_id: { [Op.in]: leadIds } },
      attributes: ["id", "lead_id", "amount", "status", "date", "sentBy", "createdAt", "updatedAt"],
      raw: true,
    }),
  ]);

  const clientById = new Map(clients.map((c) => [c.id, c]));
  const quotesByLead = new Map();
  const quotes = quoteRows.map((q) => ({ ...q, amount: toMoney(q.amount), date: new Date(q.date), createdAt: new Date(q.createdAt), updatedAt: new Date(q.updatedAt) }));
  for (const q of quotes) quotesByLead.set(q.lead_id, [...(quotesByLead.get(q.lead_id) ?? []), q]);

  let deals = leads.map((lead) => toDeal(lead, clientById.get(lead.client_id), quotesByLead.get(lead.id) ?? []));
  if (clientType) deals = deals.filter((d) => d.client_type === clientType);
  const dealIds = new Set(deals.map((d) => d.id));

  return { deals, quotes: quotes.filter((q) => dealIds.has(q.lead_id)) };
}

// ---------- Shared widgets ----------
/**
 * Funnel of deals created, won or lost in `range`, by the furthest stage they reached (from the current status).
 * Lost deals count as reached "New" only, because the stage they were lost at is not stored.
 */
export function buildFunnel(deals, range) {
  const touched = deals.filter((d) => inRange(d.created_at, range) || inRange(d.won_on, range) || inRange(d.lost_on, range));
  const stageOf = (d) => (d.won ? 3 : Math.max(0, OPEN_STAGES.indexOf(d.status)));
  const stages = FUNNEL_STAGES.map((key, index) => {
    const reached = touched.filter((d) => stageOf(d) >= index);
    return { key, label: STAGE_LABEL[key], count: reached.length, value: sumBy(reached, (d) => d.value) };
  });
  const lost = touched.filter((d) => d.status === "closed_lost");
  return { stages, lost: { key: "closed_lost", label: STAGE_LABEL.closed_lost, count: lost.length, value: sumBy(lost, (d) => d.value) } };
}

/** won ÷ (won + lost) × 100 for deals decided in `range` */
export const conversionIn = (deals, range) => {
  const won = countBy(deals, (d) => inRange(d.won_on, range));
  return percent(won, won + countBy(deals, (d) => inRange(d.lost_on, range)));
};

/** Events in the next `days` days (lost leads left out), soonest first */
export function upcomingEvents(deals, now, days, ownerName) {
  const from = istDayStart(now);
  const to = new Date(from.getTime() + (days + 1) * DAY_MS);
  const status = (d) => (d.won ? "confirmed" : d.status === "follow_up" ? "tentative" : "enquiry");
  return deals
    .filter((d) => d.status !== "closed_lost" && inRange(d.event_date, { from, to }))
    .sort((a, b) => a.event_date - b.event_date || b.value - a.value)
    .map((d) => ({
      lead_id: d.id,
      date: d.event_date.toISOString(),
      client: d.client,
      event_type: d.event_type,
      venue: d.venue,
      city: d.lead_city,
      people: d.people,
      status: status(d),
      ...(ownerName ? { owner: ownerName(d.owner) } : {}),
    }));
}

/** Monthly series for KPI sparklines */
export const trendOver = (months, fn) => months.map(fn);
