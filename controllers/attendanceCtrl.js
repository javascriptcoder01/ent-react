// ================= Attendance module controllers (saare batches isi file mein) =================
// appId / empId hamesha req.attendanceAccess se; body wale par bharosa nahi.
import { Op } from "sequelize";
import { sequelize } from "../db.js";
import {
    ALL_ATT_PERMISSION_KEYS,
    ATT_PERMISSIONS,
    ATT_SOURCE,
    ATT_STATUS,
    DAY_TYPE,
    DEFAULT_SETTINGS,
    LEAVE_SOURCE,
    PUNCH_OUT_TYPE,
    REQUEST_STATUS,
} from "../config/attendance.js";
import { getEffectivePermissions, getPermissionsForEmployees } from "../middleware/attendancePermission.js";
import { validateSettingsValues } from "../middleware/attendanceValidation.js";
import {
    AttendanceJobRun,
    AttendanceSetting,
    AttendanceWorkingDay,
    OfficeLocation,
} from "../models/attendanceSettings.model.js";
import { AttendancePermission } from "../models/attendancePermission.model.js";
import { Attendance } from "../models/attendance.model.js";
import { AttendanceHistory } from "../models/attendanceHistory.model.js";
import { Holiday } from "../models/holiday.model.js";
import { LeaveType } from "../models/leaveType.model.js";
import { LeaveBalance, LeaveBalanceLog } from "../models/leaveBalance.model.js";
import { LeaveRequest } from "../models/leave.model.js";
import { AttendanceRegularization } from "../models/regularization.model.js";
import { Employee } from "../models/HrSchema.js";
import { UserPermissions } from "../models/EnT.js";
import { AttendanceError, asyncHandler, sendSuccess } from "../utils/attendanceResponse.js";
import {
    ensureAttendanceDefaults,
    getHolidayDates,
    getSettingsBundle,
    invalidateSettingsCache,
    toPlain,
} from "../utils/attendanceData.js";
import {
    evaluateDay,
    evaluatePunchIn,
    formatTime12,
    getDayCategory,
    getZonedParts,
    isValidDateStr,
    monthRange,
    parseMonth,
    todayInTz,
    zonedTimeToUtc,
} from "../utils/attendanceTime.js";
import { checkOfficeRange } from "../utils/geo.js";
import {
    adjustBalance,
    currentLedgerMonth,
    getAvailableMap,
    getBalanceSummary,
    getCurrentBalances,
    withEmployeeTransaction,
} from "../utils/leaveLedger.js";
import {
    approveLeaveRequest,
    cancelApprovedRequest,
    findOverlap,
    leaveDatesFor,
    pendingTotals,
    reservedPending,
} from "../utils/leaveRequests.js";
import { claimForced, finishRun, JOB, listRuns } from "../utils/jobRuns.js";
import { assertMonthOpen, getMonthLock } from "../utils/monthLock.js";
import { runDayClose } from "../jobs/dayClose.job.js";
import { runLeaveMonthEnd } from "../jobs/leaveMonthEnd.job.js";
import { approveRegularization, checkRegularizationAllowed, evaluateRequest } from "../utils/regularization.js";
import {
    buildMonthView,
    findMonthRows,
    getDayContext,
    isAdminSet,
    punchOutTarget,
    setDayStatus,
    summarize,
    toRecord,
} from "../utils/attendanceDay.js";

// ===== COMMON HELPERS =====
const notFound = (what) => new AttendanceError(404, `${what} not found`, "NOT_FOUND");
const invalid = (message) => new AttendanceError(400, message, "VALIDATION_ERROR");

// Sirf allowed aur bheje gaye fields
const pick = (source, keys) =>
    Object.fromEntries(keys.filter((key) => source[key] !== undefined).map((key) => [key, source[key]]));

// Row sirf tab milegi jab isi app ki ho
async function findOwned(Model, id, appId, what, transaction) {
    const row = await Model.findOne({
        where: { id: Number(id), appId },
        transaction,
        lock: transaction ? transaction.LOCK.UPDATE : undefined,
    });
    if (!row) throw notFound(what);
    return row;
}

async function onDuplicate(message, work) {
    try {
        return await work();
    } catch (error) {
        if (error.name === "SequelizeUniqueConstraintError") throw new AttendanceError(409, message, "DUPLICATE");
        throw error;
    }
}

// ===== SETTINGS =====
async function settingsPayload(access) {
    const bundle = await getSettingsBundle(access.appId);
    return { ...bundle, permissions: [...access.permissions], isAdmin: access.isAdmin };
}

export const getSettings = asyncHandler(async (req, res) => {
    sendSuccess(res, await settingsPayload(req.attendanceAccess));
});

// Current + body, sahi types ke saath ("15" -> 15)
function mergeSettings(current, body) {
    const merged = {};
    for (const [key, fallback] of Object.entries(DEFAULT_SETTINGS)) {
        const value = body[key] !== undefined ? body[key] : current[key];
        if (typeof fallback === "number") merged[key] = Number(value);
        else if (typeof fallback === "boolean") merged[key] = body[key] !== undefined ? value : Boolean(value);
        else merged[key] = value;
    }
    return merged;
}

async function assertLeaveCodesExist(appId, codes, transaction) {
    const rows = await LeaveType.findAll({ where: { appId }, attributes: ["code"], transaction });
    const known = new Set(rows.map((row) => row.code));
    const unknown = codes.filter((code) => !known.has(code));
    if (unknown.length) throw invalid(`Unknown leave type in leaveDeductOrder: ${unknown.join(", ")}`);
}

const saveWorkingDays = (appId, days, transaction) =>
    AttendanceWorkingDay.bulkCreate(
        days.map((day) => ({
            appId,
            dayOfWeek: Number(day.dayOfWeek),
            isWorking: day.isWorking,
            weekRule: day.weekRule || null,
        })),
        { updateOnDuplicate: ["isWorking", "weekRule", "updatedAt"], transaction },
    );

export const updateSettings = asyncHandler(async (req, res) => {
    const { appId, empId } = req.attendanceAccess;
    const { workingDays, ...changes } = req.body;
    await ensureAttendanceDefaults(appId);

    await sequelize.transaction(async (transaction) => {
        const row = await AttendanceSetting.findOne({ where: { appId }, transaction, lock: transaction.LOCK.UPDATE });
        const merged = mergeSettings(toPlain(row), changes);
        const error = validateSettingsValues(merged);
        if (error) throw invalid(error);
        await assertLeaveCodesExist(appId, merged.leaveDeductOrder, transaction);

        await row.update({ ...merged, updatedBy: empId }, { transaction });
        if (workingDays) await saveWorkingDays(appId, workingDays, transaction);
    });

    invalidateSettingsCache(appId);
    sendSuccess(res, await settingsPayload(req.attendanceAccess), "Settings saved");
});

// ===== OFFICE LOCATIONS =====
const OFFICE_FIELDS = ["name", "latitude", "longitude", "radiusMeters", "isActive"];

const officeData = (body) => ({ ...pick(body, OFFICE_FIELDS), name: body.name.trim() });

export const listOfficeLocations = asyncHandler(async (req, res) => {
    const { appId, has } = req.attendanceAccess;
    const where = has(ATT_PERMISSIONS.OFFICE_LOCATION_MANAGE) ? { appId } : { appId, isActive: true };
    const rows = await OfficeLocation.findAll({ where, order: [["name", "ASC"]] });
    sendSuccess(res, rows.map(toPlain));
});

export const createOfficeLocation = asyncHandler(async (req, res) => {
    const { appId, empId } = req.attendanceAccess;
    const row = await OfficeLocation.create({ ...officeData(req.body), appId, updatedBy: empId });
    invalidateSettingsCache(appId);
    await row.reload(); // DB ke rounded lat/lng
    sendSuccess(res, toPlain(row), "Office location added", 201);
});

export const updateOfficeLocation = asyncHandler(async (req, res) => {
    const { appId, empId } = req.attendanceAccess;
    const row = await findOwned(OfficeLocation, req.params.id, appId, "Office location");
    await row.update({ ...officeData(req.body), updatedBy: empId });
    invalidateSettingsCache(appId);
    await row.reload();
    sendSuccess(res, toPlain(row), "Office location updated");
});

