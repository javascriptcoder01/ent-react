// Background jobs (day close / month end) aur month lock
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import Input from "@/components/common/Input";
import Modal from "@/features/attendance/components/AttModal";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { formatDateTime, formatLeaveDate, monthLabel, shiftMonth, todayInTz } from "@/utils/attendanceTime";
import { fetchJobs, fetchMonthLock, lockMonth, runDayClose, runMonthEnd, unlockMonth } from "../../attendanceActions";
import { selectResource } from "../../attendanceSelectors";
import { useSaveOp } from "../../hooks/useSaveOp";
import ConfirmModal from "../ConfirmModal";
import MonthLockNotice from "../MonthLockNotice";
import { isMonth } from "../MonthSwitcher";
import ResourceTable from "@/features/attendance/components/ResourceTable";
import LoadError from "@/features/attendance/components/LoadError";

const JOBS = { DAY_CLOSE: "Day close", LEAVE_MONTH_END: "Month end" };
const TONES = { DONE: "success", RUNNING: "info", FAILED: "danger" };
const runKey = (run) => (run.jobName === "DAY_CLOSE" ? formatLeaveDate(run.runKey) : monthLabel(run.runKey));

function summary({ jobName, details }) {
  if (!details) return "—";
  if (details.message) return details.message;
  const errors = `${details.errors?.length ?? 0} errors`;
  return jobName === "DAY_CLOSE"
    ? `${details.processed} processed · ${details.autoLeave} auto leave · ${details.absent} absent · ${errors}`
    : `${details.employees} employees · ${details.credited} credited · ${details.carried} carried · ${details.lapsed} lapsed · ${errors}`;
}

function JobRuns({ timezone }) {
  const dispatch = useAppDispatch();
  const { data, loading } = useAppSelector(selectResource("jobs"));
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    dispatch(fetchJobs({ limit: 50 }));
  }, [dispatch]);

  // unlock ke marker job nahi hain
  const rows = (data ?? []).filter((run) => JOBS[run.jobName]);
  const nowrap = (content) => <span className="whitespace-nowrap">{content}</span>;
  const columns = [
    { key: "job", header: "Job", render: (r) => <button type="button" className="font-medium whitespace-nowrap text-primary underline">{JOBS[r.jobName]}</button> },
    { key: "runKey", header: "Date / Month", render: (r) => nowrap(runKey(r)) },
    { key: "status", header: "Status", render: (r) => <Badge tone={TONES[r.status] ?? "neutral"}>{r.status}</Badge> },
    { key: "summary", header: "Summary", render: (r) => <span className="block min-w-56">{summary(r)}</span> },
    { key: "updatedAt", header: "Time", render: (r) => nowrap(formatDateTime(r.updatedAt, timezone)) },
  ];
  const openRow = (event) => {
    const tr = event.target.closest("tbody tr");
    if (tr && rows[tr.sectionRowIndex]) setSelected(rows[tr.sectionRowIndex]);
  };

  return (
    <Card title="Job runs" bodyClassName="">
      <div onClick={openRow} className="[&_tbody_tr]:cursor-pointer">
        <ResourceTable resourceKey="jobs" columns={columns} rows={rows} loading={loading} emptyText="Abhi koi job nahi chali" />
      </div>
      {selected && (
        <Modal open title={`${JOBS[selected.jobName]} — ${runKey(selected)}`} onClose={() => setSelected(null)} size="max-w-lg">
          {selected.details?.errors?.length > 0 && (
            <ul className="mb-3 list-disc pl-5 text-danger">
              {selected.details.errors.map((item) => (
                <li key={item.empId}>Employee #{item.empId}: {item.message}</li>
              ))}
            </ul>
          )}
          <pre className="overflow-x-auto rounded-md bg-body p-3 text-xs">{JSON.stringify(selected.details, null, 2)}</pre>
        </Modal>
      )}
    </Card>
  );
}

