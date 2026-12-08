// attendance.api.js
import { apiClient } from "../apiClient";
import { ENDPOINTS } from "../apiEndpoints";

const E = ENDPOINTS.attendance;

export const attendanceApi = {
  // ---------- Setup ----------
  getSettings: () => apiClient.get(E.settings),
  updateSettings: (body) => apiClient.put(E.settings, body),
  getOfficeLocations: (params) => apiClient.get(E.officeLocations, params),
  createOfficeLocation: (body) => apiClient.post(E.officeLocations, body),
  updateOfficeLocation: ({ id, ...body }) => apiClient.put(E.officeLocation(id), body),
  deleteOfficeLocation: ({ id }) => apiClient.delete(E.officeLocation(id)),
  getHolidays: (params) => apiClient.get(E.holidays, params),
  createHoliday: (body) => apiClient.post(E.holidays, body),
  updateHoliday: ({ id, ...body }) => apiClient.put(E.holiday(id), body),
  deleteHoliday: ({ id }) => apiClient.delete(E.holiday(id)),
  getLeaveTypes: (params) => apiClient.get(E.leaveTypes, params),
  createLeaveType: (body) => apiClient.post(E.leaveTypes, body),
  updateLeaveType: ({ id, ...body }) => apiClient.put(E.leaveType(id), body),
  deleteLeaveType: ({ id }) => apiClient.delete(E.leaveType(id)),

  // ---------- Permissions ----------
  getMyPermissions: () => apiClient.get(E.myPermissions),
  getPermissions: (params) => apiClient.get(E.permissions, params),
  updateEmployeePermissions: (body) => apiClient.put(E.permissions, body),
  resetEmployeePermissions: ({ empId }) => apiClient.delete(E.resetPermissions(empId)),

  // ---------- Attendance ----------
  getToday: () => apiClient.get(E.today),
  setMenuAccess: (body) => apiClient.put(E.menuAccess, body), // { empIds | all, enabled }
  punchIn: (coords) => apiClient.post(E.punchIn, coords),
  punchOut: (coords) => apiClient.post(E.punchOut, coords),
  getMyMonth: (params) => apiClient.get(E.myMonth, params),
  getReport: (params) => apiClient.get(E.report, params),
  getDaily: (params) => apiClient.get(E.daily, params),
  getUserMonth: ({ empId, ...params }) => apiClient.get(E.userMonth(empId), params),
  markAttendance: (body) => apiClient.put(E.mark, body),

  // ---------- Leave ----------
  applyLeave: (body) => apiClient.post(E.leaves, body),
  getMyLeaves: (params) => apiClient.get(E.myLeaves, params),
  getLeaveRequests: (params) => apiClient.get(E.leaves, params),
  adminAddLeave: (body) => apiClient.post(E.adminLeave, body),
  approveLeave: ({ id, adminRemark }) => apiClient.patch(E.approveLeave(id), { adminRemark }),
  rejectLeave: ({ id, adminRemark }) => apiClient.patch(E.rejectLeave(id), { adminRemark }),
  cancelLeave: ({ id }) => apiClient.patch(E.cancelLeave(id)),
  getMyBalance: (params) => apiClient.get(E.myBalance, params),
  getMyBalanceLogs: (params) => apiClient.get(E.myBalanceLogs, params),
  getBalances: (params) => apiClient.get(E.balances, params),
  getBalanceLogs: (params) => apiClient.get(E.balanceLogs, params),
  adjustBalance: (body) => apiClient.post(E.adjustBalance, body),

  // ---------- Regularization ----------
  createRegularization: (body) => apiClient.post(E.regularizations, body),
  getMyRegularizations: (params) => apiClient.get(E.myRegularizations, params),
  getRegularizations: (params) => apiClient.get(E.regularizations, params),
  approveRegularization: ({ id, adminRemark }) => apiClient.patch(E.approveRegularization(id), { adminRemark }),
  rejectRegularization: ({ id, adminRemark }) => apiClient.patch(E.rejectRegularization(id), { adminRemark }),
  cancelRegularization: ({ id }) => apiClient.patch(E.cancelRegularization(id)),

  // ---------- Jobs & month lock ----------
  getJobs: (params) => apiClient.get(E.jobs, params),
  runDayClose: (body) => apiClient.post(E.runDayClose, body),
  runMonthEnd: (body) => apiClient.post(E.runMonthEnd, body),
  getMonthLock: (params) => apiClient.get(E.monthLock, params),
  unlockMonth: (body) => apiClient.post(E.unlockMonth, body),
  lockMonth: (body) => apiClient.post(E.lockMonth, body),
};