export const deleteOfficeLocation = asyncHandler(async (req, res) => {
    const { appId, empId } = req.attendanceAccess;

    const softDeleted = await sequelize.transaction(async (transaction) => {
        const row = await findOwned(OfficeLocation, req.params.id, appId, "Office location", transaction);
        const used = await Attendance.count({ where: { appId, officeLocationId: row.id }, transaction });
        if (used) await row.update({ isActive: false, updatedBy: empId }, { transaction });
        else await row.destroy({ transaction });
        return used > 0;
    });

    invalidateSettingsCache(appId);
    sendSuccess(
        res,
        { id: Number(req.params.id), softDeleted },
        softDeleted ? "Is location par attendance hai, isliye delete ki jagah inactive kar di" : "Office location deleted",
    );
});

// ===== HOLIDAYS =====
const HOLIDAY_FIELDS = ["holidayDate", "name", "type", "isActive"];
const DUPLICATE_HOLIDAY = "Is date pe pehle se holiday hai";
const PAST_DATE_NOTE = "Pichhli date ki attendance apne aap recalculate nahi hogi; zaroorat ho to admin mark karein";

const holidayData = (body) => ({ ...pick(body, HOLIDAY_FIELDS), name: body.name.trim() });

async function appToday(appId) {
    const { settings } = await getSettingsBundle(appId);
    return todayInTz(settings.timezone);
}

// dates = jin dates par asar pada
async function sendHoliday(res, appId, data, dates, message, status = 200) {
    const today = await appToday(appId);
    const affectsPastDate = dates.some((date) => date < today);
    sendSuccess(res, { ...data, affectsPastDate }, affectsPastDate ? PAST_DATE_NOTE : message, status);
}

export const listHolidays = asyncHandler(async (req, res) => {
    const { appId, has } = req.attendanceAccess;
    const year = req.query.year ?? (await appToday(appId)).slice(0, 4);
    if (!/^\d{4}$/.test(year)) throw invalid("year must be YYYY");

    const where = { appId, holidayDate: { [Op.between]: [`${year}-01-01`, `${year}-12-31`] } };
    if (!has(ATT_PERMISSIONS.HOLIDAY_MANAGE)) where.isActive = true;
    const rows = await Holiday.findAll({ where, order: [["holidayDate", "ASC"]] });
    sendSuccess(res, rows.map(toPlain));
});

export const createHoliday = asyncHandler(async (req, res) => {
    const { appId, empId } = req.attendanceAccess;
    const row = await onDuplicate(DUPLICATE_HOLIDAY, () =>
        Holiday.create({ ...holidayData(req.body), appId, createdBy: empId }),
    );
    await sendHoliday(res, appId, toPlain(row), [row.holidayDate], "Holiday added", 201);
});

export const updateHoliday = asyncHandler(async (req, res) => {
    const { appId } = req.attendanceAccess;
    const row = await findOwned(Holiday, req.params.id, appId, "Holiday");
    const oldDate = row.holidayDate;
    await onDuplicate(DUPLICATE_HOLIDAY, () => row.update(holidayData(req.body)));
    await row.reload();
    await sendHoliday(res, appId, toPlain(row), [oldDate, row.holidayDate], "Holiday updated");
});

export const deleteHoliday = asyncHandler(async (req, res) => {
    const { appId } = req.attendanceAccess;
    const row = await findOwned(Holiday, req.params.id, appId, "Holiday");
    const { id, holidayDate } = row;
    await row.destroy();
    await sendHoliday(res, appId, { id, holidayDate }, [holidayDate], "Holiday deleted");
});

// ===== LEAVE TYPES =====
const LEAVE_TYPE_FIELDS = [
    "code", "name", "yearlyQuota", "monthlyCredit", "isPaid", "autoDeduct",
    "carryForward", "carryForwardToTypeId", "maxCarryForward", "deductPriority", "isActive",
];
const DUPLICATE_CODE = "Is code ki leave type pehle se hai";

export const listLeaveTypes = asyncHandler(async (req, res) => {
    const { appId, has } = req.attendanceAccess;
    const { leaveTypes } = await getSettingsBundle(appId);
    if (has(ATT_PERMISSIONS.LEAVE_MANAGE_TYPES)) return sendSuccess(res, leaveTypes);

    const dayTypes = Object.values(DAY_TYPE); // har type full aur half dono
    sendSuccess(
        res,
        leaveTypes.filter((t) => t.isActive).map(({ id, code, name, isPaid }) => ({ id, code, name, isPaid, dayTypes })),
    );
});

// carryForward off -> target null; warna target isi app ka (ya khud) hona chahiye
async function leaveTypeData(body, appId, existing, transaction) {
    const data = { ...pick(body, LEAVE_TYPE_FIELDS), name: body.name.trim() };
    const carryForward = data.carryForward ?? Boolean(existing?.carryForward);
    if (!carryForward) return { ...data, carryForwardToTypeId: null };

    const targetId = data.carryForwardToTypeId;
    if (targetId === undefined || targetId === null || Number(targetId) === existing?.id) return data;

    const target = await LeaveType.count({ where: { id: Number(targetId), appId }, transaction });
    if (!target) throw invalid("carryForwardToTypeId is not a leave type of this company");
    return data;
}

// settings.leaveDeductOrder badlo (rename / delete ke saath, usi transaction mein)
async function rewriteDeductOrder(appId, empId, change, transaction) {
    const row = await AttendanceSetting.findOne({ where: { appId }, transaction, lock: transaction.LOCK.UPDATE });
    const current = row?.leaveDeductOrder ?? [];
    const next = change(current);
    if (row && JSON.stringify(next) !== JSON.stringify(current)) {
        await row.update({ leaveDeductOrder: next, updatedBy: empId }, { transaction });
    }
}

export const createLeaveType = asyncHandler(async (req, res) => {
    const { appId } = req.attendanceAccess;
    await ensureAttendanceDefaults(appId); // pehle defaults, warna wo kabhi nahi banenge
    const data = await leaveTypeData(req.body, appId, null);
    const row = await onDuplicate(DUPLICATE_CODE, () => LeaveType.create({ ...data, appId }));
    invalidateSettingsCache(appId);
    await row.reload();
    sendSuccess(res, toPlain(row), "Leave type added", 201);
});

export const updateLeaveType = asyncHandler(async (req, res) => {
    const { appId, empId } = req.attendanceAccess;
    await ensureAttendanceDefaults(appId);

    const row = await onDuplicate(DUPLICATE_CODE, () =>
        sequelize.transaction(async (transaction) => {
            const type = await findOwned(LeaveType, req.params.id, appId, "Leave type", transaction);
            const oldCode = type.code;
            await type.update(await leaveTypeData(req.body, appId, type, transaction), { transaction });
            if (type.code !== oldCode) {
                const rename = (order) => order.map((code) => (code === oldCode ? type.code : code));
                await rewriteDeductOrder(appId, empId, rename, transaction);
            }
            return type;
        }),
    );

    invalidateSettingsCache(appId);
    await row.reload();
    sendSuccess(res, toPlain(row), "Leave type updated");
});

// Logs par bhi foreign key hai, isliye wo bhi "used" mein
async function isLeaveTypeUsed(appId, leaveTypeId, transaction) {
    const options = { where: { appId, leaveTypeId }, transaction };
    for (const Model of [LeaveBalance, LeaveBalanceLog, LeaveRequest, Attendance]) {
        if (await Model.count(options)) return true;
    }
    return false;
}

export const deleteLeaveType = asyncHandler(async (req, res) => {
    const { appId, empId } = req.attendanceAccess;
    await ensureAttendanceDefaults(appId);

    const softDeleted = await sequelize.transaction(async (transaction) => {
        const type = await findOwned(LeaveType, req.params.id, appId, "Leave type", transaction);
        const used = await isLeaveTypeUsed(appId, type.id, transaction);
        await rewriteDeductOrder(appId, empId, (order) => order.filter((code) => code !== type.code), transaction);
        if (used) await type.update({ isActive: false }, { transaction });
        else await type.destroy({ transaction });
        return used;
    });

    invalidateSettingsCache(appId);
    sendSuccess(
        res,
        { id: Number(req.params.id), softDeleted },
        softDeleted ? "Leave type use ho chuki hai, isliye inactive kar di" : "Leave type deleted",
    );
});

