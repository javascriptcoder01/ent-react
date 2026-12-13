// ================= Revenue dashboard =================
// Builds the whole Revenue Dashboard response in one call (shape: views/src/features/dashboard/demo/revenueDashboard.demo.js).
// Used by controllers/UserDashboardCtrl.js (scope "own") and controllers/AdminDashboardCtrl.js (scope "all").
//
// Deal rules (won, value, pending quotation, IST dates): see utils/dashboardCommon.js.
import { QueryTypes } from "sequelize";
import { sequelize } from "../db.js";
import {
  average, CLIENT_TYPES, DashboardError, DAY_MS, eventLabel, FY_MONTHS, fyLabel, fyStartYear, inRange, istDate, istParts,
  loadDeals, monthKey, OPEN_STAGES, rangeLabel, STAGE_LABEL, sumBy,
} from "./dashboardCommon.js";

export { DashboardError };

// ---------- Constants ----------
const STAGE_PROBABILITY = { new: 0.1, in_progress: 0.3, follow_up: 0.5, closed_won: 1 };
const FISCAL_YEARS_SHOWN = 6;
const TOP_ROWS = 10;
const monthRange = (fy, index) => ({ from: istDate(fy, 3 + index), to: istDate(fy, 4 + index) });

// ---------- Filters ----------
function optionalInt(value, name, min, max) {
  if (value === undefined || value === null || value === "") return null;
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) throw new DashboardError(`Invalid ${name}: "${value}" (expected ${min}–${max}).`);
  return number;
}

function optionalText(value, name, max = 100) {
  const text = String(value ?? "").trim();
  if (text.length > max) throw new DashboardError(`Invalid ${name}: too long.`);
  return text;
}

/** Query string -> clean filters. Bad values answer 400 so a wrong call is easy to spot. */
export function parseRevenueFilters(query, now = new Date()) {
  const currentFy = fyStartYear(now);
  const fy = optionalInt(query.fy, "fy", 2000, currentFy + 1) ?? currentFy;
  const quarter = optionalInt(query.quarter, "quarter", 1, 4);
  let month = optionalInt(query.month, "month", 0, 11);
  if (quarter && month !== null && Math.floor(month / 3) + 1 !== quarter) month = null; // month outside the quarter
  const clientType = optionalText(query.client_type, "client_type", 20);
  if (clientType && !CLIENT_TYPES.includes(clientType)) throw new DashboardError(`Invalid client_type: "${clientType}".`);

  return {
    fy,
    quarter,
    month,
    eventType: optionalText(query.event_type, "event_type", 50),
    clientType,
    salesperson: optionalText(query.salesperson, "salesperson"),
  };
}

// ---------- Period ----------
// Selected month / quarter / FY (clipped to now) and the same length just before it
function resolvePeriod({ fy, quarter, month }, now) {
  let from;
  let end;
  let shift;
  let label;
  if (month !== null) {
    ({ from, to: end } = monthRange(fy, month));
    shift = 1;
    label = `${FY_MONTHS[month]} ${istParts(from).y}`;
  } else if (quarter) {
    from = istDate(fy, 3 + (quarter - 1) * 3);
    end = istDate(fy, 6 + (quarter - 1) * 3);
    shift = 3;
    label = `Q${quarter} ${fyLabel(fy)}`;
  } else {
    from = istDate(fy, 3);
    end = istDate(fy + 1, 3);
    shift = 12;
    label = fyLabel(fy);
  }

  const started = from <= now;
  const to = started ? new Date(Math.min(end.getTime(), now.getTime() + 1)) : from;
  const { y, m } = istParts(from);
  const previousFrom = istDate(y, m - shift);
  const previous = { from: previousFrom, to: new Date(previousFrom.getTime() + Math.max(to - from, DAY_MS)) };

  return { range: { from, to }, previous, label, started };
}

// ---------- Data ----------
// Everyone who owns a lead, with their employee name (joined here, not in SQL: live tables may differ in collation)
async function loadSalespeople(appId) {
  const select = (sql) => sequelize.query(sql, { replacements: { appId }, type: QueryTypes.SELECT });
  const [owners, employees] = await Promise.all([
    select("SELECT DISTINCT createdBy AS username FROM leads WHERE app_id = :appId AND createdBy IS NOT NULL AND createdBy <> ''"),
    select("SELECT username, name FROM employees WHERE app_id = :appId"),
  ]);
  const nameByUser = new Map(employees.map((e) => [String(e.username).toLowerCase(), e.name]));
  const people = owners.map(({ username }) => ({ username, name: nameByUser.get(String(username).toLowerCase()) || username }));
  // Two usernames with the same name ("Arti" / "Aarti") -> show the username too
  const count = (name) => people.filter((p) => p.name === name).length;
  return people
    .map((p) => (count(p.name) > 1 ? { ...p, name: `${p.name} (${p.username})` } : p))
    .sort((a, b) => a.name.localeCompare(b.name));
}

