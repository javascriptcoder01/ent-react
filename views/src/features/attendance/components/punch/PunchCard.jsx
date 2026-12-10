// Punch ka main card: punch in -> chal raha din -> summary
import { useState } from "react";
import { Link } from "react-router-dom";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { useAppSelector } from "@/hooks/useAppSelector";
import { formatTime12, minutesToDuration, toLocalTime } from "@/utils/attendanceTime";
import { ATT_SOURCE, ATT_STATUS, ATTENDANCE_BASE_PATH, DAY_TYPE } from "../../attendance.constants";
import { punchIn, punchOut } from "../../attendanceActions";
import { selectLocation } from "../../attendanceSelectors";
import { useSaveOp } from "../../hooks/useSaveOp";
import { useServerNow } from "../../hooks/useServerNow";
import ConfirmModal from "../ConfirmModal";
import StatusBadge from "../StatusBadge";

const BIG = "w-full py-4 text-base";

function Fact({ label, children }) {
  return (
    <div>
      <p className="text-xs uppercase">{label}</p>
      <p className="text-lg font-semibold text-heading">{children}</p>
    </div>
  );
}

const time = (iso, timezone) => formatTime12(toLocalTime(iso, timezone)) || "—";

// punch button; location lete waqt alag text
function PunchButton({ label, icon, saving, ...props }) {
  const location = useAppSelector(selectLocation);
  const locating = saving && location.status === "locating";
  return (
    <Button className={BIG} icon={icon} loading={saving} {...props}>
      {locating ? "Location le rahe hain…" : label}
    </Button>
  );
}

// leave / admin ne aaj ka din set kiya ho
function dayInfo(record, leaveTypes) {
  if (!record) return "";
  if (record.source === ATT_SOURCE.ADMIN) return "Admin ne aaj ka status set kiya hai:";
  if (record.status !== ATT_STATUS.LEAVE) return "";
  const code = leaveTypes.find((type) => type.id === record.leaveTypeId)?.code;
  const half = record.dayType === DAY_TYPE.HALF ? "half day " : "";
  return `Aaj aapki ${half}leave hai${code ? ` (${code})` : ""}`;
}

function PunchedIn({ today, loadedAt, settings }) {
  const { record, timezone, cutoffs } = today;
  const now = useServerNow(today.serverTime, loadedAt, 15000);
  const worked = Math.max(0, Math.floor((now - new Date(record.punchInAt)) / 60000));
  const [confirming, setConfirming] = useState(false);
  const [save, saving] = useSaveOp(punchOut);

  // chhutti wale din kam kaam par leave nahi katti, isliye warning sirf working day par
  const short = today.category === "WORKING" && worked < settings.fullDayMinMinutes;
  const warning =
    worked < settings.halfDayMinMinutes
      ? "Abhi punch out karne par aaj Leave / Absent lagega"
      : "Abhi punch out karne par aaj Half Day lagegi";

  const submit = () => {
    setConfirming(false);
    save();
  };

  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <Fact label="Punch in">{time(record.punchInAt, timezone)}</Fact>
        <Fact label="Worked">{minutesToDuration(worked)}</Fact>
      </div>
      <div className="mt-3">
        {record.isLate ? <Badge tone="warning">Late by {record.lateMinutes} min</Badge> : <Badge tone="success">On time</Badge>}
      </div>
      <p className="mt-3">
        Half day after {formatTime12(cutoffs.halfDayAfter)}
        {settings.autoPunchOut && ` · Auto punch-out at ${formatTime12(cutoffs.autoPunchOutAt)}`}
      </p>
      <div className="mt-4">
        <PunchButton
          label="Punch Out"
          icon="bx-log-out"
          variant="danger"
          saving={saving}
          disabled={!today.canPunchOut}
          onClick={() => (short ? setConfirming(true) : submit())}
        />
      </div>
      <ConfirmModal
        open={confirming}
        title="Punch Out"
        message={`${warning}. (Abhi tak ${minutesToDuration(worked)} kaam hua hai.)`}
        confirmLabel="Confirm"
        onConfirm={submit}
        onClose={() => setConfirming(false)}
      />
    </>
  );
}

function Summary({ today }) {
  const { record, timezone } = today;
  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <Fact label="Punch in">{time(record.punchInAt, timezone)}</Fact>
        <Fact label="Punch out">{time(record.punchOutAt, timezone)}</Fact>
        <Fact label="Worked">{minutesToDuration(record.workMinutes)}</Fact>
        {record.otMinutes > 0 && <Fact label="Overtime">{minutesToDuration(record.otMinutes)}</Fact>}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {record.status === ATT_STATUS.PRESENT && record.dayType === DAY_TYPE.FULL ? (
          <Badge tone="success">Full Day</Badge>
        ) : (
          <StatusBadge day={record} />
        )}
        {record.punchOutType === "AUTO" && <Badge tone="info">AUTO</Badge>}
      </div>
    </>
  );
}

function NotPunched({ today, leaveTypes }) {
  const [save, saving] = useSaveOp(punchIn);
  const info = dayInfo(today.record, leaveTypes);
  const needsRegularization = today.message?.toLowerCase().includes("regularization");

  return (
    <>
      {info && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-md border border-info/30 bg-info/10 px-4 py-3 text-info">
          <span>{info}</span>
          {today.record.source === ATT_SOURCE.ADMIN && <StatusBadge day={today.record} />}
        </div>
      )}
      {/* poore din ki leave / admin status par button ki zaroorat nahi */}
      {(today.canPunchIn || !info) && (
        <PunchButton label="Punch In" icon="bx-log-in" saving={saving} disabled={!today.canPunchIn} onClick={() => save()} />
      )}
      {!info && today.message && <ErrorMessage tone="warning" message={today.message} className="mt-3" />}
      {needsRegularization && (
        <Link className="mt-2 inline-block font-medium text-primary" to={`${ATTENDANCE_BASE_PATH}/my-attendance`}>
          Regularization bhejein →
        </Link>
      )}
    </>
  );
}

export default function PunchCard({ today, loadedAt, settings, leaveTypes }) {
  const { record } = today;
  let body = <NotPunched today={today} leaveTypes={leaveTypes} />;
  if (record?.punchOutAt) body = <Summary today={today} />;
  else if (record?.punchInAt) body = <PunchedIn today={today} loadedAt={loadedAt} settings={settings} />;

  return <Card title="Today's Attendance">{body}</Card>;
}
