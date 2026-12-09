import { useState } from "react";

/**
 * Table that scrolls inside its card. Same .table look as the app's DataTable, plus optional sorting.
 * columns: [{ key, header, render?(row, index), sortValue?(row), sortable?, align?: "right", className? }]
 * rowClassName?(row, index) for highlights.
 */
export default function DashTable({ columns, rows, rowKey = (r) => r.id, initialSort, rowClassName, caption }) {
  const [sort, setSort] = useState(initialSort ?? null);

  const sortedList = (() => {
    if (!sort) return rows;
    const column = columns.find((c) => c.key === sort.key);
    const value = column?.sortValue ?? ((row) => row[sort.key]);
    return [...rows].sort((a, b) => {
      const x = value(a);
      const y = value(b);
      const result = typeof x === "number" && typeof y === "number" ? x - y : String(x ?? "").localeCompare(String(y ?? ""));
      return sort.dir === "asc" ? result : -result;
    });
  })();

  const toggle = (key) => setSort((s) => (s?.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: "desc" }));
  const align = (c) => (c.align === "right" ? "text-right" : "");

  return (
    <div className="overflow-x-auto">
      <table className="table">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={`${align(c)} ${c.className ?? ""}`} aria-sort={sort?.key === c.key ? (sort.dir === "asc" ? "ascending" : "descending") : undefined} scope="col">
                {c.sortable ? (
                  <button type="button" className="inline-flex items-center gap-1 uppercase" onClick={() => toggle(c.key)} aria-label={`Sort by ${c.header}`}>
                    {c.header}
                    <i className={`bx ${sort?.key === c.key ? (sort.dir === "asc" ? "bx-sort-up" : "bx-sort-down") : "bx-sort-alt-2"} text-sm`} aria-hidden="true" />
                  </button>
                ) : (
                  c.header
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sortedList.map((row, index) => (
            <tr key={rowKey(row)} className={`hover:bg-body/60 ${rowClassName?.(row, index) ?? ""}`}>
              {columns.map((c) => (
                <td key={c.key} className={`${align(c)} ${c.className ?? ""} ${c.align === "right" ? "tabular-nums" : ""}`}>
                  {c.render ? c.render(row, index) : (row[c.key] ?? "—")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
