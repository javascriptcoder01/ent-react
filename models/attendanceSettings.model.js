// Tables sql/attendance.sql se bante hain; yahan sync() kabhi nahi.
import { DataTypes } from "sequelize";
import { sequelize } from "../db.js";
import { DEFAULT_SETTINGS } from "../config/attendance.js";

// ---------- Shared field helpers (baaki attendance models bhi use karte hain) ----------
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

const required = (type, defaultValue) => ({ type, allowNull: false, ...(defaultValue !== undefined && { defaultValue }) });
const appId = () => required(DataTypes.INTEGER);

// ---------- Settings: har app ki ek row ----------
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

export { AttendanceSetting, AttendanceWorkingDay, OfficeLocation, AttendanceJobRun };
