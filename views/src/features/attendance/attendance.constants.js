// attendance.constants.js — values backend (config/attendance.js) jaisi hi rakhein
export const ATTENDANCE_SLICE = "attendance";

// ["A","B"] -> { A: "A", B: "B" }
const toEnum = (...keys) => Object.freeze(Object.fromEntries(keys.map((k) => [k, k])));

export const ATT_STATUS = toEnum("PRESENT", "LEAVE", "ABSENT", "HOLIDAY", "WEEK_OFF");
export const DAY_TYPE = toEnum("FULL", "HALF");
export const ATT_SOURCE = toEnum("GEO", "ADMIN", "REGULARIZATION", "LEAVE", "SYSTEM", "CALENDAR");
export const REQUEST_STATUS = toEnum("PENDING", "APPROVED", "REJECTED", "CANCELLED", "AUTO");
export const HOLIDAY_TYPES = Object.freeze(["NATIONAL", "FESTIVAL", "OPTIONAL"]);

export const ATT_PERMISSIONS = toEnum(
  "ATT_PUNCH",
  "ATT_VIEW_OWN",
  "ATT_VIEW_ALL",
  "ATT_MARK",
  "ATT_APPROVE_REGULARIZATION",
  "LEAVE_APPLY",
  "LEAVE_APPROVE",
  "LEAVE_MANAGE_TYPES",
  "HOLIDAY_MANAGE",
  "ATT_SETTINGS_MANAGE",
  "OFFICE_LOCATION_MANAGE",
  "ATT_PERMISSION_MANAGE",
);

export const PERMISSION_LABELS = Object.freeze({
  ATT_PUNCH: "Punch In/ Punch Out",
  ATT_VIEW_OWN: "See your attendance",
  ATT_VIEW_ALL: "See all attendance",
  ATT_MARK: "Mark attendance manually",
  ATT_APPROVE_REGULARIZATION: "Approve regularization",
  LEAVE_APPLY: "Apply for leave",
  LEAVE_APPROVE: "Approve leaves",
  LEAVE_MANAGE_TYPES: "Manage leave types",
  HOLIDAY_MANAGE: "Manage holidays",
  ATT_SETTINGS_MANAGE: "Manage attendance settings",
  OFFICE_LOCATION_MANAGE: "Manage office locations",
  ATT_PERMISSION_MANAGE: "Manage permissions",
});

// tone baad mein Badge colours se map hoga
export const STATUS_META = Object.freeze({
  PRESENT: { label: "Present", tone: "green" },
  HALF: { label: "Half Day", tone: "amber" },
  LEAVE: { label: "Leave", tone: "blue" },
  ABSENT: { label: "Absent", tone: "red" },
  HOLIDAY: { label: "Holiday", tone: "purple" },
  WEEK_OFF: { label: "Week Off", tone: "gray" },
  NOT_MARKED: { label: "Not marked", tone: "gray" },
  UPCOMING: { label: "", tone: "none" },
});

export const GRACE_OPTIONS = Object.freeze([15, 30, 60, 120]); // minutes, custom bhi allowed
export const HALF_DAY_AFTER_OPTIONS = Object.freeze([30, 60, 120]); // minutes, custom bhi allowed
export const DEFAULT_TIMEZONE = "Asia/Kolkata";

export const ATTENDANCE_BASE_PATH = "/hr/attendance";
export const ATTENDANCE_MANAGEMENT_PATH = "/management/attendance";

// inmein se koi ek ho to HR hub mein "Attendance Management" button dikhta hai
export const SETTINGS_PERMISSIONS = Object.freeze([
  ATT_PERMISSIONS.ATT_SETTINGS_MANAGE,
  ATT_PERMISSIONS.HOLIDAY_MANAGE,
  ATT_PERMISSIONS.LEAVE_MANAGE_TYPES,
  ATT_PERMISSIONS.OFFICE_LOCATION_MANAGE,
  ATT_PERMISSIONS.ATT_PERMISSION_MANAGE,
]);

const tab = (label, icon, permission) => Object.freeze({ label, icon, permission });

export const ATTENDANCE_TABS = Object.freeze({
  punch: tab("Punch", "bx-fingerprint", ATT_PERMISSIONS.ATT_PUNCH),
  "my-attendance": tab("My Attendance", "bx-calendar-check", ATT_PERMISSIONS.ATT_VIEW_OWN),
  "my-leaves": tab("My Leaves", "bx-calendar-minus", ATT_PERMISSIONS.LEAVE_APPLY),
  "my-regularizations": tab("My Regularizations", "bx-time-five", ATT_PERMISSIONS.ATT_VIEW_OWN),
  report: tab("Report", "bx-bar-chart-alt-2", ATT_PERMISSIONS.ATT_VIEW_ALL),
  daily: tab("Daily", "bx-calendar-event", ATT_PERMISSIONS.ATT_VIEW_ALL),
  mark: tab("Mark Attendance", "bx-edit", ATT_PERMISSIONS.ATT_MARK),
  "leave-approvals": tab("Leave Approvals", "bx-check-circle", ATT_PERMISSIONS.LEAVE_APPROVE),
  "leave-balances": tab("Leave Balances", "bx-wallet", ATT_PERMISSIONS.LEAVE_APPROVE),
  "regularization-approvals": tab("Regularization Approvals", "bx-check-shield", ATT_PERMISSIONS.ATT_APPROVE_REGULARIZATION),
});