// ===== PERMISSIONS =====
const EMPLOYEE_FIELDS = ["id", "name", "username", "dept", "desg", "master", "status"]; // password kabhi nahi

async function findEmployeeOfApp(appId, empId, attributes = EMPLOYEE_FIELDS) {
    const employee = await Employee.findOne({ where: { id: Number(empId), app_id: appId }, attributes });
    if (!employee) throw notFound("Employee");
    return employee;
}

// name / username par search (% aur _ ko normal text maano)
function employeeWhere(appId, query) {
    const where = { app_id: appId };
    const search = typeof query.search === "string" ? query.search.trim() : "";
    if (search) {
        const like = { [Op.like]: `%${search.replace(/[\\%_]/g, "\\$&")}%` };
        where[Op.or] = [{ name: like }, { username: like }];
    }
    return where;
}

// ----- Sidebar menu (HR -> Attendance): purane userpermissions JSON mein sirf ek item -----
const MENU_MODULE = "hr";
const MENU_ITEM = "attendance";

// object ya JSON string -> object; samajh na aaye to null
function asPermissionObject(value) {
    let data = value;
    if (typeof data === "string") {
        try {
            data = JSON.parse(data);
        } catch {
            return null;
        }
    }
    return data && typeof data === "object" && !Array.isArray(data) ? data : null;
}

const menuRows = (appId, empIds, options) =>
    UserPermissions.findAll({
        where: { app_id: appId, emp_id: empIds.map(String) }, // emp_id STRING hai
        order: [["id", "ASC"]],
        ...options,
    });

// login pehli row padhta hai, isliye yahan bhi wahi
async function readMenuPermissions(appId, empId) {
    const [row] = await menuRows(appId, [empId]);
    return asPermissionObject(row?.permissions) ?? {};
}

const hasAttendanceMenu = (perms) => Array.isArray(perms[MENU_MODULE]) && perms[MENU_MODULE].includes(MENU_ITEM);

// sirf "attendance" jodo / hatao, baaki sab jaisa tha. null = kuch nahi badalna
function withAttendanceMenu(perms, enabled) {
    const current = perms[MENU_MODULE] ?? [];
    if (!Array.isArray(current) || current.includes(MENU_ITEM) === enabled) return null;
    return { ...perms, [MENU_MODULE]: enabled ? [...current, MENU_ITEM] : current.filter((item) => item !== MENU_ITEM) };
}

// return: kitne employees ka data badla
async function setAttendanceMenu(appId, empIds, enabled, t) {
    const rows = await menuRows(appId, empIds, { transaction: t, lock: t.LOCK.UPDATE });
    const byEmployee = new Map();
    rows.forEach((row) => byEmployee.set(row.emp_id, [...(byEmployee.get(row.emp_id) ?? []), row]));

    let updated = 0;
    for (const empId of empIds) {
        const own = byEmployee.get(String(empId));
        if (!own) {
            if (!enabled) continue;
            await UserPermissions.create(
                { app_id: appId, emp_id: String(empId), permissions: { [MENU_MODULE]: [MENU_ITEM] } },
                { transaction: t },
            );
            updated += 1;
            continue;
        }
        let changed = false;
        // ek employee ki do rows ho sakti hain (unique key nahi): sab mein ek jaisa
        for (const row of own) {
            const data = asPermissionObject(row.permissions);
            const next = data && withAttendanceMenu(data, enabled);
            if (!next) continue;
            await row.update({ permissions: next }, { transaction: t });
            changed = true;
        }
        if (changed) updated += 1;
    }
    return updated;
}

export const updateMenuAccess = asyncHandler(async (req, res) => {
    const { appId } = req.attendanceAccess;
    const { all, enabled } = req.body;
    // sirf isi app ke employees; all = saare active
    const where = all === true ? { app_id: appId, status: true } : { app_id: appId, id: req.body.empIds };
    const employees = await Employee.findAll({ where, attributes: ["id"] });
    const updated = await sequelize.transaction((t) => setAttendanceMenu(appId, employees.map((e) => e.id), enabled, t));
    const message = enabled
        ? `Attendance menu ${updated} employee ko diya. Dobara login karne par dikhega.`
        : `Attendance menu ${updated} employee se hataya.`;
    sendSuccess(res, { updated }, message);
});

export const getMyPermissions = asyncHandler(async (req, res) => {
    const { appId, empId, isAdmin, permissions, source } = req.attendanceAccess;
    const menuAccess = hasAttendanceMenu(await readMenuPermissions(appId, empId));
    sendSuccess(res, { empId, isAdmin, permissions: [...permissions], source, menuAccess });
});

export const listEmployeePermissions = asyncHandler(async (req, res) => {
    const { appId } = req.attendanceAccess;
    const where = employeeWhere(appId, req.query);
    const rows = await Employee.findAll({ where, attributes: EMPLOYEE_FIELDS, order: [["name", "ASC"]] });
    const effective = await getPermissionsForEmployees(appId, rows);
    const menu = new Map();
    for (const row of await menuRows(appId, rows.map((r) => r.id))) {
        if (!menu.has(row.emp_id)) menu.set(row.emp_id, hasAttendanceMenu(asPermissionObject(row.permissions) ?? {}));
    }
    const employees = rows.map((row) => ({ ...toPlain(row), ...effective.get(row.id), menuAccess: menu.get(String(row.id)) ?? false }));
    sendSuccess(res, { employees, allKeys: ALL_ATT_PERMISSION_KEYS });
});

export const updateEmployeePermissions = asyncHandler(async (req, res) => {
    const { appId, empId } = req.attendanceAccess;
    const employee = await findEmployeeOfApp(appId, req.body.empId);
    if (employee.master) throw new AttendanceError(400, "Admin ke paas hamesha full access hai", "ADMIN_FULL_ACCESS");

    await AttendancePermission.bulkCreate(
        [{ appId, empId: employee.id, permissions: [...new Set(req.body.permissions)], updatedBy: empId }],
        { updateOnDuplicate: ["permissions", "updatedBy", "updatedAt"] },
    );
    sendSuccess(res, { empId: employee.id, ...(await getEffectivePermissions(appId, employee.id)) }, "Permissions saved");
});

export const resetEmployeePermissions = asyncHandler(async (req, res) => {
    const { appId } = req.attendanceAccess;
    const employee = await findEmployeeOfApp(appId, req.params.empId);
    await AttendancePermission.destroy({ where: { appId, empId: employee.id } });
    sendSuccess(res, { empId: employee.id, ...(await getEffectivePermissions(appId, employee.id)) }, "Permissions reset");
});

// ===== ATTENDANCE (B3) =====
const PROFILE_FIELDS = [...EMPLOYEE_FIELDS, "doj"];
const reject = (status, message, code, errors) => new AttendanceError(status, message, code, errors);

const findDayRow = (appId, empId, attDate, transaction) =>
    Attendance.findOne({
        where: { appId, empId, attDate },
        transaction,
        lock: transaction ? transaction.LOCK.UPDATE : undefined,
    });

const profile = (employee) => toPlain(employee);

// Aaj, abhi (server time) office ke timezone mein
async function loadToday(appId) {
    const bundle = await getSettingsBundle(appId);
    const now = new Date();
    const local = getZonedParts(now, bundle.settings.timezone);
    return { bundle, now, today: local.date, nowMinutes: local.minutesOfDay };
}

// ----- Punch-in ke rules (getToday aur punchIn dono yahi use karte hain) -----
function dayBlocker({ category }, { bundle, nowMinutes }) {
    if (category !== "WORKING" && !bundle.settings.allowPunchOnOffDays) {
        const what = category === "HOLIDAY" ? "holiday" : "week off";
        return reject(400, `Aaj ${what} hai`, "NOT_WORKING_DAY");
    }
    if (nowMinutes >= bundle.cutoffs.autoPunchOutAt) {
        return reject(400, "Office time khatam ho gaya, regularization bhejein", "OFFICE_CLOSED");
    }
    return null;
}

