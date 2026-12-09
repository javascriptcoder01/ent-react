import { ChartFigure, ChartTooltip, INK, Legend, barPath, colorAt, niceTicks, useActiveIndex, useChartWidth } from "./chartUtils";

const sum = (values) => values.reduce((s, v) => s + (Number(v) || 0), 0);

/**
 * Column chart (grouped or stacked) or a horizontal bar chart (first series only).
 * data: [{ [xKey]: "Apr", revenue: 100, ... }]
 * series: [{ key, label, color? }]   lines: optional overlay on the same ₹ axis, e.g. a target: [{ key, label, color?, dashed? }]
 */
export default function BarChart({
  data = [],
  series = [],
  xKey = "label",
  height = 240,
  stacked = false,
  horizontal = false,
  lines = [],
  formatValue = (v) => String(v),
  formatAxis,
  formatLabel = (v) => v,
  label,
  summary,
}) {
  const [ref, width] = useChartWidth();
  const { active, setActive, focusProps } = useActiveIndex(data.length);
  const axisFormat = formatAxis ?? formatValue;
  const showLegend = series.length + lines.length > 1;
  const legend = showLegend && (
    <Legend
      className="mt-3"
      items={[
        ...series.map((s, i) => ({ label: s.label, color: colorAt(s, i) })),
        ...lines.map((l, i) => ({ label: l.label, color: l.color ?? colorAt(null, series.length + i), line: true, dashed: l.dashed })),
      ]}
    />
  );

  const tooltipRows = (d) => [
    ...series.map((s, i) => ({ label: s.label, color: colorAt(s, i), value: d[s.key] === null || d[s.key] === undefined ? "—" : formatValue(d[s.key]) })),
    ...(stacked && series.length > 1 ? [{ label: "Total", value: formatValue(sum(series.map((s) => d[s.key]))) }] : []),
    ...lines.map((l, i) => ({ label: l.label, color: l.color ?? colorAt(null, series.length + i), value: d[l.key] === null || d[l.key] === undefined ? "—" : formatValue(d[l.key]) })),
  ];

  if (horizontal) {
    const s = series[0];
    const rowH = 30;
    const h = data.length * rowH + 4;
    const labelW = Math.min(width * 0.4, Math.max(...data.map((d) => String(formatLabel(d[xKey])).length), 4) * 6.6 + 8);
    const valueW = 70;
    const plotW = Math.max(10, width - labelW - valueW);
    const max = Math.max(...data.map((d) => Number(d[s.key]) || 0), 1);
    return (
      <ChartFigure summary={summary ?? label}>
        <div ref={ref} className="relative" onMouseLeave={() => setActive(null)}>
          {width > 0 && (
            <svg width={width} height={h} viewBox={`0 0 ${width} ${h}`} role="img" aria-label={label} className="block outline-none focus-visible:ring-2 focus-visible:ring-primary/30" {...focusProps}>
              {data.map((d, i) => {
                const value = Number(d[s.key]) || 0;
                const w = (value / max) * plotW;
                const y = i * rowH + 8;
                return (
                  <g key={d[xKey]} onMouseEnter={() => setActive(i)}>
                    <rect x="0" y={i * rowH} width={width} height={rowH} fill={active === i ? "#f5f5f9" : "transparent"} />
                    <text x={labelW - 8} y={y + 7} textAnchor="end" dominantBaseline="middle" fontSize="12" fill={INK.heading}>
                      {formatLabel(d[xKey])}
                    </text>
                    <path d={barPath(labelW, y, Math.max(value ? 2 : 0, w), 14, true)} fill={colorAt(s, 0)} />
                    <text x={labelW + w + 6} y={y + 7} dominantBaseline="middle" fontSize="12" fill={INK.text} className="tabular-nums">
                      {formatValue(value)}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
          {active !== null && data[active] && (
            <ChartTooltip x={labelW + ((Number(data[active][s.key]) || 0) / max) * plotW} y={active * rowH + 15} width={width} title={formatLabel(data[active][xKey])} rows={tooltipRows(data[active])} />
          )}
        </div>
      </ChartFigure>
    );
  }

  const m = { top: 10, right: 8, bottom: 24, left: 58 };
  const plotW = Math.max(10, width - m.left - m.right);
  const plotH = height - m.top - m.bottom;
  const n = Math.max(1, data.length);
  const band = plotW / n;
  const peaks = data.map((d) => Math.max(stacked ? sum(series.map((s) => d[s.key])) : Math.max(0, ...series.map((s) => Number(d[s.key]) || 0)), ...lines.map((l) => Number(d[l.key]) || 0)));
  const ticks = niceTicks(Math.max(0, ...peaks));
  const top = ticks[ticks.length - 1] || 1;
  const yOf = (v) => m.top + plotH - (v / top) * plotH;
  const k = series.length;
  const barW = stacked ? Math.min(28, band * 0.6) : Math.max(2, Math.min(24, (band * 0.76 - (k - 1) * 2) / k));
  const groupW = stacked ? barW : k * barW + (k - 1) * 2;
  const labelEvery = Math.max(1, Math.ceil((n * 34) / plotW));
  const cx = (i) => m.left + band * i + band / 2;

  return (
    <ChartFigure summary={summary ?? label} legend={legend}>
      <div ref={ref} className="relative" onMouseLeave={() => setActive(null)}>
        {width > 0 && (
          <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="block outline-none focus-visible:ring-2 focus-visible:ring-primary/30" {...focusProps}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={m.left} x2={width - m.right} y1={yOf(t)} y2={yOf(t)} stroke={t === 0 ? INK.axis : INK.grid} />
                <text x={m.left - 8} y={yOf(t)} textAnchor="end" dominantBaseline="middle" fontSize="11" fill={INK.text} className="tabular-nums">
                  {axisFormat(t)}
                </text>
              </g>
            ))}
            {data.map((d, i) => {
              const x0 = cx(i) - groupW / 2;
              let cumulative = 0;
              const topIndex = stacked ? series.map((s) => Number(d[s.key]) || 0).findLastIndex((v) => v > 0) : -1;
              return (
                <g key={d[xKey] ?? i} onMouseEnter={() => setActive(i)}>
                  <rect x={m.left + band * i} y={m.top} width={band} height={plotH} fill={active === i ? "#f5f5f9" : "transparent"} />
                  {series.map((s, si) => {
                    const raw = d[s.key];
                    if (raw === null || raw === undefined) return null;
                    const value = Number(raw) || 0;
                    if (stacked) {
                      const y1 = yOf(cumulative + value);
                      const y0 = yOf(cumulative);
                      cumulative += value;
                      const gap = si > 0 ? 2 : 0;
                      const h = y0 - y1 - gap;
                      if (h <= 0) return null;
                      return <path key={s.key} d={si === topIndex ? barPath(x0, y1, barW, h) : `M${x0},${y1}h${barW}v${h}h${-barW}Z`} fill={colorAt(s, si)} />;
                    }
                    const h = yOf(0) - yOf(value);
                    return <path key={s.key} d={barPath(x0 + si * (barW + 2), yOf(value), barW, Math.max(value ? 1 : 0, h))} fill={colorAt(s, si)} />;
                  })}
                  {i % labelEvery === 0 && (
                    <text x={cx(i)} y={height - 6} textAnchor="middle" fontSize="11" fill={INK.text}>
                      {formatLabel(d[xKey])}
                    </text>
                  )}
                </g>
              );
            })}
            {lines.map((l, li) => {
              const color = l.color ?? colorAt(null, series.length + li);
              const segments = [];
              let current = [];
              data.forEach((d, i) => {
                if (d[l.key] === null || d[l.key] === undefined) {
                  if (current.length) segments.push(current);
                  current = [];
                } else current.push(`${cx(i)},${yOf(Number(d[l.key]))}`);
              });
              if (current.length) segments.push(current);
              return (
                <g key={l.key} pointerEvents="none">
                  {segments.map((points) => (
                    <polyline key={points[0]} points={points.join(" ")} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={l.dashed ? "5 4" : undefined} />
                  ))}
                  {active !== null && data[active]?.[l.key] !== null && data[active]?.[l.key] !== undefined && (
                    <circle cx={cx(active)} cy={yOf(Number(data[active][l.key]))} r="4" fill={color} stroke={INK.surface} strokeWidth="2" />
                  )}
                </g>
              );
            })}
          </svg>
        )}
        {active !== null && data[active] && <ChartTooltip x={cx(active)} y={m.top + plotH / 2} width={width} title={formatLabel(data[active][xKey])} rows={tooltipRows(data[active])} />}
      </div>
    </ChartFigure>
  );
}
