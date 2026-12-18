import { apiClient, downloadUrl } from "../apiClient";
import { ENDPOINTS } from "../apiEndpoints";

const E = ENDPOINTS.marketing;
const list = (d) => d.data ?? [];

export const clientApi = {
  list: (params) => apiClient.get(E.clients, params),
  exportUrl: (params) => downloadUrl(E.exportClients, params),
  importSheet: (formData) => apiClient.post(E.importClients, formData, { timeout: 0 }),
  byId: (id) => apiClient.get(E.clientById(id)).then((d) => d.data),
  remove: (id) => apiClient.delete(E.deleteClient(id)),
  check: (query) => apiClient.post(E.checkClient, { query }),
  save: (data) => apiClient.post(E.saveClient, data),
  setStatus: (id, clientStatus) => apiClient.put(E.clientStatus(id), { clientStatus }),
  setPriority: (id, priority) => apiClient.put(E.clientPriority(id), { priority }),
  followUps: (id) => apiClient.get(E.followUps(id)).then(list),
  saveFollowUp: (id, data) => apiClient.post(E.saveFollowUp, { ...data, client_id: id }),
  setFollowUpStatus: (id, status) => apiClient.put(E.followUpStatus(id), { status }),
  interactions: (id) => apiClient.get(E.interactions(id)).then(list),
  saveInteraction: (data) => apiClient.post(E.saveInteraction, data),
  documents: (id) => apiClient.get(E.documents(id)).then(list),
  uploadDocument: (formData) => apiClient.post(E.uploadDocument, formData),
  todaysFollowUps: (filter) => apiClient.get(E.todaysFollowUps, { filter }).then(list),
};

export const campaignApi = {
  list: () => apiClient.get(E.campaigns).then((d) => d.runs ?? []),
  send: (data) => apiClient.post(E.sendCampaign, data, { timeout: 0 }), // waits for the Mailchimp batch
  report: (id) => apiClient.get(E.campaignReport(id)),
};

export const teamApi = (module) => {
  const T = ENDPOINTS.team(module);
  return {
    list: () => apiClient.get(T.list).then(list),
    byId: (id) => apiClient.get(T.byId(id)).then((d) => d.data),
    save: (id, data) => (id ? apiClient.put(T.update(id), data) : apiClient.post(T.assign, data)),
  };
};

export const staffApi = {
  options: () => apiClient.get(E.teamMembers),
};