function rowBlocker(row) {
    if (!row) return null;
    if (row.punchInAt) return reject(409, "Aaj punch in ho chuka hai", "ALREADY_PUNCHED_IN");
    if (row.status === ATT_STATUS.LEAVE && row.leaveDays >= 1) return reject(409, "Aaj aapki leave approved hai", "ON_LEAVE");
    if (isAdminSet(row)) return reject(409, "Aaj ka status admin ne set kiya hai", "ADMIN_SET");
    return null;
}

const punchPoint = ({ latitude, longitude, accuracy }) => ({ lat: Number(latitude), lng: Number(longitude), accuracy });
const roundedAccuracy = (accuracy) =>
    accuracy === undefined || accuracy === null || accuracy === "" ? null : Math.round(Number(accuracy));

function assertInRange(body, bundle) {
    const range = checkOfficeRange(punchPoint(body), bundle.offices, {
        maxAccuracyMeters: bundle.settings.maxGpsAccuracyMeters,
    });
    if (range.inRange) return range;
    if (range.code === "OFFICE_NOT_SET") throw reject(400, "Office location set nahi hai, admin se baat karein", range.code);
    if (range.code === "LOW_ACCURACY") {
        const meters = roundedAccuracy(body.accuracy);
        throw reject(400, `GPS accuracy kam hai (${meters}m). Thoda khule me aakar try karein`, range.code);
    }
    if (range.code === "OUT_OF_RANGE") {
        const message = `Aap office location se bahar hain (${range.distanceMeters}m). Punch in allowed nahi hai.`;
        throw reject(403, message, range.code, [{ field: "location", message: range.code }]);
    }
    throw invalid("Invalid location");
}

export const getToday = asyncHandler(async (req, res) => {
    const { appId, empId, has } = req.attendanceAccess;
    const clock = await loadToday(appId);
    const { bundle, today } = clock;
    const [context, row] = await Promise.all([
        getDayContext({ appId, empId, attDate: today, bundle }),
        findDayRow(appId, empId, today),
    ]);

    const mayPunch = has(ATT_PERMISSIONS.ATT_PUNCH);
    const punchedIn = Boolean(row?.punchInAt);
    let blocker = null;
    if (!mayPunch) blocker = { message: "Aapko punch karne ki permission nahi hai" };
    else if (row?.punchOutAt) blocker = { message: "Aaj ka punch out ho chuka hai" };
    else if (!punchedIn) {
        blocker = dayBlocker(context, clock) ?? rowBlocker(row);
        if (!blocker && !bundle.offices.length) blocker = { message: "Office location set nahi hai, admin se baat karein" };
    }

    sendSuccess(res, {
        serverTime: clock.now.toISOString(),
        today,
        timezone: bundle.settings.timezone,
        category: context.category,
        record: row ? toPlain(row) : null,
        cutoffs: bundle.cutoffs.display,
        offices: bundle.offices.map(({ id, name, latitude, longitude, radiusMeters }) => ({
            id, name, latitude, longitude, radiusMeters,
        })),
        canPunchIn: !punchedIn && !blocker,
        canPunchOut: mayPunch && punchedIn && !row.punchOutAt,
        message: blocker?.message ?? null,
    });
});

export const punchIn = asyncHandler(async (req, res) => {
    const { appId, empId } = req.attendanceAccess;
    const clock = await loadToday(appId);
    const { bundle, now, today } = clock;

    const context = await getDayContext({ appId, empId, attDate: today, bundle });
    const closed = dayBlocker(context, clock);
    if (closed) throw closed;
    const range = assertInRange(req.body, bundle);
    const result = evaluatePunchIn(now, bundle.settings);

    let row;
    try {
        row = await withEmployeeTransaction(appId, empId, async (t) => {
            const existing = await findDayRow(appId, empId, today, t);
            const blocked = rowBlocker(existing);
            if (blocked) throw blocked;

            return setDayStatus({
                appId, empId, attDate: today, bundle, t,
                changedBy: empId,
                reason: "Punch in",
                target: {
                    status: ATT_STATUS.PRESENT,
                    dayType: result.isHalfDayByTime ? DAY_TYPE.HALF : DAY_TYPE.FULL, // punch out par pakka hoga
                    source: ATT_SOURCE.GEO,
                    balanceMode: "NONE",
                    isLate: result.isLate,
                    lateMinutes: result.lateMinutes,
                    punchInAt: now,
                    punchInLat: Number(req.body.latitude),
                    punchInLng: Number(req.body.longitude),
                    punchInDistanceM: range.distanceMeters,
                    punchInAccuracyM: roundedAccuracy(req.body.accuracy),
                    officeLocationId: range.office.id,
                },
            });
        });
    } catch (error) {
        if (error.name === "SequelizeUniqueConstraintError") {
            throw reject(409, "Aaj punch in ho chuka hai", "ALREADY_PUNCHED_IN");
        }
        throw error;
    }

    const message = `Punch in successful${result.isLate ? ` (late by ${result.lateMinutes} min)` : ""}`;
    sendSuccess(
        res,
        { record: toPlain(row), isLate: result.isLate, lateMinutes: result.lateMinutes, halfDayAfter: bundle.cutoffs.display.halfDayAfter },
        message,
        201,
    );
});

export const punchOut = asyncHandler(async (req, res) => {
    const { appId, empId } = req.attendanceAccess;
    const { bundle, now, today } = await loadToday(appId);
    const context = await getDayContext({ appId, empId, attDate: today, bundle });
    const range = checkOfficeRange(punchPoint(req.body), bundle.offices); // sirf distance, rok nahi

    const { row, result } = await withEmployeeTransaction(appId, empId, async (t) => {
        const existing = await findDayRow(appId, empId, today, t);
        if (!existing?.punchInAt) throw reject(400, "Pehle punch in karein", "NOT_PUNCHED_IN");
        if (existing.punchOutAt) throw reject(409, "Punch out ho chuka hai", "ALREADY_PUNCHED_OUT");

        const evaluated = evaluateDay({ punchInAt: existing.punchInAt, punchOutAt: now, settings: bundle.settings });
        const target = punchOutTarget(existing, evaluated.dayType, context.category);
        const saved = await setDayStatus({
            appId, empId, attDate: today, bundle, t,
            changedBy: empId,
            reason: "Punch out",
            target: {
                ...target,
                punchOutAt: now,
                punchOutLat: Number(req.body.latitude),
                punchOutLng: Number(req.body.longitude),
                punchOutDistanceM: range.distanceMeters,
                punchOutAccuracyM: roundedAccuracy(req.body.accuracy),
                punchOutType: PUNCH_OUT_TYPE.MANUAL,
                workMinutes: evaluated.workMinutes,
                otMinutes: evaluated.otMinutes,
            },
        });
        return { row: saved, result: evaluated };
    });

    sendSuccess(
        res,
        { record: toPlain(row), workMinutes: result.workMinutes, dayType: row.dayType, otMinutes: row.otMinutes },
        "Punch out successful",
    );
});

// ----- Month views -----
async function monthFromQuery(appId, query) {
    const bundle = await getSettingsBundle(appId);
    const value = query.month ?? todayInTz(bundle.settings.timezone).slice(0, 7);
    return { bundle, ...parseMonth(value), value };
}

export const getMyMonth = asyncHandler(async (req, res) => {
    const { appId, empId } = req.attendanceAccess;
    const { bundle, year, month, value } = await monthFromQuery(appId, req.query);
    const employee = await findEmployeeOfApp(appId, empId, PROFILE_FIELDS);
    const view = await buildMonthView({ appId, empId, year, month, bundle, employee });
    sendSuccess(res, { month: value, ...view });
});

export const getUserMonth = asyncHandler(async (req, res) => {
    const { appId } = req.attendanceAccess;
    const employee = await findEmployeeOfApp(appId, req.params.empId, PROFILE_FIELDS);
    const empId = employee.id;
    const { bundle, year, month, value } = await monthFromQuery(appId, req.query);
    const { from, to } = monthRange(year, month);

    const [view, history] = await Promise.all([
        buildMonthView({ appId, empId, year, month, bundle, employee }),
        AttendanceHistory.findAll({
            where: { appId, empId, attDate: { [Op.between]: [from, to] } },
            order: [["createdAt", "DESC"], ["id", "DESC"]],
        }),
    ]);
    sendSuccess(res, { employee: profile(employee), month: value, ...view, history: history.map(toPlain) });
});

