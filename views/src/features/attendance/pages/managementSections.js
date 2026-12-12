// Attendance Management Sections - Defines the sections available in the attendance management interface
import { ATT_PERMISSIONS as P, SETTINGS_PERMISSIONS } from "../attendance.constants";
import LeaveBalancesSection from "../components/leave/LeaveBalancesSection";
import HolidaysTab from "../components/settings/HolidaysTab";
import JobsMonthLockTab from "../components/settings/JobsMonthLockTab";
import LateHalfDayTab from "../components/settings/LateHalfDayTab";
import LeaveTypesTab from "../components/settings/LeaveTypesTab";
import OfficeLocationTab from "../components/settings/OfficeLocationTab";
import OfficeTimingTab from "../components/settings/OfficeTimingTab";
import OvertimeTab from "../components/settings/OvertimeTab";
import PermissionsTab from "../components/settings/PermissionsTab";
import PolicyOverview from "../components/settings/PolicyOverview";
import WorkingDaysTab from "../components/settings/WorkingDaysTab";

const section = (id, label, icon, permissions, Component) => ({ id, label, icon, permissions, Component });

export const MANAGEMENT_SECTIONS = [
  section("overview", "Overview", "bx-home-alt", [...SETTINGS_PERMISSIONS, P.LEAVE_APPROVE], PolicyOverview),
  section("timing", "Office Timing", "bx-time", [P.ATT_SETTINGS_MANAGE], OfficeTimingTab),
  section("working-days", "Working Days", "bx-calendar-week", [P.ATT_SETTINGS_MANAGE], WorkingDaysTab),
  section("holidays", "Holidays", "bx-gift", [P.HOLIDAY_MANAGE], HolidaysTab),
  section("late-half-day", "Late & Half Day", "bx-alarm-exclamation", [P.ATT_SETTINGS_MANAGE], LateHalfDayTab),
  section("overtime", "Overtime", "bx-stopwatch", [P.ATT_SETTINGS_MANAGE], OvertimeTab),
  section("leave-policy", "Leave Policy", "bx-list-check", [P.LEAVE_MANAGE_TYPES], LeaveTypesTab),
  section("office-locations", "Office Locations", "bx-map-pin", [P.OFFICE_LOCATION_MANAGE], OfficeLocationTab),
  section("employee-access", "Employee Access", "bx-shield-quarter", [P.ATT_PERMISSION_MANAGE], PermissionsTab),
  section("leave-balances", "Leave Balances", "bx-wallet", [P.LEAVE_APPROVE], LeaveBalancesSection),
  section("jobs", "Jobs & Month Lock", "bx-calendar-exclamation", [P.ATT_SETTINGS_MANAGE], JobsMonthLockTab),
];
