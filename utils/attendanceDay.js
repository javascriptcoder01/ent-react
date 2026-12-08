// ================= Attendance rows ki ek hi jagah =================
// attendance table mein sirf yahin se likha jaata hai.
import { Op } from "sequelize";
import { ATT_SOURCE, ATT_STATUS, DAY_TYPE, REQUEST_STATUS } from "../config/attendance.js";
import { Attendance } from "../models/attendance.model.js";
import { AttendanceHistory } from "../models/attendanceHistory.model.js";
import { LeaveType } from "../models/leaveType.model.js";
import { LeaveRequest } from "../models/leave.model.js";
import { Employee } from "../models/HrSchema.js";
import { AttendanceError } from "./attendanceResponse.js";
import { getHolidayDates, getSettingsBundle, toPlain } from "./attendanceData.js";
import { getDayCategory, listDates, monthRange, todayInTz } from "./attendanceTime.js";
import { planAutoDeduction, summarizeMonth } from "./leaveCalc.js";
import { assertMonthOpen } from "./monthLock.js";
import {
    currentLedgerMonth,
    deductBalance,
    getAvailableMap,
    getBalanceSummary,
    lockEmployee,
    refundBalance,
} from "./leaveLedger.js";

// target mein bheje gaye hon to hi likhe jaate hain, warna purani value rehti hai
const ROW_FIELDS = [
    "punchInAt", "punchOutAt", "punchInLat", "punchInLng", "punchInDistanceM", "punchInAccuracyM",
    "punchOutLat", "punchOutLng", "punchOutDistanceM", "punchOutAccuracyM", "punchOutType",
    "workMinutes", "otMinutes", "isLate", "lateMinutes", "officeLocationId", "markedBy", "remarks",
];

export async function getDayContext({ appId, empId, attDate, bundle }) {
    const [holidayDates, employee] = await Promise.all([
        getHolidayDates(appId, attDate, attDate),
        Employee.findOne({ where: { id: empId, app_id: appId }, attributes: ["doj"] }),
    ]);
    return {
        category: getDayCategory(attDate, { workingDays: bundle.workingDays, holidayDates }),
        beforeJoining: Boolean(employee?.doj) && attDate < employee.doj,
        isFuture: attDate > todayInTz(bundle.settings.timezone),
    };
}

// ---------- balanceMode -> { status, dayType, deductions } ----------
async function explicitDeduction({ appId, t }, { leaveTypeId, days }) {
    const type = await LeaveType.findOne({ where: { id: Number(leaveTypeId), appId, isActive: true }, transaction: t });
    if (!type) throw new AttendanceError(400, "Invalid or inactive leave type", "VALIDATION_ERROR");
    return [{ leaveTypeId: type.id, days: Number(days) }];
}

async function autoPlan({ appId, empId, bundle, t }, days) {
    const available = await getAvailableMap({ appId, empId, ...currentLedgerMonth(bundle), t });
    return planAutoDeduction({
        days,
        available,
        leaveTypes: bundle.leaveTypes,
        deductOrder: bundle.settings.leaveDeductOrder,
    });
}

const toDeductions = (allocations) => allocations.map(({ leaveTypeId, days }) => ({ leaveTypeId, days }));

async function resolveDay(context, target) {
    const { balanceMode } = target;
    const result = { status: target.status, dayType: target.dayType ?? null, deductions: [] };

    if (balanceMode === "AUTO_FULL_DAY") {
        const plan = await autoPlan(context, 1);
        if (plan.covered !== 1) return { ...result, status: ATT_STATUS.ABSENT, dayType: null }; // all or nothing
        return { status: ATT_STATUS.LEAVE, dayType: DAY_TYPE.FULL, deductions: toDeductions(plan.allocations) };
    }
    if (balanceMode === "AUTO_HALF_REMAINDER") {
        if (!context.bundle.settings.halfDayRemainderFromBalance) return result;
        const plan = await autoPlan(context, 0.5);
        return plan.covered === 0.5 ? { ...result, deductions: toDeductions(plan.allocations) } : result;
    }
    if (typeof balanceMode === "object") {
        return { ...result, deductions: await explicitDeduction(context, balanceMode) };
    }
    return result; // "NONE"
}

const findRow = (appId, empId, attDate, t) =>
    Attendance.findOne({ where: { appId, empId, attDate }, transaction: t, lock: t.LOCK.UPDATE });

const snapshot = (row) => ({
    status: row.status,
    dayType: row.dayType,
    leaveDays: row.leaveDays,
    leaveTypeId: row.leaveTypeId,
    leaveRequestId: row.leaveRequestId,
    leaveDeductions: row.leaveDeductions ?? [],
});

// Balance ke refund / katauti hamesha chalu month mein
const ledgerArgsFor = ({ appId, empId, attDate, bundle, changedBy, t }) => ({
    appId,
    empId,
    ...currentLedgerMonth(bundle),
    refType: "ATTENDANCE",
    createdBy: changedBy,
    note: attDate,
    t,
});

