// ================= Admin dashboard =================
// Company-wide dashboards for admins (employees.master = 1 or permission admin.dashboard).
// Response shapes: views/src/features/dashboard/demo/adminDashboard.demo.js and revenueDashboard.demo.js
import { Op, QueryTypes } from "sequelize";
import { sequelize } from "../db.js";
import { Attendance, AttendanceRegularization, LeaveRequest, LeaveType } from "../models/attendanceSchema.js";
import { getSettingsBundle } from "../utils/attendanceData.js";
import { addDays, todayInTz } from "../utils/attendanceTime.js";
import {
  CLIENT_SOURCE_LABEL, conversionIn, countBy, buildFunnel, DAY_MS, eventLabel, firstName, formatCompactINR, inRange,
  istDayStart, lastMonths, loadDeals, monthRangeOf, loadEmployees, nameFrom, percent, periodForResponse, resolveDashboardPeriod,
  safeSection, sendDashboardError, sumBy, upcomingEvents,
} from "../utils/dashboardCommon.js";
import { buildRevenueDashboard } from "../utils/revenueDashboard.js";

const LATEST_ROWS = 3;
const FOLLOWUPS_SHOWN = 20;
const EVENTS_SHOWN = 8;
const ACTIVITY_SHOWN = 10;
const ACTIVITY_DAYS = 3;
const CLIENT_PRIORITY = { vip: "urgent", high: "high", medium: "medium", low: "low" };
// Mailchimp batch states that mean "still sending"
const EMAIL_RUNNING = ["pending", "preprocessing", "started", "finalizing"];

const select = (sql, replacements) => sequelize.query(sql, { replacements, type: QueryTypes.SELECT });

// ---------- Clients ----------
async function loadClientDates(appId, since) {
  const rows = await select("SELECT createdAt FROM clients WHERE app_id = :appId AND createdAt >= :since", { appId, since });
  return rows.map((row) => new Date(row.createdAt));
}

// ---------- Follow-ups (same rule as the Today's follow-up pages: planned for the day) ----------
async function loadFollowupsOn(appId, day) {
  const range = [day, new Date(day.getTime() + DAY_MS - 1)];
  const [leadRows, clientRows] = await Promise.all([
    select(
      `SELECT f.id, f.lead_id, f.nextFollowUpTime, f.empName, l.event_type, l.city, l.priority, c.clientName
         FROM lead_followups f
         JOIN leads l ON l.id = f.lead_id AND l.app_id = f.app_id
         LEFT JOIN clients c ON c.id = l.client_id AND c.app_id = l.app_id
        WHERE f.app_id = :appId AND f.nextFollowUpTime BETWEEN :from AND :to`,
      { appId, from: range[0], to: range[1] },
    ),
    select(
      `SELECT f.id, f.client_id, f.nextFollowUpTime, f.empName, c.clientName, c.city, c.priority
         FROM client_followups f
         LEFT JOIN clients c ON c.id = f.client_id AND c.app_id = f.app_id
        WHERE f.app_id = :appId AND f.nextFollowUpTime BETWEEN :from AND :to`,
      { appId, from: range[0], to: range[1] },
    ),
  ]);

  const sales = leadRows.map((f) => ({
    id: `L${f.id}`,
    type: "lead",
    ref_id: f.lead_id,
    client: f.clientName ?? `Lead #${f.lead_id}`,
    title: [eventLabel(f.event_type), f.city].filter(Boolean).join(" · "),
    time: new Date(f.nextFollowUpTime).toISOString(),
    owner: f.empName,
    module: "sales",
    priority: f.priority ?? "medium",
  }));
  const marketing = clientRows.map((f) => ({
    id: `C${f.id}`,
    type: "client",
    ref_id: f.client_id,
    client: f.clientName ?? `Client #${f.client_id}`,
    title: ["Client follow-up", f.city].filter(Boolean).join(" · "),
    time: new Date(f.nextFollowUpTime).toISOString(),
    owner: f.empName,
    module: "marketing",
    priority: CLIENT_PRIORITY[f.priority] ?? "medium",
  }));
  return { sales, marketing, all: [...sales, ...marketing].sort((a, b) => a.time.localeCompare(b.time)) };
}

// ---------- Attendance (same records the Attendance module writes) ----------
const ATTENDANCE_KEYS = ["present", "late", "on_leave", "absent", "not_punched"];
const attendanceKey = (row) => {
  if (!row) return "not_punched";
  if (row.status === "PRESENT") return row.isLate ? "late" : "present";
  if (row.status === "LEAVE") return "on_leave";
  if (row.status === "ABSENT") return "absent";
  return null; // HOLIDAY / WEEK_OFF: not a working day for this person
};

