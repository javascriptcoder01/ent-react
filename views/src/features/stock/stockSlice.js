// Place in: features/stock/stockSlice.js
import { createSlice } from "@reduxjs/toolkit";
import { STOCK_SAVE_STATUS } from "./stock.constants";

const emptyList = () => ({ items: [], isAdmin: false, canManage: false, loading: false, loaded: false, error: null });

const initialState = {
    // the three lists share one shape; `resource` in each action says which one
    inventory: emptyList(),
    suppliers: emptyList(),
    manufacturers: emptyList(),
    // add / edit form
    saveStatus: STOCK_SAVE_STATUS.IDLE,
    saveError: null,
    // delete in progress
    busy: false,
    // activity log
    logs: { items: [], loading: false, loaded: false, error: null },
};

const stockSlice = createSlice({
    name: "stock",
    initialState,
    reducers: {
        // payload: { resource: "inventory" | "suppliers" | "manufacturers", silent? }
        fetchRequest: (s, { payload }) => {
            s[payload.resource].loading = true;
            s[payload.resource].error = null;
        },
        fetchSuccess: (s, { payload }) => {
            s[payload.resource] = {
                items: payload.items,
                isAdmin: payload.isAdmin,
                canManage: payload.canManage,
                loading: false,
                loaded: true,
                error: null,
            };
        },
        fetchFailure: (s, { payload }) => {
            s[payload.resource].loading = false;
            s[payload.resource].error = payload.message;
        },

        // payload: { resource, body }  (body has an id when editing)
        saveRequest: (s) => {
            s.saveStatus = STOCK_SAVE_STATUS.SAVING;
            s.saveError = null;
        },
        saveSuccess: (s) => { s.saveStatus = STOCK_SAVE_STATUS.SAVED; },
        saveFailure: (s, { payload }) => {
            s.saveStatus = STOCK_SAVE_STATUS.ERROR;
            s.saveError = payload ?? "Could not save";
        },
        resetSaveStatus: (s) => {
            s.saveStatus = STOCK_SAVE_STATUS.IDLE;
            s.saveError = null;
        },

        // payload: { resource, id }
        removeRequest: (s) => { s.busy = true; },
        removeDone: (s) => { s.busy = false; },

        // payload: { limit?, module? }
        fetchLogsRequest: (s) => {
            s.logs.loading = true;
            s.logs.error = null;
        },
        fetchLogsSuccess: (s, { payload }) => {
            s.logs = { items: payload ?? [], loading: false, loaded: true, error: null };
        },
        fetchLogsFailure: (s, { payload }) => {
            s.logs.loading = false;
            s.logs.error = payload ?? "Could not load the activity log";
        },
    },
});

export const stockActions = stockSlice.actions;
export default stockSlice.reducer;