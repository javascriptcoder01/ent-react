// attendanceSaga.js — generic workers driven by two maps (QUERIES, MUTATIONS)
import { call, cancel, fork, put, select, take, takeEvery, takeLeading } from "redux-saga/effects";
import { attendanceApi as api } from "@/api/services/attendance.api";
import { getErrorMessage } from "@/utils/errorHandler";
import { sessionRequested } from "@/features/auth/authActions";
import { getCurrentPosition } from "@/utils/geo";
import { toast } from "@/utils/toast";
import * as a from "./attendanceActions";
import { attendanceReducerActions as actions } from "./attendanceSlice";
import { selectResource } from "./attendanceSelectors";

const query = (key, request) => ({ key, request });
const pending = (request) => () => request({ status: "PENDING", limit: 1 }); // only the total is needed
const FRESH_MS = 30000;

const QUERIES = {
  [a.fetchSettings.type]: query("settings", api.getSettings),
  [a.fetchOfficeLocations.type]: query("officeLocations", api.getOfficeLocations),
  [a.fetchHolidays.type]: query("holidays", api.getHolidays),
  [a.fetchLeaveTypes.type]: query("leaveTypes", api.getLeaveTypes),
  [a.fetchMyPermissions.type]: query("myPermissions", api.getMyPermissions),
  [a.fetchPermissions.type]: query("permissions", api.getPermissions),
  [a.fetchToday.type]: query("today", api.getToday),
  [a.fetchMyMonth.type]: query("myMonth", api.getMyMonth),
  [a.fetchReport.type]: query("report", api.getReport),
  [a.fetchMarkEmployees.type]: query("markEmployees", api.getReport),
  [a.fetchDaily.type]: query("daily", api.getDaily),
  [a.fetchUserMonth.type]: query("userMonth", api.getUserMonth),
  [a.fetchMyLeaves.type]: query("myLeaves", api.getMyLeaves),
  [a.fetchLeaveRequests.type]: query("leaveRequests", api.getLeaveRequests),
  [a.fetchMyBalance.type]: query("myBalance", api.getMyBalance),
  [a.fetchMyBalanceLogs.type]: query("myBalanceLogs", api.getMyBalanceLogs),
  [a.fetchBalances.type]: query("balances", api.getBalances),
  [a.fetchBalanceLogs.type]: query("balanceLogs", api.getBalanceLogs),
  [a.fetchMyRegularizations.type]: query("myRegularizations", api.getMyRegularizations),
  [a.fetchRegularizations.type]: query("regularizations", api.getRegularizations),
  [a.fetchJobs.type]: query("jobs", api.getJobs),
  [a.fetchMonthLock.type]: query("monthLock", api.getMonthLock),
  [a.fetchPendingLeaves.type]: query("pendingLeaves", pending(api.getLeaveRequests)),
  [a.fetchPendingRegularizations.type]: query("pendingRegularizations", pending(api.getRegularizations)),
};

// op = name of the action and the API function; refresh = fetch actions to re-run after success
const mutation = (op, refresh, extra) => ({ op, request: api[op], refresh, ...extra });

const DAY_VIEWS = [a.fetchDaily, a.fetchReport, a.fetchUserMonth];
const OFFICE_VIEWS = [a.fetchOfficeLocations, a.fetchSettings];
const TYPE_VIEWS = [a.fetchLeaveTypes, a.fetchSettings];
const PERMISSION_VIEWS = [a.fetchPermissions, a.fetchMyPermissions];
const PUNCH_VIEWS = [a.fetchToday, a.fetchMyMonth, a.fetchMyBalance];
const LEAVE_COUNT = a.fetchPendingLeaves;
const REG_COUNT = a.fetchPendingRegularizations;

// Refresh the sidebar immediately when the current user's own menu access changed
function* refreshSidebar(input) {
  const { data } = yield select(selectResource("myPermissions"));
  if (input.all || input.empIds?.includes(data?.empId)) yield put(sessionRequested());
}