async function loadAttendanceDay(appId, date, staff) {
  const rows = await Attendance.findAll({ where: { appId, attDate: date, empId: staff.map((e) => e.id) }, attributes: ["empId", "status", "isLate"], raw: true });
  const byEmployee = new Map(rows.map((row) => [row.empId, row]));
  const departments = new Map();
  const totals = Object.fromEntries(ATTENDANCE_KEYS.map((key) => [key, 0]));

  for (const employee of staff) {
    if (employee.doj && date < employee.doj) continue; // not joined yet
    const key = attendanceKey(byEmployee.get(employee.id));
    if (!key) continue;
    const department = employee.dept?.trim() || "Unassigned";
    const row = departments.get(department) ?? { department, ...Object.fromEntries(ATTENDANCE_KEYS.map((k) => [k, 0])) };
    row[key] += 1;
    totals[key] += 1;
    departments.set(department, row);
  }
  return { totals, by_department: [...departments.values()].sort((a, b) => a.department.localeCompare(b.department)) };
}

async function buildAttendance(appId, employees) {
  const bundle = await getSettingsBundle(appId);
  const today = todayInTz(bundle.settings.timezone);
  const staff = [...employees.values()].filter((e) => Number(e.status) === 1 || e.status === true);
  const [now, yesterday] = await Promise.all([loadAttendanceDay(appId, today, staff), loadAttendanceDay(appId, addDays(today, -1), staff)]);
  const present = (day) => day.totals.present + day.totals.late;

  return {
    widget: { total: staff.length, ...now.totals, by_department: now.by_department },
    presentToday: present(now),
    presentYesterday: present(yesterday),
  };
}

// ---------- Approvals ----------
async function buildApprovals(appId, employees) {
  const byId = new Map([...employees.values()].map((e) => [e.id, e.name]));
  const [leaveCount, leaveRows, regCount, regRows] = await Promise.all([
    LeaveRequest.count({ where: { appId, status: "PENDING" } }),
    LeaveRequest.findAll({
      where: { appId, status: "PENDING" },
      include: [{ model: LeaveType, as: "leaveType", attributes: ["name"] }],
      order: [["createdAt", "DESC"]],
      limit: LATEST_ROWS,
    }),
    AttendanceRegularization.count({ where: { appId, status: "PENDING" } }),
    AttendanceRegularization.findAll({ where: { appId, status: "PENDING" }, order: [["createdAt", "DESC"]], limit: LATEST_ROWS }),
  ]);

  return {
    leave: {
      pending: leaveCount,
      latest: leaveRows.map((r) => ({
        id: r.id,
        employee: byId.get(r.empId) ?? `Employee #${r.empId}`,
        leave_type: r.leaveType?.name ?? "Leave",
        from: new Date(`${r.fromDate}T00:00:00+05:30`).toISOString(),
        to: new Date(`${r.toDate}T00:00:00+05:30`).toISOString(),
        days: Number(r.totalDays) || 0,
        applied_at: new Date(r.createdAt).toISOString(),
      })),
    },
    regularization: {
      pending: regCount,
      latest: regRows.map((r) => ({
        id: r.id,
        employee: byId.get(r.empId) ?? `Employee #${r.empId}`,
        date: new Date(`${r.attDate}T00:00:00+05:30`).toISOString(),
        reason: r.reason,
        applied_at: new Date(r.createdAt).toISOString(),
      })),
    },
  };
}