async function loadFirstLeadDate(appId) {
  const [row] = await sequelize.query("SELECT MIN(createdAt) AS first FROM leads WHERE app_id = :appId", { replacements: { appId }, type: QueryTypes.SELECT });
  return row?.first ? new Date(row.first) : null;
}

// ---------- Response sections ----------
function buildKpis({ deals, quotes, range, previous, fyMonthsSoFar, pending }) {
  const wonIn = (r) => deals.filter((d) => d.won && inRange(d.won_on, r));
  const booked = (r) => sumBy(wonIn(r), (d) => d.value);
  const quotesIn = (r) => quotes.filter((q) => inRange(q.date, r));
  const leadsIn = (r) => deals.filter((d) => inRange(d.created_at, r));
  const trend = (fn) => fyMonthsSoFar.map(fn);

  return [
    { key: "booked", label: "Booked revenue", icon: "bx-rupee", value: booked(range), previous: booked(previous), unit: "inr", sub: "won deals", trend: trend(booked) },
    { key: "won_count", label: "Won deals", icon: "bx-trophy", value: wonIn(range).length, previous: wonIn(previous).length, unit: "count", trend: trend((r) => wonIn(r).length) },
    { key: "avg_deal", label: "Average deal size", icon: "bx-bar-chart-alt-2", value: average(wonIn(range)), previous: average(wonIn(previous)), unit: "inr", trend: trend((r) => average(wonIn(r))) },
    // A snapshot of today's open quotations: there is no history to compare with
    { key: "quoted", label: "Pending quotations", icon: "bx-file", value: sumBy(pending, (d) => d.quote_value), previous: null, unit: "inr", sub: `${pending.length} awaiting decision`, trend: [], delta_tone: "neutral" },
    { key: "quotes_sent", label: "Quotations sent", icon: "bx-send", value: quotesIn(range).length, previous: quotesIn(previous).length, unit: "count", trend: trend((r) => quotesIn(r).length), delta_tone: "neutral" },
    { key: "new_leads", label: "New leads", icon: "bx-user-plus", value: leadsIn(range).length, previous: leadsIn(previous).length, unit: "count", trend: trend((r) => leadsIn(r).length) },
  ];
}

function groupWonBy(won, keyOf, makeRow) {
  const groups = new Map();
  for (const deal of won) {
    const key = keyOf(deal);
    const row = groups.get(key) ?? makeRow(deal);
    row.deals += 1;
    row.revenue += deal.value;
    groups.set(key, row);
  }
  return [...groups.values()];
}

function buildPipeline(deals, won) {
  const open = deals.filter((d) => d.open);
  const stages = [...OPEN_STAGES, "closed_won"].map((key) => {
    const list = key === "closed_won" ? won : open.filter((d) => d.status === key);
    return { key, label: STAGE_LABEL[key], count: list.length, value: key === "closed_won" ? sumBy(list, (d) => d.value) : sumBy(list, (d) => d.quote_value), probability: STAGE_PROBABILITY[key] };
  });
  return { stages, weighted_forecast: Math.round(sumBy(open, (d) => d.quote_value * STAGE_PROBABILITY[d.status])) };
}

// ---------- Main ----------
/**
 * scope "own": only leads created by `owner` (the logged-in user); no other salesperson's name is returned.
 * scope "all": every salesperson; `filters.salesperson` (a username) narrows it to one.
 */
