// Regularization request (modal)
import { useState } from "react";
import Button from "@/components/common/Button";
import Input, { Textarea } from "@/components/common/Input";
import Modal from "@/features/attendance/components/AttModal";
import { formatTime12, minutesToDuration, previewDay } from "@/utils/attendanceTime";
import { validateRegularizationForm } from "@/validations/attendance.validation";
import { createRegularization } from "../../attendanceActions";
import { useSaveOp } from "../../hooks/useSaveOp";
import MonthLockNotice from "../MonthLockNotice";

function previewText(values, settings, calendar) {
  const preview = previewDay(values.requestedPunchIn, values.requestedPunchOut, settings);
  if (!preview) return { ok: true, text: "" }; // galat time par validation error dikhega
  // chhutti wale din sirf full day chalta hai
  if (calendar !== "WORKING" && preview.dayType !== "FULL") return { ok: false, text: "Chhutti wale din sirf Full Day ki request jaati hai" };
  if (!preview.dayType) return { ok: false, text: "Kam ghante — request nahi jaayegi" };

  const range = `${formatTime12(values.requestedPunchIn)} – ${formatTime12(values.requestedPunchOut)}`;
  const type = preview.dayType === "FULL" ? "Full Day" : "Half Day";
  return { ok: true, text: `${range} · ${minutesToDuration(preview.workMinutes)} · ${type}` };
}

export default function RegularizeForm({ day, settings, today, onClose }) {
  const [values, setValues] = useState({
    date: day.attDate,
    requestedPunchIn: settings.officeStartTime,
    requestedPunchOut: settings.officeEndTime,
    reason: "",
  });
  const [errors, setErrors] = useState({});
  const [tried, setTried] = useState(false); // purana error na dikhe
  const [save, saving] = useSaveOp(createRegularization);
  const preview = previewText(values, settings, day.calendar);

  const bind = (name) => ({
    value: values[name],
    error: errors[name],
    onChange: (event) => {
      setValues((current) => ({ ...current, [name]: event.target.value }));
      setErrors((current) => ({ ...current, [name]: "" }));
    },
  });

  const submit = (event) => {
    event.preventDefault();
    const found = validateRegularizationForm(values, { today, daysLimit: Number(settings.regularizationDaysLimit) });
    setErrors(found);
    if (Object.keys(found).length) return;
    setTried(true);
    save({ ...values, reason: values.reason.trim() }, onClose);
  };

  return (
    <Modal open title="Regularization request" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Input type="date" label="Date" readOnly {...bind("date")} />
        <div className="grid grid-cols-2 gap-3">
          <Input type="time" label="Punch in" {...bind("requestedPunchIn")} />
          <Input type="time" label="Punch out" {...bind("requestedPunchOut")} />
        </div>
        {preview.text && (
          <p className={`rounded-md px-4 py-2 ${preview.ok ? "bg-primary-soft text-primary" : "bg-danger/10 text-danger"}`}>{preview.text}</p>
        )}
        <Textarea label="Reason" required maxLength={500} {...bind("reason")} />
        {tried && <MonthLockNotice op="createRegularization" date={values.date} />}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button type="submit" loading={saving} disabled={!preview.ok}>Submit</Button>
        </div>
      </form>
    </Modal>
  );
}
