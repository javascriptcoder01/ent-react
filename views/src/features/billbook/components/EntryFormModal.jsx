import { useRef, useState } from "react";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import Input, { Select, Textarea } from "@/components/common/Input";
import Modal from "@/components/common/Modal";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { formatINR, todayKey } from "@/utils/billbook";
import { ATTACHMENT_ACCEPT, BADGE_TONES, ENTRY_TYPES, MAX_ATTACHMENT_MB, STATUS_LABELS } from "../billbook.constants";
import { selectBillbookAccounts, selectBillbookCategories, selectBillbookSaving } from "../billbookSelectors";
import { billbookActions as a } from "../billbookSlice";
import { keepFile } from "../pendingFiles";
import { useCloseOnSave } from "../useCloseOnSave";
import PartyPicker from "./PartyPicker";

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const num = (v) => (v === "" || v === null || v === undefined ? NaN : Number(v));
const statusOf = (total, paid) => (paid <= 0 ? "UNPAID" : paid >= total ? "PAID" : "PARTIAL");
const ATTACHMENT_EXT = /\.(pdf|jpe?g|png|webp)$/i;

function initialForm(entry, type) {
  if (!entry) {
    return {
      type, entry_date: todayKey(), category_id: "", party: { party_type: "OTHER", party_id: "", party_name: "" },
      amount: "", tax_amount: "0", paid_amount: "0", account_id: "", payment_date: todayKey(), due_date: "",
      bill_no: "", reference_no: "", description: "", notes: "",
    };
  }
  const s = (v) => (v === null || v === undefined ? "" : String(v));
  return {
    type: entry.type, entry_date: s(entry.entry_date), category_id: s(entry.category_id),
    party: { party_type: entry.party_type || "OTHER", party_id: s(entry.party_id), party_name: s(entry.party_name) },
    amount: s(entry.amount), tax_amount: s(entry.tax_amount), paid_amount: s(entry.paid_amount), account_id: s(entry.account_id),
    payment_date: s(entry.payment_date) || todayKey(), due_date: s(entry.due_date),
    bill_no: s(entry.bill_no), reference_no: s(entry.reference_no), description: s(entry.description), notes: s(entry.notes),
  };
}

// Same rules as the server (controllers/BillBookCtrl.js readEntry); returns { field: message }
function validate(form, total, paid, file) {
  const errors = {};
  if (!form.entry_date) errors.entry_date = "Entry date is required.";
  if (!form.category_id) errors.category_id = "Select a category.";
  const name = form.party.party_name.trim();
  if (!name || name.length > 150) errors.party = "Party name must be 1 to 150 characters long.";
  const amount = num(form.amount);
  if (!(amount > 0)) errors.amount = "Amount must be more than 0.";
  const tax = num(form.tax_amount || 0);
  if (Number.isNaN(tax) || tax < 0) errors.tax_amount = "Tax amount cannot be negative.";
  if (Number.isNaN(num(form.paid_amount || 0)) || paid < 0) errors.paid_amount = "Paid amount cannot be negative.";
  else if (paid > total) errors.paid_amount = `Paid amount cannot be more than the total of ${formatINR(total)}.`;
  if (paid > 0 && !form.account_id) errors.account_id = "Select the account the payment was made from or received into.";
  if (file && (!ATTACHMENT_EXT.test(file.name) || file.size > MAX_ATTACHMENT_MB * 1024 * 1024)) errors.attachment = "Attachment must be a PDF or an image up to 5 MB.";
  return errors;
}

/**
 * Add Debit / Add Credit / Edit entry. entry = the row to edit (null to add); type = preset for a new entry.
 * Saves through the saga (saveEntry) and closes itself when the save succeeds.
 */
