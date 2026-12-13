import { useState } from "react";
import { Link } from "react-router-dom";
import Badge from "@/components/common/Badge";
import EmptyState from "@/components/feedback/EmptyState";
import BarChart from "../components/charts/BarChart";
import DonutChart from "../components/charts/DonutChart";
import FunnelChart from "../components/charts/FunnelChart";
import LineChart from "../components/charts/LineChart";
import ProgressBar from "../components/charts/ProgressBar";
import Sparkline from "../components/charts/Sparkline";
import { Legend } from "../components/charts/chartUtils";
import DashTable from "../components/DashTable";
import DashboardHeader from "../components/DashboardHeader";
import KpiCard from "../components/KpiCard";
import { usePermissions } from "../components/PermissionGate";
import WidgetCard, { RetryState } from "../components/WidgetCard";
import { ActivityFeed, CounterTile, EventTable, FollowupList } from "../components/lists";
import { formatCompactINR, formatDate, formatDayMonth, formatMonthKey, formatNumber, formatPercent, percentChange, timeAgo } from "../components/formatters";
import { useDashboardData } from "../hooks/useDashboardData";

const ATTENDANCE_SERIES = [
  { key: "present", label: "Present", color: "#4f9d1f", icon: "bx-check-circle", tone: "success" },
  { key: "late", label: "Late", color: "#b87b00", icon: "bx-time", tone: "warning" },
  { key: "on_leave", label: "On leave", color: "#0289a5", icon: "bx-calendar-minus", tone: "info" },
  { key: "absent", label: "Absent", color: "#d93a22", icon: "bx-x-circle", tone: "danger" },
  { key: "not_punched", label: "Not punched", color: "#a8b1bb", icon: "bx-fingerprint", tone: "neutral" },
];

const CAMPAIGN_SEGMENTS = [
  { key: "read", label: "Read / opened", color: "#696cff" },
  { key: "delivered", label: "Delivered", color: "#00b894" },
  { key: "pending", label: "Sent, not delivered", color: "#f2a600" },
  { key: "failed", label: "Failed", color: "#d93a22" },
];
const CAMPAIGN_STATUS = {
  running: { tone: "info", icon: "bx-loader-circle", label: "Running" },
  completed: { tone: "success", icon: "bx-check-circle", label: "Completed" },
  scheduled: { tone: "neutral", icon: "bx-calendar", label: "Scheduled" },
};

