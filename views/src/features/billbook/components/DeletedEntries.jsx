import { useState } from "react";
import Button from "@/components/common/Button";
import DataTable from "@/components/common/DataTable";
import Pagination from "@/components/common/Pagination";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { formatDateTime } from "@/utils/formatters";
import { formatDay, formatINR } from "@/utils/billbook";
import { selectBillbookDeleted, selectBillbookDeletedLoading, selectBillbookDeletedPagination, selectBillbookSaving } from "../billbookSelectors";
import { billbookActions as a } from "../billbookSlice";
import { useCloseOnSave } from "../useCloseOnSave";
import ConfirmModal from "./ConfirmModal";
import { TypeBadge } from "./EntryBadges";

// Admin: soft-deleted entries of the current period, with Restore
export default function DeletedEntries({ periodLabel }) {
  const dispatch = useAppDispatch();
  const rows = useAppSelector(selectBillbookDeleted);
  const loading = useAppSelector(selectBillbookDeletedLoading);
  const pagination = useAppSelector(selectBillbookDeletedPagination);
  const saving = useAppSelector(selectBillbookSaving);
  const [restoring, setRestoring] = useState(null);
  const closeRestore = useCloseOnSave(() => setRestoring(null));

  const columns = [
    { key: "entry_no", header: "Entry No", render: (e) => <span className="font-medium whitespace-nowrap text-heading">{e.entry_no}</span> },
    { key: "entry_date", header: "Date", render: (e) => <span className="whitespace-nowrap">{formatDay(e.entry_date)}</span> },
    { key: "type", header: "Type", render: (e) => <TypeBadge type={e.type} /> },
    { key: "party_name", header: "Party" },
    { key: "total_amount", header: "Total", className: "text-right", render: (e) => <span className="whitespace-nowrap">{formatINR(e.total_amount)}</span> },
    { key: "deletedAt", header: "Deleted on", render: (e) => <span className="whitespace-nowrap">{formatDateTime(e.deletedAt)}</span> },
    { key: "updated_by", header: "Deleted by", render: (e) => e.updated_by || "—" },
    { key: "actions", header: "Actions", render: (e) => <Button size="sm" variant="outline" icon="bx-undo" onClick={() => setRestoring(e)}>Restore</Button> },
  ];

  return (
    <section className="card" aria-label="Deleted entries">
      <div className="card-header">
        <h5 className="text-base">Deleted entries</h5>
        <span className="text-xs">{periodLabel}</span>
      </div>
      <DataTable columns={columns} rows={rows} loading={loading} emptyText="No deleted entries in this period." />
      {pagination.totalPages > 1 && <Pagination page={pagination.page} totalPages={pagination.totalPages} onChange={(page) => dispatch(a.fetchDeletedEntries({ page }))} info={`${pagination.total} deleted`} />}
      <ConfirmModal
        open={Boolean(restoring)}
        title="Restore entry"
        message={`Restore entry ${restoring?.entry_no}? It will appear in lists and totals again.`}
        confirmLabel="Restore"
        cancelLabel="Cancel"
        tone="primary"
        busy={saving}
        onClose={() => setRestoring(null)}
        onConfirm={() => {
          closeRestore();
          dispatch(a.restoreEntry(restoring.id));
        }}
      />
    </section>
  );
}
