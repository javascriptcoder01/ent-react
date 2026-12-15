import { useRef, useState } from "react";
import { ledgerApi } from "@/api/services/ledger.api";
import Button from "@/components/common/Button";
import Input, { Select } from "@/components/common/Input";
import Modal from "@/components/common/Modal";
import { useAction } from "@/hooks/useAction";
import { formatRupee, newRequestId } from "@/utils/billbook";
import { PARTY_STATUSES } from "./ledger.constants";

const MONEY = /^\d+(\.\d{1,2})?$/;

// New party / edit party (name, deal amount, status). Deal and status changes go to the activity log on the server.
export default function PartyFormModal({ party, onClose, onSaved }) {
  const [form, setForm] = useState({ name: party?.name ?? "", deal_amount: party ? String(party.deal_amount) : "", status: party?.status ?? "OPEN" });
  const [errors, setErrors] = useState({});
  const [requestId] = useState(newRequestId); // one id per open form: a double click cannot save twice
  const [run, busy] = useAction();
  const savingNow = useRef(false); // set at once on submit, before React re-renders: a double click cannot submit twice
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    if (busy || savingNow.current) return;
    const found = {};
    if (!form.name.trim() || form.name.trim().length > 150) found.name = "Party name must be 1 to 150 characters long.";
    if (!MONEY.test(form.deal_amount.trim())) found.deal_amount = "Deal amount must be a number with at most 2 decimals.";
    setErrors(found);
    if (Object.keys(found).length) return;
    const body = { name: form.name.trim(), deal_amount: form.deal_amount.trim(), status: form.status };
    let saved;
    savingNow.current = true;
    const ok = await run(async () => (saved = await ledgerApi.saveParty(party?.id, body, requestId)), { success: (r) => r.message, failure: "The party could not be saved." });
    savingNow.current = false;
    if (ok) onSaved(saved.party);
  };

  return (
    <Modal open title={party ? `Edit party: ${party.name}` : "New party"} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Input label="Party name" required maxLength={150} placeholder="e.g. Sharma Wedding" value={form.name} onChange={set("name")} error={errors.name} autoFocus />
        <Input label="Deal amount (₹)" required inputMode="decimal" placeholder="e.g. 220000" value={form.deal_amount} onChange={set("deal_amount")} error={errors.deal_amount} />
        {MONEY.test(form.deal_amount.trim()) && <p className="-mt-2 text-xs">{formatRupee(form.deal_amount)}</p>}
        {party && <Select label="Status" options={PARTY_STATUSES} value={form.status} onChange={set("status")} />}
        <p className="text-xs">A booking amount, if received, is added as a Payment Received entry.</p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" icon="bx-save" loading={busy} disabled={busy}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}
