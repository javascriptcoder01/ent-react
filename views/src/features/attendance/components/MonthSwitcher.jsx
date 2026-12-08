import Button from "@/components/common/Button";
import { monthLabel, shiftMonth } from "@/utils/attendanceTime";

export const isMonth = (value) => /^\d{4}-(0[1-9]|1[0-2])$/.test(value ?? "");

export default function MonthSwitcher({ month, onChange }) {
  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="sm" icon="bx-chevron-left" aria-label="Previous month" onClick={() => onChange(shiftMonth(month, -1))} />
      <h5 className="min-w-36 text-center text-base">{monthLabel(month)}</h5>
      <Button variant="outline" size="sm" icon="bx-chevron-right" aria-label="Next month" onClick={() => onChange(shiftMonth(month, 1))} />
    </div>
  );
}
