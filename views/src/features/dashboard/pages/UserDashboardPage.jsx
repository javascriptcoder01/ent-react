import { useState } from "react";
import { Link } from "react-router-dom";
import Badge from "@/components/common/Badge";
import EmptyState from "@/components/feedback/EmptyState";
import { selectUser } from "@/features/auth/authSelectors";
import { useAppSelector } from "@/hooks/useAppSelector";
import FunnelChart from "../components/charts/FunnelChart";
import ProgressBar from "../components/charts/ProgressBar";
import DashTable from "../components/DashTable";
import DashboardHeader from "../components/DashboardHeader";
import KpiCard from "../components/KpiCard";
import PermissionGate, { usePermissions } from "../components/PermissionGate";
import WidgetCard, { RetryState, Skeleton } from "../components/WidgetCard";
import { ActivityFeed, CounterTile, EventTable, FollowupList, LeadStatusBadge, eventLabel } from "../components/lists";
import { formatCompactINR, formatDate, formatLongDate, formatMonthKey, formatNumber, formatPercent, formatTime, initials } from "../components/formatters";
import { useDashboardData } from "../hooks/useDashboardData";

const SALES = ["sales", "leads"];
const FOLLOWUPS = [SALES, ["marketing", "todaysfollowup"]];

const QUICK_ACTIONS = [
  { module: "sales", item: "leads", to: "/sales/add-lead", icon: "bx-user-plus", label: "Add Lead" },
  { module: "marketing", item: "clients", to: "/marketing/add-client", icon: "bx-id-card", label: "Add Client" },
  { module: "marketing", item: "todaysfollowup", to: "/marketing/todaysfollowup", icon: "bx-phone-call", label: "Today's follow-ups" },
  { module: "management", item: "uploadfiles", to: "/uploadfiles", icon: "bx-upload", label: "Upload file" },
  { module: "hr", item: "attendance", to: "/hr/attendance/my-leaves", icon: "bx-calendar-plus", label: "Apply leave" },
  { module: "tutorials", item: "manuals", to: "/tutorials", icon: "bx-book-open", label: "User manuals" },
];

// kpi key -> the module item it belongs to
const KPI_PERMISSION = { my_leads: [SALES], followups_today: FOLLOWUPS, my_revenue: [SALES], my_conversion: [SALES] };

const DAY_STATUS = {
  present: { code: "P", label: "Present", className: "bg-success/15 text-success" },
  late: { code: "L", label: "Late", className: "bg-warning/15 text-warning" },
  leave: { code: "LV", label: "Leave", className: "bg-info/15 text-info" },
  absent: { code: "A", label: "Absent", className: "bg-danger/15 text-danger" },
  week_off: { code: "WO", label: "Week off", className: "bg-body text-text" },
  holiday: { code: "H", label: "Holiday", className: "bg-primary-soft text-primary" },
  upcoming: { code: "", label: "Upcoming", className: "border border-dashed border-border text-text" },
  not_marked: { code: "–", label: "Not marked", className: "bg-body text-text" },
};
const SUMMARY_TILES = [
  { key: "present", icon: "bx-check-circle", label: "Present", tone: "success" },
  { key: "late", icon: "bx-time", label: "Late", tone: "warning" },
  { key: "leave", icon: "bx-calendar-minus", label: "Leave", tone: "info" },
  { key: "absent", icon: "bx-x-circle", label: "Absent", tone: "danger" },
];

const ATTENDANCE_CHIP = {
  punched_in: { tone: "success", icon: "bx-log-in-circle", text: (a) => `Punched in ${formatTime(a.punch_in)}` },
  punched_out: { tone: "info", icon: "bx-log-out-circle", text: (a) => `Punched out ${formatTime(a.punch_out)}` },
  not_punched: { tone: "warning", icon: "bx-time", text: () => "Not punched" },
  on_leave: { tone: "info", icon: "bx-calendar-minus", text: () => "On leave" },
};

