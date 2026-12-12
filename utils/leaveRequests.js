// ================= Leave request logic =================
// Balance changes go only through leaveLedger; attendance rows only through setDayStatus / clearDay.
import { Op, fn, col } from "sequelize";
import { ATT_PERMISSIONS, ATT_SOURCE, ATT_STATUS, DAY_TYPE, REQUEST_STATUS } from "../config/attendance.js";
import { Attendance } from "../models/attendance.model.js";
import { Holiday } from "../models/holiday.model.js";
import { LeaveRequest } from "../models/leave.model.js";
import { LeaveType } from "../models/leaveType.model.js";
import { Employee } from "../models/HrSchema.js";
import { AttendanceError } from "./attendanceResponse.js";
import { getHolidayDates } from "./attendanceData.js";
import { evaluateDay, evaluatePunchIn, todayInTz } from "./attendanceTime.js";
import { countLeaveDays } from "./leaveCalc.js";
import { clearDay, setDayStatus } from "./attendanceDay.js";
import { assertMonthOpen } from "./monthLock.js";

const { PENDING, APPROVED, CANCELLED } = REQUEST_STATUS;

// Inside a transaction, read on the same connection, otherwise the pool can get stuck
async function holidayDatesFor(appId, fromDate, toDate, t) {
    if (!t) return getHolidayDates(appId, fromDate, toDate);
    const rows = await Holiday.findAll({
        where: { appId, isActive: true, holidayDate: { [Op.between]: [fromDate, toDate] } },
        attributes: ["holidayDate"],
        transaction: t,
    });
    return new Set(rows.map((row) => row.holidayDate));
}

// Working days only; days before the date of joining are excluded
export async function leaveDatesFor({ appId, fromDate, toDate, dayType = DAY_TYPE.FULL, bundle, employee, t }) {
    const holidayDates = await holidayDatesFor(appId, fromDate, toDate, t);
    const counted = countLeaveDays({ fromDate, toDate, dayType, workingDays: bundle.workingDays, holidayDates });
    const dates = counted.dates.filter((date) => !employee?.doj || date >= employee.doj);
    const perDay = dayType === DAY_TYPE.HALF ? 0.5 : 1;

    if (!dates.length) throw new AttendanceError(400, "There are no working days in the selected dates.", "NO_WORKING_DAYS");
    return { dates, perDay, days: dates.length * perDay };
}

export function findOverlap({ appId, empId, fromDate, toDate, excludeId, t }) {
    const where = {
        appId,
        empId,
        status: [PENDING, APPROVED],
        fromDate: { [Op.lte]: toDate },
        toDate: { [Op.gte]: fromDate },
    };
    if (excludeId) where.id = { [Op.ne]: excludeId };
    return LeaveRequest.findOne({ where, transaction: t });
}

// Days in pending requests: Map<"empId:leaveTypeId", days>
export async function pendingTotals({ appId, empIds, excludeId, t }) {
    const where = { appId, empId: empIds, status: PENDING };
    if (excludeId) where.id = { [Op.ne]: excludeId };
    const rows = await LeaveRequest.findAll({
        where,
        attributes: ["empId", "leaveTypeId", [fn("SUM", col("total_days")), "days"]],
        group: ["empId", "leaveTypeId"],
        raw: true,
        transaction: t,
    });
    return new Map(rows.map((row) => [`${row.empId}:${row.leaveTypeId}`, Number(row.days)]));
}

export async function reservedPending({ appId, empId, leaveTypeId, excludeId, t }) {
    const totals = await pendingTotals({ appId, empIds: [empId], excludeId, t });
    return totals.get(`${empId}:${Number(leaveTypeId)}`) ?? 0;
}