// ---------- Campaigns ----------
// WhatsApp numbers come from wa_campaign_recipients. Email statistics live in Mailchimp, so only the run count is known here.
async function buildCampaigns(appId) {
  const [waRows, emailRuns] = await Promise.all([
    select("SELECT id, templateName, total, status, createdAt FROM wa_campaigns WHERE app_id = :appId ORDER BY createdAt DESC, id DESC LIMIT :limit", { appId, limit: LATEST_ROWS }),
    select("SELECT batchStatus FROM campaignrun WHERE app_id = :appId", { appId }),
  ]);
  const runningWa = (await select("SELECT COUNT(*) AS n FROM wa_campaigns WHERE app_id = :appId AND status = 'running'", { appId }))[0]?.n ?? 0;

  const stats = waRows.length
    ? await select("SELECT campaign_id AS id, status, COUNT(*) AS n FROM wa_campaign_recipients WHERE app_id = :appId AND campaign_id IN (:ids) GROUP BY campaign_id, status", {
        appId,
        ids: waRows.map((c) => c.id),
      })
    : [];
  const count = (id, ...statuses) => sumBy(stats.filter((s) => s.id === id && statuses.includes(s.status)), (s) => Number(s.n));

  const whatsapp = waRows.map((c) => ({
    id: c.id,
    name: c.templateName,
    status: c.status === "running" ? "running" : "completed",
    total: Number(c.total) || 0,
    sent: count(c.id, "sent", "delivered", "read", "failed"),
    delivered: count(c.id, "delivered", "read"),
    read: count(c.id, "read"),
    failed: count(c.id, "failed"),
    started_at: new Date(c.createdAt).toISOString(),
  }));

  return {
    widget: { email: [], whatsapp, email_stats: false },
    runningEmail: countBy(emailRuns, (r) => EMAIL_RUNNING.includes(String(r.batchStatus).toLowerCase())),
    runningWhatsapp: Number(runningWa),
  };
}

// ---------- Operations & masters ----------
async function buildOperations(appId) {
  const one = async (sql) => Number((await select(sql, { appId }))[0]?.n ?? 0);
  const [hotels, vendors, companies, filesPending] = await Promise.all([
    one("SELECT COUNT(*) AS n FROM hotels WHERE app_id = :appId AND status = 1"),
    one("SELECT COUNT(*) AS n FROM vendors WHERE app_id = :appId"),
    one("SELECT COUNT(*) AS n FROM companies WHERE app_id = :appId AND status = 'Active'"),
    one("SELECT COUNT(*) AS n FROM documents WHERE app_id = :appId AND status = 'Pending'"),
  ]);
  return { hotels, vendors, companies, files_pending: filesPending };
}

// ---------- Recent activity ----------
async function buildActivity(appId, { deals, quotes, employees, now }) {
  const since = new Date(now.getTime() - ACTIVITY_DAYS * DAY_MS);
  const actor = (username) => firstName(nameFrom(employees, username));
  const events = [];

  for (const d of deals) {
    if (d.created_at >= since) events.push({ id: `c${d.id}`, module: "sales", actor: actor(d.owner), text: `added lead #${d.id} – ${eventLabel(d.event_type)}${d.lead_city ? `, ${d.lead_city}` : ""}`, at: d.created_at });
    if (d.won_on && d.won_on >= since) events.push({ id: `w${d.id}`, module: "sales", actor: actor(d.owner), text: `won lead #${d.id} – ${d.client} (${formatCompactINR(d.value)})`, at: d.won_on });
  }
  const dealById = new Map(deals.map((d) => [d.id, d]));
  for (const q of quotes) {
    if (q.createdAt >= since) events.push({ id: `q${q.id}`, module: "accounts", actor: actor(q.sentBy), text: `sent a quotation for lead #${q.lead_id} – ${dealById.get(q.lead_id)?.client ?? "client"} (${formatCompactINR(q.amount)})`, at: q.createdAt });
  }

  const [clients, leaves] = await Promise.all([
    select("SELECT id, clientName, city, createdBy, createdAt FROM clients WHERE app_id = :appId AND createdAt >= :since ORDER BY createdAt DESC LIMIT 20", { appId, since }),
    safeSection("activity.leaves", [], () =>
      LeaveRequest.findAll({ where: { appId, source: "USER", createdAt: { [Op.gte]: since } }, include: [{ model: LeaveType, as: "leaveType", attributes: ["name"] }], order: [["createdAt", "DESC"]], limit: 10 }),
    ),
  ]);
  const byId = new Map([...employees.values()].map((e) => [e.id, e.name]));
  for (const c of clients) events.push({ id: `cl${c.id}`, module: "marketing", actor: actor(c.createdBy), text: `added client ${c.clientName}${c.city ? `, ${c.city}` : ""}`, at: new Date(c.createdAt) });
  for (const l of leaves) {
    const days = Number(l.totalDays) || 0;
    events.push({ id: `lv${l.id}`, module: "hr", actor: firstName(byId.get(l.empId)), text: `applied for ${(l.leaveType?.name ?? "leave").toLowerCase()} (${days} day${days === 1 ? "" : "s"})`, at: new Date(l.createdAt) });
  }

  return events
    .filter((e) => e.at <= now)
    .sort((a, b) => b.at - a.at)
    .slice(0, ACTIVITY_SHOWN)
    .map((e) => ({ ...e, at: e.at.toISOString() }));
}

