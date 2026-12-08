// ================= Day close =================
// Auto punch-out + jinka punch nahi hua unka din bharo. Dobara chalane par kuch nahi badalta.
import { Op } from "sequelize";
import { ATT_SOURCE, ATT_STATUS, DAY_TYPE, LEAVE_SOURCE, PUNCH_OUT_TYPE, REQUEST_STATUS } from "../config/attendance.js";
import { Attendance } from "../models/attendance.model.js";
import { LeaveRequest } from "../models/leave.model.js";
import { Employee } from "../models/HrSchema.js";
import { getHolidayDates, getSettingsBundle } from "../utils/attendanceData.js";
import { evaluateDay, getDayCategory, zonedTimeToUtc } from "../utils/attendanceTime.js";
import { withEmployeeTransaction } from "../utils/leaveLedger.js";
import { isAdminSet, punchOutTarget, setDayStatus } from "../utils/attendanceDay.js";

// Har function counters ke naam lautata hai jo badhane hain
async function autoPunchOut(row, { category, bundle, day }) {
    const { settings } = bundle;
    const officeEnd = zonedTimeToUtc(row.attDate, settings.officeEndTime, settings.timezone);
    const punchOutAt = officeEnd > row.punchInAt ? officeEnd : row.punchInAt; // office ke baad aaya to 0 kaam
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

// Working day, punch hi nahi: balance se leave, warna absent
async function markNoPunch({ day }) {
    const saved = await setDayStatus({
        ...day,
        reason: "Punch-in nahi hua",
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
            reason: "Punch-in nahi hua (auto leave)",
            status: REQUEST_STATUS.AUTO,
            source: LEAVE_SOURCE.SYSTEM,
            deductions: saved.leaveDeductions.map((d) => ({ date: attDate, ...d })),
        },
        { transaction: t },
    );
    // KEEP: balance dobara nahi chhedta, sirf request jodta hai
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
 * markMissing = false: sirf khule punch band karo, bina row walon ko mat chhedo
 * (module chalu hone wale din ke liye).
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

    // har employee ka apna transaction: ek fail ho to baaki chalte rahein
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
