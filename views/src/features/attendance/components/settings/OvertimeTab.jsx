import Input from "@/components/common/Input";
import { computeCutoffs, formatTime12, minutesToTime } from "@/utils/attendanceTime";
import { useSettingsForm } from "../../hooks/useSettingsForm";
import SettingsSection from "../SettingsSection";
import { toNumber, YesNo } from "./fields";

const FIELDS = ["otEnabled", "otAfterMinutes"];

export default function OvertimeTab() {
  const form = useSettingsForm(FIELDS);
  const { values, setValue, errors } = form;
  const cutoffs = computeCutoffs({ ...form.all, ...values });

  return (
    <SettingsSection
      title="Overtime"
      description="Office band hone ke baad ka kaam OT mein ginna hai ya nahi."
      onSave={form.submit}
      onReset={form.reset}
      dirty={form.dirty}
      saving={form.saving}
      error={form.otherError}
    >
      <div className="grid gap-4 md:grid-cols-2">
        <YesNo label="Overtime (OT)" value={values.otEnabled} error={errors.otEnabled} onChange={(value) => setValue("otEnabled", value)} />
        {values.otEnabled && (
          <Input
            type="number"
            min="0"
            label="OT counted after N minutes past closing"
            error={errors.otAfterMinutes}
            value={values.otAfterMinutes}
            onChange={(e) => setValue("otAfterMinutes", toNumber(e.target.value))}
          />
        )}
      </div>
      {values.otEnabled && cutoffs && (
        <p className="mt-4 rounded-md bg-primary-soft px-4 py-3 text-primary">
          Closing {formatTime12(cutoffs.display.officeEnd)} → OT counts after {formatTime12(minutesToTime(cutoffs.otAfter))}
        </p>
      )}
    </SettingsSection>
  );
}