// ----- Admin report -----
const activeEmployees = (appId, query) => {
    const where = { ...employeeWhere(appId, query), status: true };
    if (typeof query.dept === "string" && query.dept) where.dept = query.dept;
    return where;
};

// getAllCompanies jaisa pagination
function paging(query) {
    const page = Math.max(1, Math.trunc(Number(query.page)) || 1);
    const limit = Math.min(200, Math.max(10, Math.trunc(Number(query.limit)) || 50));
    return { page, limit, offset: (page - 1) * limit };
}
const paged = (rows, total, { page, limit }) => ({ rows, total, totalPages: Math.ceil(total / limit), currentPage: page });

const REPORT_KEYS = [
    "fullDays", "halfDays", "leaveDays", "absentDays", "holidays", "weekOffs",
    "notMarked", "paidDays", "lopDays", "lateCount", "otMinutes",
];

export const getReport = asyncHandler(async (req, res) => {
    const { appId } = req.attendanceAccess;
    const { year, month, value } = await monthFromQuery(appId, req.query);
    const pageInfo = paging(req.query);

    const { rows: employees, count: total } = await Employee.findAndCountAll({
        where: activeEmployees(appId, req.query),
        attributes: PROFILE_FIELDS,
        order: [["name", "ASC"], ["id", "ASC"]],
        limit: pageInfo.limit,
        offset: pageInfo.offset,
    });

    // sabki attendance ek hi query mein
    const records = new Map(employees.map((employee) => [employee.id, []]));
    if (employees.length) {
        const attendance = await findMonthRows(appId, [...records.keys()], year, month);
        attendance.forEach((row) => records.get(row.empId).push(toRecord(row)));
    }

    const rows = employees.map(({ id, name, username, dept, desg }) => {
        const summary = summarize(records.get(id), year, month);
        return { empId: id, name, username, dept, desg, ...Object.fromEntries(REPORT_KEYS.map((key) => [key, summary[key]])) };
    });
    sendSuccess(res, { month: value, ...paged(rows, total, pageInfo) });
});

export const getDaily = asyncHandler(async (req, res) => {
    const { appId } = req.attendanceAccess;
    const bundle = await getSettingsBundle(appId);
    const date = req.query.date ?? todayInTz(bundle.settings.timezone);
    if (!isValidDateStr(date)) throw invalid("date must be YYYY-MM-DD");

    const [employees, holidayDates] = await Promise.all([
        Employee.findAll({
            where: activeEmployees(appId, req.query),
            attributes: PROFILE_FIELDS,
            order: [["name", "ASC"], ["id", "ASC"]],
        }),
        getHolidayDates(appId, date, date),
    ]);
    const attendance = await Attendance.findAll({ where: { appId, attDate: date, empId: employees.map((e) => e.id) } });
    const byEmployee = new Map(attendance.map((row) => [row.empId, row]));
    const localTime = (value) => (value ? getZonedParts(value, bundle.settings.timezone).time : null);

    sendSuccess(res, {
        date,
        category: getDayCategory(date, { workingDays: bundle.workingDays, holidayDates }),
        employees: employees.map(({ id, name, username, dept, desg, doj }) => {
            const row = byEmployee.get(id);
            return {
                empId: id, name, username, dept, desg,
                beforeJoining: Boolean(doj) && date < doj,
                record: row
                    ? { ...toPlain(row), punchIn: localTime(row.punchInAt), punchOut: localTime(row.punchOutAt) }
                    : null,
            };
        }),
    });
});

// ----- Admin mark -----
const balanceModeFor = ({ status, dayType, leaveTypeId }) => {
    if (status === ATT_STATUS.PRESENT) return dayType === DAY_TYPE.HALF ? "AUTO_HALF_REMAINDER" : "NONE";
    if (status === ATT_STATUS.LEAVE) return leaveTypeId ? { leaveTypeId: Number(leaveTypeId), days: 1 } : "AUTO_FULL_DAY";
    return "NONE";
};

// Admin ke diye "HH:mm" + pehle ke punches se late / work / OT
function markTimes(body, existing, settings) {
    const toUtc = (time) => (time ? zonedTimeToUtc(body.date, time, settings.timezone) : null);
    const given = { punchInAt: toUtc(body.punchIn), punchOutAt: toUtc(body.punchOut) };
    const punchInAt = given.punchInAt ?? existing?.punchInAt ?? null;
    const punchOutAt = given.punchOutAt ?? existing?.punchOutAt ?? null;

    const values = {};
    if (given.punchInAt) values.punchInAt = given.punchInAt;
    if (given.punchOutAt) Object.assign(values, { punchOutAt: given.punchOutAt, punchOutType: PUNCH_OUT_TYPE.MANUAL });
    if ((given.punchInAt || given.punchOutAt) && punchInAt && punchOutAt) {
        if (punchOutAt <= punchInAt) throw invalid(`punchOut must be after punch in (${formatTime12(getZonedParts(punchInAt, settings.timezone).time)})`);
        const { workMinutes, otMinutes } = evaluateDay({ punchInAt, punchOutAt, settings });
        Object.assign(values, { workMinutes, otMinutes });
    }

    if (body.status !== ATT_STATUS.PRESENT) return { ...values, isLate: false, lateMinutes: 0, otMinutes: 0 };
    if (punchInAt) {
        const { isLate, lateMinutes } = evaluatePunchIn(punchInAt, settings);
        Object.assign(values, { isLate, lateMinutes });
    }
    return values;
}

// "1 din CL balance wapas aaya." (refund aur nayi katauti ka net)
function balanceNote({ refunded, deducted }, leaveTypes) {
    const net = new Map();
    refunded.forEach((d) => net.set(d.leaveTypeId, (net.get(d.leaveTypeId) ?? 0) + d.days));
    deducted.forEach((d) => net.set(d.leaveTypeId, (net.get(d.leaveTypeId) ?? 0) - d.days));

    return [...net]
        .filter(([, days]) => days !== 0)
        .map(([id, days]) => {
            const code = leaveTypes.find((type) => type.id === id)?.code ?? "leave";
            return `${Math.abs(days)} din ${code} balance ${days > 0 ? "wapas aaya" : "se kata"}.`;
        })
        .join(" ");
}

export const markAttendance = asyncHandler(async (req, res) => {
    const { appId, empId: adminId } = req.attendanceAccess;
    const { status, date, leaveTypeId } = req.body;
    const bundle = await getSettingsBundle(appId);

    if (date > todayInTz(bundle.settings.timezone)) throw invalid("Future date mark nahi kar sakte");
    const isLeave = status === ATT_STATUS.LEAVE;
    if (isLeave && req.body.dayType === DAY_TYPE.HALF) throw invalid("Mark se sirf full day leave lagti hai");
    const hasType = leaveTypeId !== undefined && leaveTypeId !== null && leaveTypeId !== "";
    if (isLeave && hasType && !/^[1-9]\d*$/.test(String(leaveTypeId))) throw invalid("Invalid leaveTypeId");

    const employee = await findEmployeeOfApp(appId, req.body.empId);
    const empId = employee.id;
    await assertMonthOpen({ appId, attDate: date, bundle });
    const remarks = req.body.remarks?.trim() || null;

    const row = await withEmployeeTransaction(appId, empId, async (t) => {
        const existing = await findDayRow(appId, empId, date, t);
        const saved = await setDayStatus({
            appId, empId, attDate: date, bundle, t,
            changedBy: adminId,
            reason: remarks,
            target: {
                status,
                dayType: status === ATT_STATUS.PRESENT ? req.body.dayType : isLeave ? DAY_TYPE.FULL : null,
                source: ATT_SOURCE.ADMIN,
                balanceMode: balanceModeFor({ status, dayType: req.body.dayType, leaveTypeId }),
                markedBy: adminId,
                remarks,
                ...markTimes(req.body, existing, bundle.settings),
            },
        });
        if (isLeave && saved.status !== ATT_STATUS.LEAVE) throw reject(400, "Leave balance kam hai", "INSUFFICIENT_BALANCE");
        return saved;
    });

    const message = [`Status ${row.status} set.`, balanceNote(row.balanceChange, bundle.leaveTypes)].filter(Boolean).join(" ");
    sendSuccess(res, { record: toPlain(row) }, message);
});

