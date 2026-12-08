import { call, put, takeLatest } from "redux-saga/effects";
import { userApi } from "@/api/services/user.api";
import { getErrorMessage } from "@/utils/errorHandler";
import { userActions } from "./userSlice";

function* loadEmployees() {
  try {
    yield put(userActions.employeesLoaded(yield call(userApi.list)));
  } catch (error) {
    yield put(userActions.employeesFailed(getErrorMessage(error, "Could not load employees")));
  }
}

export default function* userSaga() {
  yield takeLatest(userActions.employeesRequested.type, loadEmployees);
}
