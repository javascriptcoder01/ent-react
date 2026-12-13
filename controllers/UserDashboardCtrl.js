// ================= User dashboard =================
// Data for the logged-in user's own dashboards. Every number is limited to the user's own records;
// the user always comes from the session (req.user), never from the query.
// Response shapes: views/src/features/dashboard/demo/userDashboard.demo.js and revenueDashboard.demo.js
import { Op, QueryTypes } from "sequelize";
import { sequelize } from "../db.js";
import { Holiday, LeaveRequest } from "../models/attendanceSchema.js";
import { buildMonthView } from "../utils/attendanceDay.js";
import { getSettingsBundle } from "../utils/attendanceData.js";
import { todayInTz } from "../utils/attendanceTime.js";
import {
  buildFunnel, conversionIn, DAY_MS, DashboardError, eventLabel, formatCompactINR, inRange, istDayStart, lastMonths, loadDeals,
  loadEmployees, nameFrom, periodForResponse, resolveDashboardPeriod, safeSection, sendDashboardError, sumBy, upcomingEvents,
} from "../utils/dashboardCommon.js";
import { buildRevenueDashboard } from "../utils/revenueDashboard.js";

const OVERDUE_SHOWN = 5;
const EVENTS_SHOWN = 6;
const ASSIGNMENTS_SHOWN = 6;
const ACTIVITY_SHOWN = 8;
const ACTIVITY_DAYS = 4;
const OPEN_FOLLOWUP = ["Pending", "In Progress"];
const CLIENT_PRIORITY = { vip: "urgent", high: "high", medium: "medium", low: "low" };

const select = (sql, replacements) => sequelize.query(sql, { replacements, type: QueryTypes.SELECT });

// ---------- Follow-ups ----------
const leadFollowup = (f, overdue) => ({
  id: `L${f.id}`,
  type: "lead",
  ref_id: f.lead_id,
  client: f.clientName ?? `Lead #${f.lead_id}`,
  title: [eventLabel(f.event_type), f.city].filter(Boolean).join(" · "),
  time: new Date(f.nextFollowUpTime).toISOString(),
  priority: f.priority ?? "medium",
  overdue,
});
const clientFollowup = (f, overdue) => ({
  id: `C${f.id}`,
  type: "client",
  ref_id: f.client_id,
  client: f.clientName ?? `Client #${f.client_id}`,
  title: ["Client follow-up", f.city].filter(Boolean).join(" · "),
  time: new Date(f.nextFollowUpTime).toISOString(),
  priority: CLIENT_PRIORITY[f.priority] ?? "medium",
  overdue,
});

/**
 * Today's follow-ups on my leads / my clients (same rule as the Today's follow-up pages), plus overdue ones:
 * the latest follow-up of a lead or client is still Pending / In Progress and was planned before today.
 */
