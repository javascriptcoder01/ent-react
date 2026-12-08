import Input from "@/components/common/Input";
import { GRACE_OPTIONS, HALF_DAY_AFTER_OPTIONS } from "../../attendance.constants";
import { useSettingsForm } from "../../hooks/useSettingsForm";
import SettingsSection from "../SettingsSection";
import TimePreview from "../TimePreview";
import { DurationInput, PresetMinutes, toNumber, YesNo } from "./fields";

const FIELDS = [
  "lateGraceMinutes", "halfDayAfterMinutes", "fullDayMinMinutes", "halfDayMinMinutes", "autoPunchOut",
  "autoPunchOutAfterMinutes", "halfDayRemainderFromBalance", "allowPunchOnOffDays", "maxGpsAccuracyMeters",
  "regularizationDaysLimit",
];

export default function LateHalfDayTab() {
  const form = useSettingsForm(FIELDS);
  const { values, setValue, errors } = form;

  const field = (name) => ({ value: values[name], error: errors[name], onChange: (value) => setValue(name, value) });
  const number = (name) => ({
    type: "number",
    value: values[name],
    error: errors[name],
    onChange: (event) => setValue(name, toNumber(event.target.value)),
  });

  return (
    <SettingsSection
      title="Late & Half Day"
      description="Late, half day aur auto punch-out ke rules."
      onSave={form.submit}
      onReset={form.reset}
      dirty={form.dirty}
      saving={form.saving}
      error={form.otherError}
    >
      <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
        <div className="grid content-start gap-4 md:grid-cols-2">
          <PresetMinutes label="Late grace" options={[...GRACE_OPTIONS]} {...field("lateGraceMinutes")} />
          <PresetMinutes label="Half day after" options={[...HALF_DAY_AFTER_OPTIONS]} {...field("halfDayAfterMinutes")} />
          <DurationInput label="Full day min hours" {...field("fullDayMinMinutes")} />
          <DurationInput label="Half day min hours" {...field("halfDayMinMinutes")} />
          <YesNo label="Auto punch-out" {...field("autoPunchOut")} />
          <Input label="Minutes after closing" min="0" disabled={!values.autoPunchOut} {...number("autoPunchOutAfterMinutes")} />
          <YesNo label="Half day: baaki aadha leave se" {...field("halfDayRemainderFromBalance")} />
          <YesNo label="Holiday / week off pe punch" {...field("allowPunchOnOffDays")} />
          <Input label="GPS accuracy limit (m)" min="10" {...number("maxGpsAccuracyMeters")} />
          <Input label="Regularization limit (days)" min="0" {...number("regularizationDaysLimit")} />
        </div>
        <div className="xl:sticky xl:top-4 xl:self-start">
          {/* office time doosre tab ka hai, isliye saved settings ke upar is form ki values */}
          <TimePreview settings={{ ...form.all, ...values }} />
        </div>
      </div>
    </SettingsSection>
  );
}
