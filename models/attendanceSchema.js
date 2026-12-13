// attendanceSchema.js — all Attendance module tables in one file (settings, attendance, leave, holidays, regularization, permissions)
// Tables are created by sql/attendance.sql; sync() is never called here.
import { DataTypes } from "sequelize";
import { sequelize } from "../db.js";
import {
    ATT_SOURCE,
    ATT_STATUS,
    BALANCE_LOG_REASON,
    DAY_TYPE,
    DEFAULT_SETTINGS,
    HOLIDAY_TYPES,
    LEAVE_SOURCE,
    PUNCH_OUT_TYPE,
    REQUEST_STATUS,
} from "../config/attendance.js";

// =====================================================================
// Shared field helpers
// =====================================================================

// MySQL DECIMAL string mein deta hai -> Number (ya null)
export const decimalField = (name, precision, scale, options = {}) => ({
    type: DataTypes.DECIMAL(precision, scale),
    ...options,
    get() {
        const value = this.getDataValue(name);
        return value === null || value === undefined ? null : Number(value);
    },
});

// MariaDB JSON ko string deta hai
export const jsonField = (name, options = {}) => ({
    type: DataTypes.JSON,
    ...options,
    get() {
        const value = this.getDataValue(name);
        return typeof value === "string" ? JSON.parse(value) : value;
    },
});

export const tableOptions = (tableName) => ({ tableName, timestamps: true, underscored: true });

// NOT NULL column, with an optional default
const required = (type, defaultValue) => ({ type, allowNull: false, ...(defaultValue !== undefined && { defaultValue }) });
const appId = () => required(DataTypes.INTEGER);
const coordinate = (name) => decimalField(name, 10, 7);
const days = (name) => decimalField(name, 6, 1, { allowNull: false, defaultValue: 0 });

// =====================================================================
// Settings (har app ki ek row), working days, office locations, job runs
// =====================================================================

const d = DEFAULT_SETTINGS;
const AttendanceSetting = sequelize.define(
    "AttendanceSetting",
    {
        appId: appId(),
        timezone: required(DataTypes.STRING(64), d.timezone),
        officeStartTime: required(DataTypes.STRING(5), d.officeStartTime),
        officeEndTime: required(DataTypes.STRING(5), d.officeEndTime),
        lateGraceMinutes: required(DataTypes.INTEGER, d.lateGraceMinutes),
        halfDayAfterMinutes: required(DataTypes.INTEGER, d.halfDayAfterMinutes),
        fullDayMinMinutes: required(DataTypes.INTEGER, d.fullDayMinMinutes),
        halfDayMinMinutes: required(DataTypes.INTEGER, d.halfDayMinMinutes),
        autoPunchOut: required(DataTypes.BOOLEAN, d.autoPunchOut),
        autoPunchOutAfterMinutes: required(DataTypes.INTEGER, d.autoPunchOutAfterMinutes),
        otEnabled: required(DataTypes.BOOLEAN, d.otEnabled),
        otAfterMinutes: required(DataTypes.INTEGER, d.otAfterMinutes),
        allowPunchOnOffDays: required(DataTypes.BOOLEAN, d.allowPunchOnOffDays),
        maxGpsAccuracyMeters: required(DataTypes.INTEGER, d.maxGpsAccuracyMeters),
        regularizationDaysLimit: required(DataTypes.INTEGER, d.regularizationDaysLimit),
        halfDayRemainderFromBalance: required(DataTypes.BOOLEAN, d.halfDayRemainderFromBalance),
        leaveDeductOrder: jsonField("leaveDeductOrder", { allowNull: false, defaultValue: [...d.leaveDeductOrder] }),
        updatedBy: DataTypes.INTEGER,
    },
    tableOptions("attendance_settings"),
);

const AttendanceWorkingDay = sequelize.define(
    "AttendanceWorkingDay",
    {
        appId: appId(),
        dayOfWeek: required(DataTypes.TINYINT),
        isWorking: required(DataTypes.BOOLEAN, true),
        weekRule: DataTypes.STRING(20),
    },
    tableOptions("attendance_working_days"),
);

const OfficeLocation = sequelize.define(
    "OfficeLocation",
    {
        appId: appId(),
        name: required(DataTypes.STRING(150)),
        latitude: decimalField("latitude", 10, 7, { allowNull: false }),
        longitude: decimalField("longitude", 10, 7, { allowNull: false }),
        radiusMeters: required(DataTypes.INTEGER, 150),
        isActive: required(DataTypes.BOOLEAN, true),
        updatedBy: DataTypes.INTEGER,
    },
    tableOptions("office_locations"),
);

const AttendanceJobRun = sequelize.define(
    "AttendanceJobRun",
    {
        appId: appId(),
        jobName: required(DataTypes.STRING(60)),
        runKey: required(DataTypes.STRING(60)),
        status: required(DataTypes.STRING(20)),
        details: jsonField("details"),
    },
    tableOptions("attendance_job_runs"),
);

