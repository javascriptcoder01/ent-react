// Place in: features/stock/stockSaga.js
import { all, call, put, takeEvery, takeLatest, takeLeading } from "redux-saga/effects";
import { inventoryApi, manufacturerApi, stockLogApi, supplierApi } from "@/api/services/stock.api";
import { toast } from "@/utils/toast";
import { errorText } from "@/utils/whatsapp";
import { stockActions as a } from "./stockSlice";

const API = { inventory: inventoryApi, suppliers: supplierApi, manufacturers: manufacturerApi };

// ---------- Lists ----------
// takeEvery: Orders screens ask for several lists at once, and none may cancel another
function* loadList({ payload: { resource, silent } }) {
    try {
        const d = yield call(API[resource].list);
        yield put(a.fetchSuccess({ resource, items: d[resource] ?? [], isAdmin: Boolean(d.isAdmin), canManage: Boolean(d.canManage) }));
    } catch (e) {
        const message = errorText(e, `Error loading ${resource}`);
        if (!silent) toast.error(message);
        yield put(a.fetchFailure({ resource, message }));
    }
}

// ---------- Add / edit ----------
function* saveRecord({ payload: { resource, body } }) {
    try {
        const d = yield call(API[resource].save, body);
        toast.success(d?.message ?? "Saved");
        yield put(a.saveSuccess());
        yield put(a.fetchRequest({ resource, silent: true })); // reload the list
    } catch (e) {
        const message = errorText(e, "Could not save");
        toast.error(message);
        yield put(a.saveFailure(message));
    }
}

// ---------- Delete (Admin only on the server) ----------
function* removeRecord({ payload: { resource, id } }) {
    try {
        const d = yield call(API[resource].remove, id);
        toast.success(d?.message ?? "Deleted");
        yield put(a.fetchRequest({ resource, silent: true }));
    } catch (e) {
        toast.error(errorText(e, "Could not delete"));
    } finally {
        yield put(a.removeDone());
    }
}

// ---------- Activity log ----------
function* loadLogs({ payload }) {
    try {
        const logs = yield call(stockLogApi.list, payload);
        yield put(a.fetchLogsSuccess(logs));
    } catch (e) {
        const message = errorText(e, "Error loading the activity log");
        toast.error(message);
        yield put(a.fetchLogsFailure(message));
    }
}

export default function* stockSaga() {
    yield all([
        takeEvery(a.fetchRequest.type, loadList),
        takeLeading(a.saveRequest.type, saveRecord),
        takeLeading(a.removeRequest.type, removeRecord),
        takeLatest(a.fetchLogsRequest.type, loadLogs),
    ]);
}