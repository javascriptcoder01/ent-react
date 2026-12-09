import { useState } from "react";
import { ChartFigure, ChartTooltip, PALETTE } from "./chartUtils";
import { formatNumber, formatPercent } from "../formatters";

const pct = (part, whole) => (whole ? (part / whole) * 100 : 0);

/**
 * Funnel: stage counts with the conversion % between stages. Single hue (stage names carry identity).
 * stages: [{ key, label, count, value }]   aside: { label, count, value } (e.g. Closed Lost) shown under the funnel
 */
export default function FunnelChart({ stages = [], aside, formatValue = (v) => String(v), label, summary, color = PALETTE[0] }) {
  const [active, setActive] = useState(null);
  const max = Math.max(1, ...stages.map((s) => s.count));
  const first = stages[0]?.count ?? 0;

  return (
    <ChartFigure summary={summary ?? label}>
      <ol aria-label={label} className="relative space-y-1" onMouseLeave={() => setActive(null)}>
        {stages.map((s, i) => {
          const width = Math.max(s.count ? 3 : 0, pct(s.count, max));
          return (
            <li key={s.key}>
              {i > 0 && (
                <p className="flex items-center justify-center gap-1 py-0.5 text-xs">
                  <i className="bx bx-down-arrow-alt" aria-hidden="true" />
                  <span>{formatPercent(pct(s.count, stages[i - 1].count))} conversion</span>
                </p>
              )}
              <div
                className={`relative grid grid-cols-[minmax(6.5rem,9rem)_1fr] items-center gap-3 rounded px-1 py-1 outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${active === i ? "bg-body" : ""}`}
                tabIndex={0}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-heading">{s.label}</p>
                  <p className="truncate text-xs tabular-nums">
                    {formatNumber(s.count)} · {formatValue(s.value)}
                  </p>
                </div>
                <div className="flex h-6 items-center justify-center">
                  <div className="h-5 rounded" style={{ width: `${width}%`, background: color, opacity: 1 - i * 0.14 }} />
                </div>
                {active === i && (
                  <ChartTooltip
                    x={180}
                    y={18}
                    width={260}
                    title={s.label}
                    rows={[
                      { label: "Leads", value: formatNumber(s.count) },
                      { label: "Value", value: formatValue(s.value) },
                      ...(i > 0 ? [{ label: "From previous", value: formatPercent(pct(s.count, stages[i - 1].count)) }] : []),
                      ...(i > 0 ? [{ label: "From first stage", value: formatPercent(pct(s.count, first)) }] : []),
                    ]}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {aside && (
        <div className="mt-3 flex items-center gap-3 rounded-md border border-dashed border-border px-3 py-2 text-xs">
          <i className="bx bx-x-circle text-lg text-danger" aria-hidden="true" />
          <span className="font-medium text-heading">{aside.label}</span>
          <span className="tabular-nums">
            {formatNumber(aside.count)} leads · {formatValue(aside.value)}
          </span>
        </div>
      )}
    </ChartFigure>
  );
}
