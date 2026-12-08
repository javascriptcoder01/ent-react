// attendanceSlice.js
import { createSlice } from "@reduxjs/toolkit";
import { authReducerActions } from "@/features/auth/authSlice";
import { ATTENDANCE_SLICE } from "./attendance.constants";

const RESOURCE_KEYS = [
  "settings", "officeLocations", "holidays", "leaveTypes", "myPermissions", "permissions", "today", "myMonth", "report", "markEmployees",
  "daily", "userMonth", "myLeaves", "leaveRequests", "myBalance", "myBalanceLogs", "balances", "balanceLogs",
  "myRegularizations", "regularizations", "jobs", "monthLock", "pendingLeaves", "pendingRegularizations",
];

const emptyResource = () => ({ data: null, meta: null, params: null, loading: false, error: null, errorCode: null, loadedAt: null, stale: false });

// kuch save hua (ya fail): saara cache purana maano
const markStale = (state) => Object.values(state.resources).forEach((resource) => (resource.stale = true));

const initialState = {
  resources: Object.fromEntries(RESOURCE_KEYS.map((key) => [key, emptyResource()])),
  saving: {},
  lastResult: {}, // form success par react karne ke liye
  saveError: {}, // { op: { message, code } }
  location: { status: "idle", coords: null, error: null },
};

const attendanceSlice = createSlice({
  name: ATTENDANCE_SLICE,
  initialState,
  reducers: {
    fetchStarted(state, { payload: { key, params } }) {
      Object.assign(state.resources[key], { loading: true, error: null, errorCode: null, stale: false, params: params ?? null });
    },
    fetchSucceeded: {
      reducer(state, { payload: { key, data, meta, loadedAt } }) {
        Object.assign(state.resources[key], { loading: false, data: data ?? null, meta: meta ?? null, loadedAt });
      },
      prepare: (payload) => ({ payload: { ...payload, loadedAt: Date.now() } }),
    },
    fetchFailed(state, { payload: { key, error, code } }) {
      Object.assign(state.resources[key], { loading: false, error, errorCode: code ?? null });
    },
    resourceReset(state, { payload: key }) {
      state.resources[key] = emptyResource();
    },
    saveStarted(state, { payload: op }) {
      state.saving[op] = true;
      delete state.lastResult[op];
      delete state.saveError[op];
    },
    saveFinished(state, { payload: { op, data } }) {
      state.saving[op] = false;
      state.lastResult[op] = data ?? true;
      markStale(state);
    },
    saveFailed(state, { payload: { op, error, code } }) {
      state.saving[op] = false;
      if (error) state.saveError[op] = { message: error, code: code ?? null };
      markStale(state);
    },
    locationStarted(state) {
      state.location = { status: "locating", coords: null, error: null };
    },
    locationReady(state, { payload }) {
      state.location = { status: "ready", coords: payload, error: null };
    },
    locationFailed(state, { payload }) {
      state.location = { status: "error", coords: null, error: payload };
    },
  },
  extraReducers: (builder) => {
    // logout par pichhle user ka data / permissions na bache
    builder.addCase(authReducerActions.signedOut, () => initialState);
  },
});

export const attendanceReducerActions = attendanceSlice.actions;
export default attendanceSlice.reducer;