// ===== LEAVE (B4) =====
const LEAVE_TYPE_INCLUDE = [{ model: LeaveType, as: "leaveType", attributes: ["code", "name", "isPaid"] }];
const NEWEST_FIRST = [["createdAt", "DESC"], ["id", "DESC"]];

// ?empId / ?leaveTypeId jaise optional numbers
function optionalId(query, name) {
    const value = query[name];
    if (value === undefined || value === "") return null;
    if (!/^[1-9]\d{0,9}$/.test(value)) throw invalid(`${name} must be a positive integer`);
    return Number(value);
}

function optionalStatus(query) {
    if (!query.status) return null;
    if (!Object.values(REQUEST_STATUS).includes(query.status)) throw invalid("Invalid status");
    return query.status;
}

async function findActiveLeaveType(appId, id) {
    const type = await LeaveType.findOne({ where: { id: Number(id), appId, isActive: true } });
    if (!type) throw notFound("Leave type");
    return type;
}

// Admin ke alawa koi apni hi leave approve / balance change nahi kar sakta
function assertNotOwn(access, empId, what) {
    if (!access.isAdmin && Number(empId) === access.empId) {
        throw reject(403, `Aap apni khud ki ${what} nahi kar sakte`, "FORBIDDEN");
    }
}

function leaveRequestData(body, appId, empId, days, source) {
    return {
        appId,
        empId,
        leaveTypeId: Number(body.leaveTypeId),
        fromDate: body.fromDate,
        toDate: body.toDate,
        dayType: body.dayType ?? DAY_TYPE.FULL,
        totalDays: days,
        reason: body.reason.trim(),
        status: REQUEST_STATUS.PENDING,
        source,
    };
}

async function assertNoOverlap({ appId, empId, fromDate, toDate }, t) {
    const other = await findOverlap({ appId, empId, fromDate, toDate, t });
    if (other) {
        const message = `In dates me pehle se ${other.status} leave hai (${other.fromDate} se ${other.toDate})`;
        throw reject(409, message, "LEAVE_OVERLAP");
    }
}

// Request ke employee ko lock karke, taaza request row ke saath kaam karo
async function withLeaveRequest(appId, id, work) {
    const found = await findOwned(LeaveRequest, id, appId, "Leave request");
    return withEmployeeTransaction(appId, found.empId, async (t) =>
        work(await findOwned(LeaveRequest, id, appId, "Leave request", t), t),
    );
}

function assertPending(request) {
    if (request.status !== REQUEST_STATUS.PENDING) {
        throw reject(409, `Request pehle se ${request.status} hai`, "INVALID_STATE");
    }
}

const skippedNote = (dates) => (dates.length ? `. ${dates.join(", ")} ko employee present tha, us din leave nahi lagi` : "");

export const applyLeave = asyncHandler(async (req, res) => {
    const { appId, empId } = req.attendanceAccess;
    const bundle = await getSettingsBundle(appId);
    const type = await findActiveLeaveType(appId, req.body.leaveTypeId);
    const employee = await findEmployeeOfApp(appId, empId, PROFILE_FIELDS);
    const { days } = await leaveDatesFor({ ...req.body, appId, empId, bundle, employee, t: undefined });
    const data = leaveRequestData(req.body, appId, empId, days, LEAVE_SOURCE.USER);

    const request = await withEmployeeTransaction(appId, empId, async (t) => {
        await assertNoOverlap(data, t);
        if (type.isPaid) {
            const available = await getAvailableMap({ appId, empId, ...currentLedgerMonth(bundle), t });
            const balance = available.get(type.id) ?? 0;
            const pending = await reservedPending({ appId, empId, leaveTypeId: type.id, t });
            if (balance - pending < days) {
                const message = `${type.code} balance: ${balance}, pending: ${pending}, maang: ${days}`;
                throw reject(400, message, "INSUFFICIENT_BALANCE");
            }
        }
        return LeaveRequest.create(data, { transaction: t });
    });

    sendSuccess(res, toPlain(request), "Leave request bhej di gayi", 201);
});

export const getMyLeaves = asyncHandler(async (req, res) => {
    const { appId, empId } = req.attendanceAccess;
    const where = { appId, empId };
    const status = optionalStatus(req.query);
    if (status) where.status = status;
    if (req.query.year) {
        if (!/^\d{4}$/.test(req.query.year)) throw invalid("year must be YYYY");
        where.fromDate = { [Op.lte]: `${req.query.year}-12-31` };
        where.toDate = { [Op.gte]: `${req.query.year}-01-01` };
    }
    const rows = await LeaveRequest.findAll({ where, include: LEAVE_TYPE_INCLUDE, order: NEWEST_FIRST });
    sendSuccess(res, rows.map(toPlain));
});

export const listLeaveRequests = asyncHandler(async (req, res) => {
    const { appId } = req.attendanceAccess;
    const bundle = await getSettingsBundle(appId);
    const where = { appId };
    const status = optionalStatus(req.query);
    if (status) where.status = status;
    if (req.query.month) {
        const parsed = parseMonth(req.query.month);
        if (!parsed) throw invalid("month must be YYYY-MM");
        const { from, to } = monthRange(parsed.year, parsed.month);
        where.fromDate = { [Op.lte]: to };
        where.toDate = { [Op.gte]: from };
    }
    const empId = optionalId(req.query, "empId");
    if (empId) where.empId = empId;
    if (req.query.search) {
        const matches = await Employee.findAll({ where: employeeWhere(appId, req.query), attributes: ["id"] });
        const ids = matches.map((e) => e.id);
        where.empId = empId ? ids.filter((id) => id === empId) : ids;
    }

    const pageInfo = paging(req.query);
    const { rows, count } = await LeaveRequest.findAndCountAll({
        where,
        include: LEAVE_TYPE_INCLUDE,
        order: NEWEST_FIRST,
        limit: pageInfo.limit,
        offset: pageInfo.offset,
    });

    const employees = await Employee.findAll({
        where: { app_id: appId, id: [...new Set(rows.map((r) => r.empId))] },
        attributes: ["id", "name", "dept", "status"],
    });
    const byId = new Map(employees.map((e) => [e.id, e]));
    const balances = await getCurrentBalances({ appId, employees, bundle });
    const pending = await pendingTotals({ appId, empIds: [...byId.keys()] });

    const result = rows.map((row) => {
        const employee = byId.get(row.empId);
        const closing = balances.get(row.empId)?.get(row.leaveTypeId)?.closing ?? 0;
        const reserved = pending.get(`${row.empId}:${row.leaveTypeId}`) ?? 0;
        return {
            ...toPlain(row),
            employee: employee ? { id: employee.id, name: employee.name, dept: employee.dept } : null,
            // unpaid leave ka balance nahi hota
            balance: row.leaveType?.isPaid ? { closing, pending: reserved, available: closing - reserved } : null,
        };
    });
    sendSuccess(res, paged(result, count, pageInfo));
});

export const approveLeave = asyncHandler(async (req, res) => {
    const access = req.attendanceAccess;
    const bundle = await getSettingsBundle(access.appId);

    const { request, skippedDates } = await withLeaveRequest(access.appId, req.params.id, (found, t) => {
        assertPending(found);
        assertNotOwn(access, found.empId, "leave approve");
        return approveLeaveRequest({ request: found, approverId: access.empId, remark: req.body.adminRemark, bundle, t });
    });

    sendSuccess(res, { request: toPlain(request), skippedDates }, `Leave approved${skippedNote(skippedDates)}`);
});

export const rejectLeave = asyncHandler(async (req, res) => {
    const { appId, empId } = req.attendanceAccess;

    const request = await withLeaveRequest(appId, req.params.id, async (found, t) => {
        assertPending(found);
        return found.update(
            { status: REQUEST_STATUS.REJECTED, reviewedBy: empId, reviewedAt: new Date(), adminRemark: req.body.adminRemark ?? null },
            { transaction: t },
        );
    });

    sendSuccess(res, { request: toPlain(request) }, "Leave rejected");
});

