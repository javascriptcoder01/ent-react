// authSaga.js
import { call, put, takeLatest, takeLeading } from "redux-saga/effects";
import { authApi } from "@/api/services/auth.api";
import { getErrorMessage } from "@/utils/errorHandler";
import { toast } from "@/utils/toast";
import { authReducerActions as actions } from "./authSlice";
import { loginRequested, logoutEverywhereRequested, logoutRequested, sessionRequested } from "./authActions";

function* restoreSession() {
  try {
    yield put(actions.authenticated(yield call(authApi.session)));
  } catch {
    yield put(actions.signedOut());
  }
}

function* login({ payload }) {
  yield put(actions.loginStarted());
  try {
    yield put(actions.authenticated(yield call(authApi.login, payload)));
  } catch (error) {
    yield put(
      actions.loginFailed({
        message: getErrorMessage(error, "Failed to log in. Please try again."),
        lockedUsername: error.response?.status === 409 ? error.response.data.username : null,
      }),
    );
  }
}

function* logout() {
  try {
    yield call(authApi.logout);
    yield put(actions.signedOut());
  } catch (error) {
    // An already invalid token still means we are signed out
    if ([400, 401, 403].includes(error.response?.status)) yield put(actions.signedOut());
    else toast.error("An error occurred while logging out. Please try again.");
  }
}

function* logoutEverywhere({ payload }) {
  try {
    yield call(authApi.logoutEverywhere, payload);
    yield put(actions.unlocked());
    toast.success("Logged out from all sessions.");
  } catch (error) {
    toast.error(getErrorMessage(error, "Failed to log out. Please try again."));
  }
}

export default function* authSaga() {
  yield takeLatest(sessionRequested.type, restoreSession);
  yield takeLeading(loginRequested.type, login);
  yield takeLeading(logoutRequested.type, logout);
  yield takeLeading(logoutEverywhereRequested.type, logoutEverywhere);
}
