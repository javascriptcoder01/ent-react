import { useState } from "react";
import { Link } from "react-router-dom";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import FilterBar from "@/components/common/FilterBar";
import { Select } from "@/components/common/Input";
import EmptyState from "@/components/feedback/EmptyState";
import { selectUser } from "@/features/auth/authSelectors";
import { useAppSelector } from "@/hooks/useAppSelector";
import { CLIENT_TYPES, EVENT_TYPES } from "@/utils/constants";
import { downloadCsv } from "@/utils/formatters";
import BarChart from "../components/charts/BarChart";
import DonutChart from "../components/charts/DonutChart";
import LineChart from "../components/charts/LineChart";
import { INK } from "../components/charts/chartUtils";
import DashTable from "../components/DashTable";
import DashboardHeader from "../components/DashboardHeader";
import KpiCard from "../components/KpiCard";
import { usePermissions } from "../components/PermissionGate";
import WidgetCard, { RetryState } from "../components/WidgetCard";
import { eventLabel } from "../components/lists";
import { formatAxisINR, formatCompactINR, formatDate, formatINR, formatMonthKey, formatNumber, formatPercent } from "../components/formatters";
import { FY_MONTHS, fyLabel, fyStartYear } from "../components/period";
import { isDemo, useDashboardData } from "../hooks/useDashboardData";

const CURRENT_FY = String(fyStartYear(new Date()));
const EMPTY_FILTERS = { fy: CURRENT_FY, quarter: "", month: "", salesperson: "", event_type: "", client_type: "" };
const QUARTERS = [1, 2, 3, 4].map((q) => ({ value: String(q), label: `Q${q} (${FY_MONTHS[(q - 1) * 3]}–${FY_MONTHS[(q - 1) * 3 + 2]})` }));
const CLIENT_TYPE_SERIES = [
  { key: "individual", label: "Individual" },
  { key: "corporate", label: "Corporate" },
  { key: "key_account", label: "Key Account" },
];
const DEMO = isDemo("revenue");
const STAGE_NOTE = "Weighted forecast = open pipeline × chance of winning (New 10%, In Progress 30%, Follow-Up 50%).";

