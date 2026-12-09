import { ChartFigure, ChartTooltip, INK, colorAt, useActiveIndex } from "./chartUtils";
import { formatPercent } from "../formatters";

/**
 * Donut with the total in the centre and a legend (label, value, share).
 * data: [{ key, label, value, color? }] — keep it to 8 slices or fewer (fold the rest into "Other").
 */
export default function DonutChart({ data = [], size = 180, formatValue = (v) => String(v), centerLabel = "Total", label, summary }) {
  const { active, setActive, focusProps } = useActiveIndex(data.length);
  const total = data.reduce((s, d) => s + (Number(d.value) || 0), 0);
  const c = size / 2;
  const R = c - 2;
  const r = R * 0.62;
  const point = (radius, angle) => [c + radius * Math.cos(angle), c + radius * Math.sin(angle)];

  const arcPath = (a0, a1) => {
    if (a1 - a0 >= Math.PI * 2 - 1e-6) return `${arcPath(a0, a0 + Math.PI)} ${arcPath(a0 + Math.PI, a1 - 1e-6)}`;
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const [x0, y0] = point(R, a0);
    const [x1, y1] = point(R, a1);
    const [x2, y2] = point(r, a1);
    const [x3, y3] = point(r, a0);
    return `M${x0},${y0}A${R},${R} 0 ${large} 1 ${x1},${y1}L${x2},${y2}A${r},${r} 0 ${large} 0 ${x3},${y3}Z`;
  };

  let angle = -Math.PI / 2;
  const slices = data.map((d, i) => {
    const value = Number(d.value) || 0;
    const a0 = angle;
    const a1 = angle + (total ? (value / total) * Math.PI * 2 : 0);
    angle = a1;
    return { ...d, value, a0, a1, color: colorAt(d, i), share: total ? (value / total) * 100 : 0 };
  });
  const hovered = active !== null ? slices[active] : null;
  const mid = hovered ? (hovered.a0 + hovered.a1) / 2 : 0;
  const [tx, ty] = hovered ? point((R + r) / 2, mid) : [null, null];

  return (
    <ChartFigure summary={summary ?? label}>
      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
        <div className="relative shrink-0" style={{ width: size, height: size }} onMouseLeave={() => setActive(null)}>
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} className="block rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary/30" {...focusProps}>
            {slices.map((s, i) =>
              s.value > 0 ? (
                <path
                  key={s.key}
                  d={arcPath(s.a0, s.a1)}
                  fill={s.color}
                  stroke={INK.surface}
                  strokeWidth="2"
                  opacity={active === null || active === i ? 1 : 0.45}
                  onMouseEnter={() => setActive(i)}
                />
              ) : null,
            )}
            <text x={c} y={c - 8} textAnchor="middle" fontSize="11" fill={INK.text}>
              {centerLabel}
            </text>
            <text x={c} y={c + 12} textAnchor="middle" fontSize="18" fontWeight="600" fill={INK.heading}>
              {formatValue(total)}
            </text>
          </svg>
          {hovered && <ChartTooltip x={tx} y={ty} width={size} title={hovered.label} rows={[{ label: "Value", value: formatValue(hovered.value) }, { label: "Share", value: formatPercent(hovered.share) }]} />}
        </div>
        <ul className="w-full min-w-0 flex-1 space-y-1.5 text-xs">
          {slices.map((s, i) => (
            <li
              key={s.key}
              className={`flex items-center gap-2 rounded px-1.5 py-0.5 ${active === i ? "bg-body" : ""}`}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
            >
              <span className="inline-block size-2.5 shrink-0 rounded-sm" style={{ background: s.color }} aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">{s.label}</span>
              <span className="font-medium text-heading tabular-nums">{formatValue(s.value)}</span>
              <span className="w-11 text-right tabular-nums">{formatPercent(s.share, 0)}</span>
            </li>
          ))}
        </ul>
      </div>
    </ChartFigure>
  );
}
