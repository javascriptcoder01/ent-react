// Regularization approve / reject
import { useState } from "react";
import Button from "@/components/common/Button";
import { Textarea } from "@/components/common/Input";
import Modal from "@/features/attendance/components/AttModal";
import { balanceEffects, statusText } from "@/utils/attendanceEffect";
import { formatLeaveDate, formatTime12 } from "@/utils/attendanceTime";
import { approveRegularization, rejectRegularization } from "../../attendanceActions";
import { useSaveOp } from "../../hooks/useSaveOp";
import MonthLockNotice from "../MonthLockNotice";

// e.g. "Current: LEAVE (CL, auto) → PRESENT Full Day · 1 day of CL balance will be restored"
function approveLine({ attendance, preview }, types, halfRemainder) {
  if (!preview.dayType) return "The requested time is shorter than the half-day minimum. This request cannot be approved.";
  const type = types.find((item) => item.id === attendance?.leaveTypeId);
  const current = attendance && { ...attendance, leaveTypeCode: type?.code, leaveIsPaid: type?.isPaid };
  let now = statusText(current ?? {});
  if (attendance?.status === "LEAVE") {
    now = `LEAVE (${[type?.code, attendance.source === "SYSTEM" && "auto"].filter(Boolean).join(", ")})`;
  }
  const effects = balanceEffects({ current, next: { status: "PRESENT", dayType: preview.dayType }, halfRemainder });
  const after = `PRESENT ${preview.dayType === "FULL" ? "Full" : "Half"} Day`;
  return `Current: ${now} → ${after} · ${effects.join(" · ") || "No change to leave balance"}`;
}

export default function RegularizationReviewModal({ request, approve, types, halfRemainder, onClose }) {
  const [remark, setRemark] = useState("");
  const [error, setError] = useState("");
  const [tried, setTried] = useState(false);
  const [save, saving] = useSaveOp(approve ? approveRegularization : rejectRegularization);

  const submit = (event) => {
    event.preventDefault();
    // A reason is required when rejecting
    if (!approve && remark.trim().length < 3) return setError("Please enter a reason for rejection (at least 3 characters).");
    setTried(true);
    save({ id: request.id, adminRemark: remark.trim() || undefined }, onClose);
  };

  return (
    <Modal open title={approve ? "Approve regularization" : "Reject regularization"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <p>
          <b className="text-heading">{request.employee?.name}</b> · {formatLeaveDate(request.attDate)} ·{" "}
          {formatTime12(request.requestedPunchIn)} – {formatTime12(request.requestedPunchOut)}
        </p>
        {approve && <p className="rounded-md bg-primary-soft px-4 py-3 text-primary">{approveLine(request, types, halfRemainder)}</p>}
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
        {tried && <MonthLockNotice op="approveRegularization" date={request.attDate} />}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button type="submit" variant={approve ? "success" : "danger"} loading={saving}>{approve ? "Approve" : "Reject"}</Button>
        </div>
      </form>
    </Modal>
  );
}