export const adminAddLeave = asyncHandler(async (req, res) => {
    const access = req.attendanceAccess;
    const { appId } = access;
    const employee = await findEmployeeOfApp(appId, req.body.empId, PROFILE_FIELDS);
    assertNotOwn(access, employee.id, "leave add");
    await findActiveLeaveType(appId, req.body.leaveTypeId);
    const bundle = await getSettingsBundle(appId);
    const { days } = await leaveDatesFor({ ...req.body, appId, empId: employee.id, bundle, employee, t: undefined });
    const data = leaveRequestData(req.body, appId, employee.id, days, LEAVE_SOURCE.ADMIN);

    const { request, skippedDates } = await withEmployeeTransaction(appId, employee.id, async (t) => {
        await assertNoOverlap(data, t);
        const created = await LeaveRequest.create(data, { transaction: t });
        return approveLeaveRequest({ request: created, approverId: access.empId, remark: req.body.adminRemark, bundle, t });
    });

    sendSuccess(res, { request: toPlain(request), skippedDates }, `Leave added${skippedNote(skippedDates)}`, 201);
});

export const cancelLeave = asyncHandler(async (req, res) => {
    const access = req.attendanceAccess;
    const bundle = await getSettingsBundle(access.appId);

    const request = await withLeaveRequest(access.appId, req.params.id, async (found, t) => {
        const isOwner = found.empId === access.empId && access.has(ATT_PERMISSIONS.LEAVE_APPLY);
        if (!isOwner && !access.has(ATT_PERMISSIONS.LEAVE_APPROVE)) {
            throw reject(403, "You do not have permission for this action", "FORBIDDEN");
        }
        if (found.status === REQUEST_STATUS.PENDING) {
            return found.update({ status: REQUEST_STATUS.CANCELLED }, { transaction: t });
        }
        if (found.status === REQUEST_STATUS.APPROVED) {
            return cancelApprovedRequest({ request: found, actor: access, bundle, t });
        }
        throw reject(409, `Request pehle se ${found.status} hai`, "INVALID_STATE");
    });

    sendSuccess(res, { request: toPlain(request) }, "Leave cancelled");
});

// ----- Balances -----
// Chalu month ka summary + pending / available
async function balanceWithPending(appId, empId) {
    const bundle = await getSettingsBundle(appId);
    const { year, month } = currentLedgerMonth(bundle);
    const summary = await getBalanceSummary({ appId, empId, year, month });
    const pending = await pendingTotals({ appId, empIds: [empId] });

    return {
        year,
        month,
        balances: summary.map((row) => {
            const reserved = pending.get(`${empId}:${row.leaveTypeId}`) ?? 0;
            return { ...row, pending: reserved, available: row.closing - reserved };
        }),
    };
}

export const getMyBalance = asyncHandler(async (req, res) => {
    const { appId, empId } = req.attendanceAccess;
    sendSuccess(res, await balanceWithPending(appId, empId));
});

export const listBalances = asyncHandler(async (req, res) => {
    const { appId } = req.attendanceAccess;
    const bundle = await getSettingsBundle(appId);
    const where = activeEmployees(appId, req.query);
    const empId = optionalId(req.query, "empId");
    if (empId) where.id = empId;

    const pageInfo = paging(req.query);
    const { rows: employees, count } = await Employee.findAndCountAll({
        where,
        attributes: ["id", "name", "dept", "status"],
        order: [["name", "ASC"], ["id", "ASC"]],
        limit: pageInfo.limit,
        offset: pageInfo.offset,
    });
    const balances = await getCurrentBalances({ appId, employees, bundle });
    const types = bundle.leaveTypes.filter((type) => type.isActive);

    const rows = employees.map(({ id, name, dept }) => ({
        empId: id,
        name,
        dept,
        balances: Object.fromEntries(
            types.map((type) => {
                const row = balances.get(id).get(type.id);
                return [type.code, { closing: row?.closing ?? 0, used: row?.used ?? 0 }];
            }),
        ),
    }));
    sendSuccess(res, { ...currentLedgerMonth(bundle), ...paged(rows, count, pageInfo) });
});

export const adjustLeaveBalance = asyncHandler(async (req, res) => {
    const access = req.attendanceAccess;
    const { appId } = access;
    const employee = await findEmployeeOfApp(appId, req.body.empId);
    assertNotOwn(access, employee.id, "leave balance change");
    const type = await findActiveLeaveType(appId, req.body.leaveTypeId);
    const bundle = await getSettingsBundle(appId);

    await withEmployeeTransaction(appId, employee.id, (t) =>
        adjustBalance({
            appId,
            empId: employee.id,
            leaveTypeId: type.id,
            ...currentLedgerMonth(bundle),
            change: Number(req.body.change),
            reason: req.body.reason.trim(),
            createdBy: access.empId,
            t,
        }),
    );

    sendSuccess(res, { empId: employee.id, ...(await balanceWithPending(appId, employee.id)) }, "Balance update ho gaya");
});

async function sendBalanceLogs(res, query, where) {
    const leaveTypeId = optionalId(query, "leaveTypeId");
    if (leaveTypeId) where.leaveTypeId = leaveTypeId;
    const pageInfo = paging(query);
    const { rows, count } = await LeaveBalanceLog.findAndCountAll({
        where,
        include: [{ model: LeaveType, as: "leaveType", attributes: ["code"] }],
        order: NEWEST_FIRST,
        limit: pageInfo.limit,
        offset: pageInfo.offset,
    });
    // history mein "kisne kiya" dikhane ke liye naam bhi
    const ids = [...new Set(rows.map((row) => row.createdBy).filter(Boolean))];
    const people = ids.length ? await Employee.findAll({ where: { app_id: where.appId, id: ids }, attributes: ["id", "name"] }) : [];
    const names = new Map(people.map((person) => [person.id, person.name]));
    const result = rows.map((row) => ({ ...toPlain(row), createdByName: names.get(row.createdBy) ?? null }));
    sendSuccess(res, paged(result, count, pageInfo));
}

export const getBalanceLogs = asyncHandler(async (req, res) => {
    const where = { appId: req.attendanceAccess.appId };
    const empId = optionalId(req.query, "empId");
    if (empId) where.empId = empId;
    await sendBalanceLogs(res, req.query, where);
});

export const getMyBalanceLogs = asyncHandler(async (req, res) => {
    const { appId, empId } = req.attendanceAccess;
    await sendBalanceLogs(res, req.query, { appId, empId });
});

// ===== REGULARIZATION (B5) =====
const REGULARIZATION = "Regularization request";

// ?status aur ?month filter (dono list APIs ke liye)
function regularizationWhere(appId, query) {
    const where = { appId };
    const status = optionalStatus(query);
    if (status) where.status = status;
    if (query.month) {
        const parsed = parseMonth(query.month);
        if (!parsed) throw invalid("month must be YYYY-MM");
        const { from, to } = monthRange(parsed.year, parsed.month);
        where.attDate = { [Op.between]: [from, to] };
    }
    return where;
}

// Request ke employee ko lock karke, taaza request row ke saath kaam karo
async function withRegularization(appId, id, work) {
    const found = await findOwned(AttendanceRegularization, id, appId, REGULARIZATION);
    return withEmployeeTransaction(appId, found.empId, async (t) =>
        work(await findOwned(AttendanceRegularization, id, appId, REGULARIZATION, t), t),
    );
}

export const createRegularization = asyncHandler(async (req, res) => {
    const { appId, empId } = req.attendanceAccess; // sirf apne liye
    const { date: attDate, requestedPunchIn, requestedPunchOut } = req.body;
    const bundle = await getSettingsBundle(appId);
    const employee = await findEmployeeOfApp(appId, empId, PROFILE_FIELDS);

    const { request, preview } = await withEmployeeTransaction(appId, empId, async (t) => {
        const checked = await checkRegularizationAllowed({
            appId, empId, attDate, bundle, employee, t, requestedPunchIn, requestedPunchOut,
        });
        const created = await AttendanceRegularization.create(
            { appId, empId, attDate, requestedPunchIn, requestedPunchOut, reason: req.body.reason.trim() },
            { transaction: t },
        );
        return { request: created, preview: checked.preview };
    });

    sendSuccess(res, { request: toPlain(request), preview }, "Regularization request bhej di gayi", 201);
});