// ---------- Sales team ----------
function buildTeamPerformance({ deals, followupsByUser, salesTeam, employees, range, months }) {
  const owners = new Set([...salesTeam, ...deals.filter((d) => inRange(d.created_at, range) || inRange(d.won_on, range)).map((d) => d.owner)].filter(Boolean));
  const lastSix = months.slice(-6);

  const rows = [...owners].map((username) => {
    const mine = deals.filter((d) => String(d.owner).toLowerCase() === String(username).toLowerCase());
    const won = mine.filter((d) => inRange(d.won_on, range));
    const lost = countBy(mine, (d) => inRange(d.lost_on, range));
    return {
      user_id: username,
      name: nameFrom(employees, username),
      leads: countBy(mine, (d) => inRange(d.created_at, range)),
      followups_done: followupsByUser.get(String(username).toLowerCase()) ?? 0,
      won: won.length,
      revenue: sumBy(won, (d) => d.value),
      conversion: percent(won.length, won.length + lost),
      trend: lastSix.map((m) => countBy(mine, (d) => inRange(d.created_at, m))),
    };
  });
  // Two usernames with the same name ("Arti" / "Aarti") -> show the username too
  const sameName = (name) => rows.filter((r) => r.name === name).length > 1;
  return rows.map((r) => (sameName(r.name) ? { ...r, name: `${r.name} (${r.user_id})` } : r));
}

