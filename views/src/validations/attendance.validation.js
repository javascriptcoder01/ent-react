// attendance.validation.js — backend rules ki copy. Har validator { field: message } deta hai; {} = sahi.
import { ATT_STATUS, DAY_TYPE, HOLIDAY_TYPES } from "@/features/attendance/attendance.constants";
import { timeToMinutes } from "@/utils/attendanceTime";

const MAX_LEAVE_RANGE_DAYS = 366;
const DAY_MS = 86400000;

const isDate = (v) => {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const date = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(v);
};
const isBlank = (v) => v === undefined || v === null || String(v).trim() === "";
const isNumberIn = (v, min, max) => !isBlank(v) && Number(v) >= min && Number(v) <= max;
const isIntIn = (v, min, max) => isNumberIn(v, min, max) && Number.isInteger(Number(v));
const isHalfStepIn = (v, min, max) => isNumberIn(v, min, max) && Number.isInteger(Number(v) * 2);
const isText = (v, min, max) => typeof v === "string" && v.trim().length >= min && v.trim().length <= max;

// [field, sahi?, message] list se errors object; har field ka pehla error
function collect(checks) {
  const errors = {};
  for (const [field, ok, message] of checks) if (!ok && !errors[field]) errors[field] = message;
  return errors;
}

const reasonCheck = (reason) => ["reason", isText(reason, 3, 500), "Reason 3-500 characters ka likhein"];

// forAdmin: admin kisi employee ki leave add kar raha ho
export function validateLeaveForm(v = {}, { forAdmin = false } = {}) {
  const hasRange = isDate(v.fromDate) && isDate(v.toDate);
  const days = hasRange ? (Date.parse(v.toDate) - Date.parse(v.fromDate)) / DAY_MS + 1 : 0;

  return collect([
    ["empId", !forAdmin || !isBlank(v.empId), "Employee select karein"],
    ["leaveTypeId", !isBlank(v.leaveTypeId), "Leave type select karein"],
    ["fromDate", isDate(v.fromDate), "From date chunein"],
    ["toDate", isDate(v.toDate), "To date chunein"],
    ["toDate", !hasRange || v.toDate >= v.fromDate, "To date, From date se pehle nahi ho sakti"],
    ["toDate", days <= MAX_LEAVE_RANGE_DAYS, `Leave max ${MAX_LEAVE_RANGE_DAYS} din ki ho sakti hai`],
    ["dayType", v.dayType !== DAY_TYPE.HALF || !hasRange || v.fromDate === v.toDate, "Half day leave sirf ek din ki hoti hai"],
    reasonCheck(v.reason),
  ]);
}

// today / daysLimit do to future aur zyada purani date bhi yahin ruk jayegi
export function validateRegularizationForm(v = {}, { today, daysLimit } = {}) {
  const punchIn = timeToMinutes(v.requestedPunchIn);
  const punchOut = timeToMinutes(v.requestedPunchOut);
  const age = today && isDate(v.date) ? (Date.parse(today) - Date.parse(v.date)) / DAY_MS : 0;

  return collect([
    ["date", isDate(v.date), "Date chunein"],
    ["date", age >= 0, "Future date ki regularization nahi ho sakti"],
    ["date", daysLimit === undefined || age <= daysLimit, `Sirf pichhle ${daysLimit} din ki regularization ho sakti hai`],
    ["requestedPunchIn", punchIn !== null, "Punch in time dalein"],
    ["requestedPunchOut", punchOut !== null, "Punch out time dalein"],
    ["requestedPunchOut", punchIn === null || punchOut === null || punchOut > punchIn, "Punch out, punch in ke baad hona chahiye"],
    reasonCheck(v.reason),
  ]);
}

export function validateHolidayForm(v = {}) {
  return collect([
    ["holidayDate", isDate(v.holidayDate), "Holiday date chunein"],
    ["name", isText(v.name, 2, 150), "Name 2-150 characters ka likhein"],
    ["type", HOLIDAY_TYPES.includes(v.type), "Holiday type chunein"],
  ]);
}

export function validateLeaveTypeForm(v = {}) {
  return collect([
    ["code", /^[A-Z][A-Z0-9_]{1,9}$/.test(v.code ?? ""), "Code 2-10 characters: A-Z, 0-9 ya _ (letter se shuru)"],
    ["name", isText(v.name, 2, 100), "Name 2-100 characters ka likhein"],
    ["yearlyQuota", isHalfStepIn(v.yearlyQuota, 0, 366), "Yearly quota 0-366 (0.5 ke step mein)"],
    ["monthlyCredit", isHalfStepIn(v.monthlyCredit, 0, 31), "Monthly credit 0-31 (0.5 ke step mein)"],
    ["maxCarryForward", isBlank(v.maxCarryForward) || isHalfStepIn(v.maxCarryForward, 0, 999), "Max carry forward 0-999 (ya khali)"],
    ["deductPriority", v.deductPriority === undefined || isIntIn(v.deductPriority, 0, 999), "Priority 0-999"],
  ]);
}

