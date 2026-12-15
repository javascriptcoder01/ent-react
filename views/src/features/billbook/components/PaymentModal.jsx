import { useState } from "react";
import Button from "@/components/common/Button";
import Input, { Select } from "@/components/common/Input";
import Modal from "@/components/common/Modal";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { formatINR, todayKey } from "@/utils/billbook";
import { selectBillbookAccounts, selectBillbookSaving } from "../billbookSelectors";
import { billbookActions as a } from "../billbookSlice";
import { useCloseOnSave } from "../useCloseOnSave";

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// Records a payment against an unpaid / partly paid entry
export default function PaymentModal({ entry, onClose }) {
  const dispatch = useAppDispatch();
  const accounts = useAppSelector(selectBillbookAccounts);
  const saving = useAppSelector(selectBillbookSaving);
  const balance = round2(entry.total_amount - entry.paid_amount);
  const active = accounts.filter((acc) => acc.status === "Active");
  const [form, setForm] = useState({
    amount: String(balance),
    payment_date: todayKey(),
    account_id: String(entry.account_id ?? active[0]?.id ?? ""),
    reference_no: "",
  });
  const [errors, setErrors] = useState({});
  const markSubmitted = useCloseOnSave(onClose);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const submit = (event) => {
    event.preventDefault();
    const amount = round2(form.amount);
    const found = {};
    if (!(amount > 0)) found.amount = "Payment amount must be more than 0.";
    else if (amount > balance) found.amount = `Payment cannot be more than the balance of ${formatINR(balance)}.`;
    if (!form.payment_date) found.payment_date = "Payment date is required.";
    if (!form.account_id) found.account_id = "Select the account the payment was made from or received into.";
    setErrors(found);
    if (Object.keys(found).length) return;
    markSubmitted();
    dispatch(a.addPayment({ id: entry.id, body: { amount, payment_date: form.payment_date, account_id: form.account_id, reference_no: form.reference_no.trim() } }));
  };

  const fact = (label, value, className = "text-heading") => (
    <div className="rounded-md bg-body/60 px-3 py-2">
      <p className="text-xs uppercase">{label}</p>
      <p className={`font-semibold ${className}`}>{value}</p>
    </div>
  );

  return (
    <Modal open title={`Add payment – ${entry.entry_no}`} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <p className="text-sm">{entry.party_name}</p>
        <div className="grid grid-cols-3 gap-2">
          {fact("Total", formatINR(entry.total_amount))}
          {fact("Paid", formatINR(entry.paid_amount))}
          {fact("Balance", formatINR(balance), "text-danger")}
        </div>
        <Input label="Amount" type="number" min="0" max={balance} step="0.01" required value={form.amount} onChange={set("amount")} error={errors.amount} />
        <Input label="Payment date" type="date" required value={form.payment_date} onChange={set("payment_date")} error={errors.payment_date} />
        <Select label="Account" required placeholder="Select an account" options={active.map((acc) => ({ value: String(acc.id), label: acc.name }))} value={form.account_id} onChange={set("account_id")} error={errors.account_id} />
        <Input label="Reference no" maxLength={100} placeholder="UTR / cheque / transaction id" value={form.reference_no} onChange={set("reference_no")} />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" icon="bx-check" loading={saving}>
            Record payment
          </Button>
        </div>
      </form>
    </Modal>
  );
}