function RunJobs({ today }) {
  const previousMonth = shiftMonth(today.slice(0, 7), -1);
  const yesterday = new Date(Date.parse(`${today}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);
  const [date, setDate] = useState(yesterday);
  const [month, setMonth] = useState(previousMonth);
  const [confirm, setConfirm] = useState(null); // "day" | "month"
  const [dayTried, setDayTried] = useState(false);
  const [closeDay, closing] = useSaveOp(runDayClose);
  const [endMonth, ending] = useSaveOp(runMonthEnd);

  const dayValid = Boolean(date) && date <= today;
  const monthValid = isMonth(month) && month <= previousMonth;

  const run = () => {
    if (confirm === "day") {
      setDayTried(true);
      closeDay({ date }, () => {});
    } else {
      endMonth({ month }, () => {});
    }
    setConfirm(null);
  };

  return (
    <Card title="Job chalayein">
      <div className="grid items-end gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Input type="date" label="Day close ki date" max={today} value={date} onChange={(e) => { setDate(e.target.value); setDayTried(false); }} />
          <Button icon="bx-play" disabled={!dayValid} loading={closing} onClick={() => setConfirm("day")}>Day close chalayein</Button>
        </div>
        <div className="space-y-2">
          <Input type="month" label="Month end ka mahina" max={previousMonth} value={month} onChange={(e) => setMonth(e.target.value)} />
          <Button icon="bx-play" disabled={!monthValid} loading={ending} onClick={() => setConfirm("month")}>Month end chalayein</Button>
        </div>
      </div>
      {dayTried && <div className="mt-3"><MonthLockNotice op="runDayClose" date={date} /></div>}
      <ConfirmModal
        open={Boolean(confirm)}
        title={confirm === "day" ? `Day close — ${formatLeaveDate(date)}` : `Month end — ${monthValid ? monthLabel(month) : ""}`}
        message={
          confirm === "day"
            ? "Is date ke liye punch-in na karne walon ki leave / absent lagegi."
            : "Is mahine ka bacha balance carry forward / lapse hoga aur agle mahine ka credit lagega."
        }
        confirmLabel="Chalayein"
        cancelLabel="Wapas"
        onConfirm={run}
        onClose={() => setConfirm(null)}
      />
    </Card>
  );
}

function MonthLock({ today, limit }) {
  const dispatch = useAppDispatch();
  const [params] = useSearchParams(); // "Month unlock karein" link ?month bhejta hai
  const [month, setMonth] = useState(isMonth(params.get("month")) ? params.get("month") : shiftMonth(today.slice(0, 7), -1));
  const { data } = useAppSelector(selectResource("monthLock"));
  const [confirm, setConfirm] = useState(false);
  const [unlock, unlocking] = useSaveOp(unlockMonth);
  const [lock, locking] = useSaveOp(lockMonth);

  useEffect(() => {
    if (isMonth(month)) dispatch(fetchMonthLock({ month }));
  }, [dispatch, month]);

  const info = data?.month === month ? data : null;
  let state = null;
  if (info?.unlocked) state = <Badge tone="warning">Unlocked by admin</Badge>;
  else if (info?.locked) state = <Badge tone="danger">Locked since {formatLeaveDate(info.lockDate)}</Badge>;
  else if (info) state = <Badge tone="success">Open</Badge>;

  const action = () => {
    (info.unlocked ? lock : unlock)({ month }, () => {});
    setConfirm(false);
  };

  return (
    <Card title="Month lock">
      <p className="mb-3 text-xs">
        Mahina regularization limit ({limit} din) ke baad apne aap lock hota hai; unlock karke purani attendance badal sakte hain.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <Input type="month" label="Mahina" value={month} onChange={(e) => setMonth(e.target.value)} />
        <div className="pb-2">{state}</div>
        {info?.locked && <Button icon="bx-lock-open-alt" loading={unlocking} onClick={() => setConfirm(true)}>Unlock</Button>}
        {info?.unlocked && <Button icon="bx-lock-alt" loading={locking} onClick={() => setConfirm(true)}>Lock</Button>}
      </div>
      <LoadError keys={["monthLock"]} className="mt-3" />
      <ConfirmModal
        open={confirm && Boolean(info)}
        title={`${info?.unlocked ? "Lock" : "Unlock"} — ${isMonth(month) ? monthLabel(month) : ""}`}
        message={info?.unlocked ? "Unlock hat jaayega aur mahina phir se lock ho jaayega." : "Is mahine ki attendance phir se badli ja sakegi."}
        confirmLabel={info?.unlocked ? "Lock karein" : "Unlock karein"}
        cancelLabel="Wapas"
        onConfirm={action}
        onClose={() => setConfirm(false)}
      />
    </Card>
  );
}

export default function JobsMonthLockTab() {
  const settings = useAppSelector((state) => state.attendance.resources.settings.data.settings);
  const today = todayInTz(settings.timezone);

  return (
    <div className="space-y-4">
      <RunJobs today={today} />
      <MonthLock today={today} limit={settings.regularizationDaysLimit} />
      <JobRuns timezone={settings.timezone} />
    </div>
  );
}
