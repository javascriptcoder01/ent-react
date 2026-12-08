// ================= Attendance time + calendar helpers (sirf Intl) =================
// DB mein DATETIME UTC; office ka har rule settings.timezone mein check hota hai.
import { DEFAULT_SETTINGS, DEFAULT_WORKING_DAYS } from "../config/attendance.js";

const MINUTES_PER_DAY = 1440;
const DAY_MS = 86400000;
const pad = (n) => String(n).padStart(2, "0");

// ---------- Timezone ----------
const formatters = new Map(); // Intl.DateTimeFormat banana mehenga hai, isliye cache

function getFormatter(timeZone) {
    let formatter = formatters.get(timeZone);
    if (!formatter) {
        formatter = new Intl.DateTimeFormat("en-US", {
            timeZone,
            hourCycle: "h23",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
        });
        formatters.set(timeZone, formatter);
    }
    return formatter;
}

export function isValidTimezone(timeZone) {
    if (typeof timeZone !== "string" || !timeZone) return false;
    try {
        getFormatter(timeZone);
        return true;
    } catch {
        return false;
    }
}

export function getZonedParts(date, timeZone = DEFAULT_SETTINGS.timezone) {
    const p = {};
    for (const part of getFormatter(timeZone).formatToParts(new Date(date))) {
        if (part.type !== "literal") p[part.type] = Number(part.value);
    }
    const { year, month, day, hour, minute, second } = p;
    return {
        date: `${year}-${pad(month)}-${pad(day)}`,
        year,
        month,
        day,
        hour,
        minute,
        second,
        minutesOfDay: hour * 60 + minute,
        dayOfWeek: new Date(Date.UTC(year, month - 1, day)).getUTCDay(),
        time: `${pad(hour)}:${pad(minute)}`,
    };
}

// us instant par timezone UTC se kitna aage hai (ms)
function offsetMs(utcMs, timeZone) {
    const p = getZonedParts(utcMs, timeZone);
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(utcMs / 1000) * 1000;
}

// "2026-12-07" + "10:00" (office timezone) -> UTC Date
export function zonedTimeToUtc(dateStr, time, timeZone = DEFAULT_SETTINGS.timezone) {
    if (!isValidDateStr(dateStr) || !isValidTime(time)) throw new RangeError("Invalid date or time");
    const wall = Date.parse(`${dateStr}T${time}:00Z`);
    const first = offsetMs(wall, timeZone);
    const guess = wall - first;
    const second = offsetMs(guess, timeZone);
    if (second === first) return new Date(guess);
    // DST ke aas-paas offset badal gaya: dobara check
    const adjusted = wall - second;
    return new Date(offsetMs(adjusted, timeZone) === second ? adjusted : Math.max(guess, adjusted));
}

export const todayInTz = (timeZone = DEFAULT_SETTINGS.timezone) => getZonedParts(new Date(), timeZone).date;

// ---------- "HH:mm" ----------
export const isValidTime = (value) => typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

export function timeToMinutes(time) {
    if (!isValidTime(time)) return null;
    const [h, m] = time.split(":").map(Number);
    return h * 60 + m;
}

