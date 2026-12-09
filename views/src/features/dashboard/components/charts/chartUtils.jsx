import { useEffect, useRef, useState } from "react";

// Categorical colours in a fixed order (checked for colour-blind separation). Slot 1 is the app's primary.
export const PALETTE = ["#696cff", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#257de0", "#ec4647"];
export const NEUTRAL = "#a8b1bb";
export const INK = { grid: "#eceef1", axis: "#c9ced4", text: "#646e78", heading: "#384551", surface: "#ffffff" };

export const colorAt = (series, index) => series?.color ?? PALETTE[index % PALETTE.length];

// Measures the container so the SVG draws in real pixels (text stays sharp, viewBox = width × height)
export function useChartWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const update = () => setWidth(Math.floor(node.getBoundingClientRect().width));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

// 0 .. a round max with ~count steps
export function niceTicks(maxValue, count = 4) {
  const max = Math.max(0, Number(maxValue) || 0);
  if (!max) return [0, 1];
  const rough = max / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? 10 * power;
  const top = Math.ceil(max / step) * step;
  return Array.from({ length: Math.round(top / step) + 1 }, (_, i) => Math.round(i * step * 1000) / 1000);
}

// Bar path with rounded data end (top for columns, right for bars) and a square baseline
export function barPath(x, y, w, h, horizontal = false, radius = 4) {
  if (w <= 0 || h <= 0) return "";
  if (horizontal) {
    const r = Math.min(radius, h / 2, w);
    return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x}Z`;
  }
  const r = Math.min(radius, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

// Keyboard: arrows move between categories while the chart has focus
export function useActiveIndex(count) {
  const [active, setActive] = useState(null);
  const onKeyDown = (event) => {
    if (!count) return;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      setActive((i) => (i === null ? 0 : Math.min(count - 1, i + 1)));
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => (i === null ? 0 : Math.max(0, i - 1)));
    } else if (event.key === "Escape") setActive(null);
  };
  return {
    active,
    setActive,
    focusProps: { tabIndex: 0, onKeyDown, onFocus: () => setActive((i) => i ?? 0), onBlur: () => setActive(null) },
  };
}

// items: [{ label, color, line?: boolean, dashed?: boolean, value?: string }]
export function Legend({ items, className = "" }) {
  if (!items?.length) return null;
  return (
    <ul className={`flex flex-wrap gap-x-4 gap-y-1 text-xs ${className}`}>
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          {item.line ? (
            <svg width="16" height="8" aria-hidden="true">
              <line x1="0" y1="4" x2="16" y2="4" stroke={item.color} strokeWidth="2" strokeDasharray={item.dashed ? "4 3" : undefined} />
            </svg>
          ) : (
            <span className="inline-block size-2.5 shrink-0 rounded-sm" style={{ background: item.color }} aria-hidden="true" />
          )}
          <span>{item.label}</span>
          {item.value && <span className="font-medium text-heading">{item.value}</span>}
        </li>
      ))}
    </ul>
  );
}

// Floating tooltip inside a relative container. x / y in px from the container's top-left.
export function ChartTooltip({ x, y, width, title, rows }) {
  if (x === null || x === undefined) return null;
  const flip = x > width * 0.6;
  return (
    <div
      role="presentation"
      className="pointer-events-none absolute z-10 min-w-36 rounded-md border border-border bg-surface px-3 py-2 text-xs shadow-card"
      style={{ left: x, top: y, transform: `translate(${flip ? "calc(-100% - 12px)" : "12px"}, -50%)` }}
    >
      {title && <p className="mb-1 font-semibold text-heading">{title}</p>}
      {rows.map((row) => (
        <p key={row.label} className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-1.5">
            {row.color && <span className="inline-block size-2 rounded-sm" style={{ background: row.color }} aria-hidden="true" />}
            {row.label}
          </span>
          <span className="font-medium text-heading tabular-nums">{row.value}</span>
        </p>
      ))}
    </div>
  );
}

// Wrapper: the visible chart is aria-hidden-free SVG with role="img"; the summary is read by screen readers
export function ChartFigure({ label, summary, children, legend, className = "" }) {
  return (
    <figure className={`min-w-0 ${className}`}>
      {children}
      {legend}
      <figcaption className="sr-only">{summary ?? label}</figcaption>
    </figure>
  );
}
