// ================= Day close =================
// Auto punch-out for open punches, and day status for employees who did not punch. Running it again changes nothing.
import { Op } from "sequelize";
import { ATT_SOURCE, ATT_STATUS, DAY_TYPE, LEAVE_SOURCE, PUNCH_OUT_TYPE, REQUEST_STATUS } from "../config/attendance.js";
import { Attendance, LeaveRequest } from "../models/attendanceSchema.js";
import { Employee } from "../models/HrSchema.js";
import { getHolidayDates, getSettingsBundle } from "../utils/attendanceData.js";
import { evaluateDay, getDayCategory, zonedTimeToUtc } from "../utils/attendanceTime.js";
import { withEmployeeTransaction } from "../utils/leaveLedger.js";
import { isAdminSet, punchOutTarget, setDayStatus } from "../utils/attendanceDay.js";

// Each function returns the names of the counters to increment
async function autoPunchOut(row, { category, bundle, day }) {
    const { settings } = bundle;
    const officeEnd = zonedTimeToUtc(row.attDate, settings.officeEndTime, settings.timezone);
    const punchOutAt = officeEnd > row.punchInAt ? officeEnd : row.punchInAt; // if the employee punched in after office hours, no work time is counted
    const result = evaluateDay({ punchInAt: row.punchInAt, punchOutAt, settings });

    const saved = await setDayStatus({
        ...day,
        reason: "Auto punch-out (office closing)",
        target: {
            ...punchOutTarget(row, result.dayType, category),
            punchOutAt,
            punchOutType: PUNCH_OUT_TYPE.AUTO,
            workMinutes: result.workMinutes,
            otMinutes: result.otMinutes,
        },
    });

    const counted = ["autoPunchOut"];
    if (saved.status === ATT_STATUS.PRESENT) counted.push(saved.dayType === DAY_TYPE.FULL ? "fullDay" : "halfDay");
    else if (saved.status === ATT_STATUS.ABSENT) counted.push("absent");
    else if (saved.status === ATT_STATUS.LEAVE && saved.dayType === DAY_TYPE.FULL) counted.push("autoLeave");
    return counted;
}

// Working day with no punch at all: leave from the balance if available, otherwise absent
async function markNoPunch({ day }) {
    const saved = await setDayStatus({
        ...day,
        reason: "No punch-in recorded",
        target: { source: ATT_SOURCE.SYSTEM, balanceMode: "AUTO_FULL_DAY" },
    });
    if (saved.status !== ATT_STATUS.LEAVE) return ["absent"];

    const { appId, empId, attDate, t } = day;
    const request = await LeaveRequest.create(
        {
            appId,
            empId,
            leaveTypeId: saved.leaveTypeId,
            fromDate: attDate,
            toDate: attDate,
            dayType: DAY_TYPE.FULL,
            totalDays: 1,
            reason: "No punch-in recorded (auto leave)",
            status: REQUEST_STATUS.AUTO,
            source: LEAVE_SOURCE.SYSTEM,
            deductions: saved.leaveDeductions.map((d) => ({ date: attDate, ...d })),
        },
        { transaction: t },
    );
    // KEEP: does not change the balance again; it only links the leave request
    await setDayStatus({
        ...day,
        target: {
            status: ATT_STATUS.LEAVE,
            dayType: DAY_TYPE.FULL,
            source: ATT_SOURCE.SYSTEM,
            balanceMode: "KEEP",
            leaveRequestId: request.id,
        },
    });
    return ["autoLeave"];
}

async function closeEmployee(context) {
    const { category, bundle, markMissing, day } = context;
    const { appId, empId, attDate, t } = day;
    const row = await Attendance.findOne({ where: { appId, empId, attDate }, transaction: t, lock: t.LOCK.UPDATE });

    if (row) {
        const open = row.punchInAt && !row.punchOutAt && !isAdminSet(row);
        return open && bundle.settings.autoPunchOut ? autoPunchOut(row, context) : ["skipped"];
    }
    if (!markMissing) return ["skipped"];
    if (category === "WORKING") return markNoPunch(context);

    await setDayStatus({
        ...day,
        reason: "Day close",
        target: { status: category, source: ATT_SOURCE.CALENDAR, balanceMode: "NONE" },
    });
    return [category === "HOLIDAY" ? "holiday" : "weekOff"];
}

/**
 * markMissing = false: only close open punches and leave employees without a record untouched
 * (for the day the module goes live).
 */
export async function runDayClose({ appId, date, triggeredBy = null, markMissing = true }) {
    const bundle = await getSettingsBundle(appId);
    const holidayDates = await getHolidayDates(appId, date, date);
    const category = getDayCategory(date, { workingDays: bundle.workingDays, holidayDates });
    const employees = await Employee.findAll({
        where: { app_id: appId, status: true, [Op.or]: [{ doj: null }, { doj: { [Op.lte]: date } }] },
        attributes: ["id", "doj"],
    });

    const details = {
        date,
        category,
        triggeredBy,
        markMissing,
        processed: 0,
        autoPunchOut: 0,
        fullDay: 0,
        halfDay: 0,
        autoLeave: 0,
        absent: 0,
        holiday: 0,
        weekOff: 0,
        skipped: 0,
        errors: [],
    };

    // each employee has their own transaction, so one failure does not stop the others
    for (const { id: empId } of employees) {
        try {
            const counted = await withEmployeeTransaction(appId, empId, (t) =>
                closeEmployee({
                    category,
                    bundle,
                    markMissing,
                    day: { appId, empId, attDate: date, bundle, t, changedBy: null, skipLockCheck: true },
                }),
            );
            details.processed += 1;
            counted.forEach((key) => (details[key] += 1));
        } catch (error) {
            details.errors.push({ empId, message: error.message });
        }
    }
    return details;
}