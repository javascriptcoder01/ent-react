import { useState } from "react";
import Button from "@/components/common/Button";
import Input, { Select, Textarea } from "@/components/common/Input";
import Modal from "@/features/attendance/components/AttModal";
import { validateAdjustForm } from "@/validations/attendance.validation";
import { adjustBalance } from "../../attendanceActions";
import { useSaveOp } from "../../hooks/useSaveOp";

// row: balances list ka employee
export default function AdjustBalanceModal({ row, types, initialTypeId, onClose }) {
  const [values, setValues] = useState({ leaveTypeId: initialTypeId ?? types[0]?.id ?? "", change: "", reason: "" });
  const [errors, setErrors] = useState({});
  const [save, saving] = useSaveOp(adjustBalance);

  const type = types.find((t) => String(t.id) === String(values.leaveTypeId));
  const closing = Number(row.balances[type?.code]?.closing ?? 0);
  const next = closing + (Number(values.change) || 0);
  const negative = next < 0;

  const bind = (name) => ({
    value: values[name],
    error: errors[name],
    onChange: (event) => {
      setValues((current) => ({ ...current, [name]: event.target.value }));
      setErrors({});
    },
  });

  const submit = (event) => {
    event.preventDefault();
    const found = validateAdjustForm(values);
    setErrors(found);
    if (Object.keys(found).length || negative) return;
    save({ empId: row.empId, leaveTypeId: type.id, change: Number(values.change), reason: values.reason.trim() }, onClose);
  };

  return (
    <Modal open title="Adjust balance" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Input label="Employee" readOnly value={[row.name, row.dept].filter(Boolean).join(" — ")} />
        <Select label="Leave type" required options={types.map((t) => ({ value: t.id, label: `${t.code} — ${t.name}` }))} {...bind("leaveTypeId")} />
        <p>
          Current balance: <b className="text-heading">{closing}</b>
        </p>
        <Input type="number" step="0.5" label="Change (+ ya −)" required placeholder="jaise 2 ya -1" {...bind("change")} />
        <p className={`rounded-md px-4 py-2 ${negative ? "bg-danger/10 text-danger" : "bg-primary-soft text-primary"}`}>
          Naya balance: <b>{next}</b>
          {negative && " — balance 0 se neeche nahi ja sakta"}
        </p>
        <Textarea label="Reason" required maxLength={500} {...bind("reason")} />
        <p className="text-xs">Maternity leave dene ke liye ML select karke +26 (ya jitne din) add karein.</p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button type="submit" loading={saving} disabled={negative}>Submit</Button>
        </div>
      </form>
    </Modal>
  );
}