export function validateOfficeForm(v = {}) {
  return collect([
    ["name", isText(v.name, 2, 150), "Office name 2-150 characters ka likhein"],
    ["latitude", isNumberIn(v.latitude, -90, 90), "Valid latitude chahiye (map se chunein)"],
    ["longitude", isNumberIn(v.longitude, -180, 180), "Valid longitude chahiye (map se chunein)"],
    ["radiusMeters", isIntIn(v.radiusMeters, 20, 5000), "Radius 20-5000 meter"],
  ]);
}

const SETTING_RANGES = {
  lateGraceMinutes: [0, 720],
  halfDayAfterMinutes: [1, 1439],
  fullDayMinMinutes: [1, 1440],
  halfDayMinMinutes: [1, 1440],
  autoPunchOutAfterMinutes: [0, 720],
  otAfterMinutes: [0, 720],
  maxGpsAccuracyMeters: [10, 5000],
  regularizationDaysLimit: [0, 90],
};

// v = poora settings form + workingDays[7]
export function validateSettingsForm(v = {}) {
  const start = timeToMinutes(v.officeStartTime);
  const end = timeToMinutes(v.officeEndTime);
  const shift = start !== null && end !== null ? end - start : null;
  const halfAfter = Number(v.halfDayAfterMinutes);

  const ranges = Object.entries(SETTING_RANGES).map(([field, [min, max]]) => [
    field,
    v[field] === undefined || isIntIn(v[field], min, max),
    `${min}-${max} ke beech hona chahiye`,
  ]);

  return collect([
    ["officeStartTime", start !== null, "Office start time dalein"],
    ["officeEndTime", end !== null, "Office end time dalein"],
    ["officeEndTime", shift === null || shift > 0, "End time, start time ke baad hona chahiye"],
    ...ranges,
    ["halfDayAfterMinutes", halfAfter > Number(v.lateGraceMinutes), "Half day cutoff, late grace se zyada hona chahiye"],
    ["halfDayAfterMinutes", shift === null || shift <= 0 || halfAfter < shift, "Half day cutoff, shift se kam hona chahiye"],
    ["halfDayMinMinutes", Number(v.halfDayMinMinutes) < Number(v.fullDayMinMinutes), "Half day minutes, full day se kam hone chahiye"],
    ["workingDays", !v.workingDays || v.workingDays.some((day) => day.isWorking), "Kam se kam ek working day chunein"],
  ]);
}

// today = office timezone ki aaj ki date (todayInTz)
export function validateMarkForm(v = {}, { today, requireRemarks = false } = {}) {
  const punchIn = timeToMinutes(v.punchIn);
  const punchOut = timeToMinutes(v.punchOut);

  return collect([
    ["empId", !isBlank(v.empId), "Employee select karein"],
    ["date", isDate(v.date), "Date chunein"],
    ["date", !isDate(v.date) || !today || v.date <= today, "Future date mark nahi kar sakte"],
    ["status", Object.values(ATT_STATUS).includes(v.status), "Status chunein"],
    ["dayType", v.status !== ATT_STATUS.PRESENT || !isBlank(v.dayType), "Full / Half day chunein"],
    ["dayType", v.status !== ATT_STATUS.LEAVE || v.dayType !== DAY_TYPE.HALF, "Mark se sirf full day leave lagti hai"],
    ["punchIn", isBlank(v.punchIn) || punchIn !== null, "Time HH:mm mein dalein"],
    ["punchOut", isBlank(v.punchOut) || punchOut !== null, "Time HH:mm mein dalein"],
    ["punchOut", punchIn === null || punchOut === null || punchOut > punchIn, "Punch out, punch in ke baad hona chahiye"],
    ["remarks", !requireRemarks || !isBlank(v.remarks), "Remarks likhein"],
    ["remarks", String(v.remarks ?? "").length <= 500, "Remarks max 500 characters"],
  ]);
}

export function validateAdjustForm(v = {}) {
  const change = Number(v.change);
  return collect([
    ["leaveTypeId", !isBlank(v.leaveTypeId), "Leave type select karein"],
    ["change", !isBlank(v.change) && change !== 0 && Math.abs(change) <= 999 && Number.isInteger(change * 2), "Change 0 nahi ho sakta (0.5 ke step mein)"],
    reasonCheck(v.reason),
  ]);
}
