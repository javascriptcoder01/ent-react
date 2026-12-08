import { useState } from "react";
import Button from "@/components/common/Button";
import { Select } from "@/components/common/Input";
import Modal from "@/features/attendance/components/AttModal";
import { formatDays } from "@/utils/attendanceTime";
import { validateLeaveForm } from "@/validations/attendance.validation";
import { applyLeave } from "../../attendanceActions";
import { useLeaveCount } from "../../hooks/useLeaveCount";
import { useSaveOp } from "../../hooks/useSaveOp";
import { leaveBlocker } from "./LeaveDaysPreview";
import LeaveFields from "./LeaveFields";

// balances: myBalance ki active rows
export default function LeaveApplyForm({ balances, initialTypeId, onClose }) {
  const [values, setValues] = useState({ leaveTypeId: initialTypeId ?? "", fromDate: "", toDate: "", dayType: "FULL", reason: "" });
  const [errors, setErrors] = useState({});
  const [save, saving] = useSaveOp(applyLeave);
  const count = useLeaveCount(values);
  const type = balances.find((row) => String(row.leaveTypeId) === String(values.leaveTypeId));

  const change = (next) => {
    setValues(next);
    setErrors({});
  };

  const submit = (event) => {
    event.preventDefault();
    const found = validateLeaveForm(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    save({ ...values, leaveTypeId: Number(values.leaveTypeId), reason: values.reason.trim() }, onClose);
  };

  const options = balances.map((row) => ({
    value: row.leaveTypeId,
    label: row.isPaid ? `${row.code} — ${formatDays(row.available)} available` : `${row.code} — ${row.name} (unpaid)`,
  }));

  return (
    <Modal open title="Apply Leave" onClose={onClose} size="max-w-lg">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Select
          label="Leave type"
          required
          placeholder="Select"
          options={options}
          value={values.leaveTypeId}
          error={errors.leaveTypeId}
          onChange={(e) => change({ ...values, leaveTypeId: e.target.value })}
        />
        <LeaveFields values={values} errors={errors} onChange={change} count={count} type={type} available={type?.available} />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Close</Button>
          {/* dates bharne se pehle button chalu: taaki field errors dikh sakein */}
          <Button type="submit" loading={saving} disabled={Boolean(type) && count.valid && leaveBlocker(count, type, type.available)}>
            Submit
          </Button>
        </div>
      </form>
    </Modal>
  );
}