export function minutesToTime(minutes) {
    const m = ((Math.trunc(minutes) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
    return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

export function formatTime12(time) {
    const minutes = timeToMinutes(time);
    if (minutes === null) return "";
    const h = Math.floor(minutes / 60);
    return `${h % 12 || 12}:${pad(minutes % 60)} ${h < 12 ? "AM" : "PM"}`;
}

// ---------- Office rules ----------
// Model instance ya plain object, dono chalega; missing value default se
function withDefaults(settings) {
    const plain = settings?.get ? settings.get({ plain: true }) : settings ?? {};
    const given = Object.fromEntries(Object.entries(plain).filter(([, v]) => v !== null && v !== undefined));
    return { ...DEFAULT_SETTINGS, ...given };
}

export function computeCutoffs(settings) {
    const s = withDefaults(settings);
    const officeStart = timeToMinutes(s.officeStartTime);
    const officeEnd = timeToMinutes(s.officeEndTime);
    const lateAfter = officeStart + Number(s.lateGraceMinutes);
    const halfDayAfter = officeStart + Number(s.halfDayAfterMinutes);
    const autoPunchOutAt = officeEnd + Number(s.autoPunchOutAfterMinutes);
    const otAfter = officeEnd + Number(s.otAfterMinutes);

    return {
        officeStart,
        officeEnd,
        lateAfter,
        halfDayAfter,
        autoPunchOutAt,
        otAfter,
        display: {
            officeStart: minutesToTime(officeStart),
            officeEnd: minutesToTime(officeEnd),
            onTimeUntil: minutesToTime(lateAfter),
            lateFrom: minutesToTime(lateAfter + 1),
            halfDayAfter: minutesToTime(halfDayAfter),
            autoPunchOutAt: minutesToTime(autoPunchOutAt),
        },
    };
}

export function evaluatePunchIn(punchInAt, settings) {
    const s = withDefaults(settings);
    const cutoffs = computeCutoffs(s);
    const { date, time, minutesOfDay } = getZonedParts(punchInAt, s.timezone);
    const isLate = minutesOfDay > cutoffs.lateAfter; // seconds ignore: 10:15:59 abhi on time

    return {
        attDate: date,
        localTime: time,
        isLate,
        lateMinutes: isLate ? minutesOfDay - cutoffs.officeStart : 0,
        isHalfDayByTime: minutesOfDay > cutoffs.halfDayAfter,
        cutoffs,
    };
}

const dayNumber = (dateStr) => Date.parse(`${dateStr}T00:00:00Z`) / DAY_MS;

function overtimeMinutes(punchOutAt, attDate, s, cutoffs) {
    if (!s.otEnabled) return 0;
    const out = getZonedParts(punchOutAt, s.timezone);
    // raat 12 ke baad punch-out ho to 1440 jodo
    const outMinutes = out.minutesOfDay + (dayNumber(out.date) - dayNumber(attDate)) * MINUTES_PER_DAY;
    return outMinutes > cutoffs.otAfter ? outMinutes - cutoffs.officeEnd : 0;
}

// dayType null = attendance count nahi hogi
export function evaluateDay({ punchInAt, punchOutAt, settings }) {
    const s = withDefaults(settings);
    const punchIn = evaluatePunchIn(punchInAt, s);
    if (!punchOutAt) return { ...punchIn, workMinutes: 0, dayType: null, otMinutes: 0 };

    const workMinutes = Math.max(0, Math.floor((new Date(punchOutAt) - new Date(punchInAt)) / 60000));
    let dayType = null;
    if (workMinutes >= Number(s.fullDayMinMinutes) && !punchIn.isHalfDayByTime) dayType = "FULL";
    else if (workMinutes >= Number(s.halfDayMinMinutes)) dayType = "HALF";

    return { ...punchIn, workMinutes, dayType, otMinutes: overtimeMinutes(punchOutAt, punchIn.attDate, s, punchIn.cutoffs) };
}

// ---------- Calendar ("YYYY-MM-DD" strings, UTC math) ----------
const toDateStr = (date) => date.toISOString().slice(0, 10);

export function isValidDateStr(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    // 2026-02-30 -> JS ise March bana deta hai, isliye wapas compare
    return !Number.isNaN(date.getTime()) && toDateStr(date) === value;
}

export const isValidMonthStr = (value) => typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);

export function parseMonth(value) {
    if (!isValidMonthStr(value)) return null;
    const [year, month] = value.split("-").map(Number);
    return { year, month };
}

// month: 1-12
export const daysInMonth = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();

export const monthRange = (year, month) => ({
    from: `${year}-${pad(month)}-01`,
    to: `${year}-${pad(month)}-${pad(daysInMonth(year, month))}`,
});

export function addDays(dateStr, days) {
    const date = new Date(`${dateStr}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return toDateStr(date);
}

export function listDates(from, to) {
    if (!isValidDateStr(from) || !isValidDateStr(to)) return [];
    const dates = [];
    for (let d = from; d <= to; d = addDays(d, 1)) dates.push(d);
    return dates;
}

export const dayOfWeekOf = (dateStr) => new Date(`${dateStr}T00:00:00Z`).getUTCDay();

// 1 = us weekday ka pehla occurrence, 2 = doosra...
export const nthWeekdayOfMonth = (dateStr) => Math.ceil(Number(dateStr.slice(8, 10)) / 7);

export function getDayCategory(dateStr, { workingDays = DEFAULT_WORKING_DAYS, holidayDates = new Set() } = {}) {
    if (holidayDates.has(dateStr)) return "HOLIDAY";

    const dow = dayOfWeekOf(dateStr);
    const rule = workingDays.find((d) => Number(d.dayOfWeek) === dow) ?? DEFAULT_WORKING_DAYS[dow];
    if (!rule.isWorking) return "WEEK_OFF";

    // weekRule "2,4" = 2nd aur 4th occurrence off
    const offWeeks = String(rule.weekRule ?? "").split(",").map(Number);
    return offWeeks.includes(nthWeekdayOfMonth(dateStr)) ? "WEEK_OFF" : "WORKING";
}
