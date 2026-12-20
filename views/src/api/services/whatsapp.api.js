import { apiClient } from "@/api/apiClient";
import { ENDPOINTS } from "@/api/apiEndpoints";

const W = ENDPOINTS.whatsapp;

export const whatsappApi = {
    templates: (params) => apiClient.get(W.templates, params),
    sync: () => apiClient.post(W.sync),
    saveTemplate: (wid, body) => (wid ? apiClient.put(W.template(wid), body) : apiClient.post(W.templates, body)),
    removeTemplate: (wid) => apiClient.delete(W.template(wid)),
    send: (body) => apiClient.post(W.send, body),
    campaigns: () => apiClient.get(W.campaigns),
    process: (id) => apiClient.post(W.process(id)),
    recipients: (id) => apiClient.get(W.recipients(id)),
    balance: () => apiClient.get(W.balance),
};