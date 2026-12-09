import { Link } from "react-router-dom";
import Sparkline from "./charts/Sparkline";
import { Skeleton } from "./WidgetCard";
import { formatByUnit, formatPercent, percentChange } from "./formatters";

/**
 * kpi: { label, icon, value, previous, unit, total?, sub?, trend?, href?, delta_tone? }
 * delta_tone: "normal" (up = good), "inverse" (up = bad, e.g. outstanding), "neutral" (no good / bad colour)
 */
export default function KpiCard({ kpi, loading, compare = true, previousLabel }) {
  if (loading || !kpi)
    return (
      <div className="card card-body space-y-3" aria-hidden="true">
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-7 w-2/3" />
        <Skeleton className="h-3 w-1/3" />
      </div>
    );

  const { label, icon, value, previous, unit, total, sub, trend = [], href, delta_tone: tone = "normal" } = kpi;
  const delta = compare ? percentChange(value, previous) : null;
  const up = delta !== null && delta > 0;
  const down = delta !== null && delta < 0;
  const good = tone === "inverse" ? down : up;
  const bad = tone === "inverse" ? up : down;
  const deltaClass = tone === "neutral" || (!good && !bad) ? "text-text" : good ? "text-success" : "text-danger";
  const shown = formatByUnit(value, unit);

  return (
    <article className="card card-body flex min-w-0 flex-col gap-2">
      <div className="flex items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary-soft text-xl text-primary" aria-hidden="true">
          <i className={`bx ${icon}`} />
        </span>
        <h3 className="min-w-0 text-sm font-medium text-text">{label}</h3>
      </div>
      <div className="flex items-end justify-between gap-3">
        <p className="text-2xl font-semibold text-heading">
          {shown}
          {total !== undefined && <span className="text-base font-medium text-text"> / {formatByUnit(total, unit)}</span>}
        </p>
        <Sparkline data={trend} label={`${label} trend`} formatValue={(v) => formatByUnit(v, unit)} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
        <span className="flex flex-wrap items-center gap-x-2">
          {delta !== null && (
            <span className={`font-medium ${deltaClass}`}>
              <span aria-hidden="true">{up ? "▲" : down ? "▼" : "■"}</span>{" "}
              <span className="sr-only">{up ? "Up" : down ? "Down" : "No change"} </span>
              {formatPercent(Math.abs(delta))}
              <span className="font-normal text-text"> vs {previousLabel ?? "previous period"}</span>
            </span>
          )}
          {compare && delta === null && previous !== null && previous !== undefined && <span>Previous: {formatByUnit(previous, unit)}</span>}
          {sub && <span>{sub}</span>}
        </span>
        {href && (
          <Link to={href} className="font-medium whitespace-nowrap text-primary hover:underline" aria-label={`${label} details`}>
            Details <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>
    </article>
  );
}
