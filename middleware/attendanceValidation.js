// ================= Attendance validators =================
// validateTemplate() jaisa pattern: har validator "" (sahi) ya error message deta hai.
import {
    ALL_ATT_PERMISSION_KEYS,
    ATT_STATUS,
    DAY_TYPE,
    DEFAULT_SETTINGS,
    HOLIDAY_TYPES,
    REQUEST_STATUS,
} from "../config/attendance.js";
import { isValidDateStr, isValidMonthStr, isValidTime, isValidTimezone, timeToMinutes } from "../utils/attendanceTime.js";
import { isValidLatLng } from "../utils/geo.js";
import { sendError } from "../utils/attendanceResponse.js";

export const validate =
    (fn, source = "body") =>
    (req, res, next) => {
        const message = fn(req[source] ?? {});
        if (message) return sendError(res, 400, message, "VALIDATION_ERROR");
        return next();
    };

// ---------- Small helpers ----------
const MAX_LEAVE_RANGE_DAYS = 366;
const isNumeric = (v) => (typeof v === "number" || (typeof v === "string" && v.trim() !== "")) && Number.isFinite(Number(v));
const isInt = (v, min, max) => isNumeric(v) && Number.isInteger(Number(v)) && Number(v) >= min && Number(v) <= max;
const isId = (v) => isInt(v, 1, Number.MAX_SAFE_INTEGER);
const isNumberIn = (v, min, max) => isNumeric(v) && Number(v) >= min && Number(v) <= max;
const isHalfStep = (v) => isNumeric(v) && Number.isInteger(Number(v) * 2);
const isText = (v, min, max) => typeof v === "string" && v.trim().length >= min && v.trim().length <= max;
const isOptionalText = (v, max) => v === undefined || v === null || (typeof v === "string" && v.length <= max);
const isOptionalBool = (v) => v === undefined || typeof v === "boolean";
const isPlainObject = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const firstError = (checks) => checks.find(([ok]) => !ok)?.[1] ?? "";
const badBool = (body, keys) => keys.find((k) => !isOptionalBool(body[k]));

// ---------- Attendance ----------
export const validateMonthQuery = (q = {}) =>
    firstError([
        [isValidMonthStr(q.month), "month is required (YYYY-MM)"],
        [q.empId === undefined || isId(q.empId), "Invalid empId"],
    ]);

export const validatePunch = (b = {}) =>
    firstError([
        [isValidLatLng(b.lat, b.lng), "Valid lat and lng are required"],
        [b.accuracy === undefined || b.accuracy === null || isNumberIn(b.accuracy, 0, 1e7), "Invalid accuracy"],
    ]);

export function validateMark(b = {}) {
    const hasTime = (v) => v !== undefined && v !== null && v !== "";
    const error = firstError([
        [isId(b.empId), "empId is required"],
        [isValidDateStr(b.date), "Valid date is required (YYYY-MM-DD)"],
        [Object.values(ATT_STATUS).includes(b.status), "Invalid status"],
        [b.status !== ATT_STATUS.PRESENT || Boolean(b.dayType), "dayType is required for PRESENT"],
        [!b.dayType || Object.values(DAY_TYPE).includes(b.dayType), "Invalid dayType"],
        [!hasTime(b.punchIn) || isValidTime(b.punchIn), "punchIn must be HH:mm"],
        [!hasTime(b.punchOut) || isValidTime(b.punchOut), "punchOut must be HH:mm"],
        [isOptionalText(b.remarks, 500), "remarks max 500 characters"],
    ]);
    if (error) return error;
    if (hasTime(b.punchIn) && hasTime(b.punchOut) && timeToMinutes(b.punchOut) <= timeToMinutes(b.punchIn)) {
        return "punchOut must be after punchIn";
    }
    return "";
}

export const validateRegularization = (b = {}) =>
    firstError([
        [isValidDateStr(b.date), "Valid date is required (YYYY-MM-DD)"],
        [isValidTime(b.requestedPunchIn), "requestedPunchIn must be HH:mm"],
        [isValidTime(b.requestedPunchOut), "requestedPunchOut must be HH:mm"],
        [timeToMinutes(b.requestedPunchOut) > timeToMinutes(b.requestedPunchIn), "Punch out must be after punch in"],
        [isText(b.reason, 3, 500), "Reason is required (3-500 characters)"],
    ]);