// =====================================================================
// Leave types
// =====================================================================

const LeaveType = sequelize.define(
    "LeaveType",
    {
        appId: { type: DataTypes.INTEGER, allowNull: false },
        code: { type: DataTypes.STRING(10), allowNull: false },
        name: { type: DataTypes.STRING(100), allowNull: false },
        yearlyQuota: decimalField("yearlyQuota", 5, 1, { allowNull: false, defaultValue: 0 }),
        monthlyCredit: decimalField("monthlyCredit", 5, 1, { allowNull: false, defaultValue: 0 }),
        isPaid: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        autoDeduct: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        carryForward: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
        carryForwardToTypeId: DataTypes.INTEGER,
        maxCarryForward: decimalField("maxCarryForward", 6, 1), // null = no limit
        deductPriority: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
        isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    },
    tableOptions("leave_types"),
);

// =====================================================================
// Attendance (har employee ka har din) + history
// =====================================================================

const Attendance = sequelize.define(
    "Attendance",
    {
        appId: required(DataTypes.INTEGER),
        empId: required(DataTypes.INTEGER),
        attDate: required(DataTypes.DATEONLY),
        status: required(DataTypes.ENUM(...Object.values(ATT_STATUS))),
        dayType: DataTypes.ENUM(...Object.values(DAY_TYPE)),
        isLate: required(DataTypes.BOOLEAN, false),
        lateMinutes: required(DataTypes.INTEGER, 0),
        officeLocationId: DataTypes.INTEGER,
        punchInAt: DataTypes.DATE, // UTC
        punchOutAt: DataTypes.DATE, // UTC
        punchInLat: coordinate("punchInLat"),
        punchInLng: coordinate("punchInLng"),
        punchInDistanceM: DataTypes.INTEGER,
        punchInAccuracyM: DataTypes.INTEGER,
        punchOutLat: coordinate("punchOutLat"),
        punchOutLng: coordinate("punchOutLng"),
        punchOutDistanceM: DataTypes.INTEGER,
        punchOutAccuracyM: DataTypes.INTEGER,
        punchOutType: DataTypes.ENUM(...Object.values(PUNCH_OUT_TYPE)),
        workMinutes: required(DataTypes.INTEGER, 0),
        otMinutes: required(DataTypes.INTEGER, 0),
        leaveTypeId: DataTypes.INTEGER,
        leaveDays: decimalField("leaveDays", 3, 1, { allowNull: false, defaultValue: 0 }),
        leaveDeductions: jsonField("leaveDeductions"),
        leaveRequestId: DataTypes.INTEGER,
        source: required(DataTypes.ENUM(...Object.values(ATT_SOURCE)), ATT_SOURCE.SYSTEM),
        markedBy: DataTypes.INTEGER,
        remarks: DataTypes.STRING(500),
    },
    tableOptions("attendance"),
);

const AttendanceHistory = sequelize.define(
    "AttendanceHistory",
    {
        appId: { type: DataTypes.INTEGER, allowNull: false },
        attendanceId: { type: DataTypes.INTEGER, allowNull: false },
        empId: { type: DataTypes.INTEGER, allowNull: false },
        attDate: { type: DataTypes.DATEONLY, allowNull: false },
        oldStatus: DataTypes.STRING(20),
        newStatus: DataTypes.STRING(20),
        oldDayType: DataTypes.STRING(10),
        newDayType: DataTypes.STRING(10),
        changedBy: DataTypes.INTEGER, // null = system
        reason: DataTypes.STRING(500),
        meta: jsonField("meta"),
    },
    tableOptions("attendance_history"),
);

// =====================================================================
// Permissions (row hai to employee ki attendance permissions wahi hain; khali array = koi access nahi)
// =====================================================================

const AttendancePermission = sequelize.define(
    "AttendancePermission",
    {
        appId: { type: DataTypes.INTEGER, allowNull: false },
        empId: { type: DataTypes.INTEGER, allowNull: false },
        permissions: jsonField("permissions", { allowNull: false }),
        updatedBy: DataTypes.INTEGER,
    },
    tableOptions("attendance_permissions"),
);

// =====================================================================
// Holidays
// =====================================================================

const Holiday = sequelize.define(
    "Holiday",
    {
        appId: { type: DataTypes.INTEGER, allowNull: false },
        holidayDate: { type: DataTypes.DATEONLY, allowNull: false },
        name: { type: DataTypes.STRING(150), allowNull: false },
        type: { type: DataTypes.ENUM(...HOLIDAY_TYPES), allowNull: false, defaultValue: "FESTIVAL" },
        isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        createdBy: DataTypes.INTEGER,
    },
    tableOptions("holidays"),
);

// =====================================================================
// Leave requests, balances (har employee + leave type + month ki ek row) and balance logs
// =====================================================================

