import { useState } from "react";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import DataTable from "@/components/common/DataTable";
import Input, { Select } from "@/components/common/Input";
import Modal from "@/components/common/Modal";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { formatINR } from "@/utils/billbook";
import { ACCOUNT_TYPES } from "../billbook.constants";
import { selectBillbookAccounts, selectBillbookSaving } from "../billbookSelectors";
import { billbookActions as a } from "../billbookSlice";
import { useCloseOnSave } from "../useCloseOnSave";
import ConfirmModal from "./ConfirmModal";

const typeLabel = (type) => ACCOUNT_TYPES.find((t) => t.value === type)?.label ?? type;

function AccountForm({ account, onClose }) {
  const dispatch = useAppDispatch();
  const saving = useAppSelector(selectBillbookSaving);
  const markSubmitted = useCloseOnSave(onClose);
  const [form, setForm] = useState({
    name: account?.name ?? "",
    type: account?.type ?? "BANK",
    account_no: account?.account_no ?? "",
    opening_balance: account ? String(Number(account.opening_balance)) : "0",
  });
  const [errors, setErrors] = useState({});
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = (event) => {
    event.preventDefault();
    const found = {};
    const name = form.name.trim();
    if (!name || name.length > 100) found.name = "Name must be 1 to 100 characters long.";
    const opening = Number(form.opening_balance || 0);
    if (!Number.isFinite(opening) || opening < 0) found.opening_balance = "Opening balance must be 0 or more.";
    if (form.account_no.trim().length > 50) found.account_no = "Account number can be at most 50 characters long.";
    setErrors(found);
    if (Object.keys(found).length) return;
    markSubmitted();
    dispatch(a.saveAccount({ id: account?.id, body: { name, type: form.type, account_no: form.account_no.trim(), opening_balance: opening } }));
  };

  return (
    <Modal open title={account ? `Edit account: ${account.name}` : "Add account"} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Input label="Name" required maxLength={100} placeholder="e.g. HDFC Current Account" value={form.name} onChange={set("name")} error={errors.name} autoFocus />
        <Select label="Type" options={ACCOUNT_TYPES} value={form.type} onChange={set("type")} />
        <Input label="Account no" maxLength={50} placeholder="Last 4 digits are enough" value={form.account_no} onChange={set("account_no")} error={errors.account_no} />
        <Input label="Opening balance" type="number" min="0" step="0.01" value={form.opening_balance} onChange={set("opening_balance")} error={errors.opening_balance} />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" icon="bx-save" loading={saving}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}

// Admin: payment accounts — add, edit, mark inactive / active, delete when unused
export default function AccountManager() {
  const dispatch = useAppDispatch();
  const accounts = useAppSelector(selectBillbookAccounts);
  const saving = useAppSelector(selectBillbookSaving);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const closeDelete = useCloseOnSave(() => setDeleting(null));

  const columns = [
    { key: "name", header: "Name", render: (acc) => <span className={acc.status === "Inactive" ? "line-through" : "font-medium text-heading"}>{acc.name}</span> },
    { key: "type", header: "Type", render: (acc) => typeLabel(acc.type) },
    { key: "account_no", header: "Account no", render: (acc) => acc.account_no || "—" },
    { key: "opening_balance", header: "Opening balance", className: "text-right", render: (acc) => <span className="whitespace-nowrap">{formatINR(acc.opening_balance)}</span> },
    { key: "usedCount", header: "Used", className: "text-right" },
    { key: "status", header: "Status", render: (acc) => <Badge tone={acc.status === "Active" ? "success" : "neutral"}>{acc.status}</Badge> },
    {
      key: "actions",
      header: "Actions",
      render: (acc) => (
        <div className="flex gap-1">
          <Button variant="icon" icon="bx-edit" title="Edit" aria-label={`Edit ${acc.name}`} onClick={() => setEditing(acc)} />
          {acc.usedCount === 0 ? (
            <Button variant="icon" icon="bx-trash" title="Delete" aria-label={`Delete ${acc.name}`} onClick={() => setDeleting(acc)} />
          ) : (
            <Button
              variant="icon"
              icon={acc.status === "Active" ? "bx-hide" : "bx-show"}
              title={acc.status === "Active" ? "Mark inactive" : "Mark active"}
              aria-label={`${acc.status === "Active" ? "Mark inactive" : "Mark active"}: ${acc.name}`}
              disabled={saving}
              onClick={() => dispatch(a.saveAccount({ id: acc.id, body: { status: acc.status === "Active" ? "Inactive" : "Active" } }))}
            />
          )}
        </div>
      ),
    },
  ];

  return (
    <section className="card min-w-0" aria-label="Accounts">
      <div className="card-header">
        <h5 className="text-base">Accounts</h5>
        <Button size="sm" icon="bx-plus" onClick={() => setEditing({})}>Add account</Button>
      </div>
      <DataTable columns={columns} rows={accounts} emptyText="No accounts yet." />
      {editing && <AccountForm account={editing.id ? editing : null} onClose={() => setEditing(null)} />}
      <ConfirmModal
        open={Boolean(deleting)}
        title="Delete account"
        message={`Delete the account "${deleting?.name}"? This cannot be undone.`}
        confirmLabel="Delete"
        cancelLabel="Keep account"
        busy={saving}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          closeDelete();
          dispatch(a.removeAccount(deleting.id));
        }}
      />
    </section>
  );
}