async function buildFollowups(appId, username, now) {
  const from = istDayStart(now);
  const to = new Date(from.getTime() + DAY_MS - 1);
  const params = { appId, username, from, to, open: OPEN_FOLLOWUP, limit: OVERDUE_SHOWN };
  const leadSql = (where) => `
    SELECT f.id, f.lead_id, f.nextFollowUpTime, l.event_type, l.city, l.priority, c.clientName
      FROM lead_followups f
      JOIN leads l ON l.id = f.lead_id AND l.app_id = f.app_id
      LEFT JOIN clients c ON c.id = l.client_id AND c.app_id = l.app_id
     WHERE f.app_id = :appId AND l.createdBy = :username AND ${where}`;
  const clientSql = (where) => `
    SELECT f.id, f.client_id, f.nextFollowUpTime, c.clientName, c.city, c.priority
      FROM client_followups f
      JOIN clients c ON c.id = f.client_id AND c.app_id = f.app_id
     WHERE f.app_id = :appId AND c.createdBy = :username AND ${where}`;
  const overdueWhere = (table, key) =>
    `f.status IN (:open) AND f.nextFollowUpTime < :from
     AND f.id = (SELECT MAX(f2.id) FROM ${table} f2 WHERE f2.${key} = f.${key} AND f2.app_id = f.app_id)
     ORDER BY f.nextFollowUpTime DESC LIMIT :limit`;

  const [leadToday, clientToday, leadOverdue, clientOverdue] = await Promise.all([
    select(leadSql("f.nextFollowUpTime BETWEEN :from AND :to"), params),
    select(clientSql("f.nextFollowUpTime BETWEEN :from AND :to"), params),
    select(leadSql(overdueWhere("lead_followups", "lead_id")), params),
    select(clientSql(overdueWhere("client_followups", "client_id")), params),
  ]);

  const byTime = (a, b) => a.time.localeCompare(b.time);
  const overdue = [...leadOverdue.map((f) => leadFollowup(f, true)), ...clientOverdue.map((f) => clientFollowup(f, true))].sort(byTime).slice(-OVERDUE_SHOWN);
  const today = [...leadToday.map((f) => leadFollowup(f, false)), ...clientToday.map((f) => clientFollowup(f, false))].sort(byTime);
  return { items: [...overdue, ...today], dueToday: today.length, overdue: overdue.length };
}

// ---------- Attendance (the Attendance module's own month view) ----------
// attendance record / calendar day -> the dashboard's day status
function dayStatus(day, today) {
  if (day.status === "PRESENT") return day.isLate ? "late" : "present";
  if (day.status === "LEAVE") return "leave";
  if (day.status === "ABSENT") return "absent";
  if (day.status === "HOLIDAY" || day.calendar === "HOLIDAY") return "holiday";
  if (day.status === "WEEK_OFF" || day.calendar === "WEEK_OFF") return "week_off";
  if (day.attDate >= today) return "upcoming";
  return "not_marked"; // a past working day with no record (or before joining)
}

function attendanceToday(record) {
  if (record?.status === "LEAVE") return { status: "on_leave", punch_in: null, punch_out: null };
  const iso = (value) => (value ? new Date(value).toISOString() : null);
  if (record?.punchOutAt) return { status: "punched_out", punch_in: iso(record.punchInAt), punch_out: iso(record.punchOutAt) };
  if (record?.punchInAt) return { status: "punched_in", punch_in: iso(record.punchInAt), punch_out: null };
  return { status: "not_punched", punch_in: null, punch_out: null };
}

async function buildAttendance(appId, employee) {
  const bundle = await getSettingsBundle(appId);
  const today = todayInTz(bundle.settings.timezone);
  const [year, month] = today.split("-").map(Number);
  const monthStart = `${today.slice(0, 7)}-01`;
  const monthEnd = `${today.slice(0, 7)}-${String(new Date(Date.UTC(year, month, 0)).getUTCDate()).padStart(2, "0")}`;

  const [view, holidays] = await Promise.all([
    buildMonthView({ appId, empId: employee.id, year, month, bundle, employee }),
    Holiday.findAll({ where: { appId, isActive: true, holidayDate: { [Op.between]: [monthStart, monthEnd] } }, attributes: ["holidayDate", "name"], raw: true }),
  ]);
  const holidayName = new Map(holidays.map((h) => [h.holidayDate, h.name]));
  const days = view.days.map((day) => ({ date: day.attDate, status: dayStatus(day, today), note: holidayName.get(day.attDate) ?? null }));
  const count = (status) => days.filter((d) => d.status === status).length;

  return {
    today: attendanceToday(view.days.find((d) => d.attDate === today)),
    month: {
      month: today.slice(0, 7),
      days,
      summary: { present: count("present"), late: count("late"), leave: count("leave"), absent: count("absent") },
      leave_balance: view.leaveBalance.map((b) => ({
        code: b.code,
        label: b.name,
        available: Number(b.closing) || 0,
        total: (Number(b.closing) || 0) + (Number(b.used) || 0),
      })),
    },
  };
}

