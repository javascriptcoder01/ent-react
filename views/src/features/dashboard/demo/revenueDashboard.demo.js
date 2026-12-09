/**
 * Revenue dashboard — response contract.
 * Future API: GET /sales/revenue/dashboard?fy=2026&quarter=&month=&salesperson=&event_type=&client_type=
 *   fy = start year of the Indian FY (2026 = FY 2026-27 = 1 Apr 2026 – 31 Mar 2027)
 *   quarter = 1..4 (Q1 = Apr–Jun), month = 0..11 FY month index (0 = Apr); empty = whole FY
 *   Amounts are in ₹ (numbers, not formatted). Months not reached yet have revenue = null.
 *
 * Role-based scope — decided by the SERVER from the session, never trusted from the query:
 *   admin (permission admin.dashboard)  -> scope "all": every salesperson, `salesperson` filter allowed
 *   anyone else (e.g. a salesperson)    -> scope "own": only leads / invoices they own; `salesperson` is ignored,
 *                                          options.salespeople and by_salesperson come back empty (no other names leak)
 *   The UI sends scope=own|all only as a hint (the demo uses it to pick the data).
 *
 * @typedef {Object} RevenueDashboardResponse
 * @property {"all"|"own"} scope
 * @property {{ fy: number, label: string, from: string, to: string, scope_label: string, previous_label: string }} period
 * @property {string} generated_at
 * @property {{ fiscal_years: { value: string, label: string }[], salespeople: { value: string, label: string }[] }} options
 * @property {{ key: "booked"|"quoted"|"collected"|"outstanding"|"avg_deal"|"won_count", label: string, icon: string,
 *              value: number, previous: number|null, unit: "inr"|"count", sub?: string, trend: number[], delta_tone?: "normal"|"neutral"|"inverse" }[]} kpis
 * @property {{ month: string, revenue: number|null, target: number|null, invoiced: number|null, collected: number|null }[]} monthly
 *           12 rows Apr → Mar; target is null when an event-type / client-type filter is on (targets are per company / salesperson)
 * @property {{ key: string, label: string, value: number, count: number }[]} by_event_type
 * @property {{ quarter: string, individual: number, corporate: number, key_account: number }[]} by_client_type     Q1..Q4 of the FY
 * @property {{ user_id: number, name: string, deals: number, revenue: number, avg_deal: number, share: number }[]} by_salesperson
 * @property {{ stages: { key: string, label: string, count: number, value: number, probability: number }[], weighted_forecast: number }} pipeline
 * @property {{ client_id: number, client: string, client_type: string, city: string, deals: number, revenue: number }[]} top_clients
 * @property {{ lead_id: number, client: string, event_type: string, value: number, won_on: string, owner: string }[]} recent_won
 * @property {{ count: number, total: number, rows: { lead_id: number, client: string, value: number, quoted_on: string, age_days: number, owner: string }[] }} pending_quotations
 * @property {{ count: number, total: number, rows: { invoice_no: string, client: string, amount: number, due_date: string, days_overdue: number }[] }} overdue_invoices
 */
import { DAY_MS, FY_MONTHS, endOfDay, fyLabel, fyMonthStart, fyQuarterStart, fyStartYear, monthKey, rangeLabel } from "../components/period";
import { LABEL, SALES_TEAM, STAGE_PROBABILITY, STAGES, TEAM_SHARE, getPool, inRange, isOpenAt, monthTarget, personName, roundTo, sumBy } from "./demoUtils";

const iso = (t) => new Date(t).toISOString();

// Demo stand-in for "the logged-in salesperson" — same rule as userDashboard.demo.js, so both dashboards show the same person
function demoUser(leads, today) {
  const monthStart = new Date(new Date(today).getFullYear(), new Date(today).getMonth(), 1);
  const target = monthTarget(monthStart);
  const ratio = (p) => sumBy(leads.filter((l) => l.owner_id === p.id && l.won_on >= monthStart.getTime()), (l) => l.value) / (target * TEAM_SHARE[p.id]);
  return [...SALES_TEAM].sort((a, b) => Math.abs(ratio(a) - 0.65) - Math.abs(ratio(b) - 0.65))[0];
}
const monthEnd = (start) => endOfDay(new Date(start.getFullYear(), start.getMonth() + 1, 0));

