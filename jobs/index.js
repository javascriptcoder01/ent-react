// ================= Attendance scheduler (setInterval) =================
import { AttendanceSetting, OfficeLocation } from "../models/attendanceSettings.model.js";
import { getSettingsBundle } from "../utils/attendanceData.js";
import { addDays, getZonedParts } from "../utils/attendanceTime.js";
import { claimRun, findRuns, finishRun, JOB } from "../utils/jobRuns.js";
import { runDayClose } from "./dayClose.job.js";
import { runLeaveMonthEnd } from "./leaveMonthEnd.job.js";

const TICK_MS = 60 * 1000;
const FIRST_TICK_MS = 30 * 1000;
const RETRY_FAILED_MS = 15 * 60 * 1000; // fail run har minute dobara na chale
const CATCH_UP_DAYS = 7;
const CATCH_UP_MONTHS = 3;

// DONE nahi hue keys (haal hi mein fail hue bhi chhod do)
async function pendingKeys(appId, jobName, runKeys) {
    const runs = await findRuns({ appId, jobName, runKeys });
    const skip = new Set(
        runs
            .filter((run) => run.status === "DONE" || (run.status === "FAILED" && Date.now() - run.updatedAt < RETRY_FAILED_MS))
            .map((run) => run.runKey),
    );
    return runKeys.filter((key) => !skip.has(key));
}

async function runClaimed({ appId, jobName, runKey }, work, summary) {
    const key = { appId, jobName, runKey };
    if (!(await claimRun(key))) return;
    try {
        const details = await work();
        const status = details.errors.length ? "FAILED" : "DONE";
        await finishRun({ ...key, status, details });
        const errors = details.errors.length ? ` errors=${details.errors.length}` : "";
        console.log(`[attendance] ${jobName} app=${appId} ${runKey} ${summary(details)}${errors}`);
    } catch (error) {
        await finishRun({ ...key, status: "FAILED", details: { message: error.message } });
        console.error(`[attendance] ${jobName} app=${appId} ${runKey} FAILED: ${error.message}`);
    }
}

// Day close tabhi jab office location ho; usse pehle koi punch kar hi nahi sakta tha
async function dayCloseDates(appId, bundle, now) {
    if (!bundle.offices.length) return null;
    const first = await OfficeLocation.findOne({ where: { appId }, order: [["createdAt", "ASC"]] });
    const created = getZonedParts(first.createdAt, bundle.settings.timezone);

    const dates = [];
    for (let back = CATCH_UP_DAYS; back >= 1; back -= 1) dates.push(addDays(now.date, -back));
    if (now.minutesOfDay >= bundle.cutoffs.autoPunchOutAt) dates.push(now.date);

    return {
        dates: dates.filter((date) => date >= created.date),
        // office jis din bana (office time ke baad), us din bina punch walon ko mat maaro
        markFrom: created.minutesOfDay < bundle.cutoffs.officeStart ? created.date : addDays(created.date, 1),
    };
}

async function runDayCloses(appId, bundle, now) {
    const plan = await dayCloseDates(appId, bundle, now);
    if (!plan?.dates.length) return;

    for (const date of await pendingKeys(appId, JOB.DAY_CLOSE, plan.dates)) {
        await runClaimed(
            { appId, jobName: JOB.DAY_CLOSE, runKey: date },
            () => runDayClose({ appId, date, markMissing: date >= plan.markFrom }),
            (d) => `processed=${d.processed} autoLeave=${d.autoLeave} absent=${d.absent}`,
        );
    }
}

// Pichhle 3 mahine tak, par module setup se pehle wale nahi
async function runMonthEnds(appId, setting, now) {
    const setupMonth = getZonedParts(setting.createdAt, setting.timezone).date.slice(0, 7);
    const months = [];
    for (let back = CATCH_UP_MONTHS; back >= 1; back -= 1) {
        const date = new Date(Date.UTC(now.year, now.month - 1 - back, 1));
        months.push(date.toISOString().slice(0, 7));
    }

    const due = months.filter((month) => month >= setupMonth);
    if (!due.length) return;
    for (const runKey of await pendingKeys(appId, JOB.LEAVE_MONTH_END, due)) {
        const [year, month] = runKey.split("-").map(Number);
        await runClaimed(
            { appId, jobName: JOB.LEAVE_MONTH_END, runKey },
            () => runLeaveMonthEnd({ appId, year, month }),
            (d) => `employees=${d.employees} carried=${d.carried} lapsed=${d.lapsed} credited=${d.credited}`,
        );
    }
}

let running = false;
let missingTablesWarned = false;

export async function runAttendanceTick() {
    if (running) return; // pichhla tick abhi chal raha hai
    running = true;
    try {
        const settings = await AttendanceSetting.findAll({ attributes: ["appId", "timezone", "createdAt"] });
        for (const setting of settings) {
            const { appId } = setting;
            try {
                const bundle = await getSettingsBundle(appId);
                const now = getZonedParts(new Date(), bundle.settings.timezone);
                // pehle month end: warna day close naya month khol deta aur report khali aati
                await runMonthEnds(appId, setting, now);
                await runDayCloses(appId, bundle, now);
            } catch (error) {
                console.error(`[attendance] jobs app=${appId} failed: ${error.message}`);
            }
        }
    } catch (error) {
        const noTable = error.original?.code === "ER_NO_SUCH_TABLE";
        if (!noTable) console.error(`[attendance] jobs tick failed: ${error.message}`);
        else if (!missingTablesWarned) {
            missingTablesWarned = true;
            console.warn("[attendance] tables nahi mili. sql/attendance.sql chalayein.");
        }
    } finally {
        running = false;
    }
}

let started = false;

export function startAttendanceJobs() {
    if (process.env.ATTENDANCE_JOBS_ENABLED === "false") {
        console.log("Attendance jobs disabled");
        return;
    }
    if (started) return;
    started = true;
    setTimeout(runAttendanceTick, FIRST_TICK_MS).unref();
    setInterval(runAttendanceTick, TICK_MS).unref();
}
