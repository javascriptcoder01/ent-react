import { useEffect, useState } from "react";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { createLeaveType, deleteLeaveType, fetchLeaveTypes, updateLeaveType } from "../../attendanceActions";
import { selectResource } from "../../attendanceSelectors";
import { useSaveOp } from "../../hooks/useSaveOp";
import ConfirmModal from "../ConfirmModal";
import { carryText } from "./carryText";
import DeductOrder from "./DeductOrder";
import LeaveTypeModal, { NEW_LEAVE_TYPE, toLeaveTypeForm } from "./LeaveTypeModal";
import ResourceTable from "@/features/attendance/components/ResourceTable";

const NO_TYPES = [];

export default function LeaveTypesTab() {
  const dispatch = useAppDispatch();
  const { data, loading } = useAppSelector(selectResource("leaveTypes"));
  const types = data ?? NO_TYPES;
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);

  const [create, creating] = useSaveOp(createLeaveType);
  const [update, updating] = useSaveOp(updateLeaveType);
  const [remove, deleting] = useSaveOp(deleteLeaveType);

  useEffect(() => {
    dispatch(fetchLeaveTypes());
  }, [dispatch]);

  const save = ({ id, ...body }) => {
    const close = () => setEditing(null);
    if (id) update({ id, ...body }, close);
    else create(body, close);
  };

  const columns = [
    { key: "code", header: "Code", render: (t) => <b className="text-heading">{t.code}</b> },
    { key: "name", header: "Name" },
    { key: "yearlyQuota", header: "Yearly", render: (t) => Number(t.yearlyQuota) },
    { key: "monthlyCredit", header: "Monthly", render: (t) => Number(t.monthlyCredit) },
    { key: "isPaid", header: "Paid", render: (t) => <Badge tone={t.isPaid ? "success" : "warning"}>{t.isPaid ? "Paid" : "Unpaid"}</Badge> },
    { key: "autoDeduct", header: "Auto", render: (t) => (t.autoDeduct ? "Yes" : "No") },
    { key: "carryForward", header: "Carry", render: (t) => <span className="whitespace-nowrap">{carryText(t, types)}</span> },
    { key: "isActive", header: "Status", render: (t) => <Badge tone={t.isActive ? "success" : "neutral"}>{t.isActive ? "Active" : "Inactive"}</Badge> },
    {
      key: "actions",
      header: "Actions",
      render: (t) => (
        <div className="flex gap-1">
          <Button variant="icon" icon="bx-edit" aria-label={`Edit ${t.code}`} onClick={() => setEditing(toLeaveTypeForm(t))} />
          <Button variant="icon" icon="bx-trash" aria-label={`Delete ${t.code}`} onClick={() => setRemoving(t)} />
        </div>
      ),
    },
  ];

  return (
    <section className="card">
      <div className="card-header">
        <h5 className="text-base">Leave Types</h5>
        <Button icon="bx-plus" onClick={() => setEditing(NEW_LEAVE_TYPE)}>Add Leave Type</Button>
      </div>
      <ResourceTable resourceKey="leaveTypes" columns={columns} rows={types} loading={loading && !data} emptyText="Koi leave type nahi" />
      {data && <DeductOrder types={types} />}

      {editing && <LeaveTypeModal leaveType={editing} types={types} saving={creating || updating} onSave={save} onClose={() => setEditing(null)} />}
      <ConfirmModal
        open={Boolean(removing)}
        title="Delete Leave Type"
        message={`"${removing?.name}" delete karein? Agar yeh use ho chuki hai to delete ki jagah inactive ho jayegi.`}
        loading={deleting}
        onConfirm={() => remove({ id: removing.id }, () => setRemoving(null))}
        onClose={() => setRemoving(null)}
      />
    </section>
  );
}
