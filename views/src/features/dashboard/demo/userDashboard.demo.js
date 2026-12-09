/**
 * User / employee dashboard (the logged-in user's own data) — response contract.
 * Future API: GET /dashboard/me?period=month&from=yyyy-mm-dd&to=yyyy-mm-dd
 * The user always comes from the session, never from the query. Widgets are shown by module permission in the UI;
 * the API may leave out sections the user has no permission for (send them as empty arrays / null).
 *
 * @typedef {Object} UserDashboardResponse
 * @property {{ key: string, from: string, to: string, label: string, previous: { from: string, to: string, label: string } }} period
 * @property {string} generated_at
 * @property {{ designation: string, department: string, employee_code: string, reporting_to: string }} profile
 * @property {{ status: "punched_in"|"punched_out"|"not_punched"|"on_leave", punch_in: string|null, punch_out: string|null }} attendance_today
 * @property {{ key: "my_leads"|"followups_today"|"my_revenue"|"my_conversion", label: string, icon: string, value: number,
 *              previous: number|null, unit: "count"|"inr"|"percent", sub?: string, trend: number[], href?: string }[]} kpis
 * @property {{ month: string, target: number, achieved: number, won_deals: number, days_left: number }} target   month = "yyyy-mm", ₹
 * @property {{ stages: { key: string, label: string, count: number, value: number }[], lost: { key: string, label: string, count: number, value: number } }} pipeline
 * @property {{ id: string, type: "lead"|"client", ref_id: number, client: string, title: string, time: string,
 *              priority: "urgent"|"high"|"medium"|"low", overdue: boolean }[]} followups      today + overdue (overdue first)
 * @property {{ lead_id: number, date: string, client: string, event_type: string, venue: string, city: string,
 *              people: number, status: "confirmed"|"tentative"|"enquiry" }[]} upcoming_events     my leads, next 30 days
 * @property {{ month: string, days: { date: string, status: "present"|"late"|"leave"|"absent"|"week_off"|"holiday"|"upcoming" }[],
 *              summary: { present: number, late: number, leave: number, absent: number },
 *              leave_balance: { code: "CL"|"PL"|"SL", label: string, available: number, total: number }[] }} attendance_month
 * @property {{ lead_id: number, client: string, event_type: string, event_date: string, role: string, owner: string,
 *              status: string }[]} assignments        leads where I am a team member (not the owner)
 * @property {{ id: string, module: string, text: string, at: string }[]} activity
 */
import { formatCompactINR } from "../components/formatters";
import { DAY_MS, addDays, daysInMonth, monthKey, resolvePeriod, toISODate } from "../components/period";
import { LABEL, SALES_TEAM, TEAM_SHARE, countBy, createRng, followupsFor, funnel, getPool, inRange, lastMonths, monthTarget, personName, roundTo, sumBy, upcomingEvents } from "./demoUtils";

const HOLIDAYS = { "12-25": "Christmas", "01-26": "Republic Day", "08-15": "Independence Day", "10-02": "Gandhi Jayanti" };
const iso = (t) => new Date(t).toISOString();

// The demo "logged-in" employee: whoever is closest to 65% of this month's target, so the target widget shows progress
function demoUser(leads, today) {
  const monthStart = new Date(new Date(today).getFullYear(), new Date(today).getMonth(), 1);
  const target = monthTarget(monthStart);
  const ratio = (p) => sumBy(leads.filter((l) => l.owner_id === p.id && l.won_on >= monthStart.getTime()), (l) => l.value) / (target * TEAM_SHARE[p.id]);
  return [...SALES_TEAM].sort((a, b) => Math.abs(ratio(a) - 0.65) - Math.abs(ratio(b) - 0.65))[0];
}

