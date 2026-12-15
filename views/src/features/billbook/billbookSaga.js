// billbookSaga.js
import { all, call, delay, put, select, takeLatest, takeLeading } from "redux-saga/effects";
import { billbookApi } from "@/api/services/billbook.api";
import { getErrorMessage } from "@/utils/errorHandler";
import { periodToSearch } from "@/utils/billbook";
import { toast } from "@/utils/toast";
import { PAGE_SIZE } from "./billbook.constants";
import { selectBillbookAccess, selectBillbookDeletedPagination, selectBillbookFilters, selectBillbookPagination, selectBillbookPeriod } from "./billbookSelectors";
import { takeFile } from "./pendingFiles";
import { billbookActions as a } from "./billbookSlice";

// Query for /entries, /export and /dashboard: the period plus the non-empty filters
export const buildQuery = (period, filters = {}) => ({
  ...periodToSearch(period),
  ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== "" && v !== null && v !== undefined)),
});

// ---------- Loads ----------
function* loadAccess() {
  try {
    const data = yield call(billbookApi.access);
    yield put(a.accessLoaded(data));
  } catch (e) {
    const denied = e?.response?.status === 403; // the page shows its own "no access" message
    if (!denied) toast.error(getErrorMessage(e, "Could not check Bill Book access."));
    yield put(a.accessLoaded({ isAdmin: false, denied }));
  }
}

function* loadEntries({ payload }) {
  try {
    const [period, filters, pagination] = [yield select(selectBillbookPeriod), yield select(selectBillbookFilters), yield select(selectBillbookPagination)];
    const page = payload?.page ?? pagination.page ?? 1;
    const data = yield call(billbookApi.entries, { ...buildQuery(period, filters), page, limit: PAGE_SIZE });
    yield put(a.entriesLoaded(data));
  } catch (e) {
    const message = getErrorMessage(e, "Could not load entries.");
    toast.error(message);
    yield put(a.entriesFailed(message));
  }
}

function* loadDashboard() {
  try {
    const period = yield select(selectBillbookPeriod);
    const data = yield call(billbookApi.dashboard, periodToSearch(period));
    yield put(a.dashboardLoaded(data));
  } catch (e) {
    const message = getErrorMessage(e, "Could not load the dashboard.");
    toast.error(message);
    yield put(a.dashboardFailed(message));
  }
}

function* loadCategories() {
  try {
    const { categories } = yield call(billbookApi.categories);
    yield put(a.categoriesLoaded(categories));
  } catch (e) {
    toast.error(getErrorMessage(e, "Could not load categories."));
  }
}

function* loadAccounts() {
  try {
    const { accounts } = yield call(billbookApi.accounts);
    yield put(a.accountsLoaded(accounts));
  } catch (e) {
    toast.error(getErrorMessage(e, "Could not load accounts."));
  }
}

function* loadDeleted({ payload }) {
  try {
    const period = yield select(selectBillbookPeriod);
    const pagination = yield select(selectBillbookDeletedPagination);
    const data = yield call(billbookApi.deletedEntries, { ...periodToSearch(period), page: payload?.page ?? pagination.page ?? 1, limit: PAGE_SIZE });
    yield put(a.deletedLoaded(data));
  } catch (e) {
    toast.error(getErrorMessage(e, "Could not load deleted entries."));
    yield put(a.deletedFailed());
  }
}

function* loadEntryDetail({ payload: id }) {
  try {
    const { entry } = yield call(billbookApi.entry, id);
    yield put(a.entryDetailLoaded(entry));
  } catch (e) {
    toast.error(getErrorMessage(e, "Could not load the entry."));
    yield put(a.entryDetailFailed());
  }
}

// A new period reloads the first page of entries and the dashboard (and, for admins, the deleted entries)
function* onPeriod() {
  yield put(a.fetchEntries({ page: 1 }));
  yield put(a.fetchDashboard());
  if ((yield select(selectBillbookAccess)).isAdmin) yield put(a.fetchDeletedEntries({ page: 1 }));
}

