// ================= Leave month end =================
// Band hone wale month se agla month kholo (carry / lapse / credit ledger khud karta hai).
import { BALANCE_LOG_REASON } from "../config/attendance.js";
import { LeaveBalance, LeaveBalanceLog } from "../models/leaveBalance.model.js";
import { Employee } from "../models/HrSchema.js";
import { getSettingsBundle } from "../utils/attendanceData.js";
import { currentLedgerMonth, openMonthBalance, withEmployeeTransaction } from "../utils/leaveLedger.js";

const monthIndex = (year, month) => year * 12 + month - 1;
const round1 = (value) => Math.round(value * 10) / 10;

async function rollEmployee({ appId, empId, leaveType, closing, next, t }) {
    const before = await LeaveBalance.findAll({ where: { appId, empId }, transaction: t });
    // agla month (ya usse aage) pehle se khula hai: kuch karne ko nahi
    if (before.some((row) => monthIndex(row.year, row.month) >= monthIndex(next.year, next.month))) return null;

    // ek call saari leave types ki rows kholti hai
    await openMonthBalance({ appId, empId, leaveType, ...closing, t });
    await openMonthBalance({ appId, empId, leaveType, ...next, t });

    const known = new Set(before.map((row) => row.id));
    const opened = (await LeaveBalance.findAll({ where: { appId, empId }, transaction: t })).filter((row) => !known.has(row.id));
    const lapses = await LeaveBalanceLog.findAll({
        where: { appId, empId, reason: BALANCE_LOG_REASON.LAPSE, refType: "MONTH_OPEN", refId: opened.map((row) => row.id) },
        transaction: t,
    });

    return {
        rowsOpened: opened.length,
        carried: opened.reduce((sum, row) => sum + row.opening, 0),
        credited: opened.reduce((sum, row) => sum + row.credited, 0),
        lapsed: lapses.reduce((sum, log) => sum - log.daysChange, 0),
    };
}

export async function runLeaveMonthEnd({ appId, year, month }) {
    const bundle = await getSettingsBundle(appId);
    const next = month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
    const current = currentLedgerMonth(bundle);
    if (monthIndex(next.year, next.month) > monthIndex(current.year, current.month)) {
        throw new Error("Month abhi khatam nahi hua"); // future rows kabhi nahi
    }

    const details = { year, month, employees: 0, rowsOpened: 0, carried: 0, lapsed: 0, credited: 0, errors: [] };
    const [leaveType] = bundle.leaveTypes;
    if (!leaveType) return details;

    const employees = await Employee.findAll({ where: { app_id: appId, status: true }, attributes: ["id"] });
    for (const { id: empId } of employees) {
        try {
            const result = await withEmployeeTransaction(appId, empId, (t) =>
                rollEmployee({ appId, empId, leaveType, closing: { year, month }, next, t }),
            );
            details.employees += 1;
            for (const [key, value] of Object.entries(result ?? {})) details[key] = round1(details[key] + value);
        } catch (error) {
            details.errors.push({ empId, message: error.message });
        }
    }
    return details;
}
