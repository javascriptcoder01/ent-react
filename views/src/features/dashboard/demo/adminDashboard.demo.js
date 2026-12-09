/**
 * Admin (company) dashboard — response contract.
 * Future API: GET /admin/dashboard?period=month&from=yyyy-mm-dd&to=yyyy-mm-dd  (app_id and user come from the session)
 *
 * @typedef {"count"|"inr"|"percent"} Unit
 * @typedef {{ key: string, label: string, icon: string, value: number, previous: number|null, unit: Unit,
 *             total?: number, sub?: string, trend: number[], href?: string, delta_tone?: "normal"|"neutral" }} Kpi
 *
 * @typedef {Object} AdminDashboardResponse
 * @property {{ key: string, from: string, to: string, label: string, previous: { from: string, to: string, label: string } }} period
 * @property {string} generated_at                      ISO time
 * @property {Kpi[]} kpis                               8 cards; trend = last 12 months
 * @property {{ stages: { key: string, label: string, count: number, value: number }[],
 *              lost: { key: string, label: string, count: number, value: number } }} pipeline
 *           stages = leads created in the period that reached new → in_progress → follow_up → closed_won; value in ₹
 * @property {{ month: string, leads: number, won: number, leads_prev_year: number }[]} leads_trend   month = "yyyy-mm", last 12
 * @property {{ key: string, label: string, count: number, value: number }[]} leads_by_event_type
 * @property {{ key: string, label: string, count: number }[]} lead_sources       client source keys (website, referral, ...)
 * @property {{ user_id: number, name: string, leads: number, followups_done: number, won: number, revenue: number,
 *              conversion: number, trend: number[] }[]} team_performance       conversion = won ÷ (won + lost) × 100; trend = last 6 months leads
 * @property {{ id: string, type: "lead"|"client", ref_id: number, client: string, title: string, time: string,
 *              owner: string, module: "sales"|"marketing", priority: "urgent"|"high"|"medium"|"low" }[]} todays_followups
 * @property {{ lead_id: number, date: string, client: string, event_type: string, venue: string, city: string,
 *              people: number, status: "confirmed"|"tentative"|"enquiry", owner: string }[]} upcoming_events
 * @property {{ total: number, present: number, late: number, on_leave: number, absent: number, not_punched: number,
 *              by_department: { department: string, present: number, late: number, on_leave: number, absent: number, not_punched: number }[] }} attendance
 * @property {{ leave: { pending: number, latest: { id: number, employee: string, leave_type: string, from: string, to: string, days: number, applied_at: string }[] },
 *              regularization: { pending: number, latest: { id: number, employee: string, date: string, reason: string, applied_at: string }[] } }} approvals
 * @property {{ email: Campaign[], whatsapp: Campaign[] }} campaigns    latest 3 each
 *   Campaign = { id, name, status: "running"|"completed"|"scheduled", total, sent, delivered, read, failed, started_at }
 * @property {{ hotels: number, vendors: number, companies: number, files_pending: number }} operations
 * @property {{ id: string, module: "sales"|"marketing"|"hr"|"management"|"accounts", actor: string, text: string, at: string }[]} activity
 */
import { formatCompactINR } from "../components/formatters";
import { DAY_MS, addDays, monthKey, resolvePeriod } from "../components/period";
import {
  LABEL, MARKETING_TEAM, SALES_TEAM, countBy, createRng, firstName, followupsFor, funnel, getPool, inRange, isOpenAt,
  lastMonths, personName, sumBy, upcomingEvents,
} from "./demoUtils";

const DEPARTMENTS = [["Sales", 10], ["Marketing", 8], ["Operations", 12], ["HR", 3], ["Accounts", 5], ["Management", 4], ["R&D", 4]];
const EMPLOYEE_NAMES = ["Arjun", "Kriti", "Harsh", "Divya", "Yash", "Simran", "Tarun", "Megha", "Varun", "Payal", "Nitin", "Swati", "Aman", "Ruchi", "Lalit", "Komal"];
const LEAVE_TYPES = ["Casual Leave", "Sick Leave", "Privilege Leave"];
const REG_REASONS = ["Forgot to punch out", "Client site visit", "GPS not working", "Punched from venue"];
const EMAIL_CAMPAIGNS = ["Diwali Getaway Offers", "Wedding Season 2026", "Corporate Offsite Packages", "New Year Party Bookings", "Winter Tours – Manali & Shimla", "Exhibition Stall Services"];
const WA_CAMPAIGNS = ["Shaadi Season Greetings", "Goa Year-End Trip", "Lucknow Expo Invite", "Holi Bash Early Bird", "Client Thank-You Note", "Weekend Getaway Deals"];

