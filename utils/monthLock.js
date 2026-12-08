// ================= Month lock =================
// Mahina khatam hone ke baad regularization window bhi nikal jaye to wo lock.
import { AttendanceJobRun } from "../models/attendanceSettings.model.js";
import { AttendanceError } from "./attendanceResponse.js";
import { addDays, monthRange, todayInTz } from "./attendanceTime.js";
import { JOB } from "./jobRuns.js";

// month "YYYY-MM" -> jis date se lock lagta hai
export function lockDateOf(month, settings) {
    const [year, m] = month.split("-").map(Number);
    return addDays(monthRange(year, m).to, Number(settings.regularizationDaysLimit) + 1);
}

export async function getMonthLock({ appId, month, bundle, t }) {
    const lockDate = lockDateOf(month, bundle.settings);
    const marker = await AttendanceJobRun.count({
        where: { appId, jobName: JOB.MONTH_UNLOCK, runKey: month },
        transaction: t,
    });
    const unlocked = marker > 0;
    const locked = !unlocked && todayInTz(bundle.settings.timezone) >= lockDate;
    return { month, locked, unlocked, lockDate };
}

export async function isMonthLocked({ appId, attDate, bundle, t }) {
    const month = attDate.slice(0, 7);
    if (todayInTz(bundle.settings.timezone) < lockDateOf(month, bundle.settings)) return false; // query bachao
    return (await getMonthLock({ appId, month, bundle, t })).locked;
}

export async function assertMonthOpen(args) {
    if (await isMonthLocked(args)) {
        throw new AttendanceError(423, "Yeh mahina lock hai. Admin unlock kare.", "MONTH_LOCKED");
    }
}
