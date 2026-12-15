import { useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import EmptyState from "@/components/feedback/EmptyState";
import { formatINR, formatShortINR } from "@/utils/billbook";
import { ENTRY_TYPES } from "../billbook.constants";
import Skeleton from "./Skeleton";

const TOP = 6;
const OTHERS_COLOR = "#a8b1bb";
const FALLBACK_COLORS = ["#696cff", "#03c3ec", "#ffab00", "#71dd37", "#ff3e1d", "#8592a3"];

// Top 6 categories + "Others" as a donut, with a list under it. onOpen(categoryId, type) filters the entries.
export default function CategoryChart({ byCategory, loading, onOpen }) {
  const [type, setType] = useState("DEBIT");
  const rows = (type === "DEBIT" ? byCategory?.debit : byCategory?.credit) ?? [];
  const total = rows.reduce((sum, r) => sum + r.total, 0);
  const top = rows.slice(0, TOP).map((r, i) => ({ ...r, color: r.color || FALLBACK_COLORS[i % FALLBACK_COLORS.length] }));
  const rest = rows.slice(TOP);
  const slices = rest.length ? [...top, { id: null, name: "Others", color: OTHERS_COLOR, total: rest.reduce((s, r) => s + r.total, 0), count: rest.reduce((s, r) => s + r.count, 0) }] : top;
  const share = (v) => (total ? `${Math.round((v / total) * 1000) / 10}%` : "0%");
  const open = (slice) => slice.id && onOpen(slice.id, type);

  return (
    <section className="card min-w-0" aria-label="By category">
      <div className="card-header">
        <h5 className="text-base">By category</h5>
        <div className="inline-flex h-8 items-center gap-1 rounded-md border border-border p-0.5" role="group" aria-label="Category type">
          {ENTRY_TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              aria-pressed={type === t.value}
              onClick={() => setType(t.value)}
              className={`h-full rounded px-3 text-xs font-medium ${type === t.value ? "bg-primary text-white" : "hover:bg-body"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div className="card-body">
        {loading && !byCategory ? (
          <Skeleton className="mx-auto size-48 rounded-full" />
        ) : !rows.length ? (
          <EmptyState icon="bx-pie-chart-alt-2" message={`No ${type === "DEBIT" ? "debit" : "credit"} entries in this period.`} />
        ) : (
          <>
            <div className="relative mx-auto h-52 w-full max-w-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={slices} dataKey="total" nameKey="name" innerRadius="62%" outerRadius="95%" paddingAngle={slices.length > 1 ? 1 : 0} onClick={(slice) => open(slice.payload ?? slice)} isAnimationActive={false}>
                    {slices.map((s) => (
                      <Cell key={s.name} fill={s.color} cursor={s.id ? "pointer" : "default"} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value, name) => [formatINR(value), name]} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xs">Total</span>
                <span className="text-lg font-semibold text-heading">Rs {formatShortINR(total)}</span>
              </div>
            </div>
            <ul className="mt-4 divide-y divide-border">
              {slices.map((s) => (
                <li key={s.name}>
                  <button type="button" disabled={!s.id} onClick={() => open(s)} className="flex w-full items-center gap-2 py-2 text-left text-sm enabled:hover:bg-body/60 disabled:cursor-default">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate text-heading">{s.name}</span>
                    <span className="tabular-nums">{formatINR(s.total)}</span>
                    <span className="w-12 text-right text-xs tabular-nums">{share(s.total)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
