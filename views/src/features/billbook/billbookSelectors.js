// billbookSelectors.js
const bb = (state) => state.billbook;

export const selectBillbookAccess = (s) => bb(s).access;
export const selectBillbookPeriod = (s) => bb(s).period;
export const selectBillbookFilters = (s) => bb(s).filters;
export const selectBillbookEntries = (s) => bb(s).entries;
export const selectBillbookTotals = (s) => bb(s).totals;
export const selectBillbookPagination = (s) => bb(s).pagination;
export const selectBillbookEntriesLoading = (s) => bb(s).entriesLoading;
export const selectBillbookDashboard = (s) => bb(s).dashboard;
export const selectBillbookDashboardLoading = (s) => bb(s).dashboardLoading;
export const selectBillbookCategories = (s) => bb(s).categories;
export const selectBillbookAccounts = (s) => bb(s).accounts;
export const selectBillbookDeleted = (s) => bb(s).deleted;
export const selectBillbookDeletedPagination = (s) => bb(s).deletedPagination;
export const selectBillbookDeletedLoading = (s) => bb(s).deletedLoading;
export const selectBillbookEntryDetail = (s) => bb(s).entryDetail;
export const selectBillbookEntryDetailLoading = (s) => bb(s).entryDetailLoading;
export const selectBillbookSaving = (s) => bb(s).saving;
export const selectBillbookSaveCount = (s) => bb(s).saveCount;
export const selectBillbookEntriesError = (s) => bb(s).error.entries;
export const selectBillbookDashboardError = (s) => bb(s).error.dashboard;
