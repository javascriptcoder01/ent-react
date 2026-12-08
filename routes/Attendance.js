// ================= Attendance routes (saare batches isi file mein) =================
import express from "express";
const router = express.Router();

import { ATT_PERMISSIONS as P } from "../config/attendance.js";
import { attachAttendanceAccess, requireAttendancePermission as can } from "../middleware/attendancePermission.js";
import {
    validate,
    validateBalanceAdjust,
    validateHoliday,
    validateLeaveAdmin,
    validateLeaveApply,
    validateLeaveType,
    validateMark,
    validateMonthQuery,
    validateOfficeLocation,
    validatePermissions,
    validatePunch,
    validateRegularization,
    validateReview,
    validateSettingsBody,
    validateWorkingDays,
} from "../middleware/attendanceValidation.js";
import { attendanceErrorHandler } from "../utils/attendanceResponse.js";
import { isValidDateStr } from "../utils/attendanceTime.js";
import {
    adjustLeaveBalance,
    adminAddLeave,
    applyLeave,
    approveLeave,
    approveRegularizationCtrl,
    cancelLeave,
    cancelRegularization,
    createHoliday,
    createLeaveType,
    createOfficeLocation,
    createRegularization,
    deleteHoliday,
    deleteLeaveType,
    deleteOfficeLocation,
    getBalanceLogs,
    getDaily,
    getJobRuns,
    getMonthLockStatus,
    getMyBalance,
    getMyBalanceLogs,
    getMyLeaves,
    getMyRegularizations,
    getMyMonth,
    getMyPermissions,
    getReport,
    getSettings,
    getToday,
    getUserMonth,
    listBalances,
    listEmployeePermissions,
    listHolidays,
    listLeaveRequests,
    listLeaveTypes,
    listOfficeLocations,
    listRegularizations,
    lockMonth,
    markAttendance,
    punchIn,
    punchOut,
    rejectLeave,
    rejectRegularization,
    resetEmployeePermissions,
    triggerDayClose,
    triggerMonthEnd,
    unlockMonth,
    updateEmployeePermissions,
    updateHoliday,
    updateLeaveType,
    updateMenuAccess,
    updateOfficeLocation,
    updateSettings,
} from "../controllers/attendanceCtrl.js";

// :id / :empId positive integer hona chahiye
const validParam = (name) =>
    validate((params) => (/^[1-9]\d{0,9}$/.test(params[name]) ? "" : `${name} must be a positive integer`), "params");

// PUT /settings mein settings ke saath workingDays bhi aa sakta hai
const validateSettingsRequest = (body) => {
    const { workingDays, ...settings } = body;
    if (workingDays === undefined) return validateSettingsBody(settings);
    return validateWorkingDays({ workingDays }) || (Object.keys(settings).length ? validateSettingsBody(settings) : "");
};

// Punch body mein latitude / longitude aata hai
const validatePunchRequest = ({ latitude, longitude, accuracy }) => validatePunch({ lat: latitude, lng: longitude, accuracy });

// ?month optional hai (default = current month), diya ho to sahi hona chahiye
const validateOptionalMonth = ({ month = "2000-01", empId }) => validateMonthQuery({ month, empId });

// Approve / reject mein status URL se pata hai, body mein sirf adminRemark
const validateRemark = (body) => validateReview({ ...body, status: "APPROVED" });

const validateMenuAccess = ({ empIds, all, enabled }) => {
    if (typeof enabled !== "boolean") return "enabled must be true or false";
    if (all === true) return "";
    const valid = Array.isArray(empIds) && empIds.length > 0 && empIds.length <= 1000 && empIds.every((id) => Number.isInteger(id) && id > 0);
    return valid ? "" : "empIds (1-1000 positive integers) or all=true is required";
};

const validateDayCloseBody = ({ date }) => (isValidDateStr(date) ? "" : "date must be YYYY-MM-DD");

// ===== SETTINGS =====
router.get("/settings", attachAttendanceAccess, getSettings);
router.put("/settings", can(P.ATT_SETTINGS_MANAGE), validate(validateSettingsRequest), updateSettings);

// ===== OFFICE LOCATIONS =====
router.get("/office-locations", attachAttendanceAccess, listOfficeLocations);
router.post("/office-locations", can(P.OFFICE_LOCATION_MANAGE), validate(validateOfficeLocation), createOfficeLocation);
router.put("/office-locations/:id", can(P.OFFICE_LOCATION_MANAGE), validParam("id"), validate(validateOfficeLocation), updateOfficeLocation);
router.delete("/office-locations/:id", can(P.OFFICE_LOCATION_MANAGE), validParam("id"), deleteOfficeLocation);

// ===== HOLIDAYS =====
router.get("/holidays", attachAttendanceAccess, listHolidays);
router.post("/holidays", can(P.HOLIDAY_MANAGE), validate(validateHoliday), createHoliday);
router.put("/holidays/:id", can(P.HOLIDAY_MANAGE), validParam("id"), validate(validateHoliday), updateHoliday);
router.delete("/holidays/:id", can(P.HOLIDAY_MANAGE), validParam("id"), deleteHoliday);

