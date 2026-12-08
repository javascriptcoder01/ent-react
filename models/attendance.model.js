import { DataTypes } from "sequelize";
import { sequelize } from "../db.js";
import { ATT_SOURCE, ATT_STATUS, DAY_TYPE, PUNCH_OUT_TYPE } from "../config/attendance.js";
import { decimalField, jsonField, OfficeLocation, tableOptions } from "./attendanceSettings.model.js";
import { LeaveType } from "./leaveType.model.js";

const required = (type, defaultValue) => ({ type, allowNull: false, ...(defaultValue !== undefined && { defaultValue }) });
const coordinate = (name) => decimalField(name, 10, 7);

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

Attendance.belongsTo(LeaveType, { as: "leaveType", foreignKey: "leaveTypeId" });
Attendance.belongsTo(OfficeLocation, { as: "officeLocation", foreignKey: "officeLocationId" });

export { Attendance };
