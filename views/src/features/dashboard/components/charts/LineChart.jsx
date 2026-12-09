import { ChartFigure, ChartTooltip, INK, Legend, colorAt, niceTicks, useActiveIndex, useChartWidth } from "./chartUtils";

/**
 * Multi-series line chart with an optional horizontal target line. One y-axis only.
 * data: [{ [xKey]: "2026-04", leads: 40, won: 9 }]   series: [{ key, label, color?, dashed? }]
 * target: { value, label } draws a dashed reference line.   Null values leave a gap.
 */
export default function LineChart({
  data = [],
  series = [],
  xKey = "label",
  height = 240,
  target,
  area = false,
  formatValue = (v) => String(v),
  formatAxis,
  formatLabel = (v) => v,
  label,
  summary,
}) {
  const [ref, width] = useChartWidth();
  const { active, setActive, focusProps } = useActiveIndex(data.length);
  const axisFormat = formatAxis ?? formatValue;
  const m = { top: 10, right: 12, bottom: 24, left: 52 };
  const plotW = Math.max(10, width - m.left - m.right);
  const plotH = height - m.top - m.bottom;
  const n = data.length;
  const values = data.flatMap((d) => series.map((s) => Number(d[s.key]) || 0));
  const ticks = niceTicks(Math.max(0, ...values, target?.value ?? 0));
  const top = ticks[ticks.length - 1] || 1;
  const xOf = (i) => m.left + (n <= 1 ? plotW / 2 : (plotW * i) / (n - 1));
  const yOf = (v) => m.top + plotH - (v / top) * plotH;
  const labelEvery = Math.max(1, Math.ceil((n * 40) / plotW));

  const segmentsOf = (key) => {
    const segments = [];
    let current = [];
    data.forEach((d, i) => {
      if (d[key] === null || d[key] === undefined) {
        if (current.length) segments.push(current);
        current = [];
      } else current.push([xOf(i), yOf(Number(d[key]))]);
    });
    if (current.length) segments.push(current);
    return segments;
  };

  const pick = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - box.left;
    const i = Math.round(((x - m.left) / plotW) * (n - 1));
    setActive(Math.min(n - 1, Math.max(0, i)));
  };

  const legendItems = [
    ...series.map((s, i) => ({ label: s.label, color: colorAt(s, i), line: true, dashed: s.dashed })),
    ...(target ? [{ label: target.label ?? "Target", color: INK.heading, line: true, dashed: true }] : []),
  ];

  return (
    <ChartFigure summary={summary ?? label} legend={legendItems.length > 1 && <Legend className="mt-3" items={legendItems} />}>
      <div ref={ref} className="relative" onMouseLeave={() => setActive(null)}>
        {width > 0 && (
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={label}
            className="block outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
            onMouseMove={pick}
            {...focusProps}
          >
            {ticks.map((t) => (
              <g key={t}>
                <line x1={m.left} x2={width - m.right} y1={yOf(t)} y2={yOf(t)} stroke={t === 0 ? INK.axis : INK.grid} />
                <text x={m.left - 8} y={yOf(t)} textAnchor="end" dominantBaseline="middle" fontSize="11" fill={INK.text} className="tabular-nums">
                  {axisFormat(t)}
                </text>
              </g>
            ))}
            {data.map((d, i) =>
              i % labelEvery === 0 ? (
                <text key={d[xKey] ?? i} x={xOf(i)} y={height - 6} textAnchor="middle" fontSize="11" fill={INK.text}>
                  {formatLabel(d[xKey])}
                </text>
              ) : null,
            )}
            {target && (
              <g>
                <line x1={m.left} x2={width - m.right} y1={yOf(target.value)} y2={yOf(target.value)} stroke={INK.heading} strokeWidth="1.5" strokeDasharray="5 4" />
              </g>
            )}
            {active !== null && <line x1={xOf(active)} x2={xOf(active)} y1={m.top} y2={m.top + plotH} stroke={INK.axis} />}
            {series.map((s, si) => {
              const color = colorAt(s, si);
              return (
                <g key={s.key} pointerEvents="none">
                  {area &&
                    si === 0 &&
                    segmentsOf(s.key).map((points) => (
                      <path
                        key={`a${points[0][0]}`}
                        d={`M${points[0][0]},${yOf(0)}L${points.map((p) => p.join(",")).join("L")}L${points[points.length - 1][0]},${yOf(0)}Z`}
                        fill={color}
                        opacity="0.1"
                      />
                    ))}
                  {segmentsOf(s.key).map((points) => (
                    <polyline
                      key={points[0][0]}
                      points={points.map((p) => p.join(",")).join(" ")}
                      fill="none"
                      stroke={color}
                      strokeWidth="2"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      strokeDasharray={s.dashed ? "5 4" : undefined}
                    />
                  ))}
                  {active !== null && data[active]?.[s.key] !== null && data[active]?.[s.key] !== undefined && (
                    <circle cx={xOf(active)} cy={yOf(Number(data[active][s.key]))} r="4" fill={color} stroke={INK.surface} strokeWidth="2" />
                  )}
                </g>
              );
            })}
          </svg>
        )}
        {active !== null && data[active] && (
          <ChartTooltip
            x={xOf(active)}
            y={m.top + plotH / 2}
            width={width}
            title={formatLabel(data[active][xKey])}
            rows={[
              ...series.map((s, i) => ({ label: s.label, color: colorAt(s, i), value: data[active][s.key] === null || data[active][s.key] === undefined ? "—" : formatValue(data[active][s.key]) })),
              ...(target ? [{ label: target.label ?? "Target", value: formatValue(target.value) }] : []),
            ]}
          />
        )}
      </div>
    </ChartFigure>
  );
}
