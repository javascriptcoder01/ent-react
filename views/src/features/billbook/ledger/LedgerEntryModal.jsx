import { useEffect, useRef, useState } from "react";
import { ledgerApi } from "@/api/services/ledger.api";
import Button from "@/components/common/Button";
import Input, { Select } from "@/components/common/Input";
import Modal from "@/components/common/Modal";
import { useAction } from "@/hooks/useAction";
import { formatRupee, newRequestId, todayKey } from "@/utils/billbook";
import { ENTRY_TYPES } from "./ledger.constants";

const MONEY = /^\d+(\.\d{1,2})?$/;
const TYPE_ORDER = ["PAYMENT_IN", "EXPENSE", "REFUND"];

/**
 * Payment received / expense / refund. entry = the entry to edit (null for a new one); type / partyId preset a new one.
 * An expense may have no party (a general daily expense). Expense names are suggested from the ones typed before.
 */
export default function LedgerEntryModal({ entry, type: presetType = "PAYMENT_IN", partyId, parties, onClose, onSaved }) {
  const [form, setForm] = useState({
    type: entry?.type ?? presetType,
    party_id: String(entry ? entry.party_id ?? "" : partyId ?? ""),
    expense_name: entry?.expense_name ?? "",
    paid_to: entry?.paid_to ?? "",
    amount: entry ? String(entry.amount) : "",
    entry_date: entry?.entry_date ?? todayKey(),
  });
  const [errors, setErrors] = useState({});
  const [names, setNames] = useState([]);
  const [requestId] = useState(newRequestId); // one id per open form: a double click cannot save twice
  const [run, busy] = useAction();
  const savingNow = useRef(false); // set at once on submit, before React re-renders: a double click cannot submit twice
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const isExpense = form.type === "EXPENSE";

  // Saved expense names, filtered as the user types (300 ms after the last key)
  useEffect(() => {
    if (!isExpense) return undefined;
    const timer = setTimeout(() => ledgerApi.expenseNames(form.expense_name.trim()).then(setNames).catch(() => setNames([])), 300);
    return () => clearTimeout(timer);
  }, [isExpense, form.expense_name]);

  const partyOptions = parties
    .filter((p) => p.status !== "CANCELLED" || String(p.id) === form.party_id)
    .map((p) => ({ value: String(p.id), label: p.name }));

  const submit = async (event) => {
    event.preventDefault();
    if (busy || savingNow.current) return;
    const found = {};
    if (!isExpense && !form.party_id) found.party_id = `Select the party for this ${form.type === "REFUND" ? "refund" : "payment"}.`;
    if (isExpense && (!form.expense_name.trim() || form.expense_name.trim().length > 100)) found.expense_name = "Expense name must be 1 to 100 characters long.";
    if (!MONEY.test(form.amount.trim()) || Number(form.amount) <= 0) found.amount = "Amount must be more than 0 (at most 2 decimals).";
    if (!form.entry_date) found.entry_date = "Entry date is required.";
    else if (form.entry_date > todayKey()) found.entry_date = "Entry date cannot be in the future.";
    setErrors(found);
    if (Object.keys(found).length) return;
    const body = {
      type: form.type,
      party_id: form.party_id || null,
      expense_name: isExpense ? form.expense_name.trim() : null,
      paid_to: form.type === "PAYMENT_IN" ? null : form.paid_to.trim(),
      amount: form.amount.trim(),
      entry_date: form.entry_date,
    };
    savingNow.current = true;
    const ok = await run(() => ledgerApi.saveEntry(entry?.id, body, requestId), { success: (r) => r.message, failure: "The entry could not be saved." });
    savingNow.current = false;
    if (ok) onSaved();
  };

  const title = entry ? "Edit entry" : ENTRY_TYPES[form.type].label;

  return (
    <Modal open title={title} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="grid grid-cols-3 gap-1 rounded-md border border-border p-0.5" role="group" aria-label="Entry type">
          {TYPE_ORDER.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={form.type === t}
              onClick={() => setForm((f) => ({ ...f, type: t }))}
              className={`rounded px-2 py-1.5 text-sm font-medium ${form.type === t ? (t === "PAYMENT_IN" ? "bg-blue-600 text-white" : t === "EXPENSE" ? "bg-[#b7410e] text-white" : "bg-danger text-white") : "hover:bg-body"}`}
            >
              {ENTRY_TYPES[t].short}
            </button>
          ))}
        </div>

        <Select
          label="Party"
          required={!isExpense}
          placeholder={isExpense ? "General expense (no party)" : "Select a party"}
          options={partyOptions}
          value={form.party_id}
          onChange={set("party_id")}
          error={errors.party_id}
        />

        {isExpense && (
          <>
            <Input label="Expense name" required maxLength={100} list="ledger-expense-names" placeholder="e.g. Tent House, Staff" value={form.expense_name} onChange={set("expense_name")} error={errors.expense_name} autoComplete="off" />
            <datalist id="ledger-expense-names">
              {names.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </>
        )}
        {form.type !== "PAYMENT_IN" && <Input label="Paid to" maxLength={150} placeholder={isExpense ? "e.g. Raju Tent House" : "Who received the refund"} value={form.paid_to} onChange={set("paid_to")} />}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Input label="Amount (₹)" required inputMode="decimal" value={form.amount} onChange={set("amount")} error={errors.amount} />
            {MONEY.test(form.amount.trim()) && Number(form.amount) > 0 && <p className="mt-1 text-xs">{formatRupee(form.amount)}</p>}
          </div>
          <Input label="Entry date" type="date" required max={todayKey()} value={form.entry_date} onChange={set("entry_date")} error={errors.entry_date} />
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" icon="bx-save" loading={busy} disabled={busy}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}