const writeHistory = ({ appId, empId, attDate, changedBy, reason, t }, attendanceId, before, after, meta) =>
    AttendanceHistory.create(
        {
            appId,
            attendanceId,
            empId,
            attDate,
            oldStatus: before?.status ?? null,
            newStatus: after.status,
            oldDayType: before?.dayType ?? null,
            newDayType: after.dayType,
            changedBy,
            reason,
            meta,
        },
        { transaction: t },
    );

// Approved half-day leave wale din punch aaye to wo leave bani rehti hai (admin ka mark ise badal sakta hai)
async function isApprovedHalfLeaveDay(row, target, appId, t) {
    if (!row?.leaveRequestId || target.status !== ATT_STATUS.PRESENT || target.source === ATT_SOURCE.ADMIN) return false;
    const count = await LeaveRequest.count({
        where: { id: row.leaveRequestId, appId, status: REQUEST_STATUS.APPROVED, dayType: DAY_TYPE.HALF },
        transaction: t,
    });
    return count > 0;
}

// System wali (AUTO) leave request ka ab koi din nahi bacha to use cancel karo
async function releaseAutoRequest(requestId, appId, source, t) {
    if (await Attendance.count({ where: { appId, leaveRequestId: requestId }, transaction: t })) return;
    const adminRemark = source === ATT_SOURCE.REGULARIZATION ? "Regularization approved" : "Din ka status badal gaya";
    await LeaveRequest.update(
        { status: REQUEST_STATUS.CANCELLED, adminRemark },
        { where: { id: requestId, appId, status: REQUEST_STATUS.AUTO }, transaction: t },
    );
}

const changed = (row, next) =>
    row.status !== next.status ||
    row.dayType !== next.dayType ||
    row.leaveDays !== next.leaveDays ||
    JSON.stringify(row.leaveDeductions ?? []) !== JSON.stringify(next.leaveDeductions ?? []);

/**
 * Ek employee ke ek din ka status set karo (transaction zaroori).
 * balanceMode: "NONE" | "AUTO_FULL_DAY" | "AUTO_HALF_REMAINDER" | "KEEP" | { leaveTypeId, days }
 * "KEEP" = is din ka pehle se kata hua leave jaisa hai waisa rehne do.
 * Return: saved row; row.balanceChange = { refunded, deducted }.
 */
export async function setDayStatus({
    appId,
    empId,
    attDate,
    target,
    changedBy = null,
    reason = null,
    t,
    bundle,
    skipLockCheck = false, // sirf background jobs ke liye
}) {
    if (!t) throw new Error("setDayStatus needs a transaction");
    if (!skipLockCheck) await assertMonthOpen({ appId, attDate, bundle, t });
    await lockEmployee(appId, empId, t);

    const context = { appId, empId, attDate, bundle, changedBy, reason, t };
    let row = await findRow(appId, empId, attDate, t);
    const before = row && snapshot(row);
    const halfLeave = await isApprovedHalfLeaveDay(row, target, appId, t);
    const keep = halfLeave || target.balanceMode === "KEEP";
    const ledgerArgs = ledgerArgsFor(context);

    const refunded = !keep && before ? before.leaveDeductions : [];
    if (refunded.length) await refundBalance({ ...ledgerArgs, refId: row.id, allocations: refunded });

    const day = keep
        ? {
              status: target.status ?? before?.status,
              dayType: halfLeave ? DAY_TYPE.HALF : target.dayType ?? null,
              deductions: before?.leaveDeductions ?? [],
          }
        : await resolveDay({ appId, empId, bundle, t }, target);

    // unpaid leave: balance nahi katta, par din aur type record hote hain
    const unpaidType = day.status === ATT_STATUS.LEAVE && !day.deductions.length ? target.leaveTypeId ?? null : null;
    const deductedDays = day.deductions.reduce((sum, d) => sum + d.days, 0);

    const values = {
        status: day.status,
        dayType: day.dayType,
        source: target.source,
        leaveDeductions: day.deductions.length ? day.deductions : null,
        leaveDays: keep ? before?.leaveDays ?? 0 : unpaidType ? (day.dayType === DAY_TYPE.HALF ? 0.5 : 1) : deductedDays,
        leaveTypeId: keep ? before?.leaveTypeId ?? null : day.deductions[0]?.leaveTypeId ?? unpaidType,
        leaveRequestId: target.leaveRequestId ?? (keep ? before?.leaveRequestId ?? null : null),
    };
    for (const field of ROW_FIELDS) {
        if (target[field] !== undefined) values[field] = target[field];
    }

    if (row) await row.update(values, { transaction: t });
    else row = await Attendance.create({ ...values, appId, empId, attDate }, { transaction: t });

    if (before?.leaveRequestId && before.leaveRequestId !== values.leaveRequestId) {
        await releaseAutoRequest(before.leaveRequestId, appId, values.source, t);
    }

    const deducted = keep ? [] : day.deductions;
    if (deducted.length) await deductBalance({ ...ledgerArgs, refId: row.id, allocations: deducted });

    // markedBy = admin ne kiya; wo hamesha history mein
    if (!before || changed(before, values) || target.markedBy !== undefined) {
        await writeHistory(context, row.id, before, values, { source: values.source, leaveDeductions: day.deductions });
    }

    await row.reload({ transaction: t });
    row.balanceChange = { refunded, deducted };
    return row;
}

