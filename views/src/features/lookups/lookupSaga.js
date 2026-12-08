import { all, call, put, select, takeLeading } from "redux-saga/effects";
import { lookupApi } from "@/api/services/lookup.api";
import { toast } from "@/utils/toast";
import { lookupActions } from "./lookupSlice";

function* loadLocations() {
  if (yield select((state) => state.lookups.loaded)) return;
  try {
    const data = yield all({ states: call(lookupApi.states), cities: call(lookupApi.cities) });
    yield put(lookupActions.locationsLoaded(data));
  } catch {
    yield put(lookupActions.locationsFailed());
    toast.error("Could not load states and cities");
  }
}

export default function* lookupSaga() {
  yield takeLeading(lookupActions.locationsRequested.type, loadLocations);
}