// ---------- Leads where I am a team member (not the owner) ----------
async function buildAssignments(appId, username, now, employees) {
  const since = new Date(istDayStart(now).getTime() - 7 * DAY_MS);
  const rows = await select(
    `SELECT l.id, l.event_type, l.event_date, l.lead_status, l.createdBy, t.role, c.clientName
       FROM lead_team_assignments t
       JOIN leads l ON l.id = t.lead_id AND l.app_id = t.app_id
       LEFT JOIN clients c ON c.id = l.client_id AND c.app_id = l.app_id
      WHERE t.app_id = :appId AND t.team_member_username = :username AND l.createdBy <> :username
        AND l.lead_status <> 'closed_lost' AND l.event_date >= :since
      ORDER BY l.event_date ASC
      LIMIT :limit`,
    { appId, username, since: since.toISOString().slice(0, 10), limit: ASSIGNMENTS_SHOWN },
  );
  return rows.map((r) => ({
    lead_id: r.id,
    client: r.clientName ?? `Lead #${r.id}`,
    event_type: r.event_type,
    event_date: new Date(`${r.event_date}T00:00:00+05:30`).toISOString(),
    role: r.role,
    owner: nameFrom(employees, r.createdBy),
    status: r.lead_status,
  }));
}

// ---------- My recent activity ----------
async function buildActivity(appId, { employee, deals, quotes, attendance, now }) {
  const since = new Date(now.getTime() - ACTIVITY_DAYS * DAY_MS);
  const events = [];
  const dealById = new Map(deals.map((d) => [d.id, d]));

  for (const d of deals) {
    if (d.created_at >= since) events.push({ id: `c${d.id}`, module: "sales", text: `You added lead #${d.id} – ${eventLabel(d.event_type)}${d.lead_city ? `, ${d.lead_city}` : ""}`, at: d.created_at });
    if (d.won_on && d.won_on >= since) events.push({ id: `w${d.id}`, module: "sales", text: `You won lead #${d.id} – ${d.client}`, at: d.won_on });
  }
  for (const q of quotes) {
    if (q.createdAt >= since && String(q.sentBy).toLowerCase() === String(employee.username).toLowerCase()) {
      events.push({ id: `q${q.id}`, module: "accounts", text: `You sent a quotation to ${dealById.get(q.lead_id)?.client ?? "a client"} (${formatCompactINR(q.amount)})`, at: q.createdAt });
    }
  }
  if (attendance?.today.punch_in) events.push({ id: "punch-in", module: "hr", text: "You punched in", at: new Date(attendance.today.punch_in) });
  if (attendance?.today.punch_out) events.push({ id: "punch-out", module: "hr", text: "You punched out", at: new Date(attendance.today.punch_out) });

  const leaves = await safeSection("activity.leaves", [], () =>
    LeaveRequest.findAll({ where: { appId, empId: employee.id, source: "USER", createdAt: { [Op.gte]: since } }, order: [["createdAt", "DESC"]], limit: 5 }),
  );
  for (const l of leaves) {
    const days = Number(l.totalDays) || 0;
    events.push({ id: `lv${l.id}`, module: "hr", text: `You applied for leave (${days} day${days === 1 ? "" : "s"})`, at: new Date(l.createdAt) });
  }

  return events
    .filter((e) => e.at <= now)
    .sort((a, b) => b.at - a.at)
    .slice(0, ACTIVITY_SHOWN)
    .map((e) => ({ ...e, at: e.at.toISOString() }));
}

