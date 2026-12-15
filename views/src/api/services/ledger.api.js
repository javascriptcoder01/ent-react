// ledger.api.js — personal Daily Ledger (routes/BillBookLedger.js)
import { apiClient, downloadUrl } from "../apiClient";
import { ENDPOINTS } from "../apiEndpoints";

const E = ENDPOINTS.billbook.ledger;
// Saves carry a request id: the server answers a repeated id (double click, retry) without saving twice
const once = (requestId) => (requestId ? { headers: { "X-Request-Id": requestId } } : undefined);

export const ledgerApi = {
  access: () => apiClient.get(E.access),
  dashboard: (params) => apiClient.get(E.dashboard, params),

  parties: (params) => apiClient.get(E.parties, params).then((d) => d.parties ?? []),
  partyLedger: (id) => apiClient.get(E.party(id)),
  saveParty: (id, body, requestId) => (id ? apiClient.put(E.party(id), body, once(requestId)) : apiClient.post(E.parties, body, once(requestId))),
  statementUrl: (id, format) => downloadUrl(E.statement(id), { format }),

  daily: (params) => apiClient.get(E.daily, params),
  saveEntry: (id, body, requestId) => (id ? apiClient.put(E.entry(id), body, once(requestId)) : apiClient.post(E.entries, body, once(requestId))),
  voidEntry: (id, body, requestId) => apiClient.post(E.voidEntry(id), body, once(requestId)),

  expenseNames: (q) => apiClient.get(E.expenseNames, q ? { q } : undefined).then((d) => d.names ?? []),
  activity: (params) => apiClient.get(E.activity, params),
};
