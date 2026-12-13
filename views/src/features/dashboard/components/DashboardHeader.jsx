import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import Input, { Select } from "@/components/common/Input";
import { DATA_SOURCE } from "../hooks/useDashboardData";
import { formatTime } from "./formatters";
import { PERIODS, toISODate } from "./period";

/**
 * Page header for every dashboard: title, period filter (+ custom range), compare toggle, refresh, demo badge, last updated.
 * filters: { period, from, to, compare }   onChange(patch)
 * showPeriod=false hides the period controls (the revenue dashboard has its own filter bar).
 * demo: show the "Demo data" badge (defaults to the global DATA_SOURCE; pass isDemo(kind) for a dashboard on the API).
 */
export default function DashboardHeader({ title, subtitle, icon = "bxs-dashboard", filters = {}, onChange, showPeriod = true, demo = DATA_SOURCE === "demo", onRefresh, loading, updatedAt, actions, children }) {
  const setPeriod = (period) => {
    if (period !== "custom") return onChange({ period });
    const today = new Date();
    return onChange({ period, from: filters.from || toISODate(new Date(today.getFullYear(), today.getMonth(), 1)), to: filters.to || toISODate(today) });
  };
  const today = toISODate(new Date());

  return (
    <header className="card card-body space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary-soft text-2xl text-primary" aria-hidden="true">
            <i className={`bx ${icon}`} />
          </span>
          <div className="min-w-0">
            <h1 className="flex flex-wrap items-center gap-2 text-xl">
              {title}
              {demo && (
                <Badge tone="warning">
                  <i className="bx bx-test-tube" aria-hidden="true" /> Demo data
                </Badge>
              )}
            </h1>
            {subtitle && <p className="mt-0.5 text-sm">{subtitle}</p>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {updatedAt && (
            <span className="text-xs" aria-live="polite">
              <i className="bx bx-time-five" aria-hidden="true" /> Updated {formatTime(updatedAt)}
            </span>
          )}
          {actions}
          {onRefresh && (
            <Button variant="outline" size="sm" icon="bx-refresh" loading={loading} onClick={onRefresh} aria-label="Refresh dashboard data">
              Refresh
            </Button>
          )}
        </div>
      </div>

      {showPeriod && (
        <div className="flex flex-wrap items-end gap-3">
          <Select label="Period" className="w-full sm:w-44" value={filters.period ?? "month"} onChange={(e) => setPeriod(e.target.value)} options={PERIODS} />
          {filters.period === "custom" && (
            <>
              <Input label="From" type="date" className="w-[calc(50%-0.375rem)] sm:w-40" max={filters.to || today} value={filters.from ?? ""} onChange={(e) => e.target.value && onChange({ from: e.target.value })} />
              <Input label="To" type="date" className="w-[calc(50%-0.375rem)] sm:w-40" min={filters.from} max={today} value={filters.to ?? ""} onChange={(e) => e.target.value && onChange({ to: e.target.value })} />
            </>
          )}
          <label className="flex min-h-[38px] cursor-pointer items-center gap-2 text-sm select-none">
            <input type="checkbox" className="peer sr-only" role="switch" checked={Boolean(filters.compare)} onChange={(e) => onChange({ compare: e.target.checked })} />
            <span
              className="relative h-5 w-9 rounded-full bg-border transition peer-checked:bg-primary peer-focus-visible:ring-2 peer-focus-visible:ring-primary/30 after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-4"
              aria-hidden="true"
            />
            Compare with previous period
          </label>
        </div>
      )}
      {children}
    </header>
  );
}
