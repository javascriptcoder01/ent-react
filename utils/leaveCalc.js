// ================= Leave calculations (pure functions) =================
// MySQL DECIMAL string mein aata hai, isliye har jagah Number().
import { daysInMonth, getDayCategory, listDates } from "./attendanceTime.js";

const num = (value) => Number(value ?? 0) || 0;
const round1 = (value) => Math.round(num(value) * 10) / 10;
export const roundHalf = (value) => Math.round(num(value) * 2) / 2;

export const computeClosing = (b) =>
    round1(num(b.opening) + num(b.credited) + num(b.carriedForward) + num(b.adjusted) - num(b.used));

// deductOrder wale code pehle, baaki deductPriority se
export function orderLeaveTypes(types, deductOrder = []) {
    const rank = (t) => {
        const i = deductOrder.indexOf(t.code);
        return i === -1 ? deductOrder.length : i;
    };
    return [...types].sort((a, b) => rank(a) - rank(b) || num(a.deductPriority) - num(b.deductPriority));
}

const canAutoDeduct = (t) => t.isActive !== false && t.isActive !== 0 && Boolean(t.autoDeduct) && Boolean(t.isPaid);

// available: Map<leaveTypeId, balance>
export function planAutoDeduction({ days, available, leaveTypes, deductOrder = [] }) {
    const needed = Math.max(0, roundHalf(days));
    let left = needed;
    const allocations = [];

    for (const type of orderLeaveTypes(leaveTypes.filter(canAutoDeduct), deductOrder)) {
        if (left <= 0) break;
        const balance = Math.max(0, Math.floor(num(available.get(type.id)) * 2) / 2); // sirf 0.5 steps
        const take = Math.min(balance, left);
        if (take > 0) {
            allocations.push({ leaveTypeId: type.id, code: type.code, days: take });
            left -= take;
        }
    }
    return { allocations, covered: needed - left, uncovered: left };
}

// Sirf WORKING days count hote hain (sandwich rule nahi)
export function countLeaveDays({ fromDate, toDate, dayType, workingDays, holidayDates }) {
    const dates = listDates(fromDate, toDate).filter(
        (date) => getDayCategory(date, { workingDays, holidayDates }) === "WORKING",
    );
    return { dates, days: dates.length * (dayType === "HALF" ? 0.5 : 1) };
}

// Ek din ka record totals mein jodo
function addRecord(t, r) {
    const leave = num(r.leaveDays);
    const isPaidLeave = r.leaveIsPaid !== false;

    switch (r.status) {
        case "PRESENT":
            if (r.dayType === "FULL") t.fullDays += 1;
            else if (r.dayType === "HALF") {
                t.halfDays += 1;
                // unpaid leave se cover hua half paid nahi ginna
                if (leave >= 0.5 && isPaidLeave) t.halfDaysCovered += 1;
                else t.halfDaysUncovered += 1;
                t.leaveUsed += leave;
            } else return false; // punch-out baaki: not marked
            break;
        case "LEAVE": {
            const units = Math.min(1, leave > 0 ? leave : r.dayType === "HALF" ? 0.5 : 1);
            if (isPaidLeave) t.leaveDays += units;
            else t.unpaidLeaveDays += units;
            t.leaveUsed += units;
            t.absentDays += 1 - units; // half leave ka bacha hua half
            break;
        }
        case "HOLIDAY":
            t.holidays += 1;
            break;
        case "WEEK_OFF":
            t.weekOffs += 1;
            break;
        case "ABSENT":
            t.absentDays += 1;
            break;
        default:
            return false;
    }
    t.otMinutes += num(r.otMinutes);
    return true;
}

export function summarizeMonth(records, { year, month }) {
    const prefix = `${year}-${String(month).padStart(2, "0")}-`;
    const totalDays = daysInMonth(year, month);
    const t = {
        totalDays,
        fullDays: 0,
        halfDays: 0,
        halfDaysCovered: 0,
        halfDaysUncovered: 0,
        leaveDays: 0,
        unpaidLeaveDays: 0,
        holidays: 0,
        weekOffs: 0,
        absentDays: 0,
        notMarked: 0,
        otMinutes: 0,
        leaveUsed: 0,
    };

    const marked = new Set(); // ek date sirf ek baar
    for (const record of records) {
        const date = String(record.attDate);
        if (!date.startsWith(prefix) || marked.has(date)) continue;
        if (addRecord(t, record)) marked.add(date);
    }
    t.notMarked = totalDays - marked.size;

    t.paidDays = t.fullDays + 0.5 * t.halfDays + 0.5 * t.halfDaysCovered + t.leaveDays + t.holidays + t.weekOffs;
    t.lopDays = t.absentDays + 0.5 * t.halfDaysUncovered + t.unpaidLeaveDays;
    return t;
}

export function splitCarryForward(closing, leaveType) {
    const balance = Math.max(0, round1(closing));
    if (!leaveType.carryForward) return { carry: 0, lapse: balance };

    const max = leaveType.maxCarryForward == null ? balance : num(leaveType.maxCarryForward); // null = no limit
    const carry = Math.min(balance, max);
    return { carry, lapse: round1(balance - carry) };
}
