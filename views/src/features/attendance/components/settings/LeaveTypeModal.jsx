// Leave type add / edit
import { useState } from "react";
import Button from "@/components/common/Button";
import Input, { Select } from "@/components/common/Input";
import Modal from "@/features/attendance/components/AttModal";
import { validateLeaveTypeForm } from "@/validations/attendance.validation";
import { YesNo } from "./fields";

export const NEW_LEAVE_TYPE = {
  code: "",
  name: "",
  yearlyQuota: 0,
  monthlyCredit: 0,
  isPaid: true,
  autoDeduct: false,
  carryForward: false,
  carryForwardToTypeId: "", // "" = isi type mein
  maxCarryForward: "",
  deductPriority: 10,
  isActive: true,
};

// API row -> form values
export const toLeaveTypeForm = (type) => ({
  ...NEW_LEAVE_TYPE,
  ...Object.fromEntries(Object.keys(NEW_LEAVE_TYPE).map((key) => [key, type[key] ?? ""])),
  id: type.id,
  yearlyQuota: Number(type.yearlyQuota),
  monthlyCredit: Number(type.monthlyCredit),
  carryForwardToTypeId: type.carryForwardToTypeId === type.id ? "" : type.carryForwardToTypeId ?? "",
  maxCarryForward: type.maxCarryForward === null ? "" : Number(type.maxCarryForward),
});

const toPayload = (v) => ({
  code: v.code,
  name: v.name.trim(),
  yearlyQuota: Number(v.yearlyQuota),
  monthlyCredit: Number(v.monthlyCredit),
  isPaid: v.isPaid,
  autoDeduct: v.autoDeduct,
  carryForward: v.carryForward,
  carryForwardToTypeId: v.carryForward && v.carryForwardToTypeId !== "" ? Number(v.carryForwardToTypeId) : null,
  maxCarryForward: v.carryForward && v.maxCarryForward !== "" ? Number(v.maxCarryForward) : null,
  deductPriority: Number(v.deductPriority),
  isActive: v.isActive,
});

export default function LeaveTypeModal({ leaveType, types, saving, onSave, onClose }) {
  const [values, setValues] = useState(leaveType);
  const [errors, setErrors] = useState({});

  const set = (name, value) => setValues((current) => ({ ...current, [name]: value }));
  const bind = (name) => ({ value: values[name], error: errors[name], onChange: (e) => set(name, e.target.value) });
  const yesNo = (name) => ({ value: values[name], onChange: (value) => set(name, value) });

  const submit = (event) => {
    event.preventDefault();
    const found = validateLeaveTypeForm(values);
    setErrors(found);
    if (!Object.keys(found).length) onSave({ id: values.id, ...toPayload(values) });
  };

  const targets = types.filter((type) => type.id !== values.id).map((type) => ({ value: type.id, label: `${type.code} — ${type.name}` }));

  return (
    <Modal open title={values.id ? "Edit Leave Type" : "Add Leave Type"} onClose={onClose} size="max-w-2xl">
      <form onSubmit={submit} noValidate>
        <div className="grid gap-4 md:grid-cols-2">
          <Input label="Code" required maxLength={10} {...bind("code")} onChange={(e) => set("code", e.target.value.toUpperCase())} />
          <Input label="Name" required maxLength={100} {...bind("name")} />
          <Input type="number" min="0" step="0.5" label="Yearly quota" {...bind("yearlyQuota")} />
          <Input type="number" min="0" step="0.5" label="Monthly credit" {...bind("monthlyCredit")} />
          <YesNo label="Paid" {...yesNo("isPaid")} />
          <div>
            <YesNo label="Auto-deduct" {...yesNo("autoDeduct")} />
            <p className="mt-1 text-xs">Punch-in na hone par isse kaat sakte hain</p>
          </div>
          <YesNo label="Carry forward" {...yesNo("carryForward")} />
          {values.carryForward && (
            <>
              <Select label="Carry to" placeholder="Same type" options={targets} {...bind("carryForwardToTypeId")} />
              <Input type="number" min="0" step="0.5" label="Max carry forward" placeholder="No limit" {...bind("maxCarryForward")} />
            </>
          )}
          <Input type="number" min="0" label="Priority" {...bind("deductPriority")} />
          <YesNo label="Active" {...yesNo("isActive")} />
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button type="submit" loading={saving}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}
