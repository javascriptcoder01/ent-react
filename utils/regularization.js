// ================= Regularization (galat / chhoote din ka correction) =================
// Attendance row sirf setDayStatus se; purana leave refund wahi karta hai.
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

// Requested time se din kaisa banega (punch out wale hi rules). Error nahi deta, list ke liye.
export function evaluateRequest({ attDate, requestedPunchIn, requestedPunchOut, settings }) {
    const punches = toUtcPunches(attDate, requestedPunchIn, requestedPunchOut, settings.timezone);
    const { dayType, isLate, lateMinutes, workMinutes, otMinutes } = evaluateDay({ ...punches, settings });
    return { dayType, isLate, lateMinutes, workMinutes, otMinutes };
}

export function previewRegularization(request) {
    const preview = evaluateRequest(request);
    if (!preview.dayType) throw fail("Requested time half day ke minimum hours se kam hai");
    return preview;
}

// Rule 1 + 2: sirf request bhejte waqt
function assertWithinTime(attDate, now, bundle) {
    const { regularizationDaysLimit: limit } = bundle.settings;
    if (attDate > now.date) throw fail("Future date ki regularization nahi ho sakti");
    if (attDate === now.date && now.minutesOfDay < bundle.cutoffs.autoPunchOutAt) {
        throw fail("Aaj ki regularization office time khatam hone ke baad bhejein");
    }
    if (daysBetween(attDate, now.date) > limit) throw fail(`Sirf pichhle ${limit} din ki regularization ho sakti hai`);
}

// Transaction ke andar usi connection se padho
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

// Rule 5: us din ki maujooda row par correction ho sakta hai?
async function assertRowCorrectable(row, appId, t) {
    if (!row) return;
    if (row.status === ATT_STATUS.PRESENT) {
        if (row.dayType === DAY_TYPE.FULL) throw fail("Is din aap pehle se Full Day present hain", "ALREADY_PRESENT");
        return;
    }
    if (row.status === ATT_STATUS.ABSENT) return;

    if (row.status === ATT_STATUS.LEAVE && row.leaveRequestId) {
        const request = await LeaveRequest.findOne({ where: { id: row.leaveRequestId, appId }, transaction: t });
        if (request?.status === REQUEST_STATUS.APPROVED) {
            throw fail("Is din approved leave hai — pehle leave cancel karein", "APPROVED_LEAVE");
        }
        if (request?.status === REQUEST_STATUS.AUTO) return; // system ne lagayi thi
    }
    // bina request wali leave / holiday: admin ne lagayi ho to wahi badlega
    if (row.source === ATT_SOURCE.ADMIN) throw fail("Is din ka status admin ne set kiya hai, admin se baat karein", "ADMIN_SET");
}

/**
 * Rules check karo. requestedPunchIn/Out do to preview bhi milta hai.
 * forApproval = true: time limit (rule 1, 2) aur duplicate check nahi.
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
    if (employee?.doj && attDate < employee.doj) throw fail("Joining date se pehle ki date");

    const category = await dayCategory(appId, attDate, bundle, t);
    if (category !== "WORKING" && !settings.allowPunchOnOffDays) {
        throw fail("Is din working day nahi tha", "NOT_WORKING_DAY");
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
        if (pending) throw fail("Is date ki request pehle se pending hai", "REQUEST_EXISTS", 409);
    }

    let preview = null;
    if (requestedPunchIn && requestedPunchOut) {
        if (attDate === now.date && requestedPunchOut > now.time) throw fail("Punch out time abhi aaya nahi hai");
        preview = previewRegularization({ attDate, requestedPunchIn, requestedPunchOut, settings });
        // chhutti wale din half day se leave / LOP lag jaati, isliye sirf full day
        if (category !== "WORKING" && preview.dayType !== DAY_TYPE.FULL) {
            throw fail("Chhutti wale din sirf Full Day ki regularization ho sakti hai");
        }
    }
    return { existingRow, preview };
}

// Purane punch times us history row ke meta mein jo setDayStatus ne abhi likhi
async function addPreviousPunches(attendanceId, previous, t) {
    const entry = await AttendanceHistory.findOne({ where: { attendanceId }, order: [["id", "DESC"]], transaction: t });
    await entry.update({ meta: { ...entry.meta, ...previous } }, { transaction: t });
}

export async function approveRegularization({ reg, approverId, remark, bundle, t }) {
    const { appId, empId, attDate, requestedPunchIn, requestedPunchOut } = reg;
    const employee = await Employee.findOne({ where: { id: empId, app_id: appId }, attributes: ["doj"], transaction: t });

    // request ke baad din badal gaya ho sakta hai, isliye dobara check
    const { existingRow, preview } = await checkRegularizationAllowed({
        appId, empId, attDate, bundle, employee, t, requestedPunchIn, requestedPunchOut, forApproval: true,
    });
    const previous = {
        previousPunchInAt: existingRow?.punchInAt ?? null,
        previousPunchOutAt: existingRow?.punchOutAt ?? null,
    };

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
            // punch in ka GPS rehne do; punch out ab manual hai, uska GPS hatao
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
            remarks: `Regularization #${reg.id}`,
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