const LeaveRequest = sequelize.define(
    "LeaveRequest",
    {
        appId: required(DataTypes.INTEGER),
        empId: required(DataTypes.INTEGER),
        leaveTypeId: required(DataTypes.INTEGER),
        fromDate: required(DataTypes.DATEONLY),
        toDate: required(DataTypes.DATEONLY),
        dayType: required(DataTypes.ENUM(...Object.values(DAY_TYPE)), DAY_TYPE.FULL),
        totalDays: decimalField("totalDays", 5, 1, { allowNull: false, defaultValue: 0 }),
        reason: DataTypes.STRING(500),
        status: required(DataTypes.ENUM(...Object.values(REQUEST_STATUS)), REQUEST_STATUS.PENDING),
        source: required(DataTypes.ENUM(...Object.values(LEAVE_SOURCE)), LEAVE_SOURCE.USER),
        deductions: jsonField("deductions"), // [{ leaveTypeId, code, days }]
        reviewedBy: DataTypes.INTEGER,
        reviewedAt: DataTypes.DATE,
        adminRemark: DataTypes.STRING(500),
    },
    tableOptions("leave_requests"),
);

const LeaveBalance = sequelize.define(
    "LeaveBalance",
    {
        appId: required(DataTypes.INTEGER),
        empId: required(DataTypes.INTEGER),
        leaveTypeId: required(DataTypes.INTEGER),
        year: required(DataTypes.SMALLINT),
        month: required(DataTypes.TINYINT),
        opening: days("opening"),
        credited: days("credited"),
        carriedForward: days("carriedForward"),
        used: days("used"),
        adjusted: days("adjusted"),
        closing: days("closing"),
    },
    tableOptions("leave_balances"),
);

const LeaveBalanceLog = sequelize.define(
    "LeaveBalanceLog",
    {
        appId: required(DataTypes.INTEGER),
        empId: required(DataTypes.INTEGER),
        leaveTypeId: required(DataTypes.INTEGER),
        year: required(DataTypes.SMALLINT),
        month: required(DataTypes.TINYINT),
        daysChange: decimalField("daysChange", 6, 1, { allowNull: false }),
        reason: required(DataTypes.ENUM(...Object.values(BALANCE_LOG_REASON))),
        refType: DataTypes.STRING(40),
        refId: DataTypes.INTEGER,
        note: DataTypes.STRING(500),
        createdBy: DataTypes.INTEGER,
    },
    tableOptions("leave_balance_logs"),
);

// =====================================================================
// Regularizations (yahan AUTO status nahi hota)
// =====================================================================

const { PENDING, APPROVED, REJECTED, CANCELLED } = REQUEST_STATUS;

const AttendanceRegularization = sequelize.define(
    "AttendanceRegularization",
    {
        appId: { type: DataTypes.INTEGER, allowNull: false },
        empId: { type: DataTypes.INTEGER, allowNull: false },
        attDate: { type: DataTypes.DATEONLY, allowNull: false },
        requestedPunchIn: DataTypes.STRING(5),
        requestedPunchOut: DataTypes.STRING(5),
        reason: { type: DataTypes.STRING(500), allowNull: false },
        status: { type: DataTypes.ENUM(PENDING, APPROVED, REJECTED, CANCELLED), allowNull: false, defaultValue: PENDING },
        reviewedBy: DataTypes.INTEGER,
        reviewedAt: DataTypes.DATE,
        adminRemark: DataTypes.STRING(500),
    },
    tableOptions("attendance_regularizations"),
);

// =====================================================================
// Associations (same as before: aliases and foreign keys unchanged)
// =====================================================================

LeaveType.belongsTo(LeaveType, { as: "carryForwardTo", foreignKey: "carryForwardToTypeId" });

Attendance.belongsTo(LeaveType, { as: "leaveType", foreignKey: "leaveTypeId" });
Attendance.belongsTo(OfficeLocation, { as: "officeLocation", foreignKey: "officeLocationId" });
Attendance.hasMany(AttendanceHistory, { as: "history", foreignKey: "attendanceId" });
Attendance.belongsTo(LeaveRequest, { as: "leaveRequest", foreignKey: "leaveRequestId", constraints: false });

LeaveRequest.belongsTo(LeaveType, { as: "leaveType", foreignKey: "leaveTypeId" });
LeaveBalance.belongsTo(LeaveType, { as: "leaveType", foreignKey: "leaveTypeId" });
LeaveBalanceLog.belongsTo(LeaveType, { as: "leaveType", foreignKey: "leaveTypeId" });

export {
    AttendanceSetting,
    AttendanceWorkingDay,
    OfficeLocation,
    AttendanceJobRun,
    LeaveType,
    Attendance,
    AttendanceHistory,
    AttendancePermission,
    Holiday,
    LeaveRequest,
    LeaveBalance,
    LeaveBalanceLog,
    AttendanceRegularization,
};
