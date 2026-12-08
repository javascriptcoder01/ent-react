// ================= Attendance shared data (defaults + settings cache) =================
import { Op, Transaction } from "sequelize";
import { sequelize } from "../db.js";
import { DEFAULT_LEAVE_TYPES, DEFAULT_SETTINGS, DEFAULT_WORKING_DAYS } from "../config/attendance.js";
import { AttendanceSetting, AttendanceWorkingDay, OfficeLocation } from "../models/attendanceSettings.model.js";
import { LeaveType } from "../models/leaveType.model.js";
import { Holiday } from "../models/holiday.model.js";
import { computeCutoffs } from "./attendanceTime.js";

// MySQL boolean ko 0/1 deta hai -> API aur validators ke liye true/false
export function toPlain(instance) {
    const data = instance.get({ plain: true });
    for (const [name, attribute] of Object.entries(instance.constructor.getAttributes())) {
        if (attribute.type.key === "BOOLEAN" && data[name] !== undefined && data[name] !== null) {
            data[name] = Boolean(data[name]);
        }
    }
    return data;
}

// ---------- Defaults ----------
async function seedLeaveTypes(appId, transaction) {
    await LeaveType.bulkCreate(
        DEFAULT_LEAVE_TYPES.map(({ carryForwardToCode, ...type }) => ({ ...type, appId })),
        { ignoreDuplicates: true, transaction },
    );
    const rows = await LeaveType.findAll({ where: { appId }, transaction });
    const idByCode = new Map(rows.map((row) => [row.code, row.id]));

    for (const { code, carryForwardToCode } of DEFAULT_LEAVE_TYPES) {
        if (!carryForwardToCode) continue;
        await LeaveType.update(
            { carryForwardToTypeId: idByCode.get(carryForwardToCode) },
            { where: { appId, code, carryForwardToTypeId: null }, transaction },
        );
    }
}

async function findMissing(appId, transaction) {
    const options = { where: { appId }, transaction };
    const [settings, days, types] = await Promise.all([
        AttendanceSetting.count(options),
        AttendanceWorkingDay.count(options),
        LeaveType.count(options),
    ]);
    return { settings: settings === 0, days: days < 7, types: types === 0 };
}

// Leave types sirf tab banti hain jab ek bhi na ho, taaki delete ki hui type wapas na aaye
async function createMissing(appId, missing, transaction) {
    if (missing.settings) {
        await AttendanceSetting.bulkCreate(
            [{ ...DEFAULT_SETTINGS, leaveDeductOrder: [...DEFAULT_SETTINGS.leaveDeductOrder], appId }],
            { ignoreDuplicates: true, transaction },
        );
    }
    if (missing.days) {
        await AttendanceWorkingDay.bulkCreate(
            DEFAULT_WORKING_DAYS.map((day) => ({ ...day, appId })),
            { ignoreDuplicates: true, transaction },
        );
    }
    if (missing.types) await seedLeaveTypes(appId, transaction);
}

const seeding = new Map(); // appId -> chal raha seed (ek saath aayi requests ke liye)

async function seedInOwnTransaction(appId) {
    const missing = await findMissing(appId);
    if (!Object.values(missing).some(Boolean)) return;

    const run = () =>
        sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, (t) =>
            createMissing(appId, missing, t),
        );
    try {
        await run();
    } catch (error) {
        if (error.original?.code !== "ER_LOCK_DEADLOCK") throw error;
        await run(); // doosre process ke saath takraav: ek baar aur
    }
}

export async function ensureAttendanceDefaults(appId, transaction) {
    if (transaction) return createMissing(appId, await findMissing(appId, transaction), transaction);

    if (!seeding.has(appId)) {
        seeding.set(appId, seedInOwnTransaction(appId).finally(() => seeding.delete(appId)));
    }
    return seeding.get(appId);
}

// ---------- Settings bundle (60 sec cache, per process) ----------
const CACHE_MS = 60 * 1000;
const cache = new Map(); // appId -> { expiresAt, bundle }
const versions = new Map(); // write ke baad purana read cache mein na ghuse

export function invalidateSettingsCache(appId) {
    versions.set(appId, (versions.get(appId) ?? 0) + 1);
    cache.delete(appId);
}

async function loadBundle(appId) {
    await ensureAttendanceDefaults(appId);

    const [settingRow, days, offices, leaveTypes] = await Promise.all([
        AttendanceSetting.findOne({ where: { appId } }),
        AttendanceWorkingDay.findAll({ where: { appId }, order: [["dayOfWeek", "ASC"]] }),
        OfficeLocation.findAll({ where: { appId, isActive: true }, order: [["id", "ASC"]] }),
        LeaveType.findAll({ where: { appId }, order: [["deductPriority", "ASC"], ["id", "ASC"]] }),
    ]);

    const settings = toPlain(settingRow);
    if (!Array.isArray(settings.leaveDeductOrder)) settings.leaveDeductOrder = [];

    return {
        settings,
        workingDays: days.map(toPlain),
        offices: offices.map(toPlain),
        leaveTypes: leaveTypes.map(toPlain),
        cutoffs: computeCutoffs(settings),
    };
}

export async function getSettingsBundle(appId) {
    const hit = cache.get(appId);
    if (hit && hit.expiresAt > Date.now()) return structuredClone(hit.bundle);

    const version = versions.get(appId) ?? 0;
    const bundle = await loadBundle(appId);
    if ((versions.get(appId) ?? 0) === version) cache.set(appId, { bundle, expiresAt: Date.now() + CACHE_MS });
    return structuredClone(bundle);
}

// ---------- Holidays ----------
export async function getHolidayDates(appId, fromDate, toDate) {
    const rows = await Holiday.findAll({
        where: { appId, isActive: true, holidayDate: { [Op.between]: [fromDate, toDate] } },
        attributes: ["holidayDate"],
    });
    return new Set(rows.map((row) => row.holidayDate));
}
