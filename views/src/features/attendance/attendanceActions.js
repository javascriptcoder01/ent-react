// attendanceActions.js — saga triggers
import { createAction } from "@reduxjs/toolkit";
import { ATTENDANCE_SLICE } from "./attendance.constants";

const trigger = (name) => createAction(`${ATTENDANCE_SLICE}/${name}`);
const query = (name) => createAction(`${ATTENDANCE_SLICE}/${name}`, (payload, options) => ({ payload, meta: options }));

// ---------- Fetch (payload = query params) ----------
export const fetchSettings = query("fetchSettings");
export const fetchOfficeLocations = query("fetchOfficeLocations");
export const fetchHolidays = query("fetchHolidays");
export const fetchLeaveTypes = query("fetchLeaveTypes");
export const fetchMyPermissions = query("fetchMyPermissions");
export const fetchPermissions = query("fetchPermissions");
export const fetchToday = query("fetchToday");
export const fetchMyMonth = query("fetchMyMonth");
export const fetchReport = query("fetchReport");
export const fetchMarkEmployees = query("fetchMarkEmployees"); // Report page ke cache se alag
export const fetchDaily = query("fetchDaily");
export const fetchUserMonth = query("fetchUserMonth"); // { empId, month }
export const fetchMyLeaves = query("fetchMyLeaves");
export const fetchLeaveRequests = query("fetchLeaveRequests");
export const fetchMyBalance = query("fetchMyBalance");
export const fetchMyBalanceLogs = query("fetchMyBalanceLogs");
export const fetchBalances = query("fetchBalances");
export const fetchBalanceLogs = query("fetchBalanceLogs");
export const fetchMyRegularizations = query("fetchMyRegularizations");
export const fetchRegularizations = query("fetchRegularizations");
export const fetchJobs = query("fetchJobs");
export const fetchMonthLock = query("fetchMonthLock"); // { month }

export const fetchPendingLeaves = query("fetchPendingLeaves"); // tab badge ke liye
export const fetchPendingRegularizations = query("fetchPendingRegularizations");
export const retryResource = trigger("retryResource"); // payload = resource ka naam

// ---------- Mutations ----------
export const setMenuAccess = trigger("setMenuAccess");
export const updateSettings = trigger("updateSettings");
export const createOfficeLocation = trigger("createOfficeLocation");
export const updateOfficeLocation = trigger("updateOfficeLocation"); // { id, ...fields }
export const deleteOfficeLocation = trigger("deleteOfficeLocation"); // { id }
export const createHoliday = trigger("createHoliday");
export const updateHoliday = trigger("updateHoliday");
export const deleteHoliday = trigger("deleteHoliday");
export const createLeaveType = trigger("createLeaveType");
export const updateLeaveType = trigger("updateLeaveType");
export const deleteLeaveType = trigger("deleteLeaveType");
export const updateEmployeePermissions = trigger("updateEmployeePermissions"); // { empId, permissions }
export const resetEmployeePermissions = trigger("resetEmployeePermissions"); // { empId }
export const punchIn = trigger("punchIn"); // location saga khud leti hai
export const punchOut = trigger("punchOut");
export const markAttendance = trigger("markAttendance");
export const applyLeave = trigger("applyLeave");
export const approveLeave = trigger("approveLeave"); // { id, adminRemark }
export const rejectLeave = trigger("rejectLeave");
export const cancelLeave = trigger("cancelLeave"); // { id }
export const adminAddLeave = trigger("adminAddLeave");
export const adjustBalance = trigger("adjustBalance");
export const createRegularization = trigger("createRegularization");
export const approveRegularization = trigger("approveRegularization");
export const rejectRegularization = trigger("rejectRegularization");
export const cancelRegularization = trigger("cancelRegularization");
export const runDayClose = trigger("runDayClose"); // { date }
export const runMonthEnd = trigger("runMonthEnd"); // { month }
export const unlockMonth = trigger("unlockMonth");
export const lockMonth = trigger("lockMonth");
