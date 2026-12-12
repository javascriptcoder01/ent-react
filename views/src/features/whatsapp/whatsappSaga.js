// whatsappSaga.js
import { all, call, delay, put, race, select, take, takeLatest, takeLeading } from "redux-saga/effects";
import { whatsappApi } from "@/api/services/whatsapp.api";
import { toast } from "@/utils/toast";
import { errorText } from "@/utils/whatsapp";
import { WA_POLL_MS } from "./whatsapp.constants";
import { selectWaTemplateFilters } from "./whatsappSelectors";
import { whatsappActions as a } from "./whatsappSlice";

// ---------- Templates ----------
function* loadTemplates({ payload }) {
    try {
        yield delay(300); // debounce filter typing (takeLatest cancels older calls)
        const data = yield call(whatsappApi.templates, payload);
        yield put(a.fetchTemplatesSuccess(data));
    } catch (e) {
        const message = errorText(e, "Error loading templates");
        toast.error(message);
        yield put(a.fetchTemplatesFailure(message));
    }
}

function* refreshTemplates() {
    const filters = yield select(selectWaTemplateFilters);
    yield put(a.fetchTemplatesRequest(filters));
}

function* syncTemplates() {
    try {
        const d = yield call(whatsappApi.sync);
        toast.success(`Synced ${d.total}: ${d.created} new, ${d.updated} updated`);
        yield* refreshTemplates();
    } catch (e) {
        toast.error(errorText(e, "Could not sync"));
    } finally {
        yield put(a.templateActionDone());
    }
}

function* saveTemplate({ payload: { wid, body } }) {
    try {
        yield call(whatsappApi.saveTemplate, wid, body);
        toast.success("Template saved");
        yield put(a.saveTemplateSuccess());
        yield* refreshTemplates();
    } catch (e) {
        toast.error(errorText(e, "Could not save"));
        yield put(a.saveTemplateFailure());
    } finally {
        yield put(a.templateActionDone());
    }
}

function* removeTemplate({ payload: wid }) {
    try {
        yield call(whatsappApi.removeTemplate, wid);
        toast.success("Template removed");
        yield* refreshTemplates();
    } catch (e) {
        toast.error(errorText(e, "Could not delete"));
    } finally {
        yield put(a.templateActionDone());
    }
}

// ---------- Campaign create ----------
function* sendCampaign({ payload }) {
    try {
        const d = yield call(whatsappApi.send, payload);
        toast.success(`Campaign #${d.campaignId}: ${d.queued} queued, ${d.skipped} skipped`);
        yield put(a.sendCampaignSuccess(d.campaignId));
    } catch (e) {
        toast.error(errorText(e, "Failed to start campaign"));
        yield put(a.sendCampaignFailure());
    }
}

// ---------- Campaign list: refresh + send next batch every WA_POLL_MS ----------
function* poll() {
    let lastError = null;
    while (true) {
        let failure = null;
        try {
            const { campaigns = [] } = yield call(whatsappApi.campaigns);
            yield put(a.campaignsLoaded(campaigns));
            // One batch per running campaign; a failing one must not block the others
            for (const c of campaigns.filter((x) => x.status === "running")) {
                try {
                    yield call(whatsappApi.process, c.id);
                } catch (e) {
                    failure = errorText(e, "Campaign update failed");
                }
            }
        } catch (e) {
            failure = errorText(e, "Campaign update failed");
            yield put(a.campaignsFailed(failure));
        }
        if (failure && failure !== lastError) toast.error(failure);
        lastError = failure;
        yield delay(WA_POLL_MS);
    }
}

function* watchPolling() {
    yield race([call(poll), take(a.stopCampaignPolling.type)]);
}

function* loadRecipients({ payload: id }) {
    try {
        const { recipients = [] } = yield call(whatsappApi.recipients, id);
        yield put(a.fetchRecipientsSuccess(recipients));
    } catch (e) {
        const message = errorText(e, "Error loading messages");
        toast.error(message);
        yield put(a.fetchRecipientsFailure(message));
    }
}

export default function* whatsappSaga() {
    yield all([
        takeLatest(a.fetchTemplatesRequest.type, loadTemplates),
        takeLeading(a.syncTemplatesRequest.type, syncTemplates),
        takeLeading(a.saveTemplateRequest.type, saveTemplate),
        takeLeading(a.removeTemplateRequest.type, removeTemplate),
        takeLeading(a.sendCampaignRequest.type, sendCampaign),
        takeLatest(a.startCampaignPolling.type, watchPolling),
        takeLatest(a.fetchRecipientsRequest.type, loadRecipients),
    ]);
}