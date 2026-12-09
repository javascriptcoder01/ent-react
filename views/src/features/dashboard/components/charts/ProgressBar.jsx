import { useState } from "react";
import { Legend, colorAt } from "./chartUtils";
import { formatPercent } from "../formatters";

/**
 * Segmented bar: one whole split into parts (widths proportional, 2px gaps, zero parts draw nothing).
 * segments: [{ key, label, value, color? }]   total: the whole (defaults to the sum; a bigger total leaves a grey track)
 * legend: true shows names + values under the bar
 */
export default function ProgressBar({ segments = [], total, size = "thin", legend = true, formatValue = (v) => String(v), label }) {
  const [active, setActive] = useState(null);
  const sum = segments.reduce((s, seg) => s + (Number(seg.value) || 0), 0);
  const whole = Math.max(total ?? sum, sum, 0);
  let start = 0;
  const parts = segments.map((seg, i) => {
    const share = whole ? ((Number(seg.value) || 0) / whole) * 100 : 0;
    const part = { ...seg, color: colorAt(seg, i), share, start };
    start += share;
    return part;
  });
  const visible = parts.filter((p) => p.share > 0);
  const height = size === "tall" ? "h-5" : "h-2";
  const description = `${label ? `${label}: ` : ""}${parts.map((p) => `${p.label} ${formatValue(p.value)} (${formatPercent(p.share)})`).join(", ")}`;
  const hovered = active !== null ? parts[active] : null;

  return (
    <div className="min-w-0">
      <div className="relative" onMouseLeave={() => setActive(null)}>
        <div className={`flex w-full gap-0.5 overflow-hidden rounded-full bg-body ${height}`} role="img" aria-label={description}>
          {visible.map((p) => (
            <div
              key={p.key}
              className={`${height} shrink-0 ${hovered?.key === p.key ? "brightness-90" : ""}`}
              style={{ width: `calc(${p.share}% - 2px)`, minWidth: 2, background: p.color }}
              onMouseEnter={() => setActive(parts.indexOf(p))}
            />
          ))}
        </div>
        {hovered && (
          <div
            role="presentation"
            className="pointer-events-none absolute bottom-full z-10 mb-2 rounded-md border border-border bg-surface px-3 py-1.5 text-xs whitespace-nowrap shadow-card"
            style={{ left: `${Math.min(80, Math.max(0, hovered.start + hovered.share / 2 - 10))}%` }}
          >
            <span className="font-semibold text-heading">{hovered.label}</span> · {formatValue(hovered.value)} · {formatPercent(hovered.share)}
          </div>
        )}
      </div>
      {legend && <Legend className="mt-2" items={parts.map((p) => ({ label: p.label, color: p.color, value: formatValue(p.value) }))} />}
    </div>
  );
}
