import { INK, PALETTE } from "./chartUtils";

/**
 * Tiny trend line (no axes). The last point is marked in the accent colour.
 * data: number[]   label: text for screen readers, e.g. "Leads, last 12 months"
 */
export default function Sparkline({ data = [], width = 96, height = 32, color = PALETTE[0], label, formatValue = (v) => String(v) }) {
  const values = data.filter((v) => v !== null && v !== undefined).map(Number);
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pad = 4;
  const x = (i) => pad + ((width - pad * 2) * i) / (values.length - 1);
  const y = (v) => pad + (height - pad * 2) * (1 - (v - min) / span);
  const points = values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  const last = values[values.length - 1];
  const text = label ? `${label}: from ${formatValue(values[0])} to ${formatValue(last)}, highest ${formatValue(max)}` : undefined;

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role={text ? "img" : undefined} aria-label={text} aria-hidden={text ? undefined : true} className="block shrink-0">
      {text && <title>{text}</title>}
      <polyline points={points} fill="none" stroke={INK.axis} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(values.length - 1)} cy={y(last)} r="3" fill={color} stroke={INK.surface} strokeWidth="1.5" />
    </svg>
  );
}
