import { DataTypes } from "sequelize";
import { sequelize } from "../db.js";
import { jsonField, tableOptions } from "./attendanceSettings.model.js";

// Row hai to employee ki attendance permissions wahi hain (khali array = koi access nahi)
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

export { AttendancePermission };
