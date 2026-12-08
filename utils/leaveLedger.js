// ================= Leave balance ledger =================
// Balance ka har badlav isi file se. Har employee ki har leave type ka har month ek row.
// Running balance: katauti / refund / adjust hamesha CHALU month mein; purane month band history hain.
// Saare types ek saath, month-by-month khulte hain, taaki carry forward ka hisaab sahi rahe.
import { Transaction } from "sequelize";
import { sequelize } from "../db.js";
import { BALANCE_LOG_REASON } from "../config/attendance.js";
import { LeaveBalance, LeaveBalanceLog } from "../models/leaveBalance.model.js";
import { LeaveType } from "../models/leaveType.model.js";
import { Employee } from "../models/HrSchema.js";
import { AttendanceError } from "./attendanceResponse.js";
import { getSettingsBundle } from "./attendanceData.js";
import { todayInTz } from "./attendanceTime.js";
import { computeClosing, splitCarryForward } from "./leaveCalc.js";

const { CREDIT, USED, REFUND, CARRY_FORWARD, LAPSE, ADJUST } = BALANCE_LOG_REASON;
const FIGURES = ["opening", "credited", "carriedForward", "used", "adjusted", "closing"];

const monthIndex = (year, month) => year * 12 + month - 1;
const fromIndex = (index) => ({ year: Math.floor(index / 12), month: (index % 12) + 1 });
const round1 = (value) => Math.round(value * 10) / 10;
const insufficient = () => new AttendanceError(400, "Leave balance kam hai", "INSUFFICIENT_BALANCE");

export function currentLedgerMonth(bundle) {
    const [year, month] = todayInTz(bundle.settings.timezone).split("-").map(Number);
    return { year, month };
}

// Jis type mein monthly credit hi nahi (jaise ML), uska balance sirf admin deta hai, isliye lapse nahi hota
const carrySplit = (closing, type) =>
    type.monthlyCredit === 0 && !type.carryForward
        ? { carry: Math.max(0, closing), lapse: 0 }
        : splitCarryForward(closing, type);

// ---------- Locking: ek employee ke attendance / balance writes line se ----------
export async function lockEmployee(appId, empId, t) {
    const employee = await Employee.findOne({
        where: { id: empId, app_id: appId },
        attributes: ["id", "doj"],
        transaction: t,
        lock: t.LOCK.UPDATE,
    });
    if (!employee) throw new AttendanceError(404, "Employee not found", "NOT_FOUND");
    return employee;
}

export const withEmployeeTransaction = (appId, empId, work) =>
    sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, async (t) => {
        await lockEmployee(appId, empId, t);
        return work(t);
    });

// ---------- In-memory ledger (ek transaction ke andar) ----------
async function loadLedger(appId, empId, t) {
    const employee = await lockEmployee(appId, empId, t);
    const types = await LeaveType.findAll({ where: { appId }, transaction: t });
    const rows = await LeaveBalance.findAll({ where: { appId, empId }, transaction: t, lock: t.LOCK.UPDATE });

    const ledger = {
        appId,
        empId,
        t,
        types,
        typeById: new Map(types.map((type) => [type.id, type])),
        rows: new Map(rows.map((row) => [`${row.leaveTypeId}:${monthIndex(row.year, row.month)}`, row])),
        joinIndex: employee.doj ? monthIndex(...employee.doj.split("-").slice(0, 2).map(Number)) : 0,
    };
    ledger.row = (typeId, index) => ledger.rows.get(`${typeId}:${index}`);
    return ledger;
}

// Carry kis type mein jaata hai (target na ho to khud)
const receiverOf = (ledger, type) =>
    ledger.typeById.has(type.carryForwardToTypeId) ? type.carryForwardToTypeId : type.id;

const writeLog = (ledger, { typeId, index, change, reason, refType, refId, note, createdBy }) =>
    LeaveBalanceLog.create(
        {
            appId: ledger.appId,
            empId: ledger.empId,
            leaveTypeId: typeId,
            ...fromIndex(index),
            daysChange: change,
            reason,
            refType: refType ?? null,
            refId: refId ?? null,
            note: note ?? null,
            createdBy: createdBy ?? null,
        },
        { transaction: ledger.t },
    );

// Is mahine ka credit: saal ka total yearlyQuota se upar nahi
function monthlyCredit(ledger, type, index) {
    if (!type.isActive || index < ledger.joinIndex) return 0;
    const { year } = fromIndex(index);
    const already = [...ledger.rows.values()]
        .filter((row) => row.leaveTypeId === type.id && row.year === year)
        .reduce((sum, row) => sum + row.credited, 0);
    return Math.max(0, Math.min(type.monthlyCredit, round1(type.yearlyQuota - already)));
}

async function createRow(ledger, type, index) {
    // pichhle mahine se jo is type mein aana hai (khud ka ya doosri type ka)
    const opening = round1(
        ledger.types
            .filter((source) => receiverOf(ledger, source) === type.id && ledger.row(source.id, index - 1))
            .reduce((sum, source) => sum + carrySplit(ledger.row(source.id, index - 1).closing, source).carry, 0),
    );
    const previous = ledger.row(type.id, index - 1);
    const lapsed = previous ? carrySplit(previous.closing, type).lapse : 0;
    const credited = monthlyCredit(ledger, type, index);

    const row = await LeaveBalance.create(
        {
            appId: ledger.appId,
            empId: ledger.empId,
            leaveTypeId: type.id,
            ...fromIndex(index),
            opening,
            credited,
            closing: computeClosing({ opening, credited }),
        },
        { transaction: ledger.t },
    );
    ledger.rows.set(`${type.id}:${index}`, row);

    const base = { typeId: type.id, index, refType: "MONTH_OPEN", refId: row.id };
    if (opening) await writeLog(ledger, { ...base, change: opening, reason: CARRY_FORWARD });
    if (lapsed) await writeLog(ledger, { ...base, change: -lapsed, reason: LAPSE });
    if (credited) await writeLog(ledger, { ...base, change: credited, reason: CREDIT });
}

