// attendanceSelectors.js
const NO_PERMISSIONS = []; // same reference, taaki re-render na ho

export const selectAttendance = (state) => state.attendance;
export const selectResource = (key) => (state) => state.attendance.resources[key];
export const selectSaving = (op) => (state) => Boolean(state.attendance.saving[op]);
export const selectLastResult = (op) => (state) => state.attendance.lastResult[op] ?? null;
export const selectLocation = (state) => state.attendance.location;

export const selectMyAttendancePermissions = (state) =>
  state.attendance.resources.myPermissions.data?.permissions ?? NO_PERMISSIONS;
export const selectIsAttendanceAdmin = (state) => Boolean(state.attendance.resources.myPermissions.data?.isAdmin);
export const makeSelectCan = (permissionKey) => (state) =>
  selectIsAttendanceAdmin(state) || selectMyAttendancePermissions(state).includes(permissionKey);
export const selectSaveError = (op) => (state) => state.attendance.saveError[op];