// The selected scope (FY / quarter / month) and the one before it, clipped to today
function scopes({ fy, quarter, month }, now) {
  const start = Number(fy);
  let from;
  let to;
  let shift;
  let label;
  if (month !== "" && month !== undefined) {
    from = fyMonthStart(start, Number(month));
    to = monthEnd(from);
    shift = 1;
    label = `${FY_MONTHS[Number(month)]} ${from.getFullYear()}`;
  } else if (quarter) {
    from = fyQuarterStart(start, Number(quarter));
    to = monthEnd(new Date(from.getFullYear(), from.getMonth() + 2, 1));
    shift = 3;
    label = `Q${quarter} ${fyLabel(start)}`;
  } else {
    from = new Date(start, 3, 1);
    to = endOfDay(new Date(start + 1, 2, 31));
    shift = 12;
    label = fyLabel(start);
  }
  const clippedTo = new Date(Math.max(from.getTime(), Math.min(to.getTime(), now)));
  const prevFrom = new Date(from.getFullYear(), from.getMonth() - shift, 1);
  const prevTo = new Date(prevFrom.getTime() + (clippedTo.getTime() - from.getTime()));
  return { range: { from, to: clippedTo }, full: { from, to }, previous: { from: prevFrom, to: prevTo }, label, started: from.getTime() <= now };
}

