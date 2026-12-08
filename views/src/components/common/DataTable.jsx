import { useEffect, useState } from "react";
import Loader from "./Loader";
import Pagination from "./Pagination";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import EmptyState from "@/components/feedback/EmptyState";

/**
 * columns: [{ key, header, render?(row), className? }]
 * pageSize enables client-side pagination (omit it for server-paged lists)
 */
export default function DataTable({ columns, rows, loading, error, emptyText = "No records found", rowKey = (r) => r.id, pageSize }) {
  const [page, setPage] = useState(1);
  const totalPages = pageSize ? Math.max(1, Math.ceil(rows.length / pageSize)) : 1;

  useEffect(() => setPage(1), [rows.length]);

  const visible = pageSize ? rows.slice((page - 1) * pageSize, page * pageSize) : rows;

  if (error) return <ErrorMessage message={error} className="m-5" />;

  return (
    <>
      <div className="overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key} className={column.className}>{column.header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={rowKey(row)} className="hover:bg-body/60">
                {columns.map((column) => (
                  <td key={column.key} className={column.className}>{column.render ? column.render(row) : row[column.key] ?? "N/A"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {loading && <Loader />}
      {!loading && !rows.length && <EmptyState message={emptyText} />}
      {pageSize && totalPages > 1 && <Pagination page={page} totalPages={totalPages} onChange={setPage} />}
    </>
  );
}