export default function EntryFormModal({ open, entry, type = "DEBIT", onClose }) {
  const dispatch = useAppDispatch();
  const categories = useAppSelector(selectBillbookCategories);
  const accounts = useAppSelector(selectBillbookAccounts);
  const saving = useAppSelector(selectBillbookSaving);
  const [form, setForm] = useState(() => initialForm(entry, type));
  const [errors, setErrors] = useState({});
  const [file, setFile] = useState(null);
  const fileInput = useRef(null);
  const markSubmitted = useCloseOnSave(onClose); // a successful save closes the form

  const editing = Boolean(entry);
  const typeLocked = editing && Number(entry.paid_amount) > 0; // the server refuses a type change once a payment exists
  const total = round2(num(form.amount || 0) + num(form.tax_amount || 0));
  const paid = round2(num(form.paid_amount || 0));
  const status = statusOf(total, paid);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const setType = (next) => setForm((f) => (f.type === next ? f : { ...f, type: next, category_id: "" }));

  const categoryOptions = categories
    .filter((c) => c.type === form.type && (c.status === "Active" || String(c.id) === String(entry?.category_id)))
    .map((c) => ({ value: String(c.id), label: c.name }));
  const accountOptions = accounts
    .filter((acc) => acc.status === "Active" || String(acc.id) === String(entry?.account_id))
    .map((acc) => ({ value: String(acc.id), label: acc.name }));

  const submit = (event) => {
    event.preventDefault();
    const found = validate(form, total, paid, file);
    setErrors(found);
    if (Object.keys(found).length) return;
    const fields = {
      entry_type: form.type,
      entry_date: form.entry_date,
      category_id: form.category_id,
      party_type: form.party.party_type,
      party_id: form.party.party_id,
      party_name: form.party.party_name.trim(),
      amount: form.amount,
      tax_amount: form.tax_amount || "0",
      paid_amount: form.paid_amount || "0",
      account_id: form.account_id,
      payment_date: paid > 0 ? form.payment_date : "",
      due_date: status === "PAID" ? "" : form.due_date,
      bill_no: form.bill_no.trim(),
      reference_no: form.reference_no.trim(),
      description: form.description.trim(),
      notes: form.notes.trim(),
    };
    markSubmitted();
    dispatch(a.saveEntry({ id: entry?.id, fields, fileKey: keepFile(file) }));
  };

  const title = editing ? `Edit Entry ${entry.entry_no}` : form.type === "CREDIT" ? "Add Credit" : "Add Debit";

  return (
    <Modal open={open} title={title} onClose={onClose} size="max-w-3xl">
      <form onSubmit={submit} noValidate className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex h-[38px] items-center gap-1 rounded-md border border-border p-0.5" role="group" aria-label="Entry type">
            {ENTRY_TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                disabled={typeLocked && form.type !== t.value}
                aria-pressed={form.type === t.value}
                onClick={() => setType(t.value)}
                className={`h-full rounded px-4 text-sm font-medium transition disabled:opacity-40 ${form.type === t.value ? (t.value === "DEBIT" ? "bg-danger text-white" : "bg-success text-white") : "hover:bg-body"}`}
              >
                {t.label}
              </button>
            ))}
          </div>
          {typeLocked && <p className="text-xs">The type cannot be changed because this entry has a payment.</p>}
        </div>

        <div className="grid gap-4 md:grid-cols-12">
          <Input className="md:col-span-4" label="Date" type="date" required value={form.entry_date} onChange={set("entry_date")} error={errors.entry_date} />
          <Select className="md:col-span-8" label="Category" required placeholder="Select a category" options={categoryOptions} value={form.category_id} onChange={set("category_id")} error={errors.category_id} />
        </div>

        <PartyPicker value={form.party} onChange={(party) => setForm((f) => ({ ...f, party }))} error={errors.party} />

        <div className="grid gap-4 md:grid-cols-12">
          <Input className="md:col-span-4" label="Amount" type="number" min="0" step="0.01" required value={form.amount} onChange={set("amount")} error={errors.amount} />
          <Input className="md:col-span-4" label="Tax" type="number" min="0" step="0.01" value={form.tax_amount} onChange={set("tax_amount")} error={errors.tax_amount} />
          <Input className="md:col-span-4" label="Total" readOnly value={formatINR(total)} inputClassName="bg-body font-semibold" />
        </div>

        <div className="space-y-3 rounded-md border border-border p-4">
          <div className="grid items-start gap-4 md:grid-cols-12">
            <Input className="md:col-span-5" label="Paid amount" type="number" min="0" step="0.01" value={form.paid_amount} onChange={set("paid_amount")} error={errors.paid_amount} />
            <div className="flex flex-wrap items-center gap-2 md:col-span-7 md:pt-6">
              <Button variant="label" size="sm" onClick={() => setForm((f) => ({ ...f, paid_amount: String(total) }))} disabled={!(total > 0)}>
                Full
              </Button>
              <Button variant="outline" size="sm" onClick={() => setForm((f) => ({ ...f, paid_amount: "0" }))}>
                Nothing paid
              </Button>
              <span className="ml-auto flex items-center gap-2 text-sm">
                Status <Badge tone={BADGE_TONES[status]}>{STATUS_LABELS[status]}</Badge>
              </span>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-12">
            <Select
              className="md:col-span-5"
              label="Account"
              required={paid > 0}
              placeholder="Select an account"
              options={accountOptions}
              value={form.account_id}
              onChange={set("account_id")}
              error={errors.account_id}
            />
            {paid > 0 && <Input className="md:col-span-4" label="Payment date" type="date" value={form.payment_date} onChange={set("payment_date")} />}
            {status !== "PAID" && <Input className="md:col-span-3" label="Due date" type="date" value={form.due_date} onChange={set("due_date")} />}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Input label="Bill no" maxLength={100} value={form.bill_no} onChange={set("bill_no")} />
          <Input label="Reference no" maxLength={100} placeholder="UTR / cheque / transaction id" value={form.reference_no} onChange={set("reference_no")} />
        </div>
        <Input label="Description" maxLength={500} value={form.description} onChange={set("description")} />

        <div>
          <label className="label" htmlFor="billbook-attachment">
            Attachment
          </label>
          <input
            id="billbook-attachment"
            ref={fileInput}
            type="file"
            accept={ATTACHMENT_ACCEPT}
            className="input"
            onChange={(e) => {
              setFile(e.target.files[0] ?? null);
              setErrors((x) => ({ ...x, attachment: undefined }));
            }}
          />
          <p className={`mt-1 text-xs ${errors.attachment ? "text-danger" : ""}`}>
            {errors.attachment ?? `PDF or image, up to ${MAX_ATTACHMENT_MB} MB.`}
            {editing && entry.attachment && !file && (
              <>
                {" "}
                Current file:{" "}
                <a className="text-primary" href={`/MyUploads/${entry.attachment}`} target="_blank" rel="noreferrer">
                  {entry.attachment}
                </a>{" "}
                (a new file replaces it)
              </>
            )}
          </p>
        </div>
        <Textarea label="Notes" maxLength={2000} value={form.notes} onChange={set("notes")} />

        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" icon="bx-save" loading={saving}>
            {editing ? "Save changes" : "Save entry"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
