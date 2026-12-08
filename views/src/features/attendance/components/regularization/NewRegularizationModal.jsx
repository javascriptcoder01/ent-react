// Pehle date chuno; allowed ho to wahi RegularizeForm (F3)
import { useEffect, useState } from "react";
import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import Modal from "@/features/attendance/components/AttModal";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { canRegularize, todayInTz } from "@/utils/attendanceTime";
import { fetchMyMonth } from "../../attendanceActions";
import { selectResource } from "../../attendanceSelectors";
import RegularizeForm from "../month/RegularizeForm";
import LoadError from "@/features/attendance/components/LoadError";

const daysBefore = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) - days * 86400000).toISOString().slice(0, 10);

export default function NewRegularizationModal({ settings, requests, onClose }) {
  const dispatch = useAppDispatch();
  const { data, error } = useAppSelector(selectResource("myMonth"));
  const [date, setDate] = useState("");
  const [confirmed, setConfirmed] = useState(null); // form khulne ke baad din fix
  const today = todayInTz(settings.timezone);
  const month = date.slice(0, 7);

  useEffect(() => {
    if (month) dispatch(fetchMyMonth({ month }));
  }, [dispatch, month]);

  if (confirmed) return <RegularizeForm day={confirmed} settings={settings} today={today} onClose={onClose} />;

  const day = date && data?.month === month ? data.days.find((item) => item.attDate === date) : null;
  let check = day ? canRegularize(day, settings, today) : null;
  if (check?.ok && requests.some((r) => r.attDate === date && r.status === "PENDING")) {
    check = { ok: false, reason: "Is date ki request pehle se pending hai" };
  }

  return (
    <Modal open title="Nayi regularization request" onClose={onClose}>
      <div className="space-y-4">
        <Input
          type="date"
          label="Date"
          required
          min={daysBefore(today, Number(settings.regularizationDaysLimit))}
          max={today}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        {date && !day && !error && <ErrorMessage tone="info" message="Check kar rahe hain…" />}
        {date && <LoadError keys={["myMonth"]} />}
        {check && !check.ok && <ErrorMessage tone="warning" message={`Request nahi bhej sakte: ${check.reason}`} />}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button disabled={!check?.ok} onClick={() => setConfirmed(day)}>Aage badhein</Button>
        </div>
      </div>
    </Modal>
  );
}