export const validateReview = (b = {}) =>
    firstError([
        [[REQUEST_STATUS.APPROVED, REQUEST_STATUS.REJECTED].includes(b.status), "status must be APPROVED or REJECTED"],
        [isOptionalText(b.adminRemark, 500), "adminRemark max 500 characters"],
    ]);

// ---------- Leave ----------
const rangeDays = (from, to) => (Date.parse(to) - Date.parse(from)) / 86400000 + 1;

export function validateLeaveApply(b = {}) {
    const error = firstError([
        [isId(b.leaveTypeId), "leaveTypeId is required"],
        [isValidDateStr(b.fromDate) && isValidDateStr(b.toDate), "Valid fromDate and toDate are required"],
        [b.dayType === undefined || Object.values(DAY_TYPE).includes(b.dayType), "Invalid dayType"],
        [isText(b.reason, 3, 500), "Reason is required (3-500 characters)"],
    ]);
    if (error) return error;
    if (b.fromDate > b.toDate) return "fromDate cannot be after toDate";
    if (rangeDays(b.fromDate, b.toDate) > MAX_LEAVE_RANGE_DAYS) return `Leave range max ${MAX_LEAVE_RANGE_DAYS} days`;
    if (b.dayType === DAY_TYPE.HALF && b.fromDate !== b.toDate) return "Half day leave must be a single day";
    return "";
}

export const validateLeaveAdmin = (b = {}) => (isId(b.empId) ? validateLeaveApply(b) : "empId is required");

export const validateBalanceAdjust = (b = {}) =>
    firstError([
        [isId(b.empId), "empId is required"],
        [isId(b.leaveTypeId), "leaveTypeId is required"],
        [isHalfStep(b.change) && Number(b.change) !== 0 && Math.abs(Number(b.change)) <= 999, "change must be non-zero, in steps of 0.5"],
        [isText(b.reason, 3, 500), "Reason is required (3-500 characters)"],
    ]);

export function validateLeaveType(b = {}) {
    const flag = badBool(b, ["isPaid", "autoDeduct", "carryForward", "isActive"]);
    const nullable = (v) => v === undefined || v === null;
    return firstError([
        [typeof b.code === "string" && /^[A-Z][A-Z0-9_]{1,9}$/.test(b.code), "code: 2-10 chars, A-Z, 0-9 or _, starting with a letter"],
        [isText(b.name, 2, 100), "name is required (2-100 characters)"],
        [isNumberIn(b.yearlyQuota, 0, 366) && isHalfStep(b.yearlyQuota), "yearlyQuota must be 0-366 (0.5 steps)"],
        [isNumberIn(b.monthlyCredit, 0, 31) && isHalfStep(b.monthlyCredit), "monthlyCredit must be 0-31 (0.5 steps)"],
        [!flag, `${flag} must be true or false`],
        [nullable(b.carryForwardToTypeId) || isId(b.carryForwardToTypeId), "Invalid carryForwardToTypeId"],
        [nullable(b.maxCarryForward) || (isNumberIn(b.maxCarryForward, 0, 999) && isHalfStep(b.maxCarryForward)), "maxCarryForward must be 0-999 or null"],
        [b.deductPriority === undefined || isInt(b.deductPriority, 0, 999), "deductPriority must be 0-999"],
    ]);
}

// ---------- Setup ----------
export const validateHoliday = (b = {}) =>
    firstError([
        [isValidDateStr(b.holidayDate), "Valid holidayDate is required (YYYY-MM-DD)"],
        [isText(b.name, 2, 150), "name is required (2-150 characters)"],
        [HOLIDAY_TYPES.includes(b.type), `type must be one of ${HOLIDAY_TYPES.join(", ")}`],
        [isOptionalBool(b.isActive), "isActive must be true or false"],
    ]);

export const validateOfficeLocation = (b = {}) =>
    firstError([
        [isText(b.name, 2, 150), "name is required (2-150 characters)"],
        [isValidLatLng(b.latitude, b.longitude), "Valid latitude and longitude are required"],
        [isInt(b.radiusMeters, 20, 5000), "radiusMeters must be 20-5000"],
        [isOptionalBool(b.isActive), "isActive must be true or false"],
    ]);