export function revenueDashboardDemo(filters = {}) {
  const { leads, invoices, now, today } = getPool();
  const currentFy = fyStartYear(new Date(today));
  const own = filters.scope === "own";
  const f = { fy: String(currentFy), quarter: "", month: "", salesperson: "", event_type: "", client_type: "", ...filters };
  if (own) f.salesperson = String(demoUser(leads, today).id); // the server would use the session user here
  const fy = Number(f.fy);
  const scope = scopes(f, now);
  const matches = (row) =>
    (!f.salesperson || String(row.owner_id) === String(f.salesperson)) &&
    (!f.event_type || row.event_type === f.event_type) &&
    (!f.client_type || row.client_type === f.client_type);
  const L = leads.filter(matches);
  const I = invoices.filter(matches);
  const typeFiltered = Boolean(f.event_type || f.client_type);

  const wonIn = (r) => L.filter((l) => inRange(l.won_on, r));
  const booked = (r) => sumBy(wonIn(r), (l) => l.value);
  const collected = (r) => sumBy(I.filter((i) => inRange(i.paid_on, r)), (i) => i.amount);
  const invoiced = (r) => sumBy(I.filter((i) => inRange(i.date, r)), (i) => i.amount);
  const outstanding = (time) => sumBy(I.filter((i) => i.date <= time && !(i.paid_on && i.paid_on <= time)), (i) => i.amount);
  const quotesAt = (time) => L.filter((l) => isOpenAt(l, time) && l.quoted_on && l.quoted_on <= time);
  const targetFor = (monthStart) => {
    if (typeFiltered) return null;
    const company = monthTarget(monthStart);
    return f.salesperson ? roundTo(company * (TEAM_SHARE[f.salesperson] ?? 0), 10000) : company;
  };

  const { range, previous } = scope;
  const fyMonths = FY_MONTHS.map((_, i) => fyMonthStart(fy, i));
  const monthly = fyMonths.map((m) => {
    const r = { from: m, to: monthEnd(m) };
    const reached = m.getTime() <= now;
    return {
      month: monthKey(m),
      revenue: reached ? booked(r) : null,
      target: targetFor(m),
      invoiced: reached ? invoiced(r) : null,
      collected: reached ? collected(r) : null,
    };
  });
  const trendOf = (fn) => fyMonths.filter((m) => m.getTime() <= now).map((m) => fn({ from: m, to: monthEnd(m) }));

  const won = scope.started ? wonIn(range) : [];
  const prevWon = wonIn(previous);
  const avg = (list) => (list.length ? Math.round(sumBy(list, (l) => l.value) / list.length) : 0);
  const zeroIfFuture = (fn) => (scope.started ? fn() : 0);
  const endTime = range.to.getTime();

  const kpis = [
    { key: "booked", label: "Booked revenue", icon: "bx-rupee", value: sumBy(won, (l) => l.value), previous: booked(previous), unit: "inr", sub: "won deals", trend: trendOf(booked) },
    { key: "quoted", label: "Quoted value", icon: "bx-file", value: zeroIfFuture(() => sumBy(quotesAt(endTime), (l) => l.value)), previous: sumBy(quotesAt(previous.to.getTime()), (l) => l.value), unit: "inr", sub: `${zeroIfFuture(() => quotesAt(endTime).length)} pending quotations`, trend: trendOf((r) => sumBy(quotesAt(Math.min(r.to.getTime(), now)), (l) => l.value)), delta_tone: "neutral" },
    { key: "collected", label: "Collected", icon: "bx-wallet", value: zeroIfFuture(() => collected(range)), previous: collected(previous), unit: "inr", sub: "payments received", trend: trendOf(collected) },
    { key: "outstanding", label: "Outstanding", icon: "bx-time-five", value: zeroIfFuture(() => outstanding(endTime)), previous: outstanding(previous.to.getTime()), unit: "inr", sub: "invoiced, not yet paid", trend: trendOf((r) => outstanding(Math.min(r.to.getTime(), now))), delta_tone: "inverse" },
    { key: "avg_deal", label: "Average deal size", icon: "bx-bar-chart-alt-2", value: avg(won), previous: avg(prevWon), unit: "inr", trend: trendOf((r) => avg(wonIn(r))) },
    { key: "won_count", label: "Won deals", icon: "bx-trophy", value: won.length, previous: prevWon.length, unit: "count", trend: trendOf((r) => wonIn(r).length) },
  ];

  const totalBooked = sumBy(won, (l) => l.value);
  const bySalesperson = SALES_TEAM.map((p) => {
    const list = won.filter((l) => l.owner_id === p.id);
    const revenue = sumBy(list, (l) => l.value);
    return { user_id: p.id, name: p.name, deals: list.length, revenue, avg_deal: avg(list), share: totalBooked ? Math.round((revenue / totalBooked) * 1000) / 10 : 0 };
  })
    .filter((row) => row.deals || !f.salesperson)
    .sort((a, b) => b.revenue - a.revenue);

  const openNow = scope.started ? L.filter((l) => isOpenAt(l, endTime)) : [];
  const stages = STAGES.map((key, index) => {
    const list = key === "closed_won" ? won : openNow.filter((l) => l.stage === index);
    return { key, label: LABEL.status[key], count: list.length, value: sumBy(list, (l) => l.value), probability: STAGE_PROBABILITY[key] };
  });

  const clientMap = new Map();
  for (const l of won) {
    const row = clientMap.get(l.client_id) ?? { client_id: l.client_id, client: l.client_name, client_type: l.client_type, city: l.city, deals: 0, revenue: 0 };
    row.deals += 1;
    row.revenue += l.value;
    clientMap.set(l.client_id, row);
  }

  const quotes = scope.started ? quotesAt(endTime) : [];
  const overdueAt = Math.min(endTime, now);
  const overdue = I.filter((i) => i.due_date < overdueAt && !(i.paid_on && i.paid_on <= overdueAt) && i.date >= scope.full.from.getTime() - 365 * DAY_MS)
    .map((i) => ({ invoice_no: i.invoice_no, client: i.client_name, amount: i.amount, due_date: iso(i.due_date), days_overdue: Math.floor((overdueAt - i.due_date) / DAY_MS) }))
    .sort((a, b) => b.days_overdue - a.days_overdue);

  return {
    scope: own ? "own" : "all",
    period: {
      fy,
      label: fyLabel(fy),
      from: iso(range.from),
      to: iso(range.to),
      scope_label: `${scope.label}${scope.started ? ` · ${rangeLabel(range.from, range.to)}` : " · not started yet"}`,
      previous_label: rangeLabel(previous.from, previous.to),
    },
    generated_at: iso(now),
    options: {
      fiscal_years: [0, 1, 2].map((back) => ({ value: String(currentFy - back), label: fyLabel(currentFy - back) })),
      salespeople: own ? [] : SALES_TEAM.map((p) => ({ value: String(p.id), label: p.name })),
    },
    kpis,
    monthly,
    by_event_type: Object.keys(LABEL.event).map((key) => {
      const list = won.filter((l) => l.event_type === key);
      return { key, label: LABEL.event[key], value: sumBy(list, (l) => l.value), count: list.length };
    }),
    by_client_type: [1, 2, 3, 4].map((q) => {
      const from = fyQuarterStart(fy, q);
      const r = { from, to: monthEnd(new Date(from.getFullYear(), from.getMonth() + 2, 1)) };
      const list = wonIn(r);
      const sum = (type) => sumBy(list.filter((l) => l.client_type === type), (l) => l.value);
      return { quarter: `Q${q}`, individual: sum("individual"), corporate: sum("corporate"), key_account: sum("key-account") };
    }),
    by_salesperson: own ? [] : bySalesperson,
    pipeline: { stages, weighted_forecast: Math.round(sumBy(openNow, (l) => l.value * STAGE_PROBABILITY[STAGES[l.stage]])) },
    top_clients: [...clientMap.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 10),
    recent_won: [...won]
      .sort((a, b) => b.won_on - a.won_on)
      .slice(0, 10)
      .map((l) => ({ lead_id: l.id, client: l.client_name, event_type: l.event_type, value: l.value, won_on: iso(l.won_on), owner: personName(l.owner_id) })),
    pending_quotations: {
      count: quotes.length,
      total: sumBy(quotes, (l) => l.value),
      rows: [...quotes]
        .sort((a, b) => a.quoted_on - b.quoted_on)
        .slice(0, 10)
        .map((l) => ({ lead_id: l.id, client: l.client_name, value: l.value, quoted_on: iso(l.quoted_on), age_days: Math.floor((endTime - l.quoted_on) / DAY_MS), owner: personName(l.owner_id) })),
    },
    overdue_invoices: { count: overdue.length, total: sumBy(overdue, (i) => i.amount), rows: overdue.slice(0, 10) },
  };
}