function CampaignRows({ items, readLabel, emptyText = "No campaigns yet." }) {
  if (!items.length) return <p className="py-4 text-center text-xs">{emptyText}</p>;
  return (
    <ul className="space-y-4">
      {items.map((c) => {
        const status = CAMPAIGN_STATUS[c.status] ?? CAMPAIGN_STATUS.completed;
        const segments = [
          { ...CAMPAIGN_SEGMENTS[0], value: c.read },
          { ...CAMPAIGN_SEGMENTS[1], value: c.delivered - c.read },
          { ...CAMPAIGN_SEGMENTS[2], value: Math.max(0, c.sent - c.failed - c.delivered) },
          { ...CAMPAIGN_SEGMENTS[3], value: c.failed },
        ];
        return (
          <li key={c.id} className="space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-medium text-heading">{c.name}</p>
                <p className="text-xs">Started {formatDate(c.started_at)}</p>
              </div>
              <Badge tone={status.tone}>
                <i className={`bx ${status.icon}`} aria-hidden="true" /> {status.label}
              </Badge>
            </div>
            <ProgressBar segments={segments} total={c.total} legend={false} formatValue={formatNumber} label={c.name} />
            <p className="text-xs tabular-nums">
              Sent {formatNumber(c.sent)}/{formatNumber(c.total)} · Delivered {formatNumber(c.delivered)} · {readLabel} {formatNumber(c.read)} · Failed {formatNumber(c.failed)}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

function ApprovalBlock({ title, icon, count, to, children }) {
  return (
    <div className="min-w-0 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm">
          <i className={`bx ${icon} text-lg text-primary`} aria-hidden="true" /> {title}
        </h3>
        <Link to={to} className="text-sm font-medium text-primary hover:underline">
          Review <span aria-hidden="true">→</span>
        </Link>
      </div>
      <p className="text-2xl font-semibold text-heading">
        {count} <span className="text-sm font-normal text-text">pending</span>
      </p>
      {children}
    </div>
  );
}

export default function AdminDashboardPage() {
  const { has } = usePermissions();
  const [filters, setFilters] = useState({ period: "month" });
  const [compare, setCompare] = useState(true);
  const { data, loading, error, refresh, updatedAt } = useDashboardData("admin", filters);

  if (!has("admin", "dashboard"))
    return (
      <section className="card">
        <EmptyState icon="bx-lock-alt" message="The Company Dashboard is available only to users with admin permission." />
        <p className="pb-8 text-center">
          <Link to="/dashboard" className="btn btn-primary">
            <i className="bx bx-home" aria-hidden="true" /> My dashboard
          </Link>
        </p>
      </section>
    );

  const onChange = (patch) => {
    const { compare: nextCompare, ...rest } = patch;
    if (nextCompare !== undefined) setCompare(nextCompare);
    if (Object.keys(rest).length) setFilters((f) => ({ ...f, ...rest }));
  };

  const initial = loading && !data;
  const state = { loading: initial, error, onRetry: refresh };
  const d = data ?? {};
  const prevLabel = d.period?.previous?.label;
  const leadsKpi = d.kpis?.find((k) => k.key === "leads");
  const leadsDelta = leadsKpi ? percentChange(leadsKpi.value, leadsKpi.previous) : null;
  const teamTop = new Set([...(d.team_performance ?? [])].sort((a, b) => b.revenue - a.revenue).slice(0, 3).filter((r) => r.revenue > 0).map((r) => r.user_id));
  const teamRank = (id) => [...teamTop].indexOf(id) + 1;

  const teamColumns = [
    {
      key: "name",
      header: "Salesperson",
      sortable: true,
      render: (r) => (
        <span className="flex items-center gap-2 whitespace-nowrap">
          <span className="font-medium text-heading">{r.name}</span>
          {teamTop.has(r.user_id) && (
            <Badge tone="primary">
              <i className="bx bx-medal" aria-hidden="true" /> Top {teamRank(r.user_id)}
            </Badge>
          )}
        </span>
      ),
    },
    { key: "leads", header: "Leads", align: "right", sortable: true, render: (r) => formatNumber(r.leads) },
    { key: "followups_done", header: "Follow-ups", align: "right", sortable: true, render: (r) => formatNumber(r.followups_done) },
    { key: "won", header: "Won", align: "right", sortable: true, render: (r) => formatNumber(r.won) },
    { key: "revenue", header: "Revenue", align: "right", sortable: true, render: (r) => formatCompactINR(r.revenue) },
    { key: "conversion", header: "Conversion", align: "right", sortable: true, render: (r) => formatPercent(r.conversion) },
    { key: "trend", header: "Leads, 6 months", render: (r) => <Sparkline data={r.trend} width={80} height={26} label={`${r.name} leads, last 6 months`} formatValue={formatNumber} /> },
  ];

  return (
    <>
      <DashboardHeader
        title="Company Dashboard"
        subtitle={d.period ? `${d.period.label}${compare && prevLabel ? ` · compared with ${prevLabel}` : ""}` : "Company-wide overview"}
        filters={{ ...filters, compare }}
        onChange={onChange}
        onRefresh={refresh}
        loading={loading}
        updatedAt={updatedAt}
      />

      <div className={`space-y-6 transition-opacity ${loading && data ? "opacity-60" : ""}`}>
        {/* a) KPIs */}
        {error ? (
          <section className="card card-body">
            <RetryState message={error} onRetry={refresh} />
          </section>
        ) : !initial && !d.kpis?.length ? (
          <section className="card">
            <EmptyState message="No data available yet." />
          </section>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
            {(initial ? Array.from({ length: 8 }, (_, i) => ({ key: i })) : d.kpis).map((kpi) => (
              <KpiCard key={kpi.key} kpi={initial ? null : kpi} loading={initial} compare={compare} previousLabel="previous period" />
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* b) pipeline */}
          <WidgetCard className="lg:col-span-6" title="Sales pipeline" icon="bx-filter-alt" subtitle="Leads created or closed in this period, by furthest stage" action={{ to: "/sales/leads", label: "Leads" }} {...state} empty={!d.pipeline?.stages?.[0]?.count}>
            {() => (
              <FunnelChart
                stages={d.pipeline.stages}
                aside={d.pipeline.lost}
                formatValue={formatCompactINR}
                label="Sales pipeline funnel"
                summary={d.pipeline.stages.map((s) => `${s.label}: ${s.count} leads, ${formatCompactINR(s.value)}`).join("; ")}
              />
            )}
          </WidgetCard>

          {/* c) leads trend */}
          <WidgetCard className="lg:col-span-6" title="Leads trend" icon="bx-line-chart" subtitle="Last 12 months" {...state} empty={!d.leads_trend?.some((m) => m.leads)}>
            {() => (
              <>
                <LineChart
                  data={d.leads_trend}
                  xKey="month"
                  formatLabel={(m) => formatMonthKey(m)}
                  series={[
                    { key: "leads", label: "Leads" },
                    { key: "won", label: "Won" },
                    ...(compare ? [{ key: "leads_prev_year", label: "Leads, a year earlier", color: "#a8b1bb", dashed: true }] : []),
                  ]}
                  formatValue={formatNumber}
                  label="Leads and won deals per month, last 12 months"
                  summary={`Last 12 months: ${d.leads_trend.reduce((s, m) => s + m.leads, 0)} leads, ${d.leads_trend.reduce((s, m) => s + m.won, 0)} won.`}
                />
                {compare && leadsKpi && (
                  <p className="mt-3 rounded-md bg-body px-3 py-2 text-xs">
                    This period: <span className="font-semibold text-heading">{formatNumber(leadsKpi.value)} leads</span> vs {formatNumber(leadsKpi.previous)} in {prevLabel}
                    {leadsDelta !== null && (
                      <span className={leadsDelta >= 0 ? "text-success" : "text-danger"}>
                        {" "}
                        ({leadsDelta >= 0 ? "▲" : "▼"} {formatPercent(Math.abs(leadsDelta))})
                      </span>
                    )}
                  </p>
                )}
              </>
            )}
          </WidgetCard>

          {/* d) event types */}
          <WidgetCard className="lg:col-span-6" title="Leads by event type" icon="bx-pie-chart-alt-2" subtitle={d.period?.label} {...state} empty={!d.leads_by_event_type?.some((e) => e.count)}>
            {() => (
              <DonutChart
                data={d.leads_by_event_type.map((e) => ({ key: e.key, label: e.label, value: e.count }))}
                formatValue={formatNumber}
                centerLabel="Leads"
                label="Leads by event type"
                summary={d.leads_by_event_type.map((e) => `${e.label}: ${e.count}`).join(", ")}
              />
            )}
          </WidgetCard>

          {/* e) sources */}
          <WidgetCard className="lg:col-span-6" title="Lead source" icon="bx-git-branch" subtitle="Where this period's leads came from" {...state} empty={!d.lead_sources?.some((s) => s.count)}>
            {() => (
              <BarChart
                horizontal
                data={[...d.lead_sources].sort((a, b) => b.count - a.count)}
                series={[{ key: "count", label: "Leads" }]}
                formatValue={formatNumber}
                label="Leads by source"
                summary={d.lead_sources.map((s) => `${s.label}: ${s.count}`).join(", ")}
              />
            )}
          </WidgetCard>

          {/* f) team */}
          <WidgetCard className="lg:col-span-12" title="Team performance" icon="bx-trophy" subtitle="Sales team, this period · click a column to sort" action={{ to: "/sales/team", label: "Sales team" }} {...state} skeleton="table" bodyClassName="" empty={!d.team_performance?.length}>
            {() => <DashTable columns={teamColumns} rows={d.team_performance} rowKey={(r) => r.user_id} initialSort={{ key: "revenue", dir: "desc" }} rowClassName={(r) => (teamTop.has(r.user_id) ? "bg-primary-soft/40" : "")} caption="Team performance" />}
          </WidgetCard>

          {/* g) follow-ups */}
          <WidgetCard
            className="lg:col-span-6"
            title="Today's follow-ups"
            icon="bx-phone-call"
            subtitle={d.todays_followups ? `${d.todays_followups.length} planned for today` : undefined}
            actions={
              <>
                <Link to="/marketing/todaysfollowup" className="text-sm font-medium text-primary hover:underline">
                  Marketing <span aria-hidden="true">→</span>
                </Link>
                <Link to="/sales/todaysfollowup" className="text-sm font-medium text-primary hover:underline">
                  Sales <span aria-hidden="true">→</span>
                </Link>
              </>
            }
            {...state}
            skeleton="list"
            empty={!d.todays_followups?.length}
          >
            {() => <FollowupList items={d.todays_followups} />}
          </WidgetCard>

          {/* h) events */}
          <WidgetCard className="lg:col-span-6" title="Upcoming events" icon="bx-calendar-event" subtitle="Next 30 days" action={{ to: "/sales/leads", label: "Leads" }} {...state} skeleton="table" bodyClassName="" empty={!d.upcoming_events?.length}>
            {() => <EventTable rows={d.upcoming_events} showOwner />}
          </WidgetCard>

          {/* i) attendance */}
          <WidgetCard className="lg:col-span-6" title="Attendance today" icon="bx-fingerprint" subtitle={d.attendance ? `${d.attendance.total} employees` : undefined} action={{ to: "/hr/attendance", label: "Attendance" }} {...state} skeleton="tiles" empty={!d.attendance?.total}>
            {() => (
              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {ATTENDANCE_SERIES.map((s) => (
                    <CounterTile key={s.key} icon={s.icon} label={s.label} value={formatNumber(d.attendance[s.key])} tone={s.tone} />
                  ))}
                </div>
                <BarChart
                  stacked
                  height={220}
                  data={d.attendance.by_department}
                  xKey="department"
                  series={ATTENDANCE_SERIES.map(({ key, label, color }) => ({ key, label, color }))}
                  formatValue={formatNumber}
                  label="Attendance today by department"
                  summary={d.attendance.by_department.map((r) => `${r.department}: ${r.present} present, ${r.late} late, ${r.on_leave} on leave, ${r.absent} absent, ${r.not_punched} not punched`).join("; ")}
                />
              </div>
            )}
          </WidgetCard>

          {/* j) approvals */}
          <WidgetCard className="lg:col-span-6" title="Pending approvals" icon="bx-check-shield" {...state} skeleton="list" empty={!d.approvals}>
            {() => (
              <div className="grid gap-6 sm:grid-cols-2">
                <ApprovalBlock title="Leave requests" icon="bx-calendar-minus" count={d.approvals.leave.pending} to="/hr/attendance/leave-approvals">
                  <ul className="space-y-2 text-xs">
                    {d.approvals.leave.latest.map((l) => (
                      <li key={l.id} className="rounded-md bg-body px-3 py-2">
                        <p className="font-medium text-heading">{l.employee}</p>
                        <p>
                          {l.leave_type} · {formatDayMonth(l.from)}
                          {l.days > 1 ? ` – ${formatDayMonth(l.to)}` : ""} ({l.days} day{l.days > 1 ? "s" : ""})
                        </p>
                        <p>Applied {timeAgo(l.applied_at)}</p>
                      </li>
                    ))}
                  </ul>
                </ApprovalBlock>
                <ApprovalBlock title="Regularizations" icon="bx-time-five" count={d.approvals.regularization.pending} to="/hr/attendance/regularization-approvals">
                  <ul className="space-y-2 text-xs">
                    {d.approvals.regularization.latest.map((r) => (
                      <li key={r.id} className="rounded-md bg-body px-3 py-2">
                        <p className="font-medium text-heading">{r.employee}</p>
                        <p>
                          {formatDate(r.date)} · {r.reason}
                        </p>
                        <p>Applied {timeAgo(r.applied_at)}</p>
                      </li>
                    ))}
                  </ul>
                </ApprovalBlock>
              </div>
            )}
          </WidgetCard>

          {/* k) campaigns */}
          <WidgetCard className="lg:col-span-6" title="Campaigns" icon="bx-paper-plane" action={{ to: "/marketing/campaignlist", label: "Campaign list" }} {...state} skeleton="list" empty={!d.campaigns?.email?.length && !d.campaigns?.whatsapp?.length}>
            {() => (
              <div className="space-y-5">
                <Legend items={CAMPAIGN_SEGMENTS} />
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2">
                  <div className="min-w-0 space-y-3">
                    <h3 className="flex items-center gap-2 text-sm">
                      <i className="bx bx-envelope text-lg text-primary" aria-hidden="true" /> Email
                    </h3>
                    <CampaignRows
                      items={d.campaigns.email}
                      readLabel="Opened"
                      emptyText={d.campaigns.email_stats === false ? "Email campaign statistics are available in the Campaign List." : undefined}
                    />
                  </div>
                  <div className="min-w-0 space-y-3">
                    <h3 className="flex items-center gap-2 text-sm">
                      <i className="bx bxl-whatsapp text-lg text-primary" aria-hidden="true" /> WhatsApp
                    </h3>
                    <CampaignRows items={d.campaigns.whatsapp} readLabel="Read" />
                  </div>
                </div>
              </div>
            )}
          </WidgetCard>

          {/* m) activity */}
          <WidgetCard className="lg:col-span-6" title="Recent activity" icon="bx-pulse" {...state} skeleton="list" empty={!d.activity?.length}>
            {() => <ActivityFeed items={d.activity} />}
          </WidgetCard>

          {/* l) operations & masters */}
          <WidgetCard className="lg:col-span-12" title="Operations & masters" icon="bx-buildings" {...state} skeleton="tiles" empty={!d.operations}>
            {() => (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  { to: "/management/hotels", icon: "bx-hotel", label: "Hotels", value: d.operations.hotels },
                  { to: "/management/vendors", icon: "bx-store", label: "Vendors", value: d.operations.vendors },
                  { to: "/companies", icon: "bx-building", label: "Companies", value: d.operations.companies },
                  { to: "/uploadfiles", icon: "bx-file", label: "Files pending", value: d.operations.files_pending, tone: "warning" },
                ].map((item) => (
                  <Link key={item.to} to={item.to} className="rounded-md hover:bg-body focus-visible:ring-2 focus-visible:ring-primary/30" aria-label={`${item.label}: ${item.value}. Open`}>
                    <CounterTile icon={item.icon} label={item.label} value={formatNumber(item.value)} tone={item.tone} />
                  </Link>
                ))}
              </div>
            )}
          </WidgetCard>
        </div>
      </div>
    </>
  );
}
