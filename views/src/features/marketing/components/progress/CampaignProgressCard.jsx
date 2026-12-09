import { useEffect, useState } from "react";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import DataTable from "@/components/common/DataTable";
import Input from "@/components/common/Input";
import Pagination from "@/components/common/Pagination";
import { RetryError } from "./CampaignDetails";

const PAGE_SIZE = 10;

/**
 * Searchable, paged campaign list with a banner, Export and "+ Campaign".
 * searchText(row) -> string; onExport(filteredRows); onPageRows(visibleRows) is optional; children = detail panel
 */
export default function CampaignProgressCard({ title, note, columns, rows, loading, error, searchText, onExport, exporting, onNew, onPageRows, onRetry, children }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const filtered = rows.filter((row) => searchText(row).toLowerCase().includes(search.trim().toLowerCase()));
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);
  const visible = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const visibleKey = visible.map((row) => row.id).join(",");

  // Lets the parent load extra data for the rows on screen only
  useEffect(() => {
    onPageRows?.(visible);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleKey]);

  return (
    <Card
      title={title}
      bodyClassName=""
      actions={
        <>
          <Input
            type="search"
            placeholder="Search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <Button variant="outline" icon="bx-download" loading={exporting} disabled={!filtered.length} onClick={() => onExport(filtered)}>Export</Button>
          <Button icon="bx-plus" onClick={onNew}>Campaign</Button>
        </>
      }
    >
      <p className="mx-5 my-4 flex items-start gap-2 rounded-md bg-info/15 px-4 py-3 text-xs text-info">
        <i className="bx bx-info-circle text-base" />
        <span>{note}</span>
      </p>
      {error ? (
        <RetryError message={error} onRetry={onRetry} className="mx-5 mb-5" />
      ) : (
        <>
          <DataTable columns={columns} rows={visible} loading={loading} emptyText="No campaigns have been sent yet" />
          <Pagination page={current} totalPages={totalPages} onChange={setPage} info={`${filtered.length} campaigns`} />
        </>
      )}
      {children}
    </Card>
  );
}
