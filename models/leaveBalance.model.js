import { DataTypes } from "sequelize";
import { sequelize } from "../db.js";
import { BALANCE_LOG_REASON } from "../config/attendance.js";
import { decimalField, tableOptions } from "./attendanceSettings.model.js";
import { LeaveType } from "./leaveType.model.js";

const required = (type) => ({ type, allowNull: false });
const days = (name) => decimalField(name, 6, 1, { allowNull: false, defaultValue: 0 });

// Har employee + leave type + month ki ek row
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

LeaveBalance.belongsTo(LeaveType, { as: "leaveType", foreignKey: "leaveTypeId" });
LeaveBalanceLog.belongsTo(LeaveType, { as: "leaveType", foreignKey: "leaveTypeId" });

export { LeaveBalance, LeaveBalanceLog };