const NUMBER_RANGES = {
    lateGraceMinutes: [0, 720],
    halfDayAfterMinutes: [1, 1439],
    fullDayMinMinutes: [1, 1440],
    halfDayMinMinutes: [1, 1440],
    autoPunchOutAfterMinutes: [0, 720],
    otAfterMinutes: [0, 720],
    maxGpsAccuracyMeters: [10, 5000],
    regularizationDaysLimit: [0, 90],
};
const BOOLEAN_KEYS = ["autoPunchOut", "otEnabled", "allowPunchOnOffDays", "halfDayRemainderFromBalance"];
const isDeductOrder = (v) =>
    Array.isArray(v) && v.every((code) => typeof code === "string" && /^[A-Z][A-Z0-9_]{1,9}$/.test(code)) && new Set(v).size === v.length;

// Type + range, ek key ke liye
function settingError(key, value) {
    if (key === "timezone") return isValidTimezone(value) ? "" : "Invalid timezone";
    if (key === "officeStartTime" || key === "officeEndTime") return isValidTime(value) ? "" : `${key} must be HH:mm`;
    if (key === "leaveDeductOrder") return isDeductOrder(value) ? "" : "leaveDeductOrder must be a list of unique leave codes";
    if (BOOLEAN_KEYS.includes(key)) return typeof value === "boolean" ? "" : `${key} must be true or false`;
    const [min, max] = NUMBER_RANGES[key];
    return isInt(value, min, max) ? "" : `${key} must be ${min}-${max}`;
}

// Poore merged settings: har field + aapas ke rules
export function validateSettingsValues(s = {}) {
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
        const error = settingError(key, s[key]);
        if (error) return error;
    }
    const shift = timeToMinutes(s.officeEndTime) - timeToMinutes(s.officeStartTime);
    return firstError([
        [shift > 0, "officeEndTime must be after officeStartTime"],
        [Number(s.halfDayAfterMinutes) > Number(s.lateGraceMinutes), "halfDayAfterMinutes must be more than lateGraceMinutes"],
        [Number(s.halfDayAfterMinutes) < shift, "halfDayAfterMinutes must be less than the shift length"],
        [Number(s.halfDayMinMinutes) < Number(s.fullDayMinMinutes), "halfDayMinMinutes must be less than fullDayMinMinutes"],
    ]);
}

// Partial update: sirf bheje gaye keys ke type check
export function validateSettingsBody(b) {
    if (!isPlainObject(b) || !Object.keys(b).length) return "No settings provided";
    for (const [key, value] of Object.entries(b)) {
        if (!Object.hasOwn(DEFAULT_SETTINGS, key)) return `Unknown setting: ${key}`;
        const error = settingError(key, value);
        if (error) return error;
    }
    return "";
}

// body = [..7 days] ya { workingDays: [..] }
export function validateWorkingDays(b = {}) {
    const days = Array.isArray(b) ? b : b.workingDays;
    if (!Array.isArray(days) || days.length !== 7) return "Exactly 7 working days are required";
    if (!days.every((d) => isPlainObject(d) && isInt(d.dayOfWeek, 0, 6) && typeof d.isWorking === "boolean")) {
        return "Each day needs dayOfWeek (0-6) and isWorking";
    }
    if (new Set(days.map((d) => Number(d.dayOfWeek))).size !== 7) return "dayOfWeek must be unique";

    const badRule = days.some((d) => {
        if (d.weekRule === undefined || d.weekRule === null || d.weekRule === "") return false;
        if (typeof d.weekRule !== "string" || !/^[1-5](,[1-5])*$/.test(d.weekRule)) return true;
        const weeks = d.weekRule.split(",");
        return new Set(weeks).size !== weeks.length;
    });
    if (badRule) return 'weekRule must look like "2,4" (weeks 1-5)';
    return days.some((d) => d.isWorking) ? "" : "At least one day must be working";
}

export const validatePermissions = (b = {}) =>
    firstError([
        [isId(b.empId), "empId is required"],
        [Array.isArray(b.permissions) && b.permissions.every((p) => ALL_ATT_PERMISSION_KEYS.includes(p)), "permissions must be a list of known keys"],
    ]);
