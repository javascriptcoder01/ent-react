// ================= Job runs (attendance_job_runs) =================
// Ek job ek hi baar chale, chahe kai server ho ya nodemon restart ho.
import { AttendanceJobRun } from "../models/attendanceSettings.model.js";

export const JOB = Object.freeze({
    DAY_CLOSE: "DAY_CLOSE", // runKey "YYYY-MM-DD"
    LEAVE_MONTH_END: "LEAVE_MONTH_END", // runKey "YYYY-MM"
    MONTH_UNLOCK: "MONTH_UNLOCK", // runKey "YYYY-MM" (sirf marker)
});

const STALE_MS = 30 * 60 * 1000;

// Row ko tabhi lo jab tab se kisi aur ne na badla ho
async function takeOver(row) {
    const [affected] = await AttendanceJobRun.update(
        { status: "RUNNING", details: null },
        { where: { id: row.id, status: row.status, updatedAt: row.updatedAt } },
    );
    return affected === 1;
}

const findRun = ({ appId, jobName, runKey }) => AttendanceJobRun.findOne({ where: { appId, jobName, runKey } });

export async function claimRun({ appId, jobName, runKey }) {
    try {
        await AttendanceJobRun.create({ appId, jobName, runKey, status: "RUNNING" });
        return true;
    } catch (error) {
        if (error.name !== "SequelizeUniqueConstraintError") throw error;
    }
    const row = await findRun({ appId, jobName, runKey });
    if (!row || row.status === "DONE") return false;
    const stale = Date.now() - new Date(row.updatedAt).getTime() > STALE_MS;
    return row.status === "FAILED" || stale ? takeOver(row) : false;
}

// Admin ka manual run: DONE ho chuka ho to bhi chalne do
export async function claimForced(key) {
    if (await claimRun(key)) return true;
    const row = await findRun(key);
    return row?.status === "DONE" ? takeOver(row) : false;
}

export const finishRun = ({ appId, jobName, runKey, status, details }) =>
    AttendanceJobRun.update({ status, details }, { where: { appId, jobName, runKey } });

export const findRuns = ({ appId, jobName, runKeys }) =>
    AttendanceJobRun.findAll({ where: { appId, jobName, runKey: runKeys } });

export function listRuns({ appId, jobName, limit = 20 }) {
    const where = jobName ? { appId, jobName } : { appId };
    return AttendanceJobRun.findAll({ where, order: [["updatedAt", "DESC"], ["id", "DESC"]], limit });
}