const iso = (t) => new Date(t).toISOString();

function campaigns(kind, names, today, now) {
  const rng = createRng(`campaigns-${kind}-${new Date(today).toISOString().slice(0, 10)}`);
  return names.map((name, i) => {
    const started = today - (i * 6 + rng.int(0, 4)) * DAY_MS + rng.int(10, 17) * 3600000;
    const total = rng.int(4, 40) * 100;
    const scheduled = started > now;
    const running = !scheduled && i < 2;
    const sent = scheduled ? 0 : running ? Math.round(total * (0.55 + rng.next() * 0.3)) : total;
    const failed = Math.round(sent * (0.01 + rng.next() * 0.04));
    const delivered = Math.round((sent - failed) * (0.9 + rng.next() * 0.08));
    const read = Math.round(delivered * (kind === "email" ? 0.22 + rng.next() * 0.2 : 0.55 + rng.next() * 0.3));
    return { id: i + 1, name, status: scheduled ? "scheduled" : running ? "running" : "completed", total, sent, delivered, read, failed, started_at: iso(started) };
  });
}

export function adminDashboardDemo(filters = {}) {
  const pool = getPool();
  const { leads, clients, now, today } = pool;
  const period = resolvePeriod(filters, new Date(now));
  const prev = period.previous;
  const range = { from: period.from, to: new Date(Math.min(period.to.getTime(), now)) };
  const prevRange = { from: prev.from, to: prev.to };

  const created = (r) => leads.filter((l) => inRange(l.created_at, r));
  const wonIn = (r) => leads.filter((l) => inRange(l.won_on, r));
  const lostIn = (r) => leads.filter((l) => inRange(l.lost_on, r));
  const conversion = (r) => {
    const won = wonIn(r).length;
    const decided = won + lostIn(r).length;
    return decided ? Math.round((won / decided) * 1000) / 10 : 0;
  };
  const pendingQuotes = (time) => leads.filter((l) => isOpenAt(l, time) && l.quoted_on && l.quoted_on <= time);

  const months = lastMonths(new Date(today), 12);
  const monthRange = (date) => ({ from: date, to: new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999) });
  const monthly = (fn) => months.map((m) => fn(monthRange(m)));

  const cur = created(range);
  const prevLeads = created(prevRange);
  const curWon = wonIn(range);
  const prevWon = wonIn(prevRange);
  const newClients = (r) => countBy(clients, (c) => inRange(c.created_at, r));

  // today's follow-ups: sales (lead) + marketing (client)
  const salesFollowups = followupsFor(leads, today, "admin-fu", 9).map((f) => ({ ...f, module: "sales" }));
  const rngToday = createRng(`admin-mk-${today}`);
  const marketingFollowups = rngToday
    .shuffle(clients.slice(-300))
    .slice(0, 4)
    .map((c, i) => ({
      id: `C${c.id}-${today}`,
      type: "client",
      ref_id: c.id,
      client: c.name,
      title: `Client call · ${c.city}`,
      time: iso(today + (11 * 60 + i * 70) * 60000),
      owner: MARKETING_TEAM[i % MARKETING_TEAM.length].name,
      module: "marketing",
      priority: rngToday.pick(["high", "medium", "low"]),
    }));
  const todaysFollowups = [...salesFollowups, ...marketingFollowups].sort((a, b) => a.time.localeCompare(b.time));
  const yesterdayFollowups = followupsFor(leads, today - DAY_MS, "admin-fu", 9).length + 4;

  // attendance today
  const rngAtt = createRng(`attendance-${today}`);
  const nowHour = new Date(now).getHours();
  const attendanceDay = (rng) =>
    DEPARTMENTS.map(([department, size]) => {
      const row = { department, present: 0, late: 0, on_leave: 0, absent: 0, not_punched: 0 };
      for (let i = 0; i < size; i++) {
        const status = rng.weighted([["present", 72], ["late", 10], ["on_leave", 7], ["absent", 3], ["not_punched", nowHour < 10 ? 30 : 8]]);
        row[status] += 1;
      }
      return row;
    });
  const byDepartment = attendanceDay(rngAtt);
  const yesterdayAttendance = attendanceDay(createRng(`attendance-${today - DAY_MS}`));
  const totalOf = (rows, key) => sumBy(rows, (r) => r[key]);
  const totalEmployees = sumBy(DEPARTMENTS, ([, n]) => n);

  const email = campaigns("email", EMAIL_CAMPAIGNS, today, now);
  const whatsapp = campaigns("whatsapp", WA_CAMPAIGNS, today, now);
  const running = (list) => countBy(list, (c) => c.status === "running");
  const activeCampaigns = running(email) + running(whatsapp);

  const kpis = [
    { key: "leads", label: "Leads", icon: "bx-user-plus", value: cur.length, previous: prevLeads.length, unit: "count", trend: monthly((r) => created(r).length), href: "/sales/leads" },
    { key: "new_clients", label: "New clients", icon: "bx-id-card", value: newClients(range), previous: newClients(prevRange), unit: "count", trend: monthly(newClients), href: "/marketing/clients" },
    { key: "conversion", label: "Lead → Won conversion", icon: "bx-target-lock", value: conversion(range), previous: conversion(prevRange), unit: "percent", sub: "won ÷ closed leads", trend: monthly(conversion), href: "/sales/leads" },
    { key: "revenue", label: "Revenue (won value)", icon: "bx-rupee", value: sumBy(curWon, (l) => l.value), previous: sumBy(prevWon, (l) => l.value), unit: "inr", sub: `${curWon.length} deals won`, trend: monthly((r) => sumBy(wonIn(r), (l) => l.value)), href: "/sales/revenue" },
    { key: "pending_quotations", label: "Pending quotations", icon: "bx-file", value: pendingQuotes(range.to.getTime()).length, previous: pendingQuotes(prevRange.to.getTime()).length, unit: "count", sub: `worth ${formatCompactINR(sumBy(pendingQuotes(range.to.getTime()), (l) => l.value))}`, trend: monthly((r) => pendingQuotes(Math.min(r.to.getTime(), now)).length), href: "/sales/leads", delta_tone: "neutral" },
    { key: "followups_today", label: "Today's follow-ups", icon: "bx-phone-call", value: todaysFollowups.length, previous: yesterdayFollowups, unit: "count", sub: `${salesFollowups.length} sales · ${marketingFollowups.length} marketing`, trend: [], href: "/marketing/todaysfollowup", delta_tone: "neutral" },
    { key: "present_today", label: "Employees present today", icon: "bx-group", value: totalOf(byDepartment, "present") + totalOf(byDepartment, "late"), previous: totalOf(yesterdayAttendance, "present") + totalOf(yesterdayAttendance, "late"), total: totalEmployees, unit: "count", trend: [], href: "/hr/attendance/daily" },
    { key: "active_campaigns", label: "Active campaigns", icon: "bx-paper-plane", value: activeCampaigns, previous: null, unit: "count", sub: `${running(email)} email · ${running(whatsapp)} WhatsApp`, trend: [], href: "/marketing/campaignlist", delta_tone: "neutral" },
  ];

  const team = SALES_TEAM.map((p) => {
    const mine = (list) => list.filter((l) => l.owner_id === p.id);
    const won = mine(curWon);
    const lost = mine(lostIn(range)).length;
    return {
      user_id: p.id,
      name: p.name,
      leads: mine(cur).length,
      followups_done: sumBy(mine(cur), (l) => l.followups),
      won: won.length,
      revenue: sumBy(won, (l) => l.value),
      conversion: won.length + lost ? Math.round((won.length / (won.length + lost)) * 1000) / 10 : 0,
      trend: months.slice(-6).map((m) => mine(created(monthRange(m))).length),
    };
  });

  // approvals
  const rngApr = createRng(`approvals-${today}`);
  const employee = () => `${rngApr.pick(EMPLOYEE_NAMES)} ${rngApr.pick(["Sharma", "Gupta", "Rawat", "Khan", "Verma", "Bisht"])}`;
  const leavePending = rngApr.int(2, 7);
  const regPending = rngApr.int(1, 5);
  const leaveLatest = Array.from({ length: Math.min(3, leavePending) }, (_, i) => {
    const start = addDays(new Date(today), rngApr.int(1, 12));
    const days = rngApr.int(1, 3);
    return { id: 500 + i, employee: employee(), leave_type: rngApr.pick(LEAVE_TYPES), from: iso(start), to: iso(addDays(start, days - 1)), days, applied_at: iso(now - (i * 5 + rngApr.int(1, 4)) * 3600000) };
  });
  const regLatest = Array.from({ length: Math.min(3, regPending) }, (_, i) => ({
    id: 800 + i,
    employee: employee(),
    date: iso(today - (i + 1) * DAY_MS),
    reason: rngApr.pick(REG_REASONS),
    applied_at: iso(now - (i * 7 + rngApr.int(1, 5)) * 3600000),
  }));

  // recent activity from real pool events + a few HR / marketing ones
  const since = now - 3 * DAY_MS;
  const events = [];
  for (const l of leads) {
    if (l.created_at >= since) events.push({ id: `c${l.id}`, module: "sales", actor: firstName(personName(l.owner_id)), text: `added lead #${l.id} – ${LABEL.event[l.event_type]}, ${l.city}`, at: l.created_at });
    if (l.won_on && l.won_on >= since) events.push({ id: `w${l.id}`, module: "sales", actor: firstName(personName(l.owner_id)), text: `won lead #${l.id} – ${l.client_name} (${formatCompactINR(l.value)})`, at: l.won_on });
    if (l.quoted_on && l.quoted_on >= since) events.push({ id: `q${l.id}`, module: "accounts", actor: firstName(personName(l.owner_id)), text: `sent quotation for lead #${l.id} – ${l.client_name}`, at: l.quoted_on });
  }
  for (const c of clients.slice(-40)) if (c.created_at >= since) events.push({ id: `cl${c.id}`, module: "marketing", actor: firstName(MARKETING_TEAM[c.id % 3].name), text: `added client ${c.name}, ${c.city}`, at: c.created_at + 600000 });
  leaveLatest.forEach((l) => events.push({ id: `lv${l.id}`, module: "hr", actor: firstName(l.employee), text: `applied for ${l.leave_type.toLowerCase()} (${l.days} day${l.days > 1 ? "s" : ""})`, at: new Date(l.applied_at).getTime() }));
  events.push({ id: "fl1", module: "management", actor: "Aksh", text: "uploaded venue contract for lead files", at: now - 95 * 60000 });

  return {
    period: { key: period.key, from: iso(period.from), to: iso(period.to), label: period.label, previous: { from: iso(prev.from), to: iso(prev.to), label: prev.label } },
    generated_at: iso(now),
    kpis,
    pipeline: funnel(leads, range),
    leads_trend: months.map((m) => {
      const r = monthRange(m);
      const lastYear = { from: new Date(m.getFullYear() - 1, m.getMonth(), 1), to: new Date(m.getFullYear() - 1, m.getMonth() + 1, 0, 23, 59, 59) };
      return { month: monthKey(m), leads: created(r).length, won: wonIn(r).length, leads_prev_year: created(lastYear).length };
    }),
    leads_by_event_type: Object.keys(LABEL.event).map((key) => {
      const list = cur.filter((l) => l.event_type === key);
      return { key, label: LABEL.event[key], count: list.length, value: sumBy(list, (l) => l.value) };
    }),
    lead_sources: Object.keys(LABEL.source).map((key) => ({ key, label: LABEL.source[key], count: countBy(cur, (l) => l.source === key) })),
    team_performance: team,
    todays_followups: todaysFollowups,
    upcoming_events: upcomingEvents(leads, today, 30).slice(0, 8),
    attendance: {
      total: totalEmployees,
      present: totalOf(byDepartment, "present"),
      late: totalOf(byDepartment, "late"),
      on_leave: totalOf(byDepartment, "on_leave"),
      absent: totalOf(byDepartment, "absent"),
      not_punched: totalOf(byDepartment, "not_punched"),
      by_department: byDepartment,
    },
    approvals: { leave: { pending: leavePending, latest: leaveLatest }, regularization: { pending: regPending, latest: regLatest } },
    campaigns: { email: email.filter((c) => c.status !== "scheduled").slice(0, 3), whatsapp: whatsapp.filter((c) => c.status !== "scheduled").slice(0, 3) },
    operations: { hotels: 48, vendors: 126, companies: 12, files_pending: 4 + (createRng(`files-${today}`).int(0, 6)) },
    activity: events
      .filter((e) => e.at <= now)
      .sort((a, b) => b.at - a.at)
      .slice(0, 10)
      .map((e) => ({ ...e, at: iso(e.at) })),
  };
}
