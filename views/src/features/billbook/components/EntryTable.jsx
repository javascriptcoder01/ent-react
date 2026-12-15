import Button from "@/components/common/Button";
import DataTable from "@/components/common/DataTable";
import Pagination from "@/components/common/Pagination";
import { formatDay, formatINR, todayKey } from "@/utils/billbook";
import { PARTY_TYPES } from "../billbook.constants";
import { CategoryName, StatusBadge, TypeBadge } from "./EntryBadges";

const partyLabel = (type) => PARTY_TYPES.find((p) => p.value === type)?.label ?? "";
const money = (value) => <span className="whitespace-nowrap tabular-nums">{formatINR(value)}</span>;

// Entries of the current page (server paging). canChange(row) hides Edit / Delete for rows the user may not change.
export default function EntryTable({ entries, loading, error, pagination, onPage, onView, onEdit, onPay, onDelete, canChange }) {
  const today = todayKey();
  const columns = [
    { key: "entry_no", header: "Entry No", render: (e) => <span className="font-medium whitespace-nowrap text-heading">{e.entry_no}</span> },
    { key: "entry_date", header: "Date", render: (e) => <span className="whitespace-nowrap">{formatDay(e.entry_date)}</span> },
    { key: "type", header: "Type", render: (e) => <TypeBadge type={e.type} /> },
    {
      key: "party",
      header: "Party",
      render: (e) => (
        <span className="block min-w-32">
          <span className="block text-heading">{e.party_name || "N/A"}</span>
          {e.party_type && <span className="text-xs">{partyLabel(e.party_type)}</span>}
        </span>
      ),
    },
    { key: "category", header: "Category", render: (e) => <CategoryName category={e.category} /> },
    { key: "account", header: "Account", render: (e) => e.account?.name ?? "—" },
    { key: "total_amount", header: "Total", className: "text-right", render: (e) => money(e.total_amount) },
    { key: "paid_amount", header: "Paid", className: "text-right", render: (e) => money(e.paid_amount) },
    { key: "balance", header: "Balance", className: "text-right", render: (e) => money(e.balance) },
    { key: "payment_status", header: "Status", render: (e) => <StatusBadge status={e.payment_status} /> },
    {
      key: "due_date",
      header: "Due date",
      render: (e) => {
        if (!e.due_date) return "—";
        const overdue = e.payment_status !== "PAID" && e.due_date < today;
        return (
          <span className={`whitespace-nowrap ${overdue ? "font-medium text-danger" : ""}`}>
            {formatDay(e.due_date)}
            {overdue && <span className="block text-xs">Overdue</span>}
          </span>
        );
      },
    },
    {
      key: "actions",
      header: "Actions",
      render: (e) => (
        <div className="flex gap-1">
          <Button variant="icon" icon="bx-show" title="View" aria-label={`View ${e.entry_no}`} onClick={() => onView(e)} />
          {canChange(e) && <Button variant="icon" icon="bx-edit" title="Edit" aria-label={`Edit ${e.entry_no}`} onClick={() => onEdit(e)} />}
          {e.payment_status !== "PAID" && canChange(e) && (
            <Button variant="icon" icon="bx-wallet" title="Add payment" aria-label={`Add payment to ${e.entry_no}`} onClick={() => onPay(e)} />
          )}
          {canChange(e) && <Button variant="icon" icon="bx-trash" title="Delete" aria-label={`Delete ${e.entry_no}`} onClick={() => onDelete(e)} />}
        </div>
      ),
    },
  ];

  return (
    <>
      <DataTable columns={columns} rows={entries} loading={loading} error={error} emptyText="No entries found for this period." />
      {pagination.totalPages > 1 && (
        <Pagination page={pagination.page} totalPages={pagination.totalPages} onChange={onPage} info={`${pagination.total} entries`} />
      )}
    </>
  );
}
