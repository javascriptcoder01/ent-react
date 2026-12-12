// whatsappSelectors.js
const wa = (state) => state.whatsapp;

export const selectWaTemplates = (s) => wa(s).templates;
export const selectWaTemplateStats = (s) => wa(s).templateStats;
export const selectWaTemplateFilters = (s) => wa(s).templateFilters;
export const selectWaTemplatesLoading = (s) => wa(s).templatesLoading;
export const selectWaTemplatesError = (s) => wa(s).templatesError;
export const selectWaTemplateBusy = (s) => wa(s).templateBusy;
export const selectWaSaveStatus = (s) => wa(s).saveStatus;

export const selectWaSending = (s) => wa(s).sending;
export const selectWaCreatedCampaignId = (s) => wa(s).createdCampaignId;

export const selectWaCampaigns = (s) => wa(s).campaigns;
export const selectWaCampaignsLoading = (s) => wa(s).campaignsLoading;
export const selectWaRecipients = (s) => wa(s).recipients;
export const selectWaRecipientsLoading = (s) => wa(s).recipientsLoading;
export const selectWaCampaignsError = (s) => wa(s).error.campaigns;
export const selectWaRecipientsError = (s) => wa(s).error.recipients;
