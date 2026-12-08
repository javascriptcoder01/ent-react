import { createSlice } from "@reduxjs/toolkit";
import { WA_SAVE_STATUS } from "./whatsapp.constants";

const initialState = {
    // templates
    templates: [],
    templateStats: { total: 0, approved: 0 },
    templateFilters: {},
    templatesLoading: false,
    templatesError: null,
    templateBusy: false,
    saveStatus: WA_SAVE_STATUS.IDLE,
    // create campaign
    sending: false,
    createdCampaignId: null,
    // campaign list + progress
    campaigns: [],
    campaignsLoading: true,
    recipients: [],
    recipientsFor: null,
    recipientsLoading: false,
};

const whatsappSlice = createSlice({
    name: "whatsapp",
    initialState,
    reducers: {
        fetchTemplatesRequest: (s, { payload }) => {
            s.templatesLoading = true;
            s.templatesError = null;
            s.templateFilters = payload ?? {};
        },
        fetchTemplatesSuccess: (s, { payload }) => {
            s.templatesLoading = false;
            s.templates = payload.templates ?? [];
            s.templateStats = { total: payload.total ?? 0, approved: payload.approved ?? 0 };
        },
        fetchTemplatesFailure: (s, { payload }) => {
            s.templatesLoading = false;
            s.templatesError = payload;
        },

        syncTemplatesRequest: (s) => { s.templateBusy = true; },
        removeTemplateRequest: (s) => { s.templateBusy = true; },
        saveTemplateRequest: (s) => {
            s.templateBusy = true;
            s.saveStatus = WA_SAVE_STATUS.SAVING;
        },
        saveTemplateSuccess: (s) => { s.saveStatus = WA_SAVE_STATUS.SAVED; },
        saveTemplateFailure: (s) => { s.saveStatus = WA_SAVE_STATUS.ERROR; },
        resetSaveStatus: (s) => { s.saveStatus = WA_SAVE_STATUS.IDLE; },
        templateActionDone: (s) => { s.templateBusy = false; },

        sendCampaignRequest: (s) => {
            s.sending = true;
            s.createdCampaignId = null;
        },
        sendCampaignSuccess: (s, { payload }) => {
            s.sending = false;
            s.createdCampaignId = payload;
        },
        sendCampaignFailure: (s) => { s.sending = false; },
        clearCreatedCampaign: (s) => { s.createdCampaignId = null; },

        startCampaignPolling: () => { },
        stopCampaignPolling: () => { },
        campaignsLoaded: (s, { payload }) => {
            s.campaignsLoading = false;
            s.campaigns = payload ?? [];
        },
        campaignsFailed: (s) => { s.campaignsLoading = false; },

        fetchRecipientsRequest: (s, { payload }) => {
            if (s.recipientsFor !== payload) s.recipients = [];
            s.recipientsFor = payload;
            s.recipientsLoading = true;
        },
        fetchRecipientsSuccess: (s, { payload }) => {
            s.recipients = payload ?? [];
            s.recipientsLoading = false;
        },
        fetchRecipientsFailure: (s) => { s.recipientsLoading = false; },
        clearRecipients: (s) => {
            s.recipients = [];
            s.recipientsFor = null;
            s.recipientsLoading = false;
        },
    },
});

export const whatsappActions = whatsappSlice.actions;
export default whatsappSlice.reducer;