function ViewToggle({ value, onChange, options }) {
  return (
    <div className="inline-flex rounded-md border border-border p-0.5" role="group" aria-label="Chart view">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded px-2.5 py-1 text-xs font-medium ${value === o.value ? "bg-primary text-white" : "hover:bg-body"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// own = a salesperson's own data: no team table, no owner columns
function exportCsv(d, own, userName) {
  const section = (title, header, rows) => [[title], header, ...rows, []];
  const ownerHeader = own ? [] : ["Owner"];
  const owner = (r) => (own ? [] : [r.owner]);
  const rows = [
    [`Scope: ${d.period.scope_label}`],
    [own ? `Only the data of ${userName}` : "All salespeople"],
    [DEMO ? "DEMO DATA – not real figures" : ""],
    [],
    ...section("Summary", ["Metric", "Value", "Previous period"], d.kpis.map((k) => [k.label, k.value, k.previous ?? ""])),
    ...(own ? [] : section("Revenue by salesperson", ["Salesperson", "Deals", "Revenue (INR)", "Average deal (INR)", "% of total"], d.by_salesperson.map((r) => [r.name, r.deals, r.revenue, r.avg_deal, r.share]))),
    ...section("Top 10 clients by revenue", ["Client", "Client type", "City", "Deals", "Revenue (INR)"], d.top_clients.map((r) => [r.client, r.client_type, r.city, r.deals, r.revenue])),
    ...section("Recent won deals", ["Lead", "Client", "Event type", "Value (INR)", "Won on", ...ownerHeader], d.recent_won.map((r) => [r.lead_id, r.client, eventLabel(r.event_type), r.value, formatDate(r.won_on), ...owner(r)])),
    ...section("Pending quotations", ["Lead", "Client", "Value (INR)", "Quoted on", "Age (days)", ...ownerHeader], d.pending_quotations.rows.map((r) => [r.lead_id, r.client, r.value, formatDate(r.quoted_on), r.age_days, ...owner(r)])),
    ...(d.features?.invoices === false ? [] : section("Overdue invoices", ["Invoice no", "Client", "Amount (INR)", "Due date", "Days overdue"], d.overdue_invoices.rows.map((r) => [r.invoice_no, r.client, r.amount, formatDate(r.due_date), r.days_overdue]))),
  ];
  const name = `${own ? "my-revenue" : "revenue-dashboard"}-${d.period.label.replace(/\s+/g, "")}${DEMO ? "-demo" : ""}.csv`;
  downloadCsv(name, [`TrVMe ${own ? "My Revenue" : "Revenue Dashboard"} – ${d.period.label}`], rows);
}

export default function RevenueDashboardPage() {
  const { has } = usePermissions();
  const user = useAppSelector(selectUser);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [view, setView] = useState("monthly");
  // Role-based scope: admin sees every salesperson; anyone else sees only their own data (the API enforces this too)
  const isAdmin = has("admin", "dashboard");
  const canView = isAdmin || has("sales", "revenue");
  const own = !isAdmin;
  const userName = user?.name || user?.username || "you";
  const request = own ? { ...filters, salesperson: "", scope: "own" } : { ...filters, scope: "all" };
  const { data, loading, error, refresh, updatedAt } = useDashboardData("revenue", request);

  if (!canView)
    return (
      <section className="card">
        <EmptyState icon="bx-lock-alt" message="You do not have permission to view the Revenue Dashboard." />
        <p className="pb-8 text-center">
          <Link to="/dashboard" className="btn btn-primary">
            <i className="bx bx-home" aria-hidden="true" /> My dashboard
          </Link>
        </p>
      </section>
    );

  const set = (patch) => setFilters((f) => ({ ...f, ...patch }));
  const field = (name) => ({ value: filters[name], onChange: (e) => set({ [name]: e.target.value }) });
  const setQuarter = (quarter) => {
    const inQuarter = !quarter || filters.month === "" || Math.floor(Number(filters.month) / 3) + 1 === Number(quarter);
    set({ quarter, month: inQuarter ? filters.month : "" });
  };
  const monthOptions = FY_MONTHS.map((label, i) => ({ value: String(i), label: `${label} ${Number(filters.fy) + (i >= 9 ? 1 : 0)}` })).filter(
    (_, i) => !filters.quarter || Math.floor(i / 3) + 1 === Number(filters.quarter),
  );
  const filtered = Object.entries(filters).some(([k, v]) => v !== EMPTY_FILTERS[k]);

  const initial = loading && !data;
  const state = { loading: initial, error, onRetry: refresh };
  const d = data ?? {};
  // What the data source can show: the API has no invoice / payment / target tables yet (features.* = false)
  const tracksInvoices = d.features ? d.features.invoices !== false : DEMO;
  const tracksTargets = d.features ? d.features.targets !== false : DEMO;
  const hasTarget = d.monthly?.some((m) => m.target !== null);
  let runRevenue = 0;
  let runTarget = 0;
  const cumulative = (d.monthly ?? []).map((m) => {
    runTarget += m.target ?? 0;
    if (m.revenue !== null) runRevenue += m.revenue;
    return { month: m.month, revenue: m.revenue === null ? null : runRevenue, target: hasTarget ? runTarget : null };
  });
  const fyBooked = (d.monthly ?? []).reduce((s, m) => s + (m.revenue ?? 0), 0);
  const fyTarget = (d.monthly ?? []).reduce((s, m) => s + (m.target ?? 0), 0);

  const money = (key) => ({ key, align: "right", sortable: true, render: (r) => formatCompactINR(r[key]) });
  const salespersonColumns = [
    { key: "name", header: "Salesperson", sortable: true, render: (r) => <span className="font-medium whitespace-nowrap text-heading">{r.name}</span> },
    { key: "deals", header: "Deals", align: "right", sortable: true },
    { ...money("revenue"), header: "Revenue" },
    { ...money("avg_deal"), header: "Avg deal" },
    { key: "share", header: "% of total", align: "right", sortable: true, render: (r) => formatPercent(r.share) },
  ];
  const clientColumns = [
    { key: "client", header: "Client", render: (r) => <span className="font-medium whitespace-nowrap text-heading">{r.client}</span> },
    { key: "client_type", header: "Type", render: (r) => CLIENT_TYPES.find((t) => t.value === r.client_type)?.label ?? r.client_type },
    { key: "city", header: "City" },
    { key: "deals", header: "Deals", align: "right" },
    { key: "revenue", header: "Revenue", align: "right", render: (r) => formatCompactINR(r.revenue) },
  ];
  const wonColumns = [
    { key: "lead_id", header: "Lead", render: (r) => `#${r.lead_id}` },
    { key: "client", header: "Client", render: (r) => <span className="font-medium whitespace-nowrap text-heading">{r.client}</span> },
    { key: "event_type", header: "Event", render: (r) => eventLabel(r.event_type) },
    { key: "value", header: "Value", align: "right", render: (r) => formatCompactINR(r.value) },
    { key: "won_on", header: "Won on", render: (r) => <span className="whitespace-nowrap">{formatDate(r.won_on)}</span> },
    ...(own ? [] : [{ key: "owner", header: "Owner", render: (r) => <span className="whitespace-nowrap">{r.owner}</span> }]),
  ];
  const quoteColumns = [
    { key: "client", header: "Client", render: (r) => <span className="font-medium whitespace-nowrap text-heading">{r.client}</span> },
    { key: "value", header: "Value", align: "right", sortable: true, render: (r) => formatCompactINR(r.value) },
    { key: "age_days", header: "Age", align: "right", sortable: true, render: (r) => `${r.age_days} days` },
    ...(own ? [] : [{ key: "owner", header: "Owner", render: (r) => <span className="whitespace-nowrap">{r.owner}</span> }]),
  ];
  const invoiceColumns = [
    { key: "invoice_no", header: "Invoice no", render: (r) => <span className="whitespace-nowrap">{r.invoice_no}</span> },
    { key: "client", header: "Client", render: (r) => <span className="font-medium whitespace-nowrap text-heading">{r.client}</span> },
    { key: "amount", header: "Amount", align: "right", sortable: true, render: (r) => formatINR(r.amount) },
    {
      key: "days_overdue",
      header: "Overdue",
      align: "right",
      sortable: true,
      render: (r) => (
        <span className="whitespace-nowrap">
          <Badge tone={r.days_overdue > 30 ? "danger" : "warning"}>
            {r.days_overdue > 30 && <i className="bx bx-error" aria-hidden="true" />} {r.days_overdue} days
          </Badge>
        </span>
      ),
    },
  ];

  return (
    <>
      <DashboardHeader
        title={own ? "My Revenue" : "Revenue Dashboard"}
        icon="bx-rupee"
        subtitle={`${own ? `Your data only (${userName}) · ` : ""}${d.period ? `${d.period.scope_label} · compared with ${d.period.previous_label}` : fyLabel(filters.fy)}`}
        showPeriod={false}
        demo={DEMO}
        onRefresh={refresh}
        loading={loading}
        updatedAt={updatedAt}
        actions={
          <Button variant="success" size="sm" icon="bx-export" disabled={!data || Boolean(error)} onClick={() => exportCsv(d, own, userName)} aria-label="Export the dashboard tables as CSV">
            Export
          </Button>
        }
      />

      <section className="card" aria-label="Revenue filters">
        <FilterBar>
          <Select label="Financial year" options={d.options?.fiscal_years ?? [{ value: CURRENT_FY, label: fyLabel(CURRENT_FY) }]} value={filters.fy} onChange={(e) => set({ fy: e.target.value, quarter: "", month: "" })} />
          <Select label="Quarter" placeholder="Whole year" options={QUARTERS} value={filters.quarter} onChange={(e) => setQuarter(e.target.value)} />
          <Select label="Month" placeholder={filters.quarter ? "Whole quarter" : "All months"} options={monthOptions} {...field("month")} />
          {!own && <Select label="Salesperson" placeholder="All salespeople" options={d.options?.salespeople ?? []} {...field("salesperson")} />}
          <Select label="Event type" placeholder="All event types" options={EVENT_TYPES} {...field("event_type")} />
          <Select label="Client type" placeholder="All client types" options={CLIENT_TYPES} {...field("client_type")} />
        </FilterBar>
        {filtered && (
          <div className="flex justify-end px-5 py-2">
            <Button variant="outline" size="sm" icon="bx-reset" onClick={() => setFilters(EMPTY_FILTERS)} aria-label="Reset all revenue filters">
              Reset filters
            </Button>
          </div>
        )}
      </section>

      <div className={`space-y-6 transition-opacity ${loading && data ? "opacity-60" : ""}`}>
        {error ? (
          <section className="card card-body">
            <RetryState message={error} onRetry={refresh} />
          </section>
        ) : !initial && !d.kpis?.length ? (
          <section className="card">
            <EmptyState message="No data available yet." />
          </section>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {(initial ? Array.from({ length: 6 }, (_, i) => ({ key: i })) : d.kpis).map((kpi) => (
              <KpiCard key={kpi.key} kpi={initial ? null : kpi} loading={initial} previousLabel="previous period" />
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* b) revenue vs target */}
          <WidgetCard
            className="lg:col-span-12"
            title={tracksTargets ? "Revenue vs target" : "Booked revenue by month"}
            icon="bx-bar-chart-alt-2"
            subtitle={
              d.monthly
                ? `${d.period.label} · booked ${formatCompactINR(fyBooked)}${hasTarget ? ` of ${formatCompactINR(fyTarget)} target (${formatPercent(fyTarget ? (fyBooked / fyTarget) * 100 : 0)})` : tracksTargets ? " · target hidden for event / client type filters" : ""}`
                : undefined
            }
            actions={
              <ViewToggle
                value={view}
                onChange={setView}
                options={[
                  { value: "monthly", label: "Monthly" },
                  { value: "cumulative", label: "Cumulative" },
                ]}
              />
            }
            {...state}
            empty={!d.monthly?.some((m) => m.revenue)}
          >
            {() =>
              view === "monthly" ? (
                <BarChart
                  data={d.monthly}
                  xKey="month"
                  formatLabel={(m) => formatMonthKey(m, false)}
                  series={[{ key: "revenue", label: "Booked revenue" }]}
                  lines={hasTarget ? [{ key: "target", label: "Target", color: INK.heading, dashed: true }] : []}
                  formatValue={formatCompactINR}
                  formatAxis={formatAxisINR}
                  height={260}
                  label="Booked revenue by month with target"
                  summary={d.monthly.map((m) => `${formatMonthKey(m.month)}: ${m.revenue === null ? "not reached" : formatCompactINR(m.revenue)}${m.target !== null ? ` of ${formatCompactINR(m.target)}` : ""}`).join("; ")}
                />
              ) : (
                <LineChart
                  data={cumulative}
                  xKey="month"
                  formatLabel={(m) => formatMonthKey(m, false)}
                  series={[{ key: "revenue", label: "Cumulative revenue" }, ...(hasTarget ? [{ key: "target", label: "Cumulative target", color: INK.heading, dashed: true }] : [])]}
                  area
                  formatValue={formatCompactINR}
                  formatAxis={formatAxisINR}
                  height={260}
                  label="Cumulative revenue against cumulative target"
                  summary={`By the last month with data: ${formatCompactINR(fyBooked)} booked${hasTarget ? ` against ${formatCompactINR(fyTarget)} full-year target` : ""}.`}
                />
              )
            }
          </WidgetCard>

          {/* c) event type + client type */}
          <WidgetCard className="lg:col-span-6" title="Revenue by event type" icon="bx-pie-chart-alt-2" subtitle={d.period?.scope_label} {...state} empty={!d.by_event_type?.some((e) => e.value)}>
            {() => (
              <DonutChart
                data={d.by_event_type.filter((e) => e.value)}
                formatValue={formatCompactINR}
                centerLabel="Booked"
                label="Revenue by event type"
                summary={d.by_event_type.map((e) => `${e.label}: ${formatCompactINR(e.value)}`).join(", ")}
              />
            )}
          </WidgetCard>

          <WidgetCard className="lg:col-span-6" title="Revenue by client type" icon="bx-layer" subtitle={`${d.period?.label ?? ""} · by quarter`} {...state} empty={!d.by_client_type?.some((q) => q.individual + q.corporate + q.key_account)}>
            {() => (
              <BarChart
                stacked
                data={d.by_client_type}
                xKey="quarter"
                series={CLIENT_TYPE_SERIES}
                formatValue={formatCompactINR}
                formatAxis={formatAxisINR}
                label="Revenue by client type per quarter"
                summary={d.by_client_type.map((q) => `${q.quarter}: individual ${formatCompactINR(q.individual)}, corporate ${formatCompactINR(q.corporate)}, key account ${formatCompactINR(q.key_account)}`).join("; ")}
              />
            )}
          </WidgetCard>

          {/* d) salesperson — admin only */}
          {!own && (
          <WidgetCard className="lg:col-span-12" title="Revenue by salesperson" icon="bx-user-voice" subtitle={d.period?.scope_label} {...state} empty={!d.by_salesperson?.some((r) => r.revenue)}>
            {() => (
              <div className="grid gap-6 2xl:grid-cols-2">
                <BarChart
                  horizontal
                  data={d.by_salesperson.filter((r) => r.revenue)}
                  xKey="name"
                  series={[{ key: "revenue", label: "Revenue" }]}
                  formatValue={formatCompactINR}
                  label="Revenue by salesperson"
                  summary={d.by_salesperson.map((r) => `${r.name}: ${formatCompactINR(r.revenue)}`).join(", ")}
                />
                <div className="-mx-5 min-w-0 2xl:mx-0">
                  <DashTable columns={salespersonColumns} rows={d.by_salesperson} rowKey={(r) => r.user_id} initialSort={{ key: "revenue", dir: "desc" }} caption="Revenue by salesperson" />
                </div>
              </div>
            )}
          </WidgetCard>
          )}

          {/* e) pipeline */}
          <WidgetCard className={tracksInvoices ? "lg:col-span-6" : "lg:col-span-12"} title="Pipeline value by stage" icon="bx-filter-alt" subtitle={d.pipeline ? `Weighted forecast ${formatCompactINR(d.pipeline.weighted_forecast)}` : undefined} {...state} empty={!d.pipeline?.stages?.some((s) => s.value)}>
            {() => (
              <>
                <BarChart
                  horizontal
                  data={d.pipeline.stages}
                  series={[{ key: "value", label: "Value" }]}
                  formatValue={formatCompactINR}
                  label="Pipeline value by stage"
                  summary={d.pipeline.stages.map((s) => `${s.label}: ${s.count} leads, ${formatCompactINR(s.value)}`).join("; ")}
                />
                <p className="mt-3 rounded-md bg-body px-3 py-2 text-xs">
                  <i className="bx bx-info-circle" aria-hidden="true" /> {STAGE_NOTE} Closed Won = booked in the selected period.
                </p>
              </>
            )}
          </WidgetCard>

          {/* f) collections vs invoiced — only when invoices are tracked */}
          {tracksInvoices && (
          <WidgetCard className="lg:col-span-6" title="Collections vs invoiced" icon="bx-transfer" subtitle={d.period?.label} {...state} empty={!d.monthly?.some((m) => m.invoiced || m.collected)}>
            {() => (
              <BarChart
                data={d.monthly}
                xKey="month"
                formatLabel={(m) => formatMonthKey(m, false)}
                series={[
                  { key: "invoiced", label: "Invoiced" },
                  { key: "collected", label: "Collected" },
                ]}
                formatValue={formatCompactINR}
                formatAxis={formatAxisINR}
                label="Invoiced and collected amounts by month"
                summary={d.monthly
                  .filter((m) => m.invoiced !== null)
                  .map((m) => `${formatMonthKey(m.month)}: invoiced ${formatCompactINR(m.invoiced)}, collected ${formatCompactINR(m.collected)}`)
                  .join("; ")}
              />
            )}
          </WidgetCard>
          )}

          {/* g) tables */}
          <WidgetCard className="lg:col-span-6" title="Top 10 clients by revenue" icon="bx-crown" subtitle={d.period?.scope_label} {...state} skeleton="table" bodyClassName="" empty={!d.top_clients?.length}>
            {() => <DashTable columns={clientColumns} rows={d.top_clients} rowKey={(r) => r.client_id} caption="Top 10 clients by revenue" />}
          </WidgetCard>

          <WidgetCard className="lg:col-span-6" title="Recent won deals" icon="bx-trophy" {...state} skeleton="table" bodyClassName="" empty={!d.recent_won?.length}>
            {() => <DashTable columns={wonColumns} rows={d.recent_won} rowKey={(r) => r.lead_id} caption="Recent won deals" />}
          </WidgetCard>

          <WidgetCard
            className={tracksInvoices ? "lg:col-span-6" : "lg:col-span-12"}
            title="Pending quotations"
            icon="bx-file"
            subtitle={d.pending_quotations ? `${formatNumber(d.pending_quotations.count)} open · ${formatCompactINR(d.pending_quotations.total)} · oldest first` : undefined}
            action={{ to: "/sales/leads", label: "Leads" }}
            {...state}
            skeleton="table"
            bodyClassName=""
            empty={!d.pending_quotations?.rows?.length}
          >
            {() => <DashTable columns={quoteColumns} rows={d.pending_quotations.rows} rowKey={(r) => r.lead_id} caption="Pending quotations" />}
          </WidgetCard>

          {tracksInvoices && (
          <WidgetCard
            className="lg:col-span-6"
            title="Overdue invoices"
            icon="bx-error-circle"
            subtitle={d.overdue_invoices ? `${formatNumber(d.overdue_invoices.count)} invoices · ${formatCompactINR(d.overdue_invoices.total)} · red after 30 days` : undefined}
            {...state}
            skeleton="table"
            bodyClassName=""
            empty={!d.overdue_invoices?.rows?.length}
            emptyText="No overdue invoices."
          >
            {() => <DashTable columns={invoiceColumns} rows={d.overdue_invoices.rows} rowKey={(r) => r.invoice_no} initialSort={{ key: "days_overdue", dir: "desc" }} caption="Overdue invoices" />}
          </WidgetCard>
          )}
        </div>
      </div>
    </>
  );
}
