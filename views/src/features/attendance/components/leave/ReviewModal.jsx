// Approve / Reject ka modal
import { useState } from "react";
import Button from "@/components/common/Button";
import { Textarea } from "@/components/common/Input";
import Modal from "@/features/attendance/components/AttModal";
import { formatDays } from "@/utils/attendanceTime";
import { approveLeave, rejectLeave } from "../../attendanceActions";
import { useSaveOp } from "../../hooks/useSaveOp";
import { dateRange } from "./leaveLabels";

export default function ReviewModal({ request, approve, onDone, onClose }) {
  const [remark, setRemark] = useState("");
  const [error, setError] = useState("");
  const [save, saving] = useSaveOp(approve ? approveLeave : rejectLeave);
  const { leaveType } = request;
  const days = `${formatDays(request.totalDays)} ${leaveType?.code}`;

  const submit = (event) => {
    event.preventDefault();
    // reject par wajah zaroori
    if (!approve && remark.trim().length < 3) return setError("Reject karne ki wajah likhein (kam se kam 3 characters)");
    save({ id: request.id, adminRemark: remark.trim() || undefined }, onDone);
  };

  return (
    <Modal open title={approve ? "Approve leave" : "Reject leave"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <p>
          <b className="text-heading">{request.employee?.name}</b> · {dateRange(request)}
        </p>
        {approve && (
          <p className="rounded-md bg-primary-soft px-4 py-3 text-primary">
            Approve karne par {days} {leaveType?.isPaid ? "katenge" : "LOP (salary cut) lagenge"}
          </p>
        )}
        <Textarea
          label={approve ? "Remark (optional)" : "Remark"}
          required={!approve}
          maxLength={500}
          error={error}
          value={remark}
          onChange={(e) => {
            setRemark(e.target.value);
            setError("");
          }}
        />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button type="submit" variant={approve ? "success" : "danger"} loading={saving}>{approve ? "Approve" : "Reject"}</Button>
        </div>
      </form>
    </Modal>
  );
}
