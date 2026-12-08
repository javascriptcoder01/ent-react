// Read-only policy (print karke employees ko de sakte hain) + setup checklist
import { useEffect } from "react";
import { Link } from "react-router-dom";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { useAttendancePermission } from "@/hooks/useAttendancePermission";
import { computeCutoffs, formatTime12, minutesToTime, todayInTz } from "@/utils/attendanceTime";
import { ATT_PERMISSIONS as P, ATTENDANCE_MANAGEMENT_PATH } from "../../attendance.constants";
import { fetchHolidays, fetchPermissions } from "../../attendanceActions";
import { selectResource } from "../../attendanceSelectors";
import LoadError from "../LoadError";
import { carryText } from "./carryText";
import { summarizeWorkingDays } from "./workingDaysSummary";

// 480 -> "8h", 270 -> "4h 30m"
const hours = (minutes) => `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}m` : ""}`;

// backend jaisa order: pehle settings ka deduct order, phir baaki (priority se)
function autoDeductCodes(types, order = []) {
  const rank = (type) => (order.includes(type.code) ? order.indexOf(type.code) : order.length);
  return types
    .filter((type) => type.isActive && type.autoDeduct && type.isPaid)
    .sort((a, b) => rank(a) - rank(b))
    .map((type) => type.code);
}

function policyLines({ settings, workingDays, offices, leaveTypes }, holidayCount) {
  const cutoffs = computeCutoffs(settings);
  const lines = [];

  if (cutoffs) {
    const { officeStart, officeEnd, onTimeUntil, lateFrom, halfDayAfter, autoPunchOutAt } = cutoffs.display;
    lines.push(["bx-time", `Office timing ${formatTime12(officeStart)} – ${formatTime12(officeEnd)} (${settings.timezone})`]);
    lines.push(["bx-calendar-week", `Working days: ${summarizeWorkingDays(workingDays)}`]);
    const late = cutoffs.halfDayAfter > cutoffs.lateAfter ? `${formatTime12(lateFrom)} – ${formatTime12(halfDayAfter)} late, ` : "";
    lines.push(["bx-alarm-exclamation", `${formatTime12(onTimeUntil)} tak on time, ${late}${formatTime12(halfDayAfter)} ke baad half day`]);
    lines.push(["bx-hourglass", `Full day ${hours(settings.fullDayMinMinutes)}, half day ${hours(settings.halfDayMinMinutes)}`]);
    lines.push(["bx-log-out", settings.autoPunchOut ? `${formatTime12(autoPunchOutAt)} pe auto punch-out` : "Auto punch-out: Off"]);
    lines.push(["bx-stopwatch", settings.otEnabled ? `OT: ${formatTime12(minutesToTime(cutoffs.otAfter))} ke baad ginti hai` : "OT: Off"]);
  }

  const codes = autoDeductCodes(leaveTypes, settings.leaveDeductOrder);
  lines.push([
    "bx-calendar-x",
    codes.length ? `Punch-in na karne par leave balance (${codes.join(" → ")}) se katega, balance 0 to Absent` : "Punch-in na karne par Absent",
  ]);
  if (settings.halfDayRemainderFromBalance) lines.push(["bx-adjust", "Half day ka baaki aadha din leave balance se katega"]);
  if (settings.allowPunchOnOffDays) lines.push(["bx-calendar-plus", "Holiday / week off par bhi punch kar sakte hain"]);
  lines.push(["bx-revision", `Regularization ${settings.regularizationDaysLimit} din tak`]);
  lines.push(["bx-gift", `Holidays this year: ${holidayCount ?? "…"}`]);

  const radius = offices.map((office) => `${office.radiusMeters} m`).join(", ");
  lines.push(["bx-map-pin", `Office locations: ${offices.length}${offices.length ? ` (${radius} radius)` : ""}`]);
  return lines;
}

function CheckItem({ done, label, to, action = "Set karein" }) {
  const icon = { true: "bxs-check-circle text-success", false: "bx-circle", undefined: "bx-info-circle" }[done];
  return (
    <li className="flex flex-wrap items-center gap-2 py-2">
      <i className={`bx ${icon} text-xl`} aria-hidden="true" />
      <span className="flex-1 text-heading">
        {done !== undefined && <span className="sr-only">{done ? "Ho gaya: " : "Baaki: "}</span>}
        {label}
      </span>
      {to && <Link className="font-medium text-primary underline" to={`${ATTENDANCE_MANAGEMENT_PATH}/${to}`}>{action}</Link>}
    </li>
  );
}

export default function PolicyOverview() {
  const dispatch = useAppDispatch();
  const { can } = useAttendancePermission();
  const bundle = useAppSelector((state) => state.attendance.resources.settings.data);
  const holidays = useAppSelector(selectResource("holidays"));
  const access = useAppSelector(selectResource("permissions"));
  const year = Number(todayInTz(bundle.settings.timezone).slice(0, 4));
  const mayManageAccess = can(P.ATT_PERMISSION_MANAGE);

  useEffect(() => {
    dispatch(fetchHolidays({ year }));
  }, [dispatch, year]);

  useEffect(() => {
    if (mayManageAccess) dispatch(fetchPermissions({ search: "" }));
  }, [dispatch, mayManageAccess]);

  const holidayCount = holidays.params?.year === year && holidays.data ? holidays.data.filter((h) => h.isActive !== false).length : null;
  const employees = access.params?.search === "" ? access.data?.employees : undefined;
  const withMenu = employees?.filter((employee) => employee.menuAccess).length;
  const types = bundle.leaveTypes.filter((type) => type.isActive);
  const link = (permission, to) => (can(permission) ? to : null);

  return (
    <div className="space-y-4">
      <Card
        title="Attendance Policy"
        actions={
          <span className="print:hidden">
            <Button size="sm" variant="outline" icon="bx-printer" onClick={() => window.print()}>Print policy</Button>
          </span>
        }
      >
        <LoadError keys={["holidays"]} className="mb-3" />
        <ul className="space-y-2">
          {policyLines(bundle, holidayCount).map(([icon, text]) => (
            <li key={icon} className="flex gap-2 text-heading">
              <i className={`bx ${icon} mt-0.5 text-lg text-primary`} aria-hidden="true" />
              <span>{text}</span>
            </li>
          ))}
        </ul>

        <h6 className="mt-6 mb-2">Leave policy</h6>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                {["Type", "Yearly quota", "Monthly credit", "Paid", "Auto-deduct", "Carry forward"].map((header) => <th key={header}>{header}</th>)}
              </tr>
            </thead>
            <tbody>
              {types.map((type) => (
                <tr key={type.id}>
                  <td><b className="text-heading">{type.code}</b> — {type.name}</td>
                  <td>{Number(type.yearlyQuota)}</td>
                  <td>{Number(type.monthlyCredit)}</td>
                  <td>{type.isPaid ? "Yes" : "No"}</td>
                  <td>{type.autoDeduct ? "Yes" : "No"}</td>
                  <td className="whitespace-nowrap">{carryText(type, bundle.leaveTypes)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Setup checklist" className="print:hidden">
        <LoadError keys={["permissions"]} className="mb-3" />
        <ul className="divide-y divide-border">
          <CheckItem done={bundle.offices.length > 0} label="Office location add hui" to={link(P.OFFICE_LOCATION_MANAGE, "office-locations")} />
          <CheckItem done={holidayCount > 0} label={`${year} ke holidays add hue`} to={link(P.HOLIDAY_MANAGE, "holidays")} />
          {/* "reviewed" ka koi record nahi hota, isliye bina tick */}
          <CheckItem label="Leave types ek baar check karein" to={link(P.LEAVE_MANAGE_TYPES, "leave-policy")} action="Check karein" />
          {mayManageAccess && (
            <CheckItem
              done={withMenu > 0}
              label={`Employees ko Attendance menu diya${employees ? ` (${withMenu} / ${employees.length})` : ""}`}
              to="employee-access"
            />
          )}
          <CheckItem label="Optional — Leave Balances me opening balance dein" to={link(P.LEAVE_APPROVE, "leave-balances")} action="Kholein" />
        </ul>
      </Card>
    </div>
  );
}