function greeting(date = new Date()) {
  const h = date.getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function Avatar({ user }) {
  const [failed, setFailed] = useState(false);
  if (user?.user_image && !failed)
    return <img src={`/MyUploads/${user.user_image}`} alt="" onError={() => setFailed(true)} className="size-16 shrink-0 rounded-full object-cover ring-2 ring-primary-soft" />;
  return (
    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xl font-semibold text-primary" aria-hidden="true">
      {initials(user?.name || user?.username)}
    </span>
  );
}

function WelcomeCard({ user, data, loading, canPunch, showCompanyLink }) {
  const chip = data?.attendance_today ? ATTENDANCE_CHIP[data.attendance_today.status] : null;
  const firstName = (user?.name || user?.username || "").split(" ")[0];
  return (
    <section className="card card-body flex flex-wrap items-center gap-4">
      <Avatar user={user} />
      <div className="min-w-0 flex-1 space-y-1">
        <h2 className="text-lg">
          {greeting()}, {firstName || "there"}
        </h2>
        {loading ? (
          <Skeleton className="h-4 w-48" />
        ) : (
          data?.profile && (
            <p>
              {[data.profile.designation, data.profile.department].filter(Boolean).join(" · ")}
              {data.profile.employee_code && <span className="text-xs"> · {data.profile.employee_code}</span>}
            </p>
          )
        )}
        <p className="text-xs">
          <i className="bx bx-calendar" aria-hidden="true" /> {formatLongDate(new Date())}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {canPunch && chip && (
          <Badge tone={chip.tone}>
            <i className={`bx ${chip.icon}`} aria-hidden="true" /> {chip.text(data.attendance_today)}
          </Badge>
        )}
        {canPunch && (
          <Link to="/hr/attendance" className="btn btn-primary btn-sm" aria-label="Open attendance to punch in or out">
            <i className="bx bx-fingerprint" aria-hidden="true" /> Punch
          </Link>
        )}
        {showCompanyLink && (
          <Link to="/admin/dashboard" className="btn btn-label btn-sm">
            Company dashboard <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>
    </section>
  );
}

function MonthCalendar({ month }) {
  const first = new Date(`${month.days[0].date}T00:00:00`);
  const offset = (first.getDay() + 6) % 7; // Monday first
  return (
    <div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-heading" aria-hidden="true">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <ol className="mt-1 grid grid-cols-7 gap-1" aria-label={`Attendance, ${formatMonthKey(month.month)}`}>
        {month.days.map((day, i) => {
          const meta = DAY_STATUS[day.status] ?? DAY_STATUS.upcoming;
          const date = new Date(`${day.date}T00:00:00`);
          const text = `${formatDate(date)}: ${meta.label}${day.note ? ` (${day.note})` : ""}`;
          return (
            <li key={day.date} style={i === 0 ? { gridColumnStart: offset + 1 } : undefined} className={`flex h-10 flex-col items-center justify-center rounded text-[11px] leading-tight ${meta.className}`} title={text} aria-label={text}>
              <span className="font-semibold">{date.getDate()}</span>
              <span aria-hidden="true">{meta.code}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-2 text-[11px]">
        {Object.values(DAY_STATUS)
          .filter((s) => s.code)
          .map((s) => `${s.code} = ${s.label}`)
          .join(" · ")}
      </p>
    </div>
  );
}

export default function UserDashboardPage() {
  const user = useAppSelector(selectUser);
  const { can, canAny, has, hasAny } = usePermissions();
  const [filters, setFilters] = useState({ period: "month" });
  const [compare, setCompare] = useState(true);
  const { data, loading, error, refresh, updatedAt } = useDashboardData("user", filters);

  const onChange = (patch) => {
    const { compare: nextCompare, ...rest } = patch;
    if (nextCompare !== undefined) setCompare(nextCompare);
    if (Object.keys(rest).length) setFilters((f) => ({ ...f, ...rest }));
  };

  const initial = loading && !data;
  const state = { loading: initial, error, onRetry: refresh };
  const d = data ?? {};
  const actions = QUICK_ACTIONS.filter((a) => can(a.module, a.item));
  const kpis = initial ? Object.keys(KPI_PERMISSION).map((key) => ({ key })) : (d.kpis ?? []);
  const visibleKpis = kpis.filter((k) => canAny(KPI_PERMISSION[k.key] ?? [SALES]));
  const followupLink = can("sales", "leads") ? "/sales/todaysfollowup" : "/marketing/todaysfollowup";
  const target = d.target;
  // The API sends features.targets = false while no sales targets are stored: the target widget is hidden then
  const showTarget = d.features?.targets !== false;
  const targetPct = target?.target ? (target.achieved / target.target) * 100 : 0;

  const assignmentColumns = [
    { key: "lead_id", header: "Lead", render: (a) => `#${a.lead_id}` },
    { key: "client", header: "Client", render: (a) => <span className="font-medium text-heading">{a.client}</span> },
    { key: "event_type", header: "Event", render: (a) => eventLabel(a.event_type) },
    { key: "event_date", header: "Event date", render: (a) => <span className="whitespace-nowrap">{formatDate(a.event_date)}</span> },
    { key: "role", header: "My role", render: (a) => <Badge tone="primary">{a.role}</Badge> },
    { key: "owner", header: "Lead owner", render: (a) => <span className="whitespace-nowrap">{a.owner}</span> },
    { key: "status", header: "Status", render: (a) => <LeadStatusBadge status={a.status} /> },
  ];

  return (
    <>
      <DashboardHeader
        title="My Dashboard"
        icon="bx-home-smile"
        subtitle={hasAny && d.period ? d.period.label : "Your personal overview"}
        filters={{ ...filters, compare }}
        onChange={onChange}
        showPeriod={hasAny}
        onRefresh={refresh}
        loading={loading}
        updatedAt={updatedAt}
      />

      <WelcomeCard user={user} data={data} loading={initial} canPunch={can("hr", "attendance")} showCompanyLink={has("admin", "dashboard")} />

      {!hasAny ? (
        <section className="card">
          <EmptyState icon="bx-lock-open-alt" message="No modules have been assigned to you yet. Please contact your administrator for access." />
        </section>
      ) : (
        <div className={`space-y-6 transition-opacity ${loading && data ? "opacity-60" : ""}`}>
          {actions.length > 0 && (
            <section className="card card-body" aria-labelledby="quick-actions">
              <h2 id="quick-actions" className="mb-3 text-base">
                Quick actions
              </h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {actions.map((a) => (
                  <Link key={a.to} to={a.to} className="btn btn-label h-auto flex-col gap-1 py-3 whitespace-normal text-center">
                    <i className={`bx ${a.icon} text-2xl`} aria-hidden="true" />
                    {a.label}
                  </Link>
                ))}
              </div>
            </section>
          )}

          {visibleKpis.length > 0 &&
            (error ? (
              <section className="card card-body">
                <RetryState message={error} onRetry={refresh} />
              </section>
            ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
                {visibleKpis.map((kpi) => (
                  <KpiCard
                    key={kpi.key}
                    kpi={initial ? null : { ...kpi, href: kpi.key === "followups_today" ? followupLink : kpi.href }}
                    loading={initial}
                    compare={compare}
                    previousLabel="previous period"
                  />
                ))}
              </div>
            ))}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <PermissionGate module="sales" item="leads">
              {showTarget && (
              <WidgetCard className="lg:col-span-6" title="My target vs achievement" icon="bx-target-lock" subtitle={target ? formatMonthKey(target.month) : undefined} {...state} skeleton="tiles" empty={!target?.target}>
                {() => (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-end justify-between gap-2">
                      <p className="text-2xl font-semibold text-heading">
                        {formatCompactINR(target.achieved)} <span className="text-sm font-normal text-text">of {formatCompactINR(target.target)}</span>
                      </p>
                      {targetPct >= 100 ? (
                        <Badge tone="success">
                          <i className="bx bx-check-circle" aria-hidden="true" /> Target achieved
                        </Badge>
                      ) : (
                        <span className="text-sm font-medium text-heading">{formatPercent(targetPct)}</span>
                      )}
                    </div>
                    <ProgressBar
                      size="tall"
                      total={target.target}
                      segments={[{ key: "achieved", label: "Achieved", value: Math.min(target.achieved, target.target) }]}
                      legend={false}
                      formatValue={formatCompactINR}
                      label="Monthly target"
                    />
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <CounterTile icon="bx-trophy" label="Deals won" value={formatNumber(target.won_deals)} tone="success" />
                      <CounterTile icon="bx-calendar" label="Days left" value={formatNumber(target.days_left)} tone="info" />
                      <CounterTile
                        icon="bx-trending-up"
                        label="Still needed"
                        value={formatCompactINR(Math.max(0, target.target - target.achieved))}
                        tone={targetPct >= 100 ? "success" : "warning"}
                      />
                    </div>
                  </div>
                )}
              </WidgetCard>
              )}

              <WidgetCard className={showTarget ? "lg:col-span-6" : "lg:col-span-12"} title="My pipeline" icon="bx-filter-alt" subtitle={d.period?.label} action={{ to: "/sales/leads", label: "My leads" }} {...state} empty={!d.pipeline?.stages?.[0]?.count}>
                {() => (
                  <FunnelChart
                    stages={d.pipeline.stages}
                    aside={d.pipeline.lost}
                    formatValue={formatCompactINR}
                    label="My pipeline funnel"
                    summary={d.pipeline.stages.map((s) => `${s.label}: ${s.count}`).join("; ")}
                  />
                )}
              </WidgetCard>
            </PermissionGate>

            <PermissionGate anyOf={FOLLOWUPS}>
              <WidgetCard
                className="lg:col-span-6"
                title="My follow-ups"
                icon="bx-phone-call"
                subtitle={d.followups ? `${d.followups.filter((f) => !f.overdue).length} today · ${d.followups.filter((f) => f.overdue).length} overdue` : undefined}
                action={{ to: followupLink, label: "View all" }}
                {...state}
                skeleton="list"
                empty={!d.followups?.length}
              >
                {() => <FollowupList items={d.followups} showOwner={false} />}
              </WidgetCard>
            </PermissionGate>

            <PermissionGate module="sales" item="leads">
              <WidgetCard className="lg:col-span-6" title="My upcoming events" icon="bx-calendar-event" subtitle="Next 30 days" {...state} skeleton="table" bodyClassName="" empty={!d.upcoming_events?.length}>
                {() => <EventTable rows={d.upcoming_events} />}
              </WidgetCard>
            </PermissionGate>

            <PermissionGate module="hr" item="attendance">
              <WidgetCard
                className="lg:col-span-6"
                title="My attendance this month"
                icon="bx-calendar-check"
                subtitle={d.attendance_month ? formatMonthKey(d.attendance_month.month) : undefined}
                action={{ to: "/hr/attendance/my-attendance", label: "Details" }}
                {...state}
                skeleton="tiles"
                empty={!d.attendance_month?.days?.length}
              >
                {() => (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {SUMMARY_TILES.map((t) => (
                        <CounterTile key={t.key} icon={t.icon} label={t.label} value={formatNumber(d.attendance_month.summary[t.key])} tone={t.tone} />
                      ))}
                    </div>
                    <MonthCalendar month={d.attendance_month} />
                    <div>
                      <h3 className="mb-2 text-sm">Leave balance</h3>
                      <ul className="flex flex-wrap gap-2">
                        {d.attendance_month.leave_balance.map((b) => (
                          <li key={b.code} className="rounded-full bg-primary-soft px-3 py-1 text-xs text-primary" title={b.label}>
                            <span className="font-semibold">{b.code}</span> {b.available}/{b.total}
                            <span className="sr-only"> {b.label} available</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </WidgetCard>
            </PermissionGate>

            <PermissionGate module="sales" item="leads">
              <WidgetCard className="lg:col-span-6" title="My team assignments" icon="bx-group" subtitle="Leads where I am a team member" {...state} skeleton="table" bodyClassName="" empty={!d.assignments?.length}>
                {() => <DashTable columns={assignmentColumns} rows={d.assignments} rowKey={(a) => a.lead_id} caption="My team assignments" />}
              </WidgetCard>
            </PermissionGate>

            <WidgetCard className="lg:col-span-12" title="My recent activity" icon="bx-pulse" {...state} skeleton="list" empty={!d.activity?.length}>
              {() => <ActivityFeed items={d.activity} />}
            </WidgetCard>
          </div>
        </div>
      )}
    </>
  );
}
