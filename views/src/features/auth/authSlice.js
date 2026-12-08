// authSlice.js
import { createSlice } from "@reduxjs/toolkit";
import { AUTH_SLICE, AUTH_STATUS } from "./auth.constants";
import { parseJson } from "@/utils/formatters";

const initialState = {
  status: AUTH_STATUS.CHECKING,
  user: null,
  permissions: {},
  submitting: false,
  error: null,
  lockedUsername: null, // set when the account is already logged in elsewhere
};

const authSlice = createSlice({
  name: AUTH_SLICE,
  initialState,
  reducers: {
    authenticated: (state, { payload }) => ({
      ...initialState,
      status: AUTH_STATUS.AUTHENTICATED,
      user: payload.user,
      permissions: parseJson(payload.permissions, {}),
    }),
    signedOut: () => ({ ...initialState, status: AUTH_STATUS.ANONYMOUS }),
    loginStarted: (state) => {
      state.submitting = true;
      state.error = null;
    },
    loginFailed: (state, { payload }) => {
      state.submitting = false;
      state.status = AUTH_STATUS.ANONYMOUS;
      state.error = payload.message;
      state.lockedUsername = payload.lockedUsername ?? null;
    },
    unlocked: (state) => {
      state.lockedUsername = null;
      state.error = null;
    },
  },
});

export const authReducerActions = authSlice.actions;
export default authSlice.reducer;