// ===== LEAVE TYPES =====
router.get("/leave-types", attachAttendanceAccess, listLeaveTypes);
router.post("/leave-types", can(P.LEAVE_MANAGE_TYPES), validate(validateLeaveType), createLeaveType);
router.put("/leave-types/:id", can(P.LEAVE_MANAGE_TYPES), validParam("id"), validate(validateLeaveType), updateLeaveType);
router.delete("/leave-types/:id", can(P.LEAVE_MANAGE_TYPES), validParam("id"), deleteLeaveType);

// ===== PERMISSIONS =====
router.get("/permissions/me", attachAttendanceAccess, getMyPermissions);
router.get("/permissions", can(P.ATT_PERMISSION_MANAGE), listEmployeePermissions);
router.put("/permissions", can(P.ATT_PERMISSION_MANAGE), validate(validatePermissions), updateEmployeePermissions);
router.put("/permissions/menu-access", can(P.ATT_PERMISSION_MANAGE), validate(validateMenuAccess), updateMenuAccess);
router.delete("/permissions/:empId", can(P.ATT_PERMISSION_MANAGE), validParam("empId"), resetEmployeePermissions);

// ===== ATTENDANCE (B3) =====
router.get("/today", can(P.ATT_VIEW_OWN), getToday);
router.post("/punch-in", can(P.ATT_PUNCH), validate(validatePunchRequest), punchIn);
router.post("/punch-out", can(P.ATT_PUNCH), validate(validatePunchRequest), punchOut);
router.get("/me", can(P.ATT_VIEW_OWN), validate(validateOptionalMonth, "query"), getMyMonth);
router.get("/report", can(P.ATT_VIEW_ALL), validate(validateOptionalMonth, "query"), getReport);
router.get("/daily", can(P.ATT_VIEW_ALL), getDaily);
router.get("/user/:empId", can(P.ATT_VIEW_ALL), validParam("empId"), validate(validateOptionalMonth, "query"), getUserMonth);
router.put("/mark", can(P.ATT_MARK), validate(validateMark), markAttendance);

// ===== LEAVE (B4) =====
// static paths pehle, "/:id" baad mein
router.post("/leaves", can(P.LEAVE_APPLY), validate(validateLeaveApply), applyLeave);
router.get("/leaves/me", can(P.LEAVE_APPLY), getMyLeaves);
router.get("/leaves", can(P.LEAVE_APPROVE), listLeaveRequests);
router.post("/leaves/admin", can(P.LEAVE_APPROVE), validate(validateLeaveAdmin), adminAddLeave);
router.patch("/leaves/:id/approve", can(P.LEAVE_APPROVE), validParam("id"), validate(validateRemark), approveLeave);
router.patch("/leaves/:id/reject", can(P.LEAVE_APPROVE), validParam("id"), validate(validateRemark), rejectLeave);
router.patch("/leaves/:id/cancel", can(P.LEAVE_APPLY, P.LEAVE_APPROVE), validParam("id"), cancelLeave);
router.get("/leave-balances/me", can(P.LEAVE_APPLY), getMyBalance);
router.get("/leave-balances/me/logs", can(P.LEAVE_APPLY), getMyBalanceLogs);
router.get("/leave-balances", can(P.LEAVE_APPROVE), listBalances);
router.get("/leave-balances/logs", can(P.LEAVE_APPROVE), getBalanceLogs);
router.post("/leave-balances/adjust", can(P.LEAVE_APPROVE), validate(validateBalanceAdjust), adjustLeaveBalance);

// ===== REGULARIZATION (B5) =====
router.post("/regularizations", can(P.ATT_VIEW_OWN), validate(validateRegularization), createRegularization);
router.get("/regularizations/me", can(P.ATT_VIEW_OWN), getMyRegularizations);
router.get("/regularizations", can(P.ATT_APPROVE_REGULARIZATION), listRegularizations);
router.patch("/regularizations/:id/approve", can(P.ATT_APPROVE_REGULARIZATION), validParam("id"), validate(validateRemark), approveRegularizationCtrl);
router.patch("/regularizations/:id/reject", can(P.ATT_APPROVE_REGULARIZATION), validParam("id"), validate(validateRemark), rejectRegularization);
router.patch("/regularizations/:id/cancel", can(P.ATT_VIEW_OWN), validParam("id"), cancelRegularization);

// ===== JOBS & MONTH LOCK (B6) =====
router.post("/jobs/day-close", can(P.ATT_SETTINGS_MANAGE), validate(validateDayCloseBody), triggerDayClose);
router.post("/jobs/month-end", can(P.ATT_SETTINGS_MANAGE), validate(validateMonthQuery), triggerMonthEnd);
router.get("/jobs", can(P.ATT_SETTINGS_MANAGE), getJobRuns);
router.get("/month-lock", can(P.ATT_SETTINGS_MANAGE), validate(validateMonthQuery, "query"), getMonthLockStatus);
router.post("/month-lock/unlock", can(P.ATT_SETTINGS_MANAGE), validate(validateMonthQuery), unlockMonth);
router.post("/month-lock/lock", can(P.ATT_SETTINGS_MANAGE), validate(validateMonthQuery), lockMonth);

router.use(attendanceErrorHandler);

export { router };
