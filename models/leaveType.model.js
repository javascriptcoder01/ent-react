import { DataTypes } from "sequelize";
import { sequelize } from "../db.js";
import { decimalField, tableOptions } from "./attendanceSettings.model.js";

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

LeaveType.belongsTo(LeaveType, { as: "carryForwardTo", foreignKey: "carryForwardToTypeId" });

export { LeaveType };