const MUTATIONS = {
  [a.updateSettings.type]: mutation("updateSettings", [a.fetchSettings]),
  [a.createOfficeLocation.type]: mutation("createOfficeLocation", OFFICE_VIEWS),
  [a.updateOfficeLocation.type]: mutation("updateOfficeLocation", OFFICE_VIEWS),
  [a.deleteOfficeLocation.type]: mutation("deleteOfficeLocation", OFFICE_VIEWS),
  [a.createHoliday.type]: mutation("createHoliday", [a.fetchHolidays]),
  [a.updateHoliday.type]: mutation("updateHoliday", [a.fetchHolidays]),
  [a.deleteHoliday.type]: mutation("deleteHoliday", [a.fetchHolidays]),
  [a.createLeaveType.type]: mutation("createLeaveType", TYPE_VIEWS),
  [a.updateLeaveType.type]: mutation("updateLeaveType", TYPE_VIEWS),
  [a.deleteLeaveType.type]: mutation("deleteLeaveType", TYPE_VIEWS),
  [a.updateEmployeePermissions.type]: mutation("updateEmployeePermissions", PERMISSION_VIEWS),
  [a.resetEmployeePermissions.type]: mutation("resetEmployeePermissions", PERMISSION_VIEWS),
  [a.punchIn.type]: mutation("punchIn", PUNCH_VIEWS, { needsLocation: true }),
  [a.punchOut.type]: mutation("punchOut", PUNCH_VIEWS, { needsLocation: true }),
  [a.markAttendance.type]: mutation("markAttendance", DAY_VIEWS),
  [a.applyLeave.type]: mutation("applyLeave", [a.fetchMyLeaves, a.fetchMyBalance, LEAVE_COUNT]),
  [a.approveLeave.type]: mutation("approveLeave", [a.fetchLeaveRequests, a.fetchBalances, a.fetchBalanceLogs, LEAVE_COUNT]),
  [a.rejectLeave.type]: mutation("rejectLeave", [a.fetchLeaveRequests, LEAVE_COUNT]),
  [a.cancelLeave.type]: mutation("cancelLeave", [a.fetchMyLeaves, a.fetchMyBalance, a.fetchMyBalanceLogs, a.fetchLeaveRequests, a.fetchBalances, LEAVE_COUNT]),
  [a.adminAddLeave.type]: mutation("adminAddLeave", [a.fetchLeaveRequests, a.fetchBalances, ...DAY_VIEWS]),
  [a.adjustBalance.type]: mutation("adjustBalance", [a.fetchBalances, a.fetchBalanceLogs]),
  [a.createRegularization.type]: mutation("createRegularization", [a.fetchMyRegularizations, a.fetchMyMonth, REG_COUNT], {
    message: "Regularization request submitted for approval.",
  }),
  [a.approveRegularization.type]: mutation("approveRegularization", [a.fetchRegularizations, a.fetchBalances, ...DAY_VIEWS, REG_COUNT]),
  [a.rejectRegularization.type]: mutation("rejectRegularization", [a.fetchRegularizations, REG_COUNT]),
  [a.cancelRegularization.type]: mutation("cancelRegularization", [a.fetchMyRegularizations, REG_COUNT]),
  [a.runDayClose.type]: mutation("runDayClose", [a.fetchJobs, ...DAY_VIEWS]),
  [a.runMonthEnd.type]: mutation("runMonthEnd", [a.fetchJobs, a.fetchBalances, a.fetchBalanceLogs]),
  [a.unlockMonth.type]: mutation("unlockMonth", [a.fetchMonthLock]),
  [a.lockMonth.type]: mutation("lockMonth", [a.fetchMonthLock]),
  [a.setMenuAccess.type]: mutation("setMenuAccess", [a.fetchPermissions, a.fetchMyPermissions], { after: refreshSidebar }),
};

function* queryWorker({ key, request }, { payload }) {
  yield put(actions.fetchStarted({ key, params: payload }));
  try {
    const body = yield call(request, payload);
    yield put(actions.fetchSucceeded({ key, data: body.data, meta: body.meta }));
  } catch (error) {
    yield put(actions.fetchFailed({ key, error: getErrorMessage(error), code: error?.response?.data?.code }));
  }
}

// Like takeLatest, but skips a repeat request for the same params:
// a running request or data loaded within the last 30 seconds is enough
function* watchQuery(type, config) {
  const signature = (params) => JSON.stringify(params ?? null);
  let task = null;
  let running = null;
  while (true) {
    const { payload, meta } = yield take(type);
    const wanted = signature(payload);
    if (!meta?.force) {
      if (task?.isRunning() && running === wanted) continue;
      const r = yield select(selectResource(config.key));
      const fresh = !r.loading && !r.error && !r.stale && r.loadedAt && Date.now() - r.loadedAt < FRESH_MS;
      if (fresh && signature(r.params) === wanted) continue;
    }
    if (task) yield cancel(task);
    running = wanted;
    task = yield fork(queryWorker, config, { payload });
  }
}

const refetch = (fetchAction, resource) => fetchAction(resource.params ?? undefined, { force: true });

function* retry({ payload: key }) {
  const type = Object.keys(QUERIES).find((name) => QUERIES[name].key === key);
  const fetchAction = Object.values(a).find((creator) => creator.type === type);
  yield put(refetch(fetchAction, yield select(selectResource(key))));
}

// Re-fetch only resources that were already requested, using their last params
function* refreshResources(fetchCreators) {
  for (const fetchAction of fetchCreators) {
    const resource = yield select(selectResource(QUERIES[fetchAction.type].key));
    if (resource.loadedAt || resource.loading || resource.error) {
      yield put(refetch(fetchAction, resource));
    }
  }
}

// Get the location before a punch; returns null if unavailable (no API call is made)
function* locate() {
  yield put(actions.locationStarted());
  try {
    const coords = yield call(getCurrentPosition);
    yield put(actions.locationReady(coords));
    return coords;
  } catch (error) {
    yield put(actions.locationFailed(error.message));
    yield call(toast.error, error.message);
    return null;
  }
}

function* mutationWorker({ op, request, refresh, needsLocation, after, message: successText }, { payload }) {
  yield put(actions.saveStarted(op));
  try {
    let input = payload;
    if (needsLocation) {
      input = yield* locate();
      if (!input) {
        yield put(actions.saveFailed({ op }));
        return;
      }
    }
    const body = yield call(request, input);
    yield call(toast.success, successText ?? body.message);
    yield put(actions.saveFinished({ op, data: body.data }));
    yield* refreshResources(refresh);
    if (after) yield* after(input);
  } catch (error) {
    // Errors such as OUT_OF_RANGE carry their message (with the distance) from the backend
    const message = getErrorMessage(error);
    yield call(toast.error, message);
    yield put(actions.saveFailed({ op, error: message, code: error?.response?.data?.code }));
  }
}

export default function* attendanceSaga() {
  for (const [type, config] of Object.entries(QUERIES)) yield fork(watchQuery, type, config);
  yield takeEvery(a.retryResource.type, retry);
  for (const [type, config] of Object.entries(MUTATIONS)) yield takeLeading(type, mutationWorker, config);
}