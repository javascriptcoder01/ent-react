// authActions.js
import { createAction } from "@reduxjs/toolkit";
import { AUTH_SLICE } from "./auth.constants";

// Saga triggers (state changes live in authSlice.js)
export const sessionRequested = createAction(`${AUTH_SLICE}/sessionRequested`);
export const loginRequested = createAction(`${AUTH_SLICE}/loginRequested`);
export const logoutRequested = createAction(`${AUTH_SLICE}/logoutRequested`);
export const logoutEverywhereRequested = createAction(`${AUTH_SLICE}/logoutEverywhereRequested`);
