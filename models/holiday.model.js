import { DataTypes } from "sequelize";
import { sequelize } from "../db.js";
import { HOLIDAY_TYPES } from "../config/attendance.js";
import { tableOptions } from "./attendanceSettings.model.js";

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

export { Holiday };