// Maange gaye month tak saari rows khol do (beech ke khali month bhi); ledger return karta hai
async function ensureMonth(appId, empId, year, month, t) {
    const ledger = await loadLedger(appId, empId, t);
    const target = monthIndex(year, month);
    const earlier = [...ledger.rows.values()].map((row) => monthIndex(row.year, row.month)).filter((i) => i <= target);

    for (let index = earlier.length ? Math.max(...earlier) : target; index <= target; index += 1) {
        for (const type of ledger.types) {
            if (!ledger.row(type.id, index)) await createRow(ledger, type, index);
        }
    }
    return ledger;
}

// ---------- Public API ----------
export async function openMonthBalance({ appId, empId, leaveType, year, month, t }) {
    const ledger = await ensureMonth(appId, empId, year, month, t);
    return ledger.row(leaveType.id, monthIndex(year, month));
}

export async function getAvailableMap({ appId, empId, year, month, t }) {
    const ledger = await ensureMonth(appId, empId, year, month, t);
    const index = monthIndex(year, month);
    return new Map(ledger.types.filter((type) => type.isActive).map((type) => [type.id, ledger.row(type.id, index).closing]));
}

// Har allocation par change(row, days) lagao aur log likho
async function applyChange(args, allocations, reason, change) {
    const { appId, empId, year, month, refType, refId, note, createdBy, t } = args;
    if (!allocations.length) return;
    const ledger = await ensureMonth(appId, empId, year, month, t);
    const index = monthIndex(year, month);

    for (const { leaveTypeId, days } of allocations) {
        const typeId = Number(leaveTypeId);
        const row = ledger.row(typeId, index);
        if (!row) throw new AttendanceError(400, "Invalid leave type", "VALIDATION_ERROR");

        const { update, daysChange } = change(row, Number(days));
        if (!daysChange) continue;

        const closing = computeClosing({ ...row.get({ plain: true }), ...update });
        if (daysChange < 0 && closing < 0) throw insufficient();

        await row.update({ ...update, closing }, { transaction: t });
        await writeLog(ledger, { typeId, index, change: daysChange, reason, refType, refId, note, createdBy });
    }
}

export const deductBalance = (args) =>
    applyChange(args, args.allocations, USED, (row, days) => ({
        update: { used: round1(row.used + days) },
        daysChange: -days,
    }));

// Katauti purane month mein hui thi to is month ka used kam pad sakta hai; baaki adjusted mein wapas
export const refundBalance = (args) =>
    applyChange(args, args.allocations, REFUND, (row, days) => {
        const fromUsed = Math.min(days, row.used); // used kabhi minus nahi
        return {
            update: { used: round1(row.used - fromUsed), adjusted: round1(row.adjusted + days - fromUsed) },
            daysChange: days,
        };
    });

export const adjustBalance = ({ leaveTypeId, change, reason, ...args }) =>
    applyChange({ ...args, note: reason }, [{ leaveTypeId, days: change }], ADJUST, (row, days) => ({
        update: { adjusted: round1(row.adjusted + days) },
        daysChange: days,
    }));

// Sirf chalu month khud khulta hai; purane / aane wale month sirf padhe jaate hain
export async function getBalanceSummary({ appId, empId, year, month }) {
    const { settings, leaveTypes } = await getSettingsBundle(appId);
    const current = currentLedgerMonth({ settings });
    if (year === current.year && month === current.month) {
        await withEmployeeTransaction(appId, empId, (t) => ensureMonth(appId, empId, year, month, t));
    }

    const rows = await LeaveBalance.findAll({ where: { appId, empId, year, month } });
    const byType = new Map(rows.map((row) => [row.leaveTypeId, row]));

    return leaveTypes
        .filter((type) => type.isActive || FIGURES.some((key) => byType.get(type.id)?.[key]))
        .map(({ id, code, name, isPaid }) => ({
            leaveTypeId: id,
            code,
            name,
            isPaid,
            ...Object.fromEntries(FIGURES.map((key) => [key, byType.get(id)?.[key] ?? 0])),
        }));
}

// Kai employees ka chalu month balance (missing rows khol kar). Map<empId, Map<leaveTypeId, row>>
export async function getCurrentBalances({ appId, employees, bundle }) {
    const { year, month } = currentLedgerMonth(bundle);
    const where = { appId, empId: employees.map((e) => e.id), year, month };
    let rows = await LeaveBalance.findAll({ where });

    const opened = new Set(rows.map((row) => `${row.empId}:${row.leaveTypeId}`));
    const missing = employees.filter(
        (e) => Boolean(e.status) && bundle.leaveTypes.some((type) => !opened.has(`${e.id}:${type.id}`)),
    ); // inactive employee ko naya credit nahi
    for (const { id } of missing) {
        await withEmployeeTransaction(appId, id, (t) =>
            openMonthBalance({ appId, empId: id, leaveType: bundle.leaveTypes[0], year, month, t }),
        );
    }
    if (missing.length) rows = await LeaveBalance.findAll({ where });

    const result = new Map(employees.map((e) => [e.id, new Map()]));
    rows.forEach((row) => result.get(row.empId).set(row.leaveTypeId, row));
    return result;
}