// Din ko poora hata do (sirf future leave cancel ke liye): balance wapas + history + row delete
export async function clearDay({ appId, empId, attDate, changedBy = null, reason = null, t, bundle }) {
    if (!t) throw new Error("clearDay needs a transaction");
    await lockEmployee(appId, empId, t);
    const row = await findRow(appId, empId, attDate, t);
    if (!row) return null;

    const context = { appId, empId, attDate, bundle: bundle ?? (await getSettingsBundle(appId)), changedBy, reason, t };
    const before = snapshot(row);
    const refunded = before.leaveDeductions;
    if (refunded.length) await refundBalance({ ...ledgerArgsFor(context), refId: row.id, allocations: refunded });

    await writeHistory(context, row.id, before, { status: "CLEARED", dayType: null }, { source: row.source, leaveDeductions: refunded });
    await row.destroy({ transaction: t });
    return { refunded };
}

// ---------- Month view ----------
// attendance row (leaveType include ke saath) -> report wala shape
export function toRecord(row) {
    const data = toPlain(row);
    const { leaveType } = row;
    return {
        attDate: data.attDate,
        status: data.status,
        dayType: data.dayType,
        isLate: data.isLate,
        lateMinutes: data.lateMinutes,
        punchInAt: data.punchInAt,
        punchOutAt: data.punchOutAt,
        punchOutType: data.punchOutType,
        workMinutes: data.workMinutes,
        otMinutes: data.otMinutes,
        leaveDays: data.leaveDays,
        leaveTypeCode: leaveType?.code ?? null,
        leaveIsPaid: leaveType ? Boolean(leaveType.isPaid) : true,
        source: data.source,
        remarks: data.remarks,
    };
}

// empId = ek id ya ids ki list
export const findMonthRows = (appId, empId, year, month) => {
    const { from, to } = monthRange(year, month);
    return Attendance.findAll({
        where: { appId, empId, attDate: { [Op.between]: [from, to] } },
        include: [{ model: LeaveType, as: "leaveType", attributes: ["code", "isPaid"] }],
        order: [["attDate", "ASC"]],
    });
};

export const loadMonthRecords = async ({ appId, empId, year, month }) =>
    (await findMonthRows(appId, empId, year, month)).map(toRecord);

export const summarize = (records, year, month) => ({
    ...summarizeMonth(records, { year, month }),
    lateCount: records.filter((record) => record.isLate).length,
});

export async function buildMonthView({ appId, empId, year, month, bundle, employee }) {
    const { from, to } = monthRange(year, month);
    const [records, holidayDates, leaveBalance] = await Promise.all([
        loadMonthRecords({ appId, empId, year, month }),
        getHolidayDates(appId, from, to),
        getBalanceSummary({ appId, empId, year, month }),
    ]);
    const byDate = new Map(records.map((record) => [record.attDate, record]));
    const today = todayInTz(bundle.settings.timezone);

    const days = listDates(from, to).map((attDate) => {
        const calendar = getDayCategory(attDate, { workingDays: bundle.workingDays, holidayDates });
        if (byDate.has(attDate)) return { ...byDate.get(attDate), calendar };

        let state = attDate > today ? "UPCOMING" : "NOT_MARKED";
        if (employee?.doj && attDate < employee.doj) state = "BEFORE_JOINING";
        return { attDate, status: null, calendar, state };
    });

    const { lateCount, ...summary } = summarize(records, year, month);
    return { days, summary, lateCount, leaveBalance };
}

export const isAdminSet = (row) => row?.source === ATT_SOURCE.ADMIN;

// Punch out par din ka final status (manual punch out aur day close job dono)
export function punchOutTarget(row, dayType, category) {
    // admin ne jo set kiya wahi rahega, sirf punch out record hoga
    if (isAdminSet(row)) return { status: row.status, dayType: row.dayType, source: ATT_SOURCE.ADMIN, balanceMode: "KEEP" };

    const source = ATT_SOURCE.GEO;
    if (dayType === DAY_TYPE.FULL) return { source, status: ATT_STATUS.PRESENT, dayType, balanceMode: "NONE" };
    // chhutti wale din kam kaam kiya to leave nahi kategi
    if (category !== "WORKING") return { source, status: category, balanceMode: "NONE" };
    if (dayType === DAY_TYPE.HALF) return { source, status: ATT_STATUS.PRESENT, dayType, balanceMode: "AUTO_HALF_REMAINDER" };
    // half-day leave approved thi par baaki half kaam nahi hua: leave waisi hi, baaki half absent
    if (row.leaveRequestId) return { source, status: ATT_STATUS.LEAVE, dayType: DAY_TYPE.HALF, balanceMode: "KEEP" };
    return { source, status: ATT_STATUS.ABSENT, balanceMode: "AUTO_FULL_DAY", remarks: "Kaam half day min hours se kam" };
}
