import { DataTypes } from "sequelize";
import { sequelize } from "../db.js";
import { REQUEST_STATUS } from "../config/attendance.js";
import { tableOptions } from "./attendanceSettings.model.js";

const { PENDING, APPROVED, REJECTED, CANCELLED } = REQUEST_STATUS; // yahan AUTO nahi hota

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

export { AttendanceRegularization };