// Filters reload page 1; typing in the search box waits 300 ms (takeLatest cancels older calls).
// The page dispatches only the keys that changed, so "q" is in the payload only while typing.
function* onFilters({ payload }) {
  if (payload && "q" in payload) yield delay(300);
  yield put(a.fetchEntries({ page: 1 }));
}

// ---------- Saves ----------
// Runs one save, shows the server message, then reloads what the save can change
function* runSave(request, failure, { lists = [] } = {}) {
  try {
    const result = yield request;
    toast.success(result?.message || "Saved successfully.");
    yield put(a.saveSucceeded());
    for (const list of lists) yield put(list());
    yield put(a.fetchEntries());
    yield put(a.fetchDashboard());
    if ((yield select(selectBillbookAccess)).isAdmin) yield put(a.fetchDeletedEntries());
  } catch (e) {
    toast.error(getErrorMessage(e, failure));
    yield put(a.saveFailed());
  }
}

// payload: { id?, fields: { name: value }, fileKey? } — the File itself waits in pendingFiles (Redux stays serializable)
function* saveEntry({ payload }) {
  const formData = new FormData();
  Object.entries(payload.fields ?? {}).forEach(([key, value]) => formData.append(key, value ?? ""));
  const file = takeFile(payload.fileKey);
  if (file) formData.append("attachment", file);
  yield* runSave(call(billbookApi.saveEntry, payload.id, formData), "Could not save the entry.");
}
// payload: { id, body: { amount, payment_date, account_id, reference_no } }
function* addPayment({ payload }) {
  yield* runSave(call(billbookApi.addPayment, payload.id, payload.body), "Could not record the payment.");
}
// payload: id
function* removeEntry({ payload }) {
  yield* runSave(call(billbookApi.removeEntry, payload), "Could not delete the entry.");
}
function* restoreEntry({ payload }) {
  yield* runSave(call(billbookApi.restoreEntry, payload), "Could not restore the entry.");
}
// payload: { id?, body }
function* saveCategory({ payload }) {
  yield* runSave(call(billbookApi.saveCategory, payload.id, payload.body), "Could not save the category.", { lists: [a.fetchCategories] });
}
function* removeCategory({ payload }) {
  yield* runSave(call(billbookApi.removeCategory, payload), "Could not delete the category.", { lists: [a.fetchCategories] });
}
function* saveAccount({ payload }) {
  yield* runSave(call(billbookApi.saveAccount, payload.id, payload.body), "Could not save the account.", { lists: [a.fetchAccounts] });
}
function* removeAccount({ payload }) {
  yield* runSave(call(billbookApi.removeAccount, payload), "Could not delete the account.", { lists: [a.fetchAccounts] });
}

export default function* billbookSaga() {
  yield all([
    takeLatest(a.fetchAccess.type, loadAccess),
    takeLatest(a.setPeriod.type, onPeriod),
    takeLatest(a.setFilters.type, onFilters),
    takeLatest(a.resetFilters.type, onFilters),
    takeLatest(a.fetchEntries.type, loadEntries),
    takeLatest(a.fetchDashboard.type, loadDashboard),
    takeLatest(a.fetchCategories.type, loadCategories),
    takeLatest(a.fetchAccounts.type, loadAccounts),
    takeLatest(a.fetchDeletedEntries.type, loadDeleted),
    takeLatest(a.fetchEntryDetail.type, loadEntryDetail),
    takeLeading(a.saveEntry.type, saveEntry),
    takeLeading(a.addPayment.type, addPayment),
    takeLeading(a.removeEntry.type, removeEntry),
    takeLeading(a.restoreEntry.type, restoreEntry),
    takeLeading(a.saveCategory.type, saveCategory),
    takeLeading(a.removeCategory.type, removeCategory),
    takeLeading(a.saveAccount.type, saveAccount),
    takeLeading(a.removeAccount.type, removeAccount),
  ]);
}
