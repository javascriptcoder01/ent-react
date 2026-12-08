import Button from "@/components/common/Button";
import { useSettingsForm } from "../../hooks/useSettingsForm";
import SettingsSection from "../SettingsSection";
import { summarizeWorkingDays } from "./workingDaysSummary";

const FIELDS = ["workingDays"];
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEKS = ["1st", "2nd", "3rd", "4th", "5th"];

const offWeeks = (weekRule) => (weekRule ? weekRule.split(",").map(Number) : []);

export default function WorkingDaysTab() {
  const form = useSettingsForm(FIELDS);
  const days = [...form.values.workingDays].sort((a, b) => a.dayOfWeek - b.dayOfWeek);

  const patch = (dayOfWeek, changes) =>
    form.setValue("workingDays", days.map((day) => (day.dayOfWeek === dayOfWeek ? { ...day, ...changes } : day)));

  const toggleWeek = (day, week) => {
    const current = offWeeks(day.weekRule);
    const next = current.includes(week) ? current.filter((w) => w !== week) : [...current, week].sort();
    patch(day.dayOfWeek, { weekRule: next.join(",") || null });
  };

  return (
    <SettingsSection
      title="Working Days"
      description={summarizeWorkingDays(days)}
      onSave={form.submit}
      onReset={form.reset}
      dirty={form.dirty}
      saving={form.saving}
      error={form.errors.workingDays || form.otherError}
    >
      <ul className="divide-y divide-border">
        {days.map((day) => (
          <li key={day.dayOfWeek} className="flex flex-col gap-2 py-3 md:flex-row md:items-center md:gap-4">
            <span className="w-28 font-medium text-heading">{DAY_NAMES[day.dayOfWeek]}</span>
            <div className="flex gap-1">
              <Button size="sm" variant={day.isWorking ? "primary" : "outline"} aria-pressed={day.isWorking} onClick={() => patch(day.dayOfWeek, { isWorking: true })}>
                Working
              </Button>
              <Button size="sm" variant={day.isWorking ? "outline" : "danger"} aria-pressed={!day.isWorking} onClick={() => patch(day.dayOfWeek, { isWorking: false, weekRule: null })}>
                Off
              </Button>
            </div>
            {day.isWorking && (
              <fieldset className="flex flex-wrap items-center gap-3 text-xs">
                <legend className="sr-only">{DAY_NAMES[day.dayOfWeek]} off weeks</legend>
                <span>Off on these weeks:</span>
                {WEEKS.map((label, index) => (
                  <label key={label} className="flex items-center gap-1">
                    <input type="checkbox" checked={offWeeks(day.weekRule).includes(index + 1)} onChange={() => toggleWeek(day, index + 1)} />
                    {label}
                  </label>
                ))}
              </fieldset>
            )}
          </li>
        ))}
      </ul>
    </SettingsSection>
  );
}
