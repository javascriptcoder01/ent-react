// ================= Attendance module: constants + auth adapter =================

// Object aur uske andar ke sab objects/arrays freeze karo
const deepFreeze = (value) => {
    Object.values(value).forEach((v) => v && typeof v === "object" && deepFreeze(v));
    return Object.freeze(value);
};
// ["A","B"] -> { A: "A", B: "B" }
const toEnum = (...keys) => Object.freeze(Object.fromEntries(keys.map((k) => [k, k])));

export const ATT_STATUS = toEnum("PRESENT", "LEAVE", "ABSENT", "HOLIDAY", "WEEK_OFF");
export const DAY_TYPE = toEnum("FULL", "HALF");
export const ATT_SOURCE = toEnum("GEO", "ADMIN", "REGULARIZATION", "LEAVE", "SYSTEM", "CALENDAR");
export const PUNCH_OUT_TYPE = toEnum("MANUAL", "AUTO");
export const REQUEST_STATUS = toEnum("PENDING", "APPROVED", "REJECTED", "CANCELLED", "AUTO");
export const LEAVE_SOURCE = toEnum("USER", "ADMIN", "SYSTEM");
export const BALANCE_LOG_REASON = toEnum("CREDIT", "USED", "REFUND", "CARRY_FORWARD", "LAPSE", "ADJUST");
export const HOLIDAY_TYPES = Object.freeze(["NATIONAL", "FESTIVAL", "OPTIONAL"]);

// ---------- Permissions ----------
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
export const ALL_ATT_PERMISSION_KEYS = Object.freeze(Object.values(ATT_PERMISSIONS));
export const DEFAULT_EMPLOYEE_PERMISSIONS = Object.freeze([
    ATT_PERMISSIONS.ATT_PUNCH,
    ATT_PERMISSIONS.ATT_VIEW_OWN,
    ATT_PERMISSIONS.LEAVE_APPLY,
]);
export const PERMISSION_JSON_KEY = "attendance"; // userpermissions.permissions ke andar hamari key

// ---------- Defaults (sql/attendance.sql ke defaults ke saath match) ----------
export const DEFAULT_SETTINGS = deepFreeze({
    timezone: "Asia/Kolkata",
    officeStartTime: "10:00",
    officeEndTime: "19:00",
    lateGraceMinutes: 15,
    halfDayAfterMinutes: 120,
    fullDayMinMinutes: 480,
    halfDayMinMinutes: 240,
    autoPunchOut: true,
    autoPunchOutAfterMinutes: 0,
    otEnabled: false,
    otAfterMinutes: 30,
    allowPunchOnOffDays: false,
    maxGpsAccuracyMeters: 200,
    regularizationDaysLimit: 7,
    halfDayRemainderFromBalance: true,
    leaveDeductOrder: ["CL", "PL", "SL"],
});

// 0 = Sunday ... 6 = Saturday
export const DEFAULT_WORKING_DAYS = deepFreeze(
    [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({ dayOfWeek, isWorking: dayOfWeek !== 0, weekRule: null })),
);

// carryForwardToCode: DB mein id banne ke baad carry_forward_to_type_id isi code se set hoga
const leaveType = (code, name, yearlyQuota, monthlyCredit, deductPriority, extra = {}) => ({
    code,
    name,
    yearlyQuota,
    monthlyCredit,
    isPaid: true,
    autoDeduct: true,
    carryForward: false,
    carryForwardToCode: null,
    maxCarryForward: null,
    deductPriority,
    isActive: true,
    ...extra,
});

export const DEFAULT_LEAVE_TYPES = deepFreeze([
    leaveType("CL", "Casual Leave", 12, 1, 1),
    leaveType("PL", "Privilege Leave", 12, 1, 2, { carryForward: true, carryForwardToCode: "PL", maxCarryForward: 30 }),
    leaveType("SL", "Sick Leave", 6, 0.5, 3),
    leaveType("ML", "Maternity Leave", 182, 0, 99, { autoDeduct: false }),
]);

// ---------- Auth adapter: JWT payload ko sirf yahin map karo ----------
const positiveInt = (value) => {
    const n = Number(value);
    return Number.isInteger(n) && n > 0 ? n : null;
};

export function getAuthUser(req) {
    const user = req?.user;
    if (!user) return null;

    const empId = positiveInt(user.id ?? user.emp_id ?? user.empId ?? user.userId);
    const appId = positiveInt(user.app_id ?? user.appId);
    if (!empId || !appId) return null;

    return {
        empId,
        appId,
        username: user.username ?? null,
        isMasterFromToken: [true, 1, "1"].includes(user.master), // sirf hint; admin check DB se hota hai
    };
}