// ---------- Main ----------
async function buildAdminDashboard({ appId, query, now = new Date() }) {
  const period = resolveDashboardPeriod(query, now);
  const range = { from: period.from, to: new Date(Math.min(period.to.getTime(), now.getTime() + 1)) };
  const previous = { from: period.previous.from, to: period.previous.to };
  const months = lastMonths(now, 12);
  const today = istDayStart(now);
  const earliest = new Date(Math.min(previous.from, months[0].from));

  const [{ deals, quotes }, employees, clientDates, followupsToday, followupsYesterday, followupRows, salesTeamRows] = await Promise.all([
    loadDeals(appId),
    loadEmployees(appId),
    loadClientDates(appId, earliest),
    loadFollowupsOn(appId, today),
    loadFollowupsOn(appId, new Date(today.getTime() - DAY_MS)),
    select("SELECT username, COUNT(*) AS n FROM lead_followups WHERE app_id = :appId AND createdAt >= :from AND createdAt < :to GROUP BY username", { appId, from: range.from, to: range.to }),
    select("SELECT emp_username FROM salesteam WHERE app_id = :appId AND status = 'Active'", { appId }),
  ]);

  const [attendance, approvals, campaigns, operations, activity] = await Promise.all([
    safeSection("attendance", null, () => buildAttendance(appId, employees)),
    safeSection("approvals", null, () => buildApprovals(appId, employees)),
    safeSection("campaigns", null, () => buildCampaigns(appId)),
    safeSection("operations", null, () => buildOperations(appId)),
    safeSection("activity", [], () => buildActivity(appId, { deals, quotes, employees, now })),
  ]);

  // ----- KPIs -----
  const created = (r) => deals.filter((d) => inRange(d.created_at, r));
  const wonIn = (r) => deals.filter((d) => inRange(d.won_on, r));
  const newClients = (r) => countBy(clientDates, (date) => inRange(date, r));
  const pending = deals.filter((d) => d.pending_quote && d.quoted_on < range.to);
  const monthly = (fn) => months.map(fn);
  const wonNow = wonIn(range);

  const kpis = [
    { key: "leads", label: "Leads", icon: "bx-user-plus", value: created(range).length, previous: created(previous).length, unit: "count", trend: monthly((m) => created(m).length), href: "/sales/leads" },
    { key: "new_clients", label: "New clients", icon: "bx-id-card", value: newClients(range), previous: newClients(previous), unit: "count", trend: monthly(newClients), href: "/marketing/clients" },
    { key: "conversion", label: "Lead → Won conversion", icon: "bx-target-lock", value: conversionIn(deals, range), previous: conversionIn(deals, previous), unit: "percent", sub: "won ÷ closed leads", trend: monthly((m) => conversionIn(deals, m)), href: "/sales/leads" },
    { key: "revenue", label: "Revenue (won value)", icon: "bx-rupee", value: sumBy(wonNow, (d) => d.value), previous: sumBy(wonIn(previous), (d) => d.value), unit: "inr", sub: `${wonNow.length} deal${wonNow.length === 1 ? "" : "s"} won`, trend: monthly((m) => sumBy(wonIn(m), (d) => d.value)), href: "/sales/revenue" },
    // Snapshot: quotation history is not stored, so there is no previous value or trend
    { key: "pending_quotations", label: "Pending quotations", icon: "bx-file", value: pending.length, previous: null, unit: "count", sub: `worth ${formatCompactINR(sumBy(pending, (d) => d.quote_value))}`, trend: [], href: "/sales/leads", delta_tone: "neutral" },
    { key: "followups_today", label: "Today's follow-ups", icon: "bx-phone-call", value: followupsToday.all.length, previous: followupsYesterday.all.length, unit: "count", sub: `${followupsToday.sales.length} sales · ${followupsToday.marketing.length} marketing`, trend: [], href: "/marketing/todaysfollowup", delta_tone: "neutral" },
    ...(attendance
      ? [{ key: "present_today", label: "Employees present today", icon: "bx-group", value: attendance.presentToday, previous: attendance.presentYesterday, total: attendance.widget.total, unit: "count", trend: [], href: "/hr/attendance/daily" }]
      : []),
    ...(campaigns
      ? [{ key: "active_campaigns", label: "Active campaigns", icon: "bx-paper-plane", value: campaigns.runningEmail + campaigns.runningWhatsapp, previous: null, unit: "count", sub: `${campaigns.runningEmail} email · ${campaigns.runningWhatsapp} WhatsApp`, trend: [], href: "/marketing/campaignlist", delta_tone: "neutral" }]
      : []),
  ];

  // ----- Breakdowns -----
  const createdNow = created(range);
  const groupCount = (list, keyOf, labelOf) => {
    const groups = new Map();
    for (const d of list) {
      const key = keyOf(d);
      const row = groups.get(key) ?? { key, label: labelOf(key), count: 0, value: 0 };
      row.count += 1;
      row.value += d.value;
      groups.set(key, row);
    }
    return [...groups.values()].sort((a, b) => b.count - a.count);
  };

  return {
    period: periodForResponse(period),
    generated_at: now.toISOString(),
    kpis,
    pipeline: buildFunnel(deals, range),
    leads_trend: months.map((m) => {
      const [y, mo] = m.key.split("-").map(Number);
      const lastYear = monthRangeOf(y - 1, mo - 1);
      return { month: m.key, leads: created(m).length, won: wonIn(m).length, leads_prev_year: created(lastYear).length };
    }),
    leads_by_event_type: groupCount(createdNow, (d) => d.event_type, eventLabel),
    lead_sources: groupCount(createdNow, (d) => d.client_source || "not_specified", (key) => CLIENT_SOURCE_LABEL[key] ?? "Not specified").map(({ key, label, count }) => ({ key, label, count })),
    team_performance: buildTeamPerformance({
      deals,
      followupsByUser: new Map(followupRows.map((r) => [String(r.username).toLowerCase(), Number(r.n)])),
      salesTeam: salesTeamRows.map((r) => r.emp_username),
      employees,
      range,
      months,
    }),
    todays_followups: followupsToday.all.slice(0, FOLLOWUPS_SHOWN),
    upcoming_events: upcomingEvents(deals, now, 30, (username) => nameFrom(employees, username)).slice(0, EVENTS_SHOWN),
    attendance: attendance?.widget ?? null,
    approvals,
    campaigns: campaigns?.widget ?? null,
    operations,
    activity,
  };
}

// GET /api/admin-dashboard/overview?period=month&from=yyyy-mm-dd&to=yyyy-mm-dd
// Guarded by requireDashboardAccess("isAdmin"). One call returns the whole Company Dashboard.
export const getAdminDashboard = async (req, res) => {
  try {
    const data = await buildAdminDashboard({ appId: req.user.app_id, query: req.query });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return sendDashboardError(res, error, `admin overview for user ${req.user?.id}`);
  }
};

// GET /api/admin-dashboard/revenue?fy=&quarter=&month=&salesperson=&event_type=&client_type=
// Guarded by requireDashboardAccess("isAdmin"). `salesperson` = a username (options.salespeople), empty = everyone.
export const getRevenueDashboard = async (req, res) => {
  try {
    const data = await buildRevenueDashboard({
      appId: req.user.app_id,
      scope: "all",
      query: req.query,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return sendDashboardError(res, error, `revenue for admin ${req.user?.id}`);
  }
};
