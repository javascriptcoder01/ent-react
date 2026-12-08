// Admin kisi employee ki leave seedhe add (approved) kare — purani date bhi
import { useEffect, useState } from "react";
import Button from "@/components/common/Button";
import Input, { Select } from "@/components/common/Input";
import Modal from "@/features/attendance/components/AttModal";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { useDebounce } from "@/hooks/useDebounce";
import { validateLeaveForm } from "@/validations/attendance.validation";
import { adminAddLeave, fetchBalances } from "../../attendanceActions";
import { selectResource } from "../../attendanceSelectors";
import { useLeaveCount } from "../../hooks/useLeaveCount";
import { useSaveOp } from "../../hooks/useSaveOp";
import { leaveBlocker } from "./LeaveDaysPreview";
import LeaveFields from "./LeaveFields";
import LoadError from "@/features/attendance/components/LoadError";

// excludeEmpId: non-admin apne liye add nahi kar sakta
export default function AdminLeaveForm({ types, excludeEmpId, onSaved, onClose }) {
  const dispatch = useAppDispatch();
  const balances = useAppSelector(selectResource("balances"));
  const [search, setSearch] = useState("");
  const query = useDebounce(search.trim());
  const [employee, setEmployee] = useState(null); // search badalne par bhi chuna hua rahe
  const [values, setValues] = useState({ leaveTypeId: "", fromDate: "", toDate: "", dayType: "FULL", reason: "" });
  const [errors, setErrors] = useState({});
  const [save, saving] = useSaveOp(adminAddLeave);
  const count = useLeaveCount(values);

  useEffect(() => {
    dispatch(fetchBalances({ limit: 200, search: query }));
  }, [dispatch, query]);

  const rows = (balances.data?.rows ?? []).filter((row) => row.empId !== excludeEmpId);
  const list = employee && !rows.some((row) => row.empId === employee.empId) ? [employee, ...rows] : rows;
  const current = rows.find((row) => row.empId === employee?.empId) ?? employee;
  const type = types.find((t) => String(t.id) === String(values.leaveTypeId));
  const available = current && type ? Number(current.balances?.[type.code]?.closing ?? 0) : undefined;

  const change = (next) => {
    setValues(next);
    setErrors({});
  };

  const submit = (event) => {
    event.preventDefault();
    const body = { ...values, empId: employee?.empId };
    const found = validateLeaveForm(body, { forAdmin: true });
    setErrors(found);
    if (Object.keys(found).length) return;
    save({ ...body, leaveTypeId: Number(values.leaveTypeId), reason: values.reason.trim() }, onSaved);
  };

  return (
    <Modal open title="Leave add karein (employee ke liye)" onClose={onClose} size="max-w-lg">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Input type="search" label="Employee search" placeholder="Name likhein" value={search} onChange={(e) => setSearch(e.target.value)} />
        <LoadError keys={["balances"]} />
        <Select
          label="Employee"
          required
          placeholder={balances.loading ? "Loading..." : "Select"}
          error={errors.empId}
          value={employee?.empId ?? ""}
          options={list.map((row) => ({ value: row.empId, label: [row.name, row.dept].filter(Boolean).join(" — ") }))}
          onChange={(e) => {
            setEmployee(list.find((row) => String(row.empId) === e.target.value) ?? null);
            setErrors({});
          }}
        />
        <Select
          label="Leave type"
          required
          placeholder="Select"
          error={errors.leaveTypeId}
          value={values.leaveTypeId}
          options={types.map((t) => ({ value: t.id, label: `${t.code} — ${t.name}` }))}
          onChange={(e) => change({ ...values, leaveTypeId: e.target.value })}
        />
        <LeaveFields values={values} errors={errors} onChange={change} count={count} type={type} available={available} />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button type="submit" loading={saving} disabled={Boolean(type) && count.valid && leaveBlocker(count, type, available)}>
            Add leave
          </Button>
        </div>
      </form>
    </Modal>
  );
}
