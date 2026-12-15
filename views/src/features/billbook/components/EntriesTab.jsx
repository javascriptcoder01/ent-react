import { useState } from "react";
import { selectUser } from "@/features/auth/authSelectors";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { financialYearStart } from "@/utils/billbook";
import {
  selectBillbookAccess, selectBillbookAccounts, selectBillbookCategories, selectBillbookEntries, selectBillbookEntriesError, selectBillbookEntriesLoading,
  selectBillbookPagination, selectBillbookSaving, selectBillbookTotals,
} from "../billbookSelectors";
import { billbookActions as a } from "../billbookSlice";
import { useCloseOnSave } from "../useCloseOnSave";
import ConfirmModal from "./ConfirmModal";
import EntryDetailModal from "./EntryDetailModal";
import EntryFilters from "./EntryFilters";
import EntryTable from "./EntryTable";
import PaymentModal from "./PaymentModal";
import TotalsStrip from "./TotalsStrip";

// Entries tab: filters (kept in the URL by the page), totals, the table and the row dialogs. onEdit opens the page's entry form.
export default function EntriesTab({ filters, onFilters, onResetFilters, onEdit }) {
  const dispatch = useAppDispatch();
  const access = useAppSelector(selectBillbookAccess);
  const user = useAppSelector(selectUser);
  const entries = useAppSelector(selectBillbookEntries);
  const totals = useAppSelector(selectBillbookTotals);
  const pagination = useAppSelector(selectBillbookPagination);
  const loading = useAppSelector(selectBillbookEntriesLoading);
  const error = useAppSelector(selectBillbookEntriesError);
  const categories = useAppSelector(selectBillbookCategories);
  const accounts = useAppSelector(selectBillbookAccounts);
  const saving = useAppSelector(selectBillbookSaving);
  const [viewing, setViewing] = useState(null);
  const [paying, setPaying] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const closeDelete = useCloseOnSave(() => setDeleting(null));

  // Same rule as the server: admins change anything; others only their own entries of the current financial year
  const fyStart = financialYearStart();
  const canChange = (e) => access.isAdmin || (e.created_by === user?.username && String(e.entry_date) >= fyStart);

  return (
    <div className="space-y-5">
      <TotalsStrip totals={totals} />
      <div className="-mx-5 border-t border-border">
        <EntryFilters filters={filters} categories={categories} accounts={accounts} onChange={onFilters} onReset={onResetFilters} />
        <EntryTable
          entries={entries}
          loading={loading}
          error={error}
          pagination={pagination}
          onPage={(page) => dispatch(a.fetchEntries({ page }))}
          onView={(e) => setViewing(e)}
          onEdit={onEdit}
          onPay={(e) => setPaying(e)}
          onDelete={(e) => setDeleting(e)}
          canChange={canChange}
        />
      </div>

      {viewing && <EntryDetailModal id={viewing.id} onClose={() => setViewing(null)} />}
      {paying && <PaymentModal entry={paying} onClose={() => setPaying(null)} />}
      <ConfirmModal
        open={Boolean(deleting)}
        title="Delete entry"
        message={`Delete entry ${deleting?.entry_no}? It will be removed from lists and totals. An administrator can restore it.`}
        confirmLabel="Delete"
        cancelLabel="Keep entry"
        busy={saving}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          closeDelete();
          dispatch(a.removeEntry(deleting.id));
        }}
      />
    </div>
  );
}