export async function buildRevenueDashboard({ appId, scope, owner, query, now = new Date() }) {
  const own = scope === "own";
  if (own && !owner) throw new DashboardError("Logged-in user has no username.", 401);

  const filters = parseRevenueFilters(query, now);
  const { fy } = filters;
  const { range, previous, label, started } = resolvePeriod(filters, now);
  const ownerFilter = own ? owner : filters.salesperson;

  const [{ deals, quotes }, salespeople, firstLead] = await Promise.all([
    loadDeals(appId, { owner: ownerFilter, eventType: filters.eventType, clientType: filters.clientType }),
    own ? [] : loadSalespeople(appId),
    loadFirstLeadDate(appId),
  ]);
  const nameOf = new Map(salespeople.map((p) => [p.username, p.name]));
  const ownerName = (username) => nameOf.get(username) ?? username;

  const fyMonths = FY_MONTHS.map((_, i) => monthRange(fy, i));
  const fyMonthsSoFar = fyMonths.filter((r) => r.from <= now);
  const won = started ? deals.filter((d) => d.won && inRange(d.won_on, range)) : [];
  const pending = deals.filter((d) => d.pending_quote && d.quoted_on < range.to).sort((a, b) => a.quoted_on - b.quoted_on);
  const totalBooked = sumBy(won, (d) => d.value);
  const bookedIn = (r) => sumBy(deals.filter((d) => d.won && inRange(d.won_on, r)), (d) => d.value);

  const currentFy = fyStartYear(now);
  const firstFy = firstLead ? Math.max(fyStartYear(firstLead), currentFy - FISCAL_YEARS_SHOWN + 1) : currentFy;
  const fiscalYears = [];
  for (let year = Math.max(currentFy, fy); year >= Math.min(firstFy, fy); year -= 1) fiscalYears.push({ value: String(year), label: fyLabel(year) });

  return {
    scope: own ? "own" : "all",
    // What this data can show today: no invoice / payment / target tables yet
    features: { targets: false, invoices: false },
    period: {
      fy,
      label: fyLabel(fy),
      from: range.from.toISOString(),
      to: range.to.toISOString(),
      scope_label: `${label}${started ? ` · ${rangeLabel(range.from, range.to)}` : " · not started yet"}`,
      previous_label: rangeLabel(previous.from, previous.to),
    },
    generated_at: now.toISOString(),
    options: {
      fiscal_years: fiscalYears,
      salespeople: own ? [] : salespeople.map((p) => ({ value: p.username, label: p.name })),
    },
    kpis: buildKpis({ deals, quotes, range, previous, fyMonthsSoFar, pending }),
    monthly: fyMonths.map((r) => ({ month: monthKey(r.from), revenue: r.from <= now ? bookedIn(r) : null, target: null, invoiced: null, collected: null })),
    by_event_type: groupWonBy(won, (d) => d.event_type, (d) => ({ key: d.event_type, label: eventLabel(d.event_type), deals: 0, revenue: 0 }))
      .map((row) => ({ key: row.key, label: row.label, value: row.revenue, count: row.deals }))
      .sort((a, b) => b.value - a.value),
    by_client_type: [1, 2, 3, 4].map((q) => {
      const r = { from: istDate(fy, 3 + (q - 1) * 3), to: istDate(fy, 6 + (q - 1) * 3) };
      const inQuarter = deals.filter((d) => d.won && inRange(d.won_on, r));
      const sum = (type) => sumBy(inQuarter.filter((d) => d.client_type === type), (d) => d.value);
      return { quarter: `Q${q}`, individual: sum("individual"), corporate: sum("corporate"), key_account: sum("key-account") };
    }),
    by_salesperson: own
      ? []
      : groupWonBy(won, (d) => d.owner, (d) => ({ user_id: d.owner, name: ownerName(d.owner), deals: 0, revenue: 0 }))
          .map((row) => ({ ...row, avg_deal: Math.round(row.revenue / row.deals), share: totalBooked ? Math.round((row.revenue / totalBooked) * 1000) / 10 : 0 }))
          .sort((a, b) => b.revenue - a.revenue),
    pipeline: buildPipeline(deals, won),
    top_clients: groupWonBy(won, (d) => d.client_id, (d) => ({ client_id: d.client_id, client: d.client, client_type: d.client_type, city: d.city, deals: 0, revenue: 0 }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, TOP_ROWS),
    recent_won: [...won]
      .sort((a, b) => b.won_on - a.won_on)
      .slice(0, TOP_ROWS)
      .map((d) => ({ lead_id: d.id, client: d.client, event_type: d.event_type, value: d.value, won_on: d.won_on.toISOString(), owner: own ? undefined : ownerName(d.owner) })),
    pending_quotations: {
      count: pending.length,
      total: sumBy(pending, (d) => d.quote_value),
      rows: pending.slice(0, TOP_ROWS).map((d) => ({
        lead_id: d.id,
        client: d.client,
        value: d.quote_value,
        quoted_on: d.quoted_on.toISOString(),
        age_days: Math.max(0, Math.floor((now - d.quoted_on) / DAY_MS)),
        owner: own ? undefined : ownerName(d.owner),
      })),
    },
    overdue_invoices: { count: 0, total: 0, rows: [] },
  };
}
