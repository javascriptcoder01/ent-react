// ================= Regularization (correction for a wrong / missed day) =================
// Attendance rows are written only through setDayStatus, which also refunds the earlier leave.
import { ATT_SOURCE, ATT_STATUS, DAY_TYPE, PUNCH_OUT_TYPE, REQUEST_STATUS } from "../config/attendance.js";
import { Attendance } from "../models/attendance.model.js";
import { AttendanceHistory } from "../models/attendanceHistory.model.js";
import { Holiday } from "../models/holiday.model.js";
import { LeaveRequest } from "../models/leave.model.js";
import { AttendanceRegularization } from "../models/regularization.model.js";
import { Employee } from "../models/HrSchema.js";
import { AttendanceError } from "./attendanceResponse.js";
import { getHolidayDates } from "./attendanceData.js";
import { evaluateDay, getDayCategory, getZonedParts, zonedTimeToUtc } from "./attendanceTime.js";
import { setDayStatus } from "./attendanceDay.js";
import { assertMonthOpen } from "./monthLock.js";

const fail = (message, code = "VALIDATION_ERROR", status = 400) => new AttendanceError(status, message, code);
const daysBetween = (from, to) => (Date.parse(to) - Date.parse(from)) / 86400000;

const toUtcPunches = (attDate, requestedPunchIn, requestedPunchOut, timeZone) => ({
    punchInAt: zonedTimeToUtc(attDate, requestedPunchIn, timeZone),
    punchOutAt: zonedTimeToUtc(attDate, requestedPunchOut, timeZone),
});

// How the day would turn out for the requested times (same rules as punch-out). Never throws; used for lists.
export function evaluateRequest({ attDate, requestedPunchIn, requestedPunchOut, settings }) {
    const punches = toUtcPunches(attDate, requestedPunchIn, requestedPunchOut, settings.timezone);
    const { dayType, isLate, lateMinutes, workMinutes, otMinutes } = evaluateDay({ ...punches, settings });
    return { dayType, isLate, lateMinutes, workMinutes, otMinutes };
}

export function previewRegularization(request) {
    const preview = evaluateRequest(request);
    if (!preview.dayType) throw fail("The requested time is shorter than the half-day minimum.");
    return preview;
}

// Rules 1 + 2: checked only when the request is submitted
function assertWithinTime(attDate, now, bundle) {
    const { regularizationDaysLimit: limit } = bundle.settings;
    if (attDate > now.date) throw fail("Regularization is not allowed for future dates.");
    if (attDate === now.date && now.minutesOfDay < bundle.cutoffs.autoPunchOutAt) {
        throw fail("You can request regularization for today only after the auto punch-out time.");
    }
    if (daysBetween(attDate, now.date) > limit) {
        throw fail(`Regularization is allowed only for the last ${limit} ${Number(limit) === 1 ? "day" : "days"}.`);
    }
}

// Inside a transaction, read on the same connection
async function dayCategory(appId, attDate, bundle, t) {
    const holidayDates = t
        ? new Set(
            (await Holiday.findAll({ where: { appId, isActive: true, holidayDate: attDate }, transaction: t })).map(
                (row) => row.holidayDate,
            ),
        )
        : await getHolidayDates(appId, attDate, attDate);
    return getDayCategory(attDate, { workingDays: bundle.workingDays, holidayDates });
}

// Rule 5: can the existing row for this day be corrected?
async function assertRowCorrectable(row, appId, t) {
    if (!row) return;
    if (row.status === ATT_STATUS.PRESENT) {
        if (row.dayType === DAY_TYPE.FULL) throw fail("You are already marked present for the full day on this date.", "ALREADY_PRESENT");
        return;
    }
    if (row.status === ATT_STATUS.ABSENT) return;

    if (row.status === ATT_STATUS.LEAVE && row.leaveRequestId) {
        const request = await LeaveRequest.findOne({ where: { id: row.leaveRequestId, appId }, transaction: t });
        if (request?.status === REQUEST_STATUS.APPROVED) {
            throw fail("This date has approved leave. Please cancel the leave first.", "APPROVED_LEAVE");
        }
        if (request?.status === REQUEST_STATUS.AUTO) return; // applied by the system
    }
    // Leave / holiday without a request: if an admin set it, only an admin can change it
    if (row.source === ATT_SOURCE.ADMIN) {
        throw fail("The status for this date was set by an administrator. Please contact your administrator.", "ADMIN_SET");
    }
}

/**
 * Check the rules. When requestedPunchIn/Out are given, a preview is returned as well.
 * forApproval = true: skips the time limit (rules 1, 2) and the duplicate check.
 */
