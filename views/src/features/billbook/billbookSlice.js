// billbookSlice.js
import { createSlice } from "@reduxjs/toolkit";
import { currentMonthKey } from "@/utils/billbook";

export const EMPTY_FILTERS = { type: "", category_id: "", account_id: "", payment_status: "", party_type: "", q: "", overdue: "", due_within: "" };
const EMPTY_TOTALS = { credit: 0, debit: 0, net: 0, paid: 0, unpaidBalance: 0, count: 0 };

const initialState = {
  access: { isAdmin: false, loaded: false, denied: false }, // denied = no Bill Book permission (403)
  period: { period: "month", month: currentMonthKey() },
  filters: EMPTY_FILTERS,
  entries: [],
  totals: EMPTY_TOTALS,
  pagination: { page: 1, totalPages: 0, total: 0 },
  entriesLoading: false,
  dashboard: null,
  dashboardLoading: false,
  categories: [],
  accounts: [],
  deleted: [], // soft-deleted entries of the period (Settings, admin)
  deletedPagination: { page: 1, totalPages: 0, total: 0 },
  deletedLoading: false,
  entryDetail: null, // one entry with its change log (detail modal)
  entryDetailLoading: false,
  saving: false,
  saveCount: 0, // goes up after every successful save, so a form can close itself
  error: { entries: null, dashboard: null },
};

const billbookSlice = createSlice({
  name: "billbook",
  initialState,
  reducers: {
    // ---------- Access ----------
    fetchAccess: () => {},
    accessLoaded: (s, { payload }) => {
      s.access = { isAdmin: Boolean(payload?.isAdmin), loaded: true, denied: Boolean(payload?.denied) };
    },

    // ---------- Period + filters (the saga reloads entries and the dashboard) ----------
    setPeriod: (s, { payload }) => {
      s.period = payload;
    },
    setFilters: (s, { payload }) => {
      s.filters = { ...s.filters, ...payload };
    },
    resetFilters: (s) => {
      s.filters = EMPTY_FILTERS;
    },

    // ---------- Entries ----------
    fetchEntries: (s, { payload }) => {
      s.entriesLoading = true;
      s.error.entries = null;
      if (payload?.page) s.pagination.page = payload.page;
    },
    entriesLoaded: (s, { payload }) => {
      s.entriesLoading = false;
      s.entries = payload.entries ?? [];
      s.totals = payload.totals ?? EMPTY_TOTALS;
      s.pagination = { page: payload.currentPage ?? 1, totalPages: payload.totalPages ?? 0, total: payload.total ?? 0 };
    },
    entriesFailed: (s, { payload }) => {
      s.entriesLoading = false;
      s.error.entries = payload;
    },

    // ---------- Dashboard ----------
    fetchDashboard: (s) => {
      s.dashboardLoading = true;
      s.error.dashboard = null;
    },
    dashboardLoaded: (s, { payload }) => {
      s.dashboardLoading = false;
      s.dashboard = payload;
    },
    dashboardFailed: (s, { payload }) => {
      s.dashboardLoading = false;
      s.error.dashboard = payload;
    },

    // ---------- Deleted entries (admin) ----------
    fetchDeletedEntries: (s, { payload }) => {
      s.deletedLoading = true;
      if (payload?.page) s.deletedPagination.page = payload.page;
    },
    deletedLoaded: (s, { payload }) => {
      s.deletedLoading = false;
      s.deleted = payload.entries ?? [];
      s.deletedPagination = { page: payload.currentPage ?? 1, totalPages: payload.totalPages ?? 0, total: payload.total ?? 0 };
    },
    deletedFailed: (s) => {
      s.deletedLoading = false;
    },

    // ---------- One entry with its history ----------
    fetchEntryDetail: (s) => {
      s.entryDetailLoading = true;
      s.entryDetail = null;
    },
    entryDetailLoaded: (s, { payload }) => {
      s.entryDetailLoading = false;
      s.entryDetail = payload;
    },
    entryDetailFailed: (s) => {
      s.entryDetailLoading = false;
    },
    clearEntryDetail: (s) => {
      s.entryDetail = null;
    },

    // ---------- Categories / accounts ----------
    fetchCategories: () => {},
    categoriesLoaded: (s, { payload }) => {
      s.categories = payload ?? [];
    },
    fetchAccounts: () => {},
    accountsLoaded: (s, { payload }) => {
      s.accounts = payload ?? [];
    },

    // ---------- Saves (payloads: see billbookSaga.js) ----------
    saveEntry: (s) => { s.saving = true; },
    addPayment: (s) => { s.saving = true; },
    removeEntry: (s) => { s.saving = true; },
    restoreEntry: (s) => { s.saving = true; },
    saveCategory: (s) => { s.saving = true; },
    removeCategory: (s) => { s.saving = true; },
    saveAccount: (s) => { s.saving = true; },
    removeAccount: (s) => { s.saving = true; },
    saveSucceeded: (s) => {
      s.saving = false;
      s.saveCount += 1;
    },
    saveFailed: (s) => {
      s.saving = false;
    },
  },
});

export const billbookActions = billbookSlice.actions;
export default billbookSlice.reducer;
