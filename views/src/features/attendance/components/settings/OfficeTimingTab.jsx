import { useEffect, useMemo, useState } from "react";
import Input, { Select } from "@/components/common/Input";
import { formatTime12, minutesToDuration, timeToMinutes, toLocalTime } from "@/utils/attendanceTime";
import { DEFAULT_TIMEZONE } from "../../attendance.constants";
import { useSettingsForm } from "../../hooks/useSettingsForm";
import SettingsSection from "../SettingsSection";

const FIELDS = ["timezone", "officeStartTime", "officeEndTime"];

// kuch browsers list mein "Asia/Calcutta" dete hain, isliye default aur current value alag se jodo
const zoneOptions = (current) =>
  [...new Set([DEFAULT_TIMEZONE, current, ...(Intl.supportedValuesOf?.("timeZone") ?? [])])]
    .filter(Boolean)
    .sort()
    .map((zone) => ({ value: zone, label: zone }));

// har 15 second mein ghadi update
function useClock(timeZone) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);
  return formatTime12(toLocalTime(now, timeZone));
}

export default function OfficeTimingTab() {
  const form = useSettingsForm(FIELDS);
  const { values, setValue, errors } = form;
  const zones = useMemo(() => zoneOptions(values.timezone), [values.timezone]);
  const clock = useClock(values.timezone);

  const start = timeToMinutes(values.officeStartTime);
  const end = timeToMinutes(values.officeEndTime);
  const shift = start !== null && end !== null && end > start ? minutesToDuration(end - start) : "—";

  return (
    <SettingsSection
      title="Office Timing"
      description="Saare attendance rules isi timezone aur office time se chalte hain."
      onSave={form.submit}
      onReset={form.reset}
      dirty={form.dirty}
      saving={form.saving}
      error={form.otherError}
    >
      <div className="form-grid">
        <div className="md:col-span-12">
          <Select label="Timezone" error={errors.timezone} options={zones} value={values.timezone} onChange={(e) => setValue("timezone", e.target.value)} />
          <p className="mt-1 text-xs">Abhi wahan time: {clock}</p>
        </div>
        <Input
          className="md:col-span-4"
          type="time"
          label="Office start"
          error={errors.officeStartTime}
          value={values.officeStartTime}
          onChange={(e) => setValue("officeStartTime", e.target.value)}
        />
        <Input
          className="md:col-span-4"
          type="time"
          label="Office end"
          error={errors.officeEndTime}
          value={values.officeEndTime}
          onChange={(e) => setValue("officeEndTime", e.target.value)}
        />
        <div className="md:col-span-4">
          <p className="label">Shift length</p>
          <p className="py-2 text-lg font-semibold text-heading">{shift}</p>
        </div>
      </div>
    </SettingsSection>
  );
}