export async function checkRegularizationAllowed({
    appId,
    empId,
    attDate,
    bundle,
    employee,
    t,
    requestedPunchIn,
    requestedPunchOut,
    forApproval = false,
}) {
    const { settings } = bundle;
    const now = getZonedParts(new Date(), settings.timezone);
    if (!forApproval) assertWithinTime(attDate, now, bundle);
    await assertMonthOpen({ appId, attDate, bundle, t });
    if (employee?.doj && attDate < employee.doj) throw fail("This date is before the date of joining.");

    const category = await dayCategory(appId, attDate, bundle, t);
    if (category !== "WORKING" && !settings.allowPunchOnOffDays) {
        throw fail("This date was not a working day.", "NOT_WORKING_DAY");
    }

    const existingRow = await Attendance.findOne({
        where: { appId, empId, attDate },
        transaction: t,
        lock: t ? t.LOCK.UPDATE : undefined,
    });
    await assertRowCorrectable(existingRow, appId, t);

    if (!forApproval) {
        const pending = await AttendanceRegularization.count({
            where: { appId, empId, attDate, status: REQUEST_STATUS.PENDING },
            transaction: t,
        });
        if (pending) throw fail("A regularization request for this date is already pending.", "REQUEST_EXISTS", 409);
    }

    let preview = null;
    if (requestedPunchIn && requestedPunchOut) {
        if (attDate === now.date && requestedPunchOut > now.time) throw fail("The requested punch-out time has not been reached yet.");
        preview = previewRegularization({ attDate, requestedPunchIn, requestedPunchOut, settings });
        // On an off day, a half day would trigger leave / LOP, so only a full day is allowed
        if (category !== "WORKING" && preview.dayType !== DAY_TYPE.FULL) {
            throw fail("On a holiday or week off, only full-day regularization is allowed.");
        }
    }
    return { existingRow, preview };
}

// Store the previous punch times in the meta of the history row that setDayStatus just wrote
async function addPreviousPunches(attendanceId, previous, t) {
    const entry = await AttendanceHistory.findOne({ where: { attendanceId }, order: [["id", "DESC"]], transaction: t });
    await entry.update({ meta: { ...entry.meta, ...previous } }, { transaction: t });
}

export async function approveRegularization({ reg, approverId, remark, bundle, t }) {
    const { appId, empId, attDate, requestedPunchIn, requestedPunchOut } = reg;
    const employee = await Employee.findOne({ where: { id: empId, app_id: appId }, attributes: ["doj"], transaction: t });

    // The day may have changed since the request was submitted, so check again
    const { existingRow, preview } = await checkRegularizationAllowed({
        appId, empId, attDate, bundle, employee, t, requestedPunchIn, requestedPunchOut, forApproval: true,
    });
    const previous = {
        previousPunchInAt: existingRow?.punchInAt ?? null,
        previousPunchOutAt: existingRow?.punchOutAt ?? null,
    };

    // Remarks shown on the day: the employee's reason and the admin's remark
    const adminRemark = remark?.trim();
    const remarks = `Employee: ${reg.reason}${adminRemark ? ` | Admin: ${adminRemark}` : ""}`.slice(0, 500);

    const record = await setDayStatus({
        appId,
        empId,
        attDate,
        bundle,
        t,
        changedBy: approverId,
        reason: `Regularization #${reg.id}: ${reg.reason}`.slice(0, 500),
        target: {
            status: ATT_STATUS.PRESENT,
            dayType: preview.dayType,
            source: ATT_SOURCE.REGULARIZATION,
            balanceMode: preview.dayType === DAY_TYPE.HALF ? "AUTO_HALF_REMAINDER" : "NONE",
            ...toUtcPunches(attDate, requestedPunchIn, requestedPunchOut, bundle.settings.timezone),
            // Keep the punch-in GPS; punch-out is now manual, so clear its GPS
            punchOutLat: null,
            punchOutLng: null,
            punchOutDistanceM: null,
            punchOutAccuracyM: null,
            punchOutType: PUNCH_OUT_TYPE.MANUAL,
            workMinutes: preview.workMinutes,
            otMinutes: preview.otMinutes,
            isLate: preview.isLate,
            lateMinutes: preview.lateMinutes,
            markedBy: approverId,
            remarks,
        },
    });

    await addPreviousPunches(record.id, previous, t);
    await reg.update(
        { status: REQUEST_STATUS.APPROVED, reviewedBy: approverId, reviewedAt: new Date(), adminRemark: remark ?? null },
        { transaction: t },
    );

    const codes = new Map(bundle.leaveTypes.map((type) => [type.id, type.code]));
    const refunded = record.balanceChange.refunded.map((d) => ({ ...d, code: codes.get(d.leaveTypeId) ?? null }));
    return { reg, record, refunded };
}