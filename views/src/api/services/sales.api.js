import { apiClient, downloadUrl } from "../apiClient";
import { ENDPOINTS } from "../apiEndpoints";

const E = ENDPOINTS.sales;
const list = (d) => d.data ?? [];

export const leadApi = {
  list: (params) => apiClient.get(E.leads, params),
  exportUrl: (params) => downloadUrl(E.exportLeads, params),
  byId: (id) => apiClient.get(E.leadById(id)).then((d) => d.data),
  byClient: (clientId) => apiClient.get(E.clientLeads(clientId)).then(list),
  create: (data) => apiClient.post(E.saveLead, data),
  setStatus: (id, lead_status) => apiClient.put(E.leadStatus(id), { lead_status }),
  setPriority: (id, priority) => apiClient.put(E.leadPriority(id), { priority }),
  followUps: (id) => apiClient.get(E.followUps(id)).then(list),
  saveFollowUp: (id, data) => apiClient.post(E.saveFollowUp, { ...data, lead_id: id }),
  setFollowUpStatus: (id, status) => apiClient.put(E.followUpStatus(id), { status }),
  todaysFollowUps: (filter) => apiClient.get(E.todaysFollowUps, { filter }).then(list),
  interactions: (id) => apiClient.get(E.interactions(id)).then(list),
  saveInteraction: (data) => apiClient.post(E.saveInteraction, data),
  quotations: (id) => apiClient.get(E.quotations(id)).then(list),
  saveQuotation: (data) => apiClient.post(E.saveQuotation, data),
  setQuotationStatus: (id, status) => apiClient.put(E.updateQuotation(id), { status }),
  team: (id) => apiClient.get(E.team(id)).then(list),
  assignTeam: (data) => apiClient.post(E.assignTeam, data),
  removeTeam: (leadId, id) => apiClient.delete(E.removeTeam(leadId, id)),
};