// Used by both approve and admin add. If the balance is insufficient, the whole transaction rolls back.
export async function approveLeaveRequest({ request, approverId, remark, bundle, t }) {
    const { appId, empId } = request;
    const type = await LeaveType.findOne({ where: { id: request.leaveTypeId, appId }, transaction: t });
    if (!type?.isActive) throw new AttendanceError(400, "This leave type is no longer active.", "VALIDATION_ERROR");
    const employee = await Employee.findOne({ where: { id: empId, app_id: appId }, attributes: ["doj"], transaction: t });

    // Holidays may have changed after the request was applied, so count again
    const { dates, perDay } = await leaveDatesFor({
        appId,
        fromDate: request.fromDate,
        toDate: request.toDate,
        dayType: request.dayType,
        bundle,
        employee,
        t,
    });

    for (const attDate of dates) await assertMonthOpen({ appId, attDate, bundle, t });

    const skippedDates = [];
    const deductions = [];
    let applied = 0;

    for (const attDate of dates) {
        const row = await Attendance.findOne({ where: { appId, empId, attDate }, transaction: t, lock: t.LOCK.UPDATE });
        if (row?.punchInAt) {
            skippedDates.push(attDate); // the employee worked on this day
            continue;
        }
        const saved = await setDayStatus({
            appId,
            empId,
            attDate,
            bundle,
            t,
            changedBy: approverId,
            reason: "Leave approved",
            target: {
                status: ATT_STATUS.LEAVE,
                dayType: request.dayType,
                source: ATT_SOURCE.LEAVE,
                leaveTypeId: type.id,
                leaveRequestId: request.id,
                balanceMode: type.isPaid ? { leaveTypeId: type.id, days: perDay } : "NONE",
                isLate: false,
                lateMinutes: 0,
                otMinutes: 0,
            },
        });
        saved.balanceChange.deducted.forEach((d) => deductions.push({ date: attDate, ...d }));
        applied += perDay;
    }

    await request.update(
        {
            status: APPROVED,
            reviewedBy: approverId,
            reviewedAt: new Date(),
            adminRemark: remark ?? null,
            totalDays: applied,
            deductions,
        },
        { transaction: t },
    );
    return { request, skippedDates };
}

// Today / a past day on which the employee worked: apply the normal punch rules again
function workedDayTarget(row, settings) {
    const source = ATT_SOURCE.GEO; // with ADMIN, today's punch-out would not be evaluated
    const punch = { punchInAt: row.punchInAt, settings };
    const dayType = row.punchOutAt
        ? evaluateDay({ ...punch, punchOutAt: row.punchOutAt }).dayType
        : evaluatePunchIn(row.punchInAt, settings).isHalfDayByTime
            ? DAY_TYPE.HALF
            : DAY_TYPE.FULL;

    if (!dayType) return { source, status: ATT_STATUS.ABSENT, balanceMode: "AUTO_FULL_DAY" };
    const balanceMode = dayType === DAY_TYPE.HALF && row.punchOutAt ? "AUTO_HALF_REMAINDER" : "NONE";
    return { source, status: ATT_STATUS.PRESENT, dayType, balanceMode };
}

// actor = req.attendanceAccess
export async function cancelApprovedRequest({ request, actor, bundle, t }) {
    const { appId, empId } = request;
    const today = todayInTz(bundle.settings.timezone);
    // Only the days still linked to this request (days changed by an admin are not touched)
    const rows = await Attendance.findAll({
        where: { appId, empId, leaveRequestId: request.id },
        order: [["attDate", "ASC"]],
        transaction: t,
        lock: t.LOCK.UPDATE,
    });

    const mayChangePast = actor.isAdmin || actor.has(ATT_PERMISSIONS.LEAVE_APPROVE);
    const datesStarted = rows.some((row) => row.attDate <= today);
    if (datesStarted && !mayChangePast) {
        throw new AttendanceError(400, "Leave that includes today or a past date can only be cancelled by an administrator.", "PAST_LEAVE");
    }

    for (const { attDate } of rows) {
        if (attDate <= today) await assertMonthOpen({ appId, attDate, bundle, t });
    }

    // Update the status first, so setDayStatus does not treat the half-day leave as "approved"
    await request.update({ status: CANCELLED }, { transaction: t });

    const base = { appId, empId, bundle, t, changedBy: actor.empId, reason: "Leave cancelled" };
    for (const row of rows) {
        if (row.attDate > today) {
            await clearDay({ ...base, attDate: row.attDate });
            continue;
        }
        const target = row.punchInAt
            ? workedDayTarget(row, bundle.settings)
            : { status: ATT_STATUS.ABSENT, source: ATT_SOURCE.ADMIN, balanceMode: "NONE", markedBy: actor.empId };
        await setDayStatus({ ...base, attDate: row.attDate, target });
    }
    return request;
}