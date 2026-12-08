import { DataTypes } from "sequelize";
import { sequelize } from "../db.js";
import { DAY_TYPE, LEAVE_SOURCE, REQUEST_STATUS } from "../config/attendance.js";
import { decimalField, jsonField, tableOptions } from "./attendanceSettings.model.js";
import { LeaveType } from "./leaveType.model.js";
import { Attendance } from "./attendance.model.js";

const required = (type, defaultValue) => ({ type, allowNull: false, ...(defaultValue !== undefined && { defaultValue }) });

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

LeaveRequest.belongsTo(LeaveType, { as: "leaveType", foreignKey: "leaveTypeId" });
// yahan likha hai taaki attendance.model <-> leave.model circular import na bane
Attendance.belongsTo(LeaveRequest, { as: "leaveRequest", foreignKey: "leaveRequestId", constraints: false });

export { LeaveRequest };