// ---------- Main ----------
async function buildUserDashboard({ appId, user, query, now = new Date() }) {
  const period = resolveDashboardPeriod(query, now);
  const range = { from: period.from, to: new Date(Math.min(period.to.getTime(), now.getTime() + 1)) };
  const previous = { from: period.previous.from, to: period.previous.to };
  const months = lastMonths(now, 12);

  const employees = await loadEmployees(appId);
  const employee = [...employees.values()].find((e) => Number(e.id) === Number(user.id));
  if (!employee) throw new DashboardError("Your employee profile was not found. Please contact your administrator.", 404);
  const { username } = employee;

  const [{ deals, quotes }, followups, attendance, assignments] = await Promise.all([
    loadDeals(appId, { owner: username }),
    safeSection("followups", { items: [], dueToday: 0, overdue: 0 }, () => buildFollowups(appId, username, now)),
    safeSection("attendance", null, () => buildAttendance(appId, employee)),
    safeSection("assignments", [], () => buildAssignments(appId, username, now, employees)),
  ]);
  const activity = await safeSection("activity", [], () => buildActivity(appId, { employee, deals, quotes, attendance, now }));

  const created = (r) => deals.filter((d) => inRange(d.created_at, r));
  const wonIn = (r) => deals.filter((d) => inRange(d.won_on, r));
  const monthly = (fn) => months.map(fn);
  const won = wonIn(range);

  return {
    period: periodForResponse(period),
    generated_at: now.toISOString(),
    // What this data can show today: there are no sales targets stored yet
    features: { targets: false },
    profile: { designation: employee.desg || "", department: employee.dept || "", employee_code: null, reporting_to: null },
    attendance_today: attendance?.today ?? null,
    kpis: [
      { key: "my_leads", label: "My leads", icon: "bx-user-plus", value: created(range).length, previous: created(previous).length, unit: "count", trend: monthly((m) => created(m).length), href: "/sales/leads" },
      { key: "followups_today", label: "Follow-ups due today", icon: "bx-phone-call", value: followups.dueToday, previous: null, unit: "count", sub: followups.overdue ? `${followups.overdue} overdue` : "none overdue", trend: [], href: "/sales/todaysfollowup" },
      { key: "my_revenue", label: "My won deals", icon: "bx-trophy", value: sumBy(won, (d) => d.value), previous: sumBy(wonIn(previous), (d) => d.value), unit: "inr", sub: `${won.length} deal${won.length === 1 ? "" : "s"} won`, trend: monthly((m) => sumBy(wonIn(m), (d) => d.value)) },
      { key: "my_conversion", label: "My conversion", icon: "bx-target-lock", value: conversionIn(deals, range), previous: conversionIn(deals, previous), unit: "percent", sub: "won ÷ closed leads", trend: monthly((m) => conversionIn(deals, m)) },
    ],
    target: null,
    pipeline: buildFunnel(deals, range),
    followups: followups.items,
    upcoming_events: upcomingEvents(deals, now, 30).slice(0, EVENTS_SHOWN),
    attendance_month: attendance?.month ?? null,
    assignments,
    activity,
  };
}

// GET /api/user-dashboard/overview?period=month&from=yyyy-mm-dd&to=yyyy-mm-dd
// Any logged-in user. One call returns the whole My Dashboard (home page).
export const getMyDashboard = async (req, res) => {
  if (!req.user?.id || !req.user?.app_id) return res.status(401).json({ success: false, message: "Unauthorized: Please log in" });
  try {
    const data = await buildUserDashboard({ appId: req.user.app_id, user: req.user, query: req.query });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return sendDashboardError(res, error, `user overview for user ${req.user?.id}`);
  }
};

// GET /api/user-dashboard/revenue?fy=&quarter=&month=&event_type=&client_type=
// Guarded by requireDashboardAccess("canViewRevenue"). Any `salesperson` / `scope` in the query is ignored.
export const getMyRevenueDashboard = async (req, res) => {
  try {
    const data = await buildRevenueDashboard({
      appId: req.user.app_id,
      scope: "own",
      owner: req.user.username,
      query: req.query,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return sendDashboardError(res, error, `revenue for user ${req.user?.id}`);
  }
};