export const getMyRegularizations = asyncHandler(async (req, res) => {
    const { appId, empId } = req.attendanceAccess;
    const where = { ...regularizationWhere(appId, req.query), empId };
    const rows = await AttendanceRegularization.findAll({ where, order: NEWEST_FIRST });
    sendSuccess(res, rows.map(toPlain));
});

export const listRegularizations = asyncHandler(async (req, res) => {
    const { appId } = req.attendanceAccess;
    const bundle = await getSettingsBundle(appId);
    const where = regularizationWhere(appId, req.query);
    const empId = optionalId(req.query, "empId");
    if (empId) where.empId = empId;
    if (req.query.search) {
        const matches = await Employee.findAll({ where: employeeWhere(appId, req.query), attributes: ["id"] });
        const ids = matches.map((e) => e.id);
        where.empId = empId ? ids.filter((id) => id === empId) : ids;
    }

    const pageInfo = paging(req.query);
    const { rows, count } = await AttendanceRegularization.findAndCountAll({
        where,
        order: NEWEST_FIRST,
        limit: pageInfo.limit,
        offset: pageInfo.offset,
    });

    const empIds = [...new Set(rows.map((r) => r.empId))];
    const [employees, attendance] = await Promise.all([
        Employee.findAll({ where: { app_id: appId, id: empIds }, attributes: ["id", "name", "dept"] }),
        Attendance.findAll({ where: { appId, empId: empIds, attDate: [...new Set(rows.map((r) => r.attDate))] } }),
    ]);
    const byId = new Map(employees.map((e) => [e.id, e]));
    const byDay = new Map(attendance.map((a) => [`${a.empId}:${a.attDate}`, a]));

    const result = rows.map((row) => {
        const employee = byId.get(row.empId);
        const day = byDay.get(`${row.empId}:${row.attDate}`);
        const { dayType, isLate, lateMinutes, workMinutes } = evaluateRequest({ ...toPlain(row), settings: bundle.settings });
        return {
            ...toPlain(row),
            employee: employee ? { id: employee.id, name: employee.name, dept: employee.dept } : null,
            attendance: day
                ? { status: day.status, dayType: day.dayType, source: day.source, leaveDays: day.leaveDays, leaveTypeId: day.leaveTypeId }
                : null,
            preview: { dayType, isLate, lateMinutes, workMinutes },
        };
    });
    sendSuccess(res, paged(result, count, pageInfo));
});

export const approveRegularizationCtrl = asyncHandler(async (req, res) => {
    const access = req.attendanceAccess;
    const bundle = await getSettingsBundle(access.appId);

    const { reg, record, refunded } = await withRegularization(access.appId, req.params.id, (found, t) => {
        assertPending(found);
        assertNotOwn(access, found.empId, "regularization approve");
        return approveRegularization({ reg: found, approverId: access.empId, remark: req.body.adminRemark, bundle, t });
    });

    const dayLabel = record.dayType === DAY_TYPE.FULL ? "Full Day" : "Half Day";
    const message = [
        `Regularization approved. Status ${record.status} (${dayLabel}).`,
        balanceNote(record.balanceChange, bundle.leaveTypes),
    ].filter(Boolean).join(" ");
    sendSuccess(res, { request: toPlain(reg), record: toPlain(record), refunded }, message);
});

export const rejectRegularization = asyncHandler(async (req, res) => {
    const { appId, empId } = req.attendanceAccess;

    const request = await withRegularization(appId, req.params.id, (found, t) => {
        assertPending(found);
        return found.update(
            { status: REQUEST_STATUS.REJECTED, reviewedBy: empId, reviewedAt: new Date(), adminRemark: req.body.adminRemark ?? null },
            { transaction: t },
        );
    });

    sendSuccess(res, { request: toPlain(request) }, "Regularization rejected");
});

export const cancelRegularization = asyncHandler(async (req, res) => {
    const { appId, empId } = req.attendanceAccess;

    const request = await withRegularization(appId, req.params.id, (found, t) => {
        if (found.empId !== empId) throw reject(403, "Sirf apni request cancel kar sakte hain", "FORBIDDEN");
        assertPending(found);
        return found.update({ status: REQUEST_STATUS.CANCELLED }, { transaction: t });
    });

    sendSuccess(res, { request: toPlain(request) }, "Regularization cancelled");
});

// ===== JOBS & MONTH LOCK (B6) =====
const MANUAL_MONTH_END_WINDOW = 3; // itne pichhle mahino tak hi manual month end

// Manual run: claim -> chalao -> run row update
async function runForced(key, work) {
    if (!(await claimForced(key))) throw reject(409, "Ye job abhi chal rahi hai", "JOB_RUNNING");
    try {
        const details = await work();
        await finishRun({ ...key, status: details.errors.length ? "FAILED" : "DONE", details });
        return details;
    } catch (error) {
        await finishRun({ ...key, status: "FAILED", details: { message: error.message } });
        throw error;
    }
}

export const triggerDayClose = asyncHandler(async (req, res) => {
    const { appId, empId } = req.attendanceAccess;
    const { date } = req.body;
    const { bundle, today, nowMinutes } = await loadToday(appId);

    if (date > today) throw invalid("Future date ka day close nahi ho sakta");
    // office time se pehle chalaya to jisne abhi punch nahi kiya uski leave kat jaati
    if (date === today && nowMinutes < bundle.cutoffs.autoPunchOutAt) {
        throw invalid(`Aaj ka day close ${bundle.cutoffs.display.autoPunchOutAt} ke baad chalayein`);
    }
    await assertMonthOpen({ appId, attDate: date, bundle });

    const details = await runForced({ appId, jobName: JOB.DAY_CLOSE, runKey: date }, () =>
        runDayClose({ appId, date, triggeredBy: empId }),
    );
    sendSuccess(res, details, "Day close ho gaya");
});

export const triggerMonthEnd = asyncHandler(async (req, res) => {
    const { appId } = req.attendanceAccess;
    const { month: value } = req.body;
    const { today } = await loadToday(appId);
    const { year, month } = parseMonth(value);

    const [currentYear, currentMonth] = today.split("-").map(Number);
    const age = (currentYear - year) * 12 + currentMonth - month;
    if (age < 1) throw invalid("Sirf beet chuke mahine ka month end chal sakta hai");
    if (age > MANUAL_MONTH_END_WINDOW) throw invalid(`Sirf pichhle ${MANUAL_MONTH_END_WINDOW} mahine tak`);

    const details = await runForced({ appId, jobName: JOB.LEAVE_MONTH_END, runKey: value }, () =>
        runLeaveMonthEnd({ appId, year, month }),
    );
    sendSuccess(res, details, "Month end ho gaya");
});

export const getJobRuns = asyncHandler(async (req, res) => {
    const { appId } = req.attendanceAccess;
    const { jobName } = req.query;
    if (jobName && !Object.values(JOB).includes(jobName)) throw invalid("Invalid jobName");
    const limit = Math.min(200, Math.max(1, Math.trunc(Number(req.query.limit)) || 20));
    const rows = await listRuns({ appId, jobName, limit });
    sendSuccess(res, rows.map(toPlain));
});

async function sendMonthLock(res, appId, month, message) {
    const bundle = await getSettingsBundle(appId);
    sendSuccess(res, await getMonthLock({ appId, month, bundle }), message);
}

export const getMonthLockStatus = asyncHandler(async (req, res) => {
    await sendMonthLock(res, req.attendanceAccess.appId, req.query.month);
});

export const unlockMonth = asyncHandler(async (req, res) => {
    const { appId, empId } = req.attendanceAccess;
    const key = { appId, jobName: JOB.MONTH_UNLOCK, runKey: req.body.month };
    const details = { by: empId, at: new Date().toISOString() };
    await claimForced(key); // marker row bana do
    await finishRun({ ...key, status: "DONE", details });
    await sendMonthLock(res, appId, req.body.month, "Month unlock ho gaya");
});

export const lockMonth = asyncHandler(async (req, res) => {
    const { appId } = req.attendanceAccess;
    await AttendanceJobRun.destroy({ where: { appId, jobName: JOB.MONTH_UNLOCK, runKey: req.body.month } });
    await sendMonthLock(res, appId, req.body.month, "Unlock hata diya");
});
