import { DataTypes } from "sequelize";
import { sequelize } from "../db.js";
import { jsonField, tableOptions } from "./attendanceSettings.model.js";
import { Attendance } from "./attendance.model.js";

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

Attendance.hasMany(AttendanceHistory, { as: "history", foreignKey: "attendanceId" });

export { AttendanceHistory };