export function userDashboardDemo(filters = {}) {
  const { leads, now, today } = getPool();
  const ME = demoUser(leads, today);
  const period = resolvePeriod(filters, new Date(now));
  const range = { from: period.from, to: new Date(Math.min(period.to.getTime(), now)) };
  const prevRange = period.previous;
  const mine = leads.filter((l) => l.owner_id === ME.id);

  const created = (r) => mine.filter((l) => inRange(l.created_at, r));
  const wonIn = (r) => mine.filter((l) => inRange(l.won_on, r));
  const conversion = (r) => {
    const won = wonIn(r).length;
    const decided = won + countBy(mine, (l) => inRange(l.lost_on, r));
    return decided ? Math.round((won / decided) * 1000) / 10 : 0;
  };
  const months = lastMonths(new Date(today), 12);
  const monthRange = (m) => ({ from: m, to: new Date(m.getFullYear(), m.getMonth() + 1, 0, 23, 59, 59, 999) });
  const monthly = (fn) => months.map((m) => fn(monthRange(m)));

  // follow-ups: today + 2 overdue (planned earlier, not done yet)
  const planned = followupsFor(mine, today, "me-fu", 8);
  const overdue = planned.slice(0, 2).map((f, i) => ({ ...f, id: `${f.id}-od`, time: iso(new Date(f.time).getTime() - (i + 1) * DAY_MS), overdue: true }));
  const todays = planned.slice(2);
  const followups = [...overdue, ...todays.map((f) => ({ ...f, overdue: false }))];
  const dueToday = todays.length;

  const won = wonIn(range);
  const kpis = [
    { key: "my_leads", label: "My leads", icon: "bx-user-plus", value: created(range).length, previous: created(prevRange).length, unit: "count", trend: monthly((r) => created(r).length), href: "/sales/leads" },
    { key: "followups_today", label: "Follow-ups due today", icon: "bx-phone-call", value: dueToday, previous: null, unit: "count", sub: overdue.length ? `${overdue.length} overdue` : "none overdue", trend: [], href: "/sales/todaysfollowup" },
    { key: "my_revenue", label: "My won deals", icon: "bx-trophy", value: sumBy(won, (l) => l.value), previous: sumBy(wonIn(prevRange), (l) => l.value), unit: "inr", sub: `${won.length} deal${won.length === 1 ? "" : "s"} won`, trend: monthly((r) => sumBy(wonIn(r), (l) => l.value)) },
    { key: "my_conversion", label: "My conversion", icon: "bx-target-lock", value: conversion(range), previous: conversion(prevRange), unit: "percent", sub: "won ÷ closed leads", trend: monthly(conversion) },
  ];

  // monthly target
  const monthStart = new Date(new Date(today).getFullYear(), new Date(today).getMonth(), 1);
  const thisMonth = monthRange(monthStart);
  const monthWon = wonIn(thisMonth);
  const target = {
    month: monthKey(monthStart),
    target: roundTo(monthTarget(monthStart) * TEAM_SHARE[ME.id], 50000),
    achieved: sumBy(monthWon, (l) => l.value),
    won_deals: monthWon.length,
    days_left: daysInMonth(monthStart) - new Date(today).getDate(),
  };

  // attendance this month
  const rngAtt = createRng(`me-attendance-${monthKey(monthStart)}`);
  const days = Array.from({ length: daysInMonth(monthStart) }, (_, i) => {
    const date = addDays(monthStart, i);
    const holiday = HOLIDAYS[toISODate(date).slice(5)];
    let status;
    if (date.getTime() > today) status = "upcoming";
    else if (holiday) status = "holiday";
    else if (date.getDay() === 0) status = "week_off";
    else status = rngAtt.weighted([["present", 80], ["late", 10], ["leave", 6], ["absent", 2]]);
    return { date: toISODate(date), status, note: holiday ?? null };
  });
  const todayStatus = days[new Date(today).getDate() - 1]?.status;
  const rngPunch = createRng(`me-punch-${today}`);
  const punchIn = today + (9 * 60 + 40 + rngPunch.int(0, 40)) * 60000;
  const attendanceToday =
    todayStatus === "leave"
      ? { status: "on_leave", punch_in: null, punch_out: null }
      : punchIn > now
        ? { status: "not_punched", punch_in: null, punch_out: null }
        : { status: "punched_in", punch_in: iso(punchIn), punch_out: null };
  if (todayStatus !== "leave" && todayStatus !== "week_off") days[new Date(today).getDate() - 1].status = attendanceToday.status === "punched_in" ? (punchIn > today + 10 * 3600000 + 15 * 60000 ? "late" : "present") : "upcoming";

  // leads where I am in the team (not the owner)
  const assignments = leads
    .filter((l) => l.owner_id !== ME.id && l.status !== "closed_lost" && l.event_date >= today - 7 * DAY_MS && l.team.some((t) => t.user_id === ME.id))
    .sort((a, b) => a.event_date - b.event_date)
    .slice(0, 6)
    .map((l) => ({
      lead_id: l.id,
      client: l.client_name,
      event_type: l.event_type,
      event_date: iso(l.event_date),
      role: l.team.find((t) => t.user_id === ME.id).role,
      owner: personName(l.owner_id),
      status: l.status,
    }));

  const since = now - 4 * DAY_MS;
  const activity = [];
  for (const l of mine) {
    if (l.created_at >= since) activity.push({ id: `c${l.id}`, module: "sales", text: `You added lead #${l.id} – ${LABEL.event[l.event_type]}, ${l.city}`, at: l.created_at });
    if (l.quoted_on && l.quoted_on >= since) activity.push({ id: `q${l.id}`, module: "accounts", text: `You sent a quotation to ${l.client_name} (${formatCompactINR(l.value)})`, at: l.quoted_on });
    if (l.won_on && l.won_on >= since) activity.push({ id: `w${l.id}`, module: "sales", text: `You won lead #${l.id} – ${l.client_name}`, at: l.won_on });
  }
  if (attendanceToday.punch_in) activity.push({ id: "punch", module: "hr", text: "You punched in", at: punchIn });
  const summary = (key) => countBy(days, (d) => d.status === key);

  return {
    period: { key: period.key, from: iso(period.from), to: iso(period.to), label: period.label, previous: { from: iso(prevRange.from), to: iso(prevRange.to), label: prevRange.label } },
    generated_at: iso(now),
    profile: { designation: "Senior Sales Executive", department: "Sales", employee_code: "TRV-0142", reporting_to: "Rohit Agarwal" },
    attendance_today: attendanceToday,
    kpis,
    target,
    pipeline: funnel(mine, range),
    followups,
    upcoming_events: upcomingEvents(mine, today, 30).slice(0, 6).map((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== "owner"))),
    attendance_month: {
      month: monthKey(monthStart),
      days,
      summary: { present: summary("present"), late: summary("late"), leave: summary("leave"), absent: summary("absent") },
      leave_balance: [
        { code: "CL", label: "Casual Leave", available: 5, total: 12 },
        { code: "PL", label: "Privilege Leave", available: 9, total: 15 },
        { code: "SL", label: "Sick Leave", available: 6, total: 7 },
      ],
    },
    assignments,
    activity: activity
      .filter((a) => a.at <= now)
      .sort((a, b) => b.at - a.at)
      .slice(0, 8)
      .map((a) => ({ ...a, at: iso(a.at) })),
  };
